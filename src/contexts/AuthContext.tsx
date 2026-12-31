import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signOut as firebaseSignOut
} from 'firebase/auth';
import { 
  auth, 
  db, 
  STORAGE_CONFIG,
  doc, 
  getDoc, 
  setDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp,
  onSnapshot
} from '../lib/firebase';
import { UserProfile, Role } from '../types';
import { safeStorage } from '../utils/storage';

interface AuthContextType {
  user: any | null; // Changed from User to any to support local mock user
  profile: UserProfile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isSystemAdmin: boolean;
  isStaff: boolean;
  isCustomProfile: boolean;
  exitCustomProfile: () => void;
  loginAsCustomProfile?: (profile: UserProfile) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem('tm_custom_profile');
      if (stored) return JSON.parse(stored);
      return null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const loginAsCustomProfile = (customProfile: UserProfile) => {
    const isSandyCosa = customProfile.email?.toLowerCase() === 'sandy.cosa@deped.gov.ph';
    if (isSandyCosa && customProfile.role !== 'system_admin') {
      customProfile.role = 'system_admin';
      const profileRef = doc(db, 'users', customProfile.uid);
      setDoc(profileRef, { role: 'system_admin' }, { merge: true }).catch(console.error);
    }
    localStorage.setItem('tm_custom_profile', JSON.stringify(customProfile));
    setProfile(customProfile);
  };

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }
      
      // If there is a local custom profile, use it
      const stored = localStorage.getItem('tm_custom_profile');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setProfile(parsed);
          // Don't return early! We still want to track the Firebase user
        } catch (e) {
          console.error("Failed to load local custom profile", e);
        }
      }

      if (firebaseUser) {
        try {
          // Fetch or create user profile
          const profileRef = doc(db, 'users', firebaseUser.uid);
          const profileDoc = await getDoc(profileRef);
          
          let firebaseProfile: UserProfile | null = null;
          const isSuperUser = firebaseUser.email?.toLowerCase() === 'yangrui.1969@gmail.com';
          const isSandyCosa = firebaseUser.email?.toLowerCase() === 'sandy.cosa@deped.gov.ph';
          
          if (profileDoc.exists()) {
            firebaseProfile = profileDoc.data() as UserProfile;
            
            // Superuser override: Ensure yangrui always has system_admin role
            if (isSuperUser && firebaseProfile.role !== 'system_admin') {
              firebaseProfile.role = 'system_admin';
              setDoc(profileRef, { role: 'system_admin' }, { merge: true }).catch(console.error);
            }

            // Sandy Cosa override: Ensure sandy.cosa@deped.gov.ph always has system_admin role
            if (isSandyCosa && firebaseProfile.role !== 'system_admin') {
              firebaseProfile.role = 'system_admin';
              setDoc(profileRef, { role: 'system_admin' }, { merge: true }).catch(console.error);
            }
          } else {
            // Check if user was pre-registered by email
            let preRegProfile: any = null;
            if (firebaseUser.email) {
              const userEmail = firebaseUser.email.toLowerCase();
              const q = query(
                collection(db, 'users'), 
                where('email', '==', userEmail),
                where('isPreRegistered', '==', true)
              );
              let preRegSnapshot = await getDocs(q);
              
              // Fallback for common typos (e.g., .co instead of .com)
              if (preRegSnapshot.empty && userEmail.endsWith('@gmail.com')) {
                const typoEmail = userEmail.replace('@gmail.com', '@gmail.co');
                const qTypo = query(
                  collection(db, 'users'),
                  where('email', '==', typoEmail),
                  where('isPreRegistered', '==', true)
                );
                preRegSnapshot = await getDocs(qTypo);
              }

              if (!preRegSnapshot.empty) {
                const preRegDoc = preRegSnapshot.docs[0];
                preRegProfile = preRegDoc.data();
                // Delete the temp pre-reg doc
                await deleteDoc(doc(db, 'users', preRegDoc.id));
              }
            }

            // Default profile for new users
            firebaseProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || preRegProfile?.displayName || (isSuperUser ? 'Superuser' : isSandyCosa ? 'Sandy M. Cosa' : 'Unknown User'),
              role: preRegProfile?.role || (isSuperUser || isSandyCosa ? 'system_admin' : 'teacher'),
              pin: preRegProfile?.pin || null,
            };
            
            try {
              await setDoc(profileRef, {
                ...firebaseProfile,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              });
            } catch (setErr) {
              console.error("Error creating user profile:", setErr);
            }
          }

          // ONLY set profile from firebase if there is NO custom profile
          if (!localStorage.getItem('tm_custom_profile') && firebaseProfile) {
            setProfile(firebaseProfile);
          }

          // Set up real-time listener for profile modifications
          unsubscribeProfile = onSnapshot(profileRef, (docSnap) => {
            if (docSnap.exists() && !localStorage.getItem('tm_custom_profile')) {
              setProfile(docSnap.data() as UserProfile);
            }
          }, (err) => {
            console.warn("Error listening to user profile changes:", err);
          });

        } catch (err) {
          console.error("Error fetching user profile:", err);
          // Fallback profile if fetch fails due to permissions
          const isSuperUser = firebaseUser.email?.toLowerCase() === 'yangrui.1969@gmail.com';
          const isSandyCosa = firebaseUser.email?.toLowerCase() === 'sandy.cosa@deped.gov.ph';
          if (!localStorage.getItem('tm_custom_profile')) {
            setProfile({
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || (isSuperUser ? 'Superuser' : isSandyCosa ? 'Sandy M. Cosa' : 'Anonymous'),
              role: isSuperUser || isSandyCosa ? 'system_admin' : 'teacher'
            });
          }
        }
      } else {
        // If no firebase user, and no custom profile, then clear profile
        if (!localStorage.getItem('tm_custom_profile')) {
          setProfile(null);
        }
      }
      setLoading(false);
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
    };
  }, []);

  const isCustomProfileLocal = !!localStorage.getItem('tm_custom_profile');
  const customProfileUid = isCustomProfileLocal ? profile?.uid : null;

  useEffect(() => {
    if (!customProfileUid) return;

    console.log("Setting up real-time sync for custom profile:", customProfileUid);
    const customProfileRef = doc(db, 'users', customProfileUid);
    const unsubscribe = onSnapshot(customProfileRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        
        // Ensure Sandy Cosa has system_admin role in her custom profile
        const isSandyCosa = data.email?.toLowerCase() === 'sandy.cosa@deped.gov.ph';
        if (isSandyCosa && data.role !== 'system_admin') {
          data.role = 'system_admin';
          setDoc(customProfileRef, { role: 'system_admin' }, { merge: true }).catch(console.error);
        }
        
        setProfile(data);
        localStorage.setItem('tm_custom_profile', JSON.stringify(data));
      }
    }, (err) => {
      console.warn("Error listening to custom profile:", err);
    });

    return () => {
      unsubscribe();
    };
  }, [customProfileUid]);

  const exitCustomProfile = () => {
    localStorage.removeItem('tm_custom_profile');
    
    // If we have a firebase user, revert to their profile, else null
    if (user) {
      const fetchFirebaseProfile = async () => {
        const profileRef = doc(db, 'users', user.uid);
        const profileDoc = await getDoc(profileRef);
        if (profileDoc.exists()) {
          setProfile(profileDoc.data() as UserProfile);
        } else {
          setProfile(null);
        }
      };
      fetchFirebaseProfile();
    } else {
      setProfile(null);
    }
  };

  const signOut = async () => {
    localStorage.removeItem('tm_custom_profile');
    setProfile(null);
    await firebaseSignOut(auth);
  };

  // Improved privilege logic: Superuser is ALWAYS admin, regardless of acting profile
  const isSuperUser = (user?.email?.toLowerCase() === 'yangrui.1969@gmail.com') || (profile?.email?.toLowerCase() === 'yangrui.1969@gmail.com');
  const isSystemAdmin = isSuperUser || profile?.role === 'system_admin';
  const isAdmin = isSystemAdmin || profile?.role === 'admin';
  const isStaff = profile?.role === 'staff' || isAdmin;
  const isCustomProfile = !!localStorage.getItem('tm_custom_profile');

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut, isAdmin, isSystemAdmin, isStaff, isCustomProfile, exitCustomProfile, loginAsCustomProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
