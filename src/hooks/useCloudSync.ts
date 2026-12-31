import { useEffect, useRef } from 'react';
import { 
  doc, 
  setDoc, 
  getDoc, 
  getDocs,
  collection,
  writeBatch,
  serverTimestamp,
  db,
  STORAGE_CONFIG,
  deleteField,
  triggerQuotaFallback
} from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { Classroom, Test } from '../types';

interface SyncData {
  classes: Classroom[];
  tests: Test[];
  schoolYears: string[];
  schoolYearConfigs?: any[]; // Keep flexible
  preferences: any;
}

export function useCloudSync(
  data: SyncData,
  onDataLoaded: (data: SyncData) => void
) {
  const { user, profile } = useAuth();
  const isInitialLoad = useRef(true);
  const syncTimeout = useRef<NodeJS.Timeout | null>(null);
  const lastSyncedData = useRef<SyncData | null>(null);

  // Load data on login
  useEffect(() => {
    if (user && isInitialLoad.current) {
      const loadData = async () => {
        try {
          console.log('Synchronizing with school cloud...');
          // 1. Load Main Doc (Settings, School Years)
          const mainDocRef = doc(db, 'user_data', user.uid);
          const mainSnap = await getDoc(mainDocRef);
          
          let cloudData: SyncData = {
            classes: [],
            tests: [],
            schoolYears: [],
            schoolYearConfigs: [],
            preferences: {}
          };

          if (mainSnap.exists()) {
            const dData = mainSnap.data();
            cloudData.schoolYears = dData.schoolYears || [];
            cloudData.schoolYearConfigs = dData.schoolYearConfigs || [];
            cloudData.preferences = dData.preferences || {};
          }

          // 2. Load Classes Sub-collection
          const classesRef = collection(db, 'user_data', user.uid, 'classes');
          const classesSnap = await getDocs(classesRef);
          
          const validClassDocs = [];
          const corruptedClassDocs = [];
          classesSnap.docs.forEach(doc => {
            const data = doc.data();
            if (data && (data.gender !== undefined || data.responses !== undefined || data.lrn !== undefined)) {
              corruptedClassDocs.push(doc);
            } else {
              validClassDocs.push(doc);
            }
          });

          // Fetch students for each class
          const classesWithStudents = await Promise.all(validClassDocs.map(async (classDoc) => {
            const classData = classDoc.data() as Classroom;
            const studentsRef = collection(db, 'user_data', user.uid!, 'classes', classDoc.id, 'students');
            const studentsSnap = await getDocs(studentsRef);
            return {
              ...classData,
              students: studentsSnap.docs.map(sd => sd.data())
            } as Classroom;
          }));
          cloudData.classes = classesWithStudents;

          // Cleanup corrupted classes in background
          if (corruptedClassDocs.length > 0) {
            console.log(`Cleaning up ${corruptedClassDocs.length} corrupted class entries...`);
            const batch = writeBatch(db);
            corruptedClassDocs.forEach(doc => {
               batch.delete(doc.ref || doc(db, 'user_data', user.uid, 'classes', doc.id)); // handle mock doc ref
            });
            batch.commit().catch(e => console.error("Error cleaning up corrupted classes", e));
          }

          // 3. Load Tests Sub-collection
          const testsRef = collection(db, 'user_data', user.uid, 'tests');
          const testsSnap = await getDocs(testsRef);
          cloudData.tests = testsSnap.docs.map(d => d.data() as Test);

          if (mainSnap.exists() || !classesSnap.empty || !testsSnap.empty) {
            onDataLoaded(cloudData);
            lastSyncedData.current = JSON.parse(JSON.stringify(cloudData));
            console.log('Cloud data synchronized successfully.');
          } else {
            // Initializing empty sync cache
            lastSyncedData.current = {
              classes: [],
              tests: [],
              schoolYears: [],
              preferences: {}
            };
          }
        } catch (error) {
          console.error('Error loading cloud data:', error);
        } finally {
          isInitialLoad.current = false;
        }
      };
      loadData();
    }
  }, [user, onDataLoaded]);

  // Save data on change (debounced and highly optimized via differential diff checks)
  useEffect(() => {
    if (user && !isInitialLoad.current) {
      if (syncTimeout.current) clearTimeout(syncTimeout.current);

      syncTimeout.current = setTimeout(async () => {
        try {
          const lastData = lastSyncedData.current;
          const allOps: ((b: any) => void)[] = [];
          
          // 1. Save Main Doc (Settings) if changed
          const mainDocChanged = !lastData || 
            JSON.stringify(data.schoolYears) !== JSON.stringify(lastData.schoolYears) ||
            JSON.stringify(data.schoolYearConfigs) !== JSON.stringify(lastData.schoolYearConfigs) ||
            JSON.stringify(data.preferences) !== JSON.stringify(lastData.preferences);
            
          if (mainDocChanged) {
            allOps.push((b) => {
              const mainDocRef = doc(db, 'user_data', user.uid);
              b.set(mainDocRef, {
                schoolYears: data.schoolYears,
                schoolYearConfigs: data.schoolYearConfigs || [],
                preferences: data.preferences,
                updatedAt: serverTimestamp(),
                email: user.email,
                // Explicitly remove legacy large arrays if they exist in the main doc
                classes: deleteField(),
                tests: deleteField()
              }, { merge: true });
            });
          }

          // 2. Diff Classes & Students
          data.classes.forEach(cls => {
            const prevCls = lastData?.classes?.find(c => c.id === cls.id);
            const { students, ...classInfo } = cls;
            
            // Compare class base properties (without students)
            const prevClassInfo = prevCls ? { ...prevCls, students: undefined } : null;
            const currentClassInfo = { ...classInfo, students: undefined };
            
            if (!prevCls || JSON.stringify(prevClassInfo) !== JSON.stringify(currentClassInfo)) {
              allOps.push((b) => {
                const classRef = doc(db, 'user_data', user.uid, 'classes', cls.id);
                b.set(classRef, classInfo);
              });
            }

            // Diff individual students inside this class
            if (students && students.length > 0) {
              students.forEach(student => {
                const prevStudent = prevCls?.students?.find(s => s.id === student.id);
                if (!prevStudent || JSON.stringify(prevStudent) !== JSON.stringify(student)) {
                  allOps.push((b) => {
                    const studentRef = doc(db, 'user_data', user.uid, 'classes', cls.id, 'students', student.id);
                    b.set(studentRef, student);
                  });
                }
              });
            }
          });

          // Handle deleted classes and deleted students
          if (lastData?.classes) {
            lastData.classes.forEach(prevCls => {
              const stillExists = data.classes.some(c => c.id === prevCls.id);
              if (!stillExists) {
                allOps.push((b) => {
                  const classRef = doc(db, 'user_data', user.uid, 'classes', prevCls.id);
                  b.delete(classRef);
                });
              } else {
                // Check for deleted students inside existing class
                const currentCls = data.classes.find(c => c.id === prevCls.id);
                if (prevCls.students && currentCls) {
                  prevCls.students.forEach(prevStud => {
                    const studentStillExists = currentCls.students?.some(s => s.id === prevStud.id);
                    if (!studentStillExists) {
                      allOps.push((b) => {
                        const studentRef = doc(db, 'user_data', user.uid, 'classes', prevCls.id, 'students', prevStud.id);
                        b.delete(studentRef);
                      });
                    }
                  });
                }
              }
            });
          }

          // 3. Save Tests
          data.tests.forEach(t => {
            const prevTest = lastData?.tests?.find(prevT => prevT.id === t.id);
            if (!prevTest || JSON.stringify(prevTest) !== JSON.stringify(t)) {
              allOps.push((b) => {
                const testRef = doc(db, 'user_data', user.uid, 'tests', t.id);
                b.set(testRef, t);
              });
            }
          });

          // Handle deleted tests
          if (lastData?.tests) {
            lastData.tests.forEach(prevTest => {
              const stillExists = data.tests.some(t => t.id === prevTest.id);
              if (!stillExists) {
                allOps.push((b) => {
                  const testRef = doc(db, 'user_data', user.uid, 'tests', prevTest.id);
                  b.delete(testRef);
                });
              }
            });
          }

          // Execute write operations in chunks if we have any updates
          if (allOps.length > 0) {
            console.log(`Syncing ${allOps.length} optimized changes to school cloud...`);
            for (let i = 0; i < allOps.length; i += 400) {
              const batch = writeBatch(db);
              const chunk = allOps.slice(i, i + 400);
              chunk.forEach(op => op(batch));
              await batch.commit();
            }
            console.log('Changes saved to school cloud.');
          } else {
            console.log('No pending database changes to sync.');
          }
          
          // Update the baseline cache reference
          lastSyncedData.current = JSON.parse(JSON.stringify(data));
        } catch (error: any) {
          console.error('Error saving to cloud:', error);
          if (error.code === 'resource-exhausted' || error.message.includes('Quota limit exceeded')) {
            triggerQuotaFallback(error);
          }
        }
      }, 8000); // 8 second debounce for high quota efficiency
    }

    return () => {
      if (syncTimeout.current) clearTimeout(syncTimeout.current);
    };
  }, [data, user]);
}
