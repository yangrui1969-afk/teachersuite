import React, { useState, useEffect, useMemo } from 'react';
import { safeStorage } from '../../utils/storage';
import { Classroom, Student, Question, Test } from '../../types';
import { Plus, Trash2, Users, School, Edit2, CheckCircle, Save, HelpCircle, FileSpreadsheet, Keyboard, Lock, Unlock, Calendar, Shield, KeyRound, X, ArrowUpDown, ArrowUp, ArrowDown, Download, TrendingUp, Scan, ChevronDown } from 'lucide-react';
import * as XLSX from 'xlsx';
import StudentProgressGraph from '../StudentProgressGraph';
import { compressImage } from '../../utils/imageCompression';
import { StudentPhotoModal } from '../StudentPhotoModal';
import { OMRRecognizer } from '../OMRRecognizer';
import { useAuth } from '../../contexts/AuthContext';
import { 
  getInitials, 
  getAvatarGradient, 
  parseSF1Workbook, 
  JHS_SUBJECTS, 
  KINDER_SUBJECTS, 
  ELEMENTARY_SUBJECTS, 
  SHS_SUBJECTS 
} from './utils';

interface ClassBuilderProps {
  classrooms: Classroom[];
  selectedClassroom: Classroom | null;
  selectedTestQuestions: Question[];
  onSelectClassroom: (classroom: Classroom | null) => void;
  onUpdateClassrooms: (newClassrooms: Classroom[]) => void;
  schoolYears: string[];
  selectedTest: Test | null;
  tests?: Test[];
  scheduleData?: any;
}

export default function ClassBuilder({
  classrooms,
  selectedClassroom,
  selectedTestQuestions,
  onSelectClassroom,
  onUpdateClassrooms,
  schoolYears,
  selectedTest,
  tests,
  scheduleData,
}: ClassBuilderProps) {
  const { profile, isAdmin, isStaff } = useAuth();

  const isAdviserOfSelected = useMemo(() => {
    if (!selectedClassroom || !profile) return false;
    const adviserName = scheduleData?.sectionAdvisers?.[selectedClassroom.section || ''];
    if (adviserName && profile.displayName === adviserName) return true;
    if (profile.advisorySection && profile.advisorySection === selectedClassroom.section) return true;
    return false;
  }, [selectedClassroom, profile, scheduleData]);

  const filteredClassroomsByTeacher = useMemo(() => {
    if (isAdmin) return classrooms;
    if (!profile) return [];
    
    const assignedTemplates = scheduleData?.templates?.filter((t: any) => 
      t.teacher?.trim() === profile.displayName?.trim() || 
      t.teacher2?.trim() === profile.displayName?.trim()
    ) || [];

    const assignedSubjectSections = assignedTemplates.map((t: any) => `${t.gradeSection}_${t.subject}`);
    const advisorySectionName = scheduleData?.sectionAdvisers 
      ? Object.keys(scheduleData.sectionAdvisers).find(sec => scheduleData.sectionAdvisers[sec] === profile.displayName)
      : profile.advisorySection;

    return classrooms.filter(c => {
      const isAssignedSubject = assignedSubjectSections.includes(`${c.section}_${c.subject}`);
      const isAdviserOfSection = c.section === advisorySectionName;
      return isAssignedSubject || isAdviserOfSection;
    });
  }, [classrooms, isAdmin, profile, scheduleData]);

  // Navigation/UI States
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('10');
  const [newClassLevelType, setNewClassLevelType] = useState<'K-10' | 'SHS'>('K-10');
  const [newClassCategory, setNewClassCategory] = useState<'Kindergarten' | 'Elementary' | 'JHS' | 'SHS' | 'College'>('JHS');
  const [newClassShsTrack, setNewClassShsTrack] = useState<'Academic' | 'TVL' | 'Tech-Pro' | 'Sports' | 'Arts & Design'>('Academic');
  const [newClassShsSubjectType, setNewClassShsSubjectType] = useState<'Core' | 'Applied/Specialized' | 'Work Immersion/Research'>('Core');
  const [newClassSec, setNewClassSec] = useState('');
  const [newClassSubject, setNewClassSubject] = useState('');
  const [newClassSubjectDesc, setNewClassSubjectDesc] = useState('');
  const [newClassSchoolYear, setNewClassSchoolYear] = useState(schoolYears[0] || 'SY 2026-2027');
  const [showAddClass, setShowAddClass] = useState(false);
  
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGender, setNewStudentGender] = useState<'Male' | 'Female'>('Male');
  const [studentSearch, setStudentSearch] = useState('');
  const [bulkPasteInput, setBulkPasteInput] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);

  // SF1 Bulk Import States
  const [bulkImportMode, setBulkImportMode] = useState<'paste' | 'sf1'>('paste');
  const [sf1File, setSf1File] = useState<File | null>(null);
  const [sf1ParsedStudents, setSf1ParsedStudents] = useState<Student[] | null>(null);
  const [sf1ImportAction, setSf1ImportAction] = useState<'append' | 'replace'>('append');
  const [sf1ParseError, setSf1ParseError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Quick state for editing student name
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingStudentName, setEditingStudentName] = useState('');

  // Inline action confirmations and warning banners to bypass sandboxed window constraints
  const [classIdToConfirm, setClassIdToConfirm] = useState<string | null>(null);
  const [studentIdToConfirm, setStudentIdToConfirm] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activePhotoStudent, setActivePhotoStudent] = useState<Student | null>(null);
  
  // OMR States
  const [showOMR, setShowOMR] = useState(false);
  const [omrTargetStudentId, setOmrTargetStudentId] = useState<string | null>(null);
  
  // Quick Response Edit States
  const [quickEditStudent, setQuickEditStudent] = useState<Student | null>(null);
  const [quickEditResponses, setQuickEditResponses] = useState<Record<string, string>>({});

  // Class edit state
  const [isEditingClassName, setIsEditingClassName] = useState(false);
  const [editingClassNameVal, setEditingClassNameVal] = useState('');
  const [editingClassGrade, setEditingClassGrade] = useState('');
  const [editingClassLevelType, setEditingClassLevelType] = useState<'K-10' | 'SHS'>('K-10');
  const [editingClassCategory, setEditingClassCategory] = useState<'Kindergarten' | 'Elementary' | 'JHS' | 'SHS' | 'College'>('JHS');
  const [editingClassShsTrack, setEditingClassShsTrack] = useState<'Academic' | 'TVL' | 'Tech-Pro' | 'Sports' | 'Arts & Design'>('Academic');
  const [editingClassShsSubjectType, setEditingClassShsSubjectType] = useState<'Core' | 'Applied/Specialized' | 'Work Immersion/Research'>('Core');
  const [editingClassSection, setEditingClassSection] = useState('');
  const [editingClassSubject, setEditingClassSubject] = useState('');
  const [editingClassSchoolYear, setEditingClassSchoolYear] = useState('');

  const startEditingClass = () => {
    if (!selectedClassroom) return;
    setEditingClassNameVal(selectedClassroom.name);
    const grade = selectedClassroom.gradeLevel || '10';
    setEditingClassGrade(grade);
    
    let cat: 'Kindergarten' | 'Elementary' | 'JHS' | 'SHS' | 'College' = 'JHS';
    if (grade === 'Kinder') cat = 'Kindergarten';
    else if (['1', '2', '3', '4', '5', '6'].includes(grade)) cat = 'Elementary';
    else if (['7', '8', '9', '10'].includes(grade)) cat = 'JHS';
    else if (['11', '12'].includes(grade) || selectedClassroom.levelType === 'SHS') cat = 'SHS';
    else if (grade === 'College') cat = 'College';

    setEditingClassCategory(cat);
    setEditingClassLevelType(selectedClassroom.levelType || (cat === 'SHS' ? 'SHS' : 'K-10'));
    setEditingClassShsTrack(selectedClassroom.shsTrack || 'Academic');
    setEditingClassShsSubjectType(selectedClassroom.shsSubjectType || 'Core');
    setEditingClassSection(selectedClassroom.section || '');
    setEditingClassSubject(selectedClassroom.subject || '');
    setEditingClassSchoolYear(selectedClassroom.schoolYear || 'SY 2026-2027');
    setIsEditingClassName(true);
  };

  const handleUpdateClassDetails = () => {
    if (!selectedClassroom || !editingClassNameVal.trim()) return;
    
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          name: editingClassNameVal.trim(),
          gradeLevel: editingClassGrade,
          levelType: editingClassLevelType,
          shsTrack: editingClassLevelType === 'SHS' ? editingClassShsTrack : undefined,
          shsSubjectType: editingClassLevelType === 'SHS' ? editingClassShsSubjectType : undefined,
          section: editingClassSection,
          subject: editingClassSubject,
          schoolYear: editingClassSchoolYear
        };
      }
      return c;
    });

    onUpdateClassrooms(updated);
    const refreshed = updated.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
    setIsEditingClassName(false);
  };

  // Student and Question sorting states
  const [studentSortField, setStudentSortField] = useState<'default' | 'name' | 'score' | 'gender'>('default');
  const [studentSortOrder, setStudentSortOrder] = useState<'asc' | 'desc'>('asc');
  const [questionSortField, setQuestionSortField] = useState<'default' | 'id' | 'correctness'>('default');
  const [questionSortOrder, setQuestionSortOrder] = useState<'asc' | 'desc'>('asc');

  // Auto clear error message
  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => {
        setErrorMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  // Auto clear success message
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Lock state references
  const isMatrixLocked = selectedClassroom && selectedTest ? !!selectedClassroom.lockedTests?.[selectedTest.id] : false;

  // Viewport option to display exactly 5 students so horizontal scrollbar behaves neatly and is easily reachable
  const [maxRosterDisplayRows, setMaxRosterDisplayRows] = useState<'all' | '5'>('all');

  // Dynamic student name column width based on the longest student name to prevent truncation and make it auto-adjusted!
  const nameColumnWidth = useMemo(() => {
    if (!selectedClassroom || selectedClassroom.students.length === 0) return 230;
    const longestName = selectedClassroom.students.reduce((max, s) => {
      return s.name.length > max ? s.name.length : max;
    }, 12);
    // 10.5px/character for 15px font, + 120px for avatar and action buttons to autofit without cutoff
    const calculated = Math.min(500, Math.max(230, longestName * 10.5 + 120));
    return Math.ceil(calculated);
  }, [selectedClassroom]);

  // PIN lock state
  const [storedPin, setStoredPin] = useState<string>(() => safeStorage.getItem("tm_master_lock_pin") || "");
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<'authorize' | 'setup' | 'settings'>('authorize');
  const [pinInput, setPinInput] = useState('');
  
  // Custom setup states
  const [setupStep, setSetupStep] = useState<1 | 2>(1); // Step 1: enter new PIN, Step 2: verify new PIN
  const [setupPin, setSetupPin] = useState('');
  const [setupVerifyPin, setSetupVerifyPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Sync with localStorage on component mount
  useEffect(() => {
    const handleStorageChange = () => {
      setStoredPin(safeStorage.getItem("tm_master_lock_pin") || "");
    };
    window.addEventListener("storage", handleStorageChange);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  // Emergency Save states for keying reassurance
  const [emergencySaveActive, setEmergencySaveActive] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  
  // Focus helper state for active response cell highlight
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);

  // Thumbnail size of student photo in roster list (can increase/decrease)
  const [thumbnailSize, setThumbnailSize] = useState<24 | 28 | 32 | 36 | 40>(28);

  const decreaseThumbnailSize = () => {
    if (thumbnailSize === 40) setThumbnailSize(36);
    else if (thumbnailSize === 36) setThumbnailSize(32);
    else if (thumbnailSize === 32) setThumbnailSize(28);
    else if (thumbnailSize === 28) setThumbnailSize(24);
  };

  const increaseThumbnailSize = () => {
    if (thumbnailSize === 24) setThumbnailSize(28);
    else if (thumbnailSize === 28) setThumbnailSize(32);
    else if (thumbnailSize === 32) setThumbnailSize(36);
    else if (thumbnailSize === 36) setThumbnailSize(40);
  };

  const handleSeedDemoGrades = () => {
    if (!selectedClassroom) return;
    const wtKeys = activeKeys.wt;
    const ptKeys = activeKeys.pt;
    const stKeys = activeKeys.st;
    const wtMaxMap: Record<string, number> = {};
    const ptMaxMap: Record<string, number> = {};
    const stMaxMap: Record<string, number> = {};
    const wtDates: Record<string, string> = {};
    const ptDates: Record<string, string> = {};

    wtKeys.forEach((k, i) => {
      wtMaxMap[k] = [20, 25, 20, 30, 25][i];
      wtDates[k] = [`2026-05-10`, `2026-05-17`, `2026-05-24`, `2026-06-01`, `2026-06-08`][i];
    });
    ptKeys.forEach((k, i) => {
      ptMaxMap[k] = [30, 40, 50][i];
      ptDates[k] = [`2026-05-15`, `2026-05-30`, `2026-06-12`][i];
    });
    stKeys.forEach((k, i) => {
      stMaxMap[k] = [20, 20, 50][i];
    });

    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map((s, sIdx) => {
          const isHigh = sIdx % 3 === 0;
          const isMed = sIdx % 3 === 1;
          
          const sWritten: Record<string, number> = { ...(s.writtenScores || {}) };
          const sPerf: Record<string, number> = { ...(s.performanceScores || {}) };
          const sSummative: Record<string, number> = { ...(s.summativeScores || {}) };
          
          wtKeys.forEach(k => {
            const max = wtMaxMap[k];
            let ratio = 0.75;
            if (isHigh) {
              const progressBonus = (wtKeys.indexOf(k) / wtKeys.length) * 0.15;
              ratio = 0.82 + progressBonus;
            } else if (isMed) {
              ratio = 0.7 + Math.random() * 0.15;
            } else {
              ratio = 0.55 + Math.random() * 0.1;
            }
            sWritten[k] = Math.min(max, Math.round(max * ratio));
          });
          
          ptKeys.forEach(k => {
            const max = ptMaxMap[k];
            let ratio = 0.77;
            if (isHigh) {
              const progressBonus = (ptKeys.indexOf(k) / ptKeys.length) * 0.15;
              ratio = 0.82 + progressBonus;
            } else if (isMed) {
              ratio = 0.72 + Math.random() * 0.12;
            } else {
              ratio = 0.6 + Math.random() * 0.1;
            }
            sPerf[k] = Math.min(max, Math.round(max * ratio));
          });

          stKeys.forEach(k => {
            const max = stMaxMap[k];
            let ratio = 0.75;
            if (isHigh) {
              ratio = 0.85 + Math.random() * 0.1;
            } else if (isMed) {
              ratio = 0.7 + Math.random() * 0.15;
            } else {
              ratio = 0.55 + Math.random() * 0.12;
            }
            sSummative[k] = Math.min(max, Math.round(max * ratio));
          });
          
          return {
            ...s,
            writtenScores: sWritten,
            performanceScores: sPerf,
            summativeScores: sSummative
          };
        });

        return {
          ...c,
          writtenMaxScores: { ...(c.writtenMaxScores || {}), ...wtMaxMap },
          performanceMaxScores: { ...(c.performanceMaxScores || {}), ...ptMaxMap },
          summativeMaxScores: { ...(c.summativeMaxScores || {}), ...stMaxMap },
          writtenDatesGiven: { ...(c.writtenDatesGiven || {}), ...wtDates },
          performanceDatesConducted: { ...(c.performanceDatesConducted || {}), ...ptDates },
          students: updatedStudents
        };
      }
      return c;
    });

    onUpdateClassrooms(updated);
  };

  // Switch between MCQs or Written & Performance Tasks
  const [matrixTab, setMatrixTab] = useState<'mcq' | 'wppt' | 'wppt2' | 'wppt3' | 'trajectory' | 'summary'>('mcq');

  const selectedTerm = useMemo(() => {
    if (matrixTab === 'wppt2') return 'Term 2';
    if (matrixTab === 'wppt3') return 'Term 3';
    if (matrixTab === 'trajectory') return 'Consolidated';
    return 'Term 1';
  }, [matrixTab]);

  const activeKeys = useMemo(() => {
    const prefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
    return {
      wt: ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`),
      pt: ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`),
      st: ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`)
    };
  }, [selectedTerm]);

  const handleUpdateWrittenMaxScore = (wtKey: string, val: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          writtenMaxScores: {
            ...(c.writtenMaxScores || {}),
            [wtKey]: val
          }
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdateWrittenDateGiven = (wtKey: string, dateStr: string) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          writtenDatesGiven: {
            ...(c.writtenDatesGiven || {}),
            [wtKey]: dateStr
          }
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdateWrittenScore = (studentId: string, wtKey: string, score: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            return {
              ...s,
              writtenScores: {
                ...(s.writtenScores || {}),
                [wtKey]: score
              },
              manualOverrides: {
                ...(s.manualOverrides || {}),
                [wtKey]: true
              }
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdatePerformanceMaxScore = (ptKey: string, val: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          performanceMaxScores: {
            ...(c.performanceMaxScores || {}),
            [ptKey]: val
          }
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdatePerformanceDateConducted = (ptKey: string, dateStr: string) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          performanceDatesConducted: {
            ...(c.performanceDatesConducted || {}),
            [ptKey]: dateStr
          }
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdatePerformanceScore = (studentId: string, ptKey: string, score: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            return {
              ...s,
              performanceScores: {
                ...(s.performanceScores || {}),
                [ptKey]: score
              },
              manualOverrides: {
                ...(s.manualOverrides || {}),
                [ptKey]: true
              }
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdateSummativeMaxScore = (stKey: string, val: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          summativeMaxScores: {
            ...(c.summativeMaxScores || {}),
            [stKey]: val
          }
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const handleUpdateSummativeScore = (studentId: string, stKey: string, score: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            return {
              ...s,
              summativeScores: {
                ...(s.summativeScores || {}),
                [stKey]: score
              },
              manualOverrides: {
                ...(s.manualOverrides || {}),
                [stKey]: true
              }
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  const triggerEmergencyQuickSave = () => {
    try {
      safeStorage.setItem("tm_classes", JSON.stringify(classrooms));
      onUpdateClassrooms([...classrooms]);
      const now = new Date().toLocaleTimeString();
      setLastSavedTime(now);
      setEmergencySaveActive(true);
      setTimeout(() => {
        setEmergencySaveActive(false);
      }, 2500);
    } catch (err) {
      console.error("Emergency save error", err);
    }
  };

  const handleExportToExcel = () => {
    if (!selectedClassroom) {
      setErrorMessage("No active classroom section selected to export.");
      return;
    }
    if (filteredStudents.length === 0) {
      setErrorMessage("Roster is empty. Register students first before exporting.");
      return;
    }

    try {
      const rows: any[][] = [];

      // Metadata Header
      rows.push([`${selectedClassroom.name} - ${selectedTerm} Written & Performance Tasks Gradesheet`]);
      rows.push([`School Year: ${selectedClassroom.schoolYear || 'N/A'}`]);
      rows.push([`Term: ${selectedTerm}`]);
      rows.push([`Generated on: ${new Date().toLocaleString()}`]);
      rows.push([]); // Empty spacer row

      // Table Headers
      rows.push([
        "Student Name",
        ...activeKeys.wt.map((_, i) => `Written Work ${i + 1}`),
        "TOTAL WW SUM",
        ...activeKeys.pt.map((_, i) => `Performance Task ${i + 1}`),
        "TOTAL PT SUM",
        "Summative 1",
        "Summative 2",
        "Term Exam",
        "TOTAL SUMMATIVE SUM",
        "GRAND TOTAL score",
        "PERCENTAGE GRADE"
      ]);

      // Max Scores Config
      const wtMaxScores = activeKeys.wt.map(key => selectedClassroom.writtenMaxScores?.[key] ?? 0);
      const ptMaxScores = activeKeys.pt.map(key => selectedClassroom.performanceMaxScores?.[key] ?? 0);
      const stMaxScores = activeKeys.st.map((key, idx) => selectedClassroom.summativeMaxScores?.[key] ?? (idx === 2 ? 50 : 20));
      const totalWtMax = wtMaxScores.reduce((a, b) => a + b, 0);
      const totalPtMax = ptMaxScores.reduce((a, b) => a + b, 0);
      const totalStMax = stMaxScores.reduce((a, b) => a + b, 0);
      const grandMax = totalWtMax + totalPtMax + totalStMax;

      rows.push([
        "Max Score Setting",
        ...wtMaxScores,
        totalWtMax,
        ...ptMaxScores,
        totalPtMax,
        ...stMaxScores,
        totalStMax,
        grandMax,
        "100%"
      ]);

      // Dates given
      const wtDates = activeKeys.wt.map(key => selectedClassroom.writtenDatesGiven?.[key] ?? '');
      const ptDates = activeKeys.pt.map(key => selectedClassroom.performanceDatesConducted?.[key] ?? '');

      rows.push([
        "Date Given/Conducted",
        ...wtDates,
        "",
        ...ptDates,
        "",
        "", "", "", "",
        "",
        ""
      ]);

      // Separator before roster data
      rows.push([]);

      // Roster Data
      filteredStudents.forEach(student => {
        const wtScores = activeKeys.wt.map(key => student.writtenScores?.[key] ?? 0);
        const wtSum = wtScores.reduce((a, b) => a + b, 0);

        const ptScores = activeKeys.pt.map(key => student.performanceScores?.[key] ?? 0);
        const ptSum = ptScores.reduce((a, b) => a + b, 0);

        const stScores = activeKeys.st.map(key => student.summativeScores?.[key] ?? 0);
        const stSum = stScores.reduce((a, b) => a + b, 0);

        const grandSum = wtSum + ptSum + stSum;
        const percent = grandMax > 0 ? (grandSum / grandMax) * 100 : 0;

        rows.push([
          student.name,
          ...wtScores,
          wtSum,
          ...ptScores,
          ptSum,
          ...stScores,
          stSum,
          grandSum,
          `${percent.toFixed(0)}%`
        ]);
      });

      const ws = XLSX.utils.aoa_to_sheet(rows);

      // Auto-adjust column sizing for readability
      ws['!cols'] = [
        { wch: 25 }, // Name
        { wch: 11 }, { wch: 11 }, { wch: 11 }, { wch: 11 }, { wch: 11 }, // WW1-5
        { wch: 14 }, // Total WW Sum
        { wch: 14 }, { wch: 14 }, { wch: 14 }, // PT1-3
        { wch: 14 }, // Total PT Sum
        { wch: 14 }, { wch: 14 }, { wch: 14 }, // ST1, ST2, Term Exam
        { wch: 16 }, // Total ST Sum
        { wch: 15 }, // Grand Total
        { wch: 14 }  // Percentage
      ];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Tasks Gradesheet");

      // Save using localized classroom name sanitized
      const safeClassName = selectedClassroom.name.replace(/[^a-zA-Z0-9]/g, "_");
      const safeTerm = selectedTerm.replace(/ /g, "_");
      XLSX.writeFile(wb, `${safeClassName}_${safeTerm}_WW_PT_Gradesheet.xlsx`);
    } catch (e) {
      console.error("Excel generation error", e);
      setErrorMessage("Error generating Excel file. Please review inputs.");
    }
  };

  const handleKeypadClick = (num: string) => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      if (pinInput.length < 4) {
        setPinInput(prev => prev + num);
      }
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        if (setupPin.length < 4) {
          setSetupPin(prev => prev + num);
        }
      } else {
        if (setupVerifyPin.length < 4) {
          setSetupVerifyPin(prev => prev + num);
        }
      }
    }
  };

  const handleBackspace = () => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      setPinInput(prev => prev.slice(0, -1));
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        setSetupPin(prev => prev.slice(0, -1));
      } else {
        setSetupVerifyPin(prev => prev.slice(0, -1));
      }
    }
  };

  const handleClear = () => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      setPinInput('');
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        setSetupPin('');
      } else {
        setSetupVerifyPin('');
      }
    }
  };

  const handlePinSubmit = () => {
    setPinError('');
    if (pinModalMode === 'authorize') {
      if (pinInput === storedPin) {
        if (pendingAction) {
          pendingAction();
          setPendingAction(null);
        }
        setPinModalOpen(false);
        setPinInput('');
      } else {
        setPinError('Incorrect security PIN. Access denied.');
        setPinInput('');
      }
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        if (setupPin.length < 4) {
          setPinError('PIN code must be exactly 4 digits.');
          return;
        }
        setSetupStep(2);
      } else {
        if (setupVerifyPin.length < 4) {
          setPinError('Please confirm with exactly 4 digits.');
          return;
        }
        if (setupVerifyPin !== setupPin) {
          setPinError('PIN mismatched. Please restart setup.');
          setSetupPin('');
          setSetupVerifyPin('');
          setSetupStep(1);
          return;
        }
        safeStorage.setItem("tm_master_lock_pin", setupPin);
        setStoredPin(setupPin);
        setPinModalOpen(false);
        setSetupPin('');
        setSetupVerifyPin('');
        setSetupStep(1);
      }
    } else if (pinModalMode === 'settings') {
      if (pinInput === storedPin) {
        safeStorage.removeItem("tm_master_lock_pin");
        setStoredPin('');
        setPinModalOpen(false);
        setPinInput('');
      } else {
        setPinError('Incorrect active PIN configuration.');
        setPinInput('');
      }
    }
  };

  const handleToggleLock = () => {
    if (!selectedClassroom || !selectedTest) return;

    const executeToggle = () => {
      const testId = selectedTest.id;
      const currentLockedTests = selectedClassroom.lockedTests || {};
      const updatedLockedTests = {
        ...currentLockedTests,
        [testId]: !currentLockedTests[testId]
      };
      const updatedClassroom = {
        ...selectedClassroom,
        lockedTests: updatedLockedTests
      };
      const updatedClasses = classrooms.map(c => 
        c.id === selectedClassroom.id ? updatedClassroom : c
      );
      onUpdateClassrooms(updatedClasses);
      onSelectClassroom(updatedClassroom);
    };

    if (storedPin) {
      setPinInput('');
      setPinError('');
      setPinModalMode('authorize');
      setPendingAction(() => executeToggle);
      setPinModalOpen(true);
    } else {
      executeToggle();
    }
  };

  // 1. ADD NEW CLASSROOM
  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;

    const newClass: Classroom = {
      id: `class-${Date.now()}`,
      name: newClassName.trim(),
      gradeLevel: newClassGrade,
      levelType: newClassLevelType,
      shsTrack: newClassLevelType === 'SHS' ? newClassShsTrack : undefined,
      shsSubjectType: newClassLevelType === 'SHS' ? newClassShsSubjectType : undefined,
      section: newClassSec.trim() || undefined,
      subject: newClassSubject.trim() || undefined,
      subjectDescription: newClassSubjectDesc.trim() || undefined,
      students: [],
      schoolYear: newClassSchoolYear,
      classDays: [0, 1, 2, 3, 4, 5, 6] // Default to Sun-Sat
    };

    const updated = [...classrooms, newClass];
    onUpdateClassrooms(updated);
    onSelectClassroom(newClass);
    
    // Reset form
    setNewClassName('');
    setNewClassSec('');
    setNewClassSubject('');
    setNewClassSubjectDesc('');
    setShowAddClass(false);
  };

  // 2. DELETE CLASSROOM
  const handleDeleteClass = (id: string, bypassConfirm = false) => {
    if (classrooms.length <= 1) {
      setErrorMessage("You must keep at least one class.");
      return;
    }
    
    if (!bypassConfirm) {
      setClassIdToConfirm(id);
      return;
    }

    const updated = classrooms.filter(c => c.id !== id);
    onUpdateClassrooms(updated);
    if (selectedClassroom?.id === id) {
      onSelectClassroom(updated[0] || null);
    }
    setClassIdToConfirm(null);
  };

  // 3. ADD NEW STUDENT
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !newStudentName.trim()) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const newStudent: Student = {
      id: `S${Date.now()}`,
      name: newStudentName.trim(),
      gender: newStudentGender,
      responses: {}
    };

    // Initialize answer keys with blanks
    selectedTestQuestions.forEach(q => {
      newStudent.responses[q.id] = '';
    });

    const updatedStudents = [...selectedClassroom.students, newStudent];
    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setNewStudentName('');
    setNewStudentGender('Male');
  };

  // NEW: Update Student Gender
  const handleUpdateStudentGender = (studentId: string, gender: 'Male' | 'Female') => {
    if (!selectedClassroom) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(student => {
      if (student.id === studentId) {
        return {
          ...student,
          gender
        };
      }
      return student;
    });

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
  };

  // 4. REMOVE STUDENT
  const handleDeleteStudent = (studentId: string, bypassConfirm = false) => {
    if (!selectedClassroom) return;
    if (isMatrixLocked) {
      setErrorMessage("Deletion disabled: Active gradebook responses matrix is locked.");
      return;
    }
    
    if (!bypassConfirm) {
      setStudentIdToConfirm(studentId);
      return;
    }

    const updatedStudents = selectedClassroom.students.filter(s => s.id !== studentId);
    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };

    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setStudentIdToConfirm(null);
  };

  // 5. UPDATE SPECIFIC STUDENT RESPONSE (INTERACTIVE GRID)
  const handleUpdateResponse = (studentId: string, qId: string, responseValue: string) => {
    if (!selectedClassroom) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Gradebook response matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(student => {
      if (student.id === studentId) {
        return {
          ...student,
          responses: {
            ...student.responses,
            [qId]: responseValue.toUpperCase().trim()
          }
        };
      }
      return student;
    });

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
  };

  const handleQuickSaveResponses = () => {
    if (!selectedClassroom || !quickEditStudent) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Gradebook response matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(student => {
      if (student.id === quickEditStudent.id) {
        return {
          ...student,
          responses: {
            ...student.responses,
            ...quickEditResponses
          }
        };
      }
      return student;
    });

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setQuickEditStudent(null);
  };

  const handleUpdateStudentAvatar = (studentId: string, base64Image: string) => {
    if (!selectedClassroom) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(student => {
      if (student.id === studentId) {
        return {
          ...student,
          avatar: base64Image
        };
      }
      return student;
    });

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
  };

  // 6. EDIT STUDENT NAME
  const startEditingStudent = (s: Student) => {
    if (isMatrixLocked) {
      setErrorMessage("Renaming disabled: Active gradebook responses matrix is locked.");
      return;
    }
    setEditingStudentId(s.id);
    setEditingStudentName(s.name);
  };

  const saveStudentName = (studentId: string) => {
    if (!selectedClassroom || !editingStudentName.trim()) return;
    if (isMatrixLocked) {
      setErrorMessage("Renaming disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(s => 
      s.id === studentId ? { ...s, name: editingStudentName.trim() } : s
    );

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setEditingStudentId(null);
  };

  const handleOMRResult = (answers: Record<string, string>) => {
    if (!selectedClassroom || !omrTargetStudentId) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const updatedStudents = selectedClassroom.students.map(student => {
      if (student.id === omrTargetStudentId) {
        // Sanitize answers: ensure they are uppercase and single char if possible
        const sanitizedAnswers: Record<string, string> = {};
        Object.entries(answers).forEach(([qId, val]) => {
          // Check if qId starts with Q, if not, try to prepend Q if that's what the test uses
          // Or just use the qId as is if the test questions have numeric IDs
          let targetQId = qId;
          const exists = selectedTestQuestions.some(q => q.id === qId);
          if (!exists) {
            if (selectedTestQuestions.some(q => q.id === `Q${qId}`)) targetQId = `Q${qId}`;
            else if (selectedTestQuestions.some(q => q.id === qId.replace('Q', ''))) targetQId = qId.replace('Q', '');
          }

          sanitizedAnswers[targetQId] = val.toUpperCase().trim();
        });

        return {
          ...student,
          responses: {
            ...student.responses,
            ...sanitizedAnswers
          }
        };
      }
      return student;
    });

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setShowOMR(false);
    setOmrTargetStudentId(null);
  };

  // 7. BATCH PASTE RESPONSES (Comma or TAB delimited)
  // Format: Name, A, B, C, D...
  const handleBulkPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClassroom || !bulkPasteInput.trim()) return;
    if (isMatrixLocked) {
      setErrorMessage("Modification disabled: Active gradebook responses matrix is locked.");
      return;
    }

    const lines = bulkPasteInput.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const parsedStudents: Student[] = [];

    lines.forEach((line, idx) => {
      const parts = line.indexOf('\t') !== -1 ? line.split('\t') : line.split(',');
      const rawName = parts[0]?.trim();
      if (!rawName) return;

      const responses: Record<string, string> = {};
      selectedTestQuestions.forEach((q, qIdx) => {
        const val = parts[qIdx + 1]?.trim().toUpperCase() || '';
        responses[q.id] = ['A', 'B', 'C', 'D', ''].includes(val) ? val : '';
      });

      parsedStudents.push({
        id: `S-bulk-${Date.now()}-${idx}`,
        name: rawName,
        responses
      });
    });

    if (parsedStudents.length === 0) {
      setErrorMessage("Could not parse copy-pasted lines. Please ensure first column is student name followed by their responses.");
      return;
    }

    const updatedStudents = [...selectedClassroom.students, ...parsedStudents];
    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    setBulkPasteInput('');
    setShowBulkPaste(false);
  };

  const handleSF1FileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSf1File(file);
    setSf1ParseError(null);
    setSf1ParsedStudents(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const parsed = parseSF1Workbook(workbook);
        if (parsed.length === 0) {
          setSf1ParseError("No valid student rows found in the uploaded SF1 sheet. Please verify headers and student entries.");
        } else {
          setSf1ParsedStudents(parsed);
        }
      } catch (err: any) {
        console.error(err);
        setSf1ParseError(`Failed to parse file: ${err.message || 'Unknown error'}`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleConfirmSF1Import = () => {
    if (!selectedClassroom || !sf1ParsedStudents || sf1ParsedStudents.length === 0) return;

    let updatedStudents: Student[] = [];

    if (sf1ImportAction === 'replace') {
      // Overwrite roster
      updatedStudents = sf1ParsedStudents.map(student => ({
        ...student,
        responses: {}
      }));
    } else {
      // Append / Merge
      const existingStudents = [...selectedClassroom.students];
      const newStudents: Student[] = [];

      sf1ParsedStudents.forEach(imported => {
        // Find matches by LRN (if present) or exact name match
        let matchIdx = -1;
        if (imported.lrn) {
          matchIdx = existingStudents.findIndex(s => s.lrn === imported.lrn);
        }
        if (matchIdx === -1) {
          matchIdx = existingStudents.findIndex(s => s.name.trim().toLowerCase() === imported.name.trim().toLowerCase());
        }

        if (matchIdx !== -1) {
          // Merge profile info into existing student, keeping responses & scores
          existingStudents[matchIdx] = {
            ...existingStudents[matchIdx],
            lrn: imported.lrn || existingStudents[matchIdx].lrn,
            lastName: imported.lastName || existingStudents[matchIdx].lastName,
            firstName: imported.firstName || existingStudents[matchIdx].firstName,
            middleName: imported.middleName || existingStudents[matchIdx].middleName,
            extensionName: imported.extensionName || existingStudents[matchIdx].extensionName,
            gender: imported.gender || existingStudents[matchIdx].gender,
            birthdate: imported.birthdate || existingStudents[matchIdx].birthdate,
            motherTongue: imported.motherTongue || existingStudents[matchIdx].motherTongue,
            ethnicGroup: imported.ethnicGroup || existingStudents[matchIdx].ethnicGroup,
            religion: imported.religion || existingStudents[matchIdx].religion,
            houseAddress: imported.houseAddress || existingStudents[matchIdx].houseAddress,
            barangay: imported.barangay || existingStudents[matchIdx].barangay,
            municipality: imported.municipality || existingStudents[matchIdx].municipality,
            province: imported.province || existingStudents[matchIdx].province,
            fatherName: imported.fatherName || existingStudents[matchIdx].fatherName,
            motherMaidenName: imported.motherMaidenName || existingStudents[matchIdx].motherMaidenName,
            guardianName: imported.guardianName || existingStudents[matchIdx].guardianName,
            guardianRelationship: imported.guardianRelationship || existingStudents[matchIdx].guardianRelationship,
            contactNumber: imported.contactNumber || existingStudents[matchIdx].contactNumber,
            cctBeneficiary: imported.cctBeneficiary !== undefined ? imported.cctBeneficiary : existingStudents[matchIdx].cctBeneficiary,
            cctHouseholdId: imported.cctHouseholdId || existingStudents[matchIdx].cctHouseholdId,
            remarksType: imported.remarksType || existingStudents[matchIdx].remarksType,
            remarksOriginSchool: imported.remarksOriginSchool || existingStudents[matchIdx].remarksOriginSchool,
            remarksDestinationSchool: imported.remarksDestinationSchool || existingStudents[matchIdx].remarksDestinationSchool,
            remarksDate: imported.remarksDate || existingStudents[matchIdx].remarksDate,
            remarksLfaReason: imported.remarksLfaReason || existingStudents[matchIdx].remarksLfaReason
          };
        } else {
          // Add as a new student
          newStudents.push(imported);
        }
      });

      updatedStudents = [...existingStudents, ...newStudents];
    }

    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );

    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
    
    // Clear states
    setSf1File(null);
    setSf1ParsedStudents(null);
    setShowBulkPaste(false);
    setSuccessMessage(`Successfully imported ${sf1ParsedStudents.length} students via SF1 sheet!`);
  };

  // Helpers for Gradebook Responses Matrix Sorting
  const getStudentScore = (student: Student, questions: Question[]) => {
    return questions.filter(q => {
      const currentResponse = student.responses[q.id] || '';
      return currentResponse.toUpperCase().trim() === q.correctResponse.toUpperCase().trim();
    }).length;
  };

  // Graded Test sync hook
  useEffect(() => {
    if (!selectedClassroom || !selectedTest) return;
    if (selectedTest.testCategory !== 'graded') return;
    const stKey = selectedTest.linkedGradesheetColumn;
    if (!stKey) return;

    // Check if max score matches question count
    const targetMax = selectedTestQuestions.length;
    const currentMax = selectedClassroom.summativeMaxScores?.[stKey] ?? 0;

    let needsUpdate = currentMax !== targetMax;

    // Check if each student's score matches their computed test score
    const updatedStudents = selectedClassroom.students.map(s => {
      // If student has manual override for this column, respect it and do not overwrite
      if (s.manualOverrides?.[stKey]) return s;

      const computedScore = getStudentScore(s, selectedTestQuestions);
      const currentScore = s.summativeScores?.[stKey];
      if (currentScore !== computedScore) {
        needsUpdate = true;
        return {
          ...s,
          summativeScores: {
            ...(s.summativeScores || {}),
            [stKey]: computedScore
          }
        };
      }
      return s;
    });

    if (needsUpdate) {
      const updatedClassroom = {
        ...selectedClassroom,
        students: updatedStudents,
        summativeMaxScores: {
          ...(selectedClassroom.summativeMaxScores || {}),
          [stKey]: targetMax
        }
      };
      
      const updatedClasses = classrooms.map(c => 
        c.id === selectedClassroom.id ? updatedClassroom : c
      );
      
      onUpdateClassrooms(updatedClasses);
      onSelectClassroom(updatedClassroom);
    }
  }, [
    selectedClassroom?.id, 
    selectedTest?.id, 
    selectedTestQuestions, 
    selectedClassroom?.students,
    selectedTest?.testCategory,
    selectedTest?.linkedGradesheetColumn,
    classrooms,
    onUpdateClassrooms,
    onSelectClassroom
  ]);

  const extractQuestionNumber = (id: string): number => {
    const match = id.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  };

  const getQuestionCorrectness = (q: Question, students: Student[]) => {
    if (students.length === 0) return 0;
    const correctCount = students.filter(student => {
      const currentResponse = student.responses[q.id] || '';
      return currentResponse.toUpperCase().trim() === q.correctResponse.toUpperCase().trim();
    }).length;
    return correctCount / students.length;
  };

  // Computes sorted students dynamically
  const sortedStudents = React.useMemo(() => {
    if (!selectedClassroom) return [];
    const list = [...selectedClassroom.students];
    if (studentSortField === 'default') {
      return list;
    }
    list.sort((a, b) => {
      if (studentSortField === 'name') {
        const valA = a.name.trim();
        const valB = b.name.trim();
        return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' });
      }
      if (studentSortField === 'gender') {
        const genA = a.gender || 'Male';
        const genB = b.gender || 'Male';
        if (genA !== genB) {
          return genA === 'Male' ? -1 : 1;
        }
        return a.name.trim().localeCompare(b.name.trim(), undefined, { numeric: true, sensitivity: 'base' });
      }
      if (studentSortField === 'score') {
        if (matrixTab.startsWith('wppt')) {
          const wtSumA = activeKeys.wt.reduce((acc, k) => acc + (a.writtenScores?.[k] ?? 0), 0);
          const ptSumA = activeKeys.pt.reduce((acc, k) => acc + (a.performanceScores?.[k] ?? 0), 0);
          const grandA = wtSumA + ptSumA;

          const wtSumB = activeKeys.wt.reduce((acc, k) => acc + (b.writtenScores?.[k] ?? 0), 0);
          const ptSumB = activeKeys.pt.reduce((acc, k) => acc + (b.performanceScores?.[k] ?? 0), 0);
          const grandB = wtSumB + ptSumB;

          return grandA - grandB;
        } else {
          const scoreA = getStudentScore(a, selectedTestQuestions);
          const scoreB = getStudentScore(b, selectedTestQuestions);
          return scoreA - scoreB;
        }
      }
      return 0;
    });
    if (studentSortOrder === 'desc') {
      list.reverse();
    }
    return list;
  }, [selectedClassroom, studentSortField, studentSortOrder, selectedTestQuestions, matrixTab]);

  // Computes sorted question columns dynamically
  const sortedQuestions = React.useMemo(() => {
    const list = [...selectedTestQuestions];
    if (questionSortField === 'default') {
      return list;
    }
    list.sort((a, b) => {
      if (questionSortField === 'id') {
        const numA = extractQuestionNumber(a.id);
        const numB = extractQuestionNumber(b.id);
        if (numA !== numB) return numA - numB;
        return a.id.localeCompare(b.id);
      }
      if (questionSortField === 'correctness') {
        const rateA = selectedClassroom ? getQuestionCorrectness(a, selectedClassroom.students) : 0;
        const rateB = selectedClassroom ? getQuestionCorrectness(b, selectedClassroom.students) : 0;
        return rateA - rateB;
      }
      return 0;
    });
    if (questionSortOrder === 'desc') {
      list.reverse();
    }
    return list;
  }, [selectedTestQuestions, questionSortField, questionSortOrder, selectedClassroom]);

  // Filtered student list
  const filteredStudents = React.useMemo(() => {
    return sortedStudents.filter(s => s.name.toLowerCase().includes(studentSearch.toLowerCase()));
  }, [sortedStudents, studentSearch]);

  // MCQ Encoding statistics
  const MCQEncodingStats = React.useMemo(() => {
    const totalCount = filteredStudents.length;
    if (totalCount === 0 || selectedTestQuestions.length === 0) {
      return { anyEncoded: 0, fullyEncoded: 0, total: totalCount };
    }

    let anyEncoded = 0;
    let fullyEncoded = 0;

    filteredStudents.forEach(student => {
      let nonSpaceCount = 0;
      selectedTestQuestions.forEach(q => {
        const val = student.responses?.[q.id];
        if (val !== undefined && val !== null && val.trim() !== '') {
          nonSpaceCount++;
        }
      });

      if (nonSpaceCount > 0) {
        anyEncoded++;
      }
      if (nonSpaceCount === selectedTestQuestions.length) {
        fullyEncoded++;
      }
    });

    return { anyEncoded, fullyEncoded, total: totalCount };
  }, [filteredStudents, selectedTestQuestions]);

  // Focused student object during active response keying
  const focusedStudent = React.useMemo(() => {
    return selectedClassroom?.students.find(s => s.id === focusedStudentId) || null;
  }, [selectedClassroom, focusedStudentId]);

  const toggleStudentSort = (field: 'name' | 'score' | 'gender') => {
    if (studentSortField === field) {
      setStudentSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setStudentSortField(field);
      setStudentSortOrder(field === 'name' ? 'asc' : (field === 'gender' ? 'asc' : 'desc'));
    }
  };

  return (
    <div className="space-y-5 text-slate-200">
      {errorMessage && (
        <div className="bg-red-950/40 border border-red-500/30 text-red-200 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold animate-fade-in shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.5)]"></div>
            <span>{errorMessage}</span>
          </div>
          <button 
            type="button"
            onClick={() => setErrorMessage(null)} 
            className="text-red-400 hover:text-red-200 font-bold px-2 py-1 rounded-lg hover:bg-red-500/20 transition-all"
          >
            Dismiss
          </button>
        </div>
      )}

      {successMessage && (
        <div className="bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs font-semibold animate-fade-in shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-3">
            <CheckCircle className="text-emerald-400 animate-pulse" size={16} />
            <span>{successMessage}</span>
          </div>
          <button 
            type="button"
            onClick={() => setSuccessMessage(null)} 
            className="text-emerald-400 hover:text-emerald-200 font-bold px-2 py-1 rounded-lg hover:bg-emerald-500/20 transition-all"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* top grid for selectors and creators */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        
        {/* Left Column: Classroom List Finder */}
        <div className="bg-slate-900/40 rounded-2xl border border-white/5 shadow-2xl p-5 space-y-4 backdrop-blur-sm">
          <div className="flex items-center justify-between border-b border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <School className="text-indigo-400" size={20} />
              <h2 className="font-bold text-white font-sans text-sm tracking-tight">Classroom Roster</h2>
            </div>
            
            {isAdmin && (
              <button
                onClick={() => setShowAddClass(!showAddClass)}
                className="text-[11px] font-black px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-2 shadow-lg shadow-indigo-900/20 ring-1 ring-white/10 active:scale-95"
              >
                <Plus size={14} className="text-white" />
                <span>NEW CLASS</span>
              </button>
            )}
          </div>

          {/* Add Classroom Form */}
          {isAdmin && showAddClass && (
            <form onSubmit={handleCreateClass} className="bg-slate-800/80 p-6 rounded-2xl space-y-5 shadow-2xl border border-white/10 animate-in fade-in slide-in-from-top-4 duration-300">
              <div className="text-[11px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <Plus size={14} />
                Configure New Class
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">Class Name</label>
                <input
                  type="text"
                  placeholder="e.g. Science Grade 10 - Sec C"
                  className="w-full text-xs px-4 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all shadow-inner"
                  value={newClassName}
                  onChange={e => setNewClassName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">School Year</label>
                <div className="relative">
                  <select
                    className="w-full text-xs pl-4 pr-10 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl outline-none font-bold text-white focus:ring-2 focus:ring-indigo-500/50 appearance-none shadow-inner cursor-pointer"
                    value={newClassSchoolYear}
                    onChange={e => setNewClassSchoolYear(e.target.value)}
                    id="select-new-class-school-year"
                  >
                    {schoolYears.map(sy => (
                      <option key={sy} value={sy} className="bg-slate-900 text-white">{sy}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">System Type</label>
                  <div className="relative">
                    <select
                      className="w-full text-xs pl-4 pr-10 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white outline-none font-bold focus:ring-2 focus:ring-indigo-500/50 appearance-none shadow-inner cursor-pointer"
                      value={newClassCategory}
                      onChange={e => {
                        const val = e.target.value as 'Kindergarten' | 'Elementary' | 'JHS' | 'SHS' | 'College';
                        setNewClassCategory(val);
                        if (val === 'Kindergarten') {
                          setNewClassLevelType('K-10');
                          setNewClassGrade('Kinder');
                        } else if (val === 'Elementary') {
                          setNewClassLevelType('K-10');
                          setNewClassGrade('1');
                        } else if (val === 'JHS') {
                          setNewClassLevelType('K-10');
                          setNewClassGrade('10');
                        } else if (val === 'SHS') {
                          setNewClassLevelType('SHS');
                          setNewClassGrade('11');
                        } else if (val === 'College') {
                          setNewClassLevelType('K-10');
                          setNewClassGrade('College');
                        }
                      }}
                    >
                      <option value="Kindergarten" className="bg-slate-900 text-white">Kindergarten</option>
                      <option value="Elementary" className="bg-slate-900 text-white">Elementary (Grade 1-6)</option>
                      <option value="JHS" className="bg-slate-900 text-white">Junior High (Grade 7-10)</option>
                      <option value="SHS" className="bg-slate-900 text-white">Senior High (Grade 11-12)</option>
                      <option value="College" className="bg-slate-900 text-white">College & Others</option>
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">Grade Level</label>
                  <div className="relative">
                    <select
                      className="w-full text-xs pl-4 pr-10 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white outline-none focus:ring-2 focus:ring-indigo-500/50 appearance-none shadow-inner font-bold cursor-pointer"
                      value={newClassGrade}
                      onChange={e => {
                        const val = e.target.value;
                        setNewClassGrade(val);
                        if (val === 'Kinder') {
                          setNewClassLevelType('K-10');
                          setNewClassCategory('Kindergarten');
                        } else if (['1', '2', '3', '4', '5', '6'].includes(val)) {
                          setNewClassLevelType('K-10');
                          setNewClassCategory('Elementary');
                        } else if (['7', '8', '9', '10'].includes(val)) {
                          setNewClassLevelType('K-10');
                          setNewClassCategory('JHS');
                        } else if (val === '11' || val === '12') {
                          setNewClassLevelType('SHS');
                          setNewClassCategory('SHS');
                        } else {
                          setNewClassLevelType('K-10');
                          setNewClassCategory('College');
                        }
                      }}
                    >
                      {newClassCategory === 'Kindergarten' && (
                        <option value="Kinder" className="bg-slate-900 text-white">Kindergarten</option>
                      )}
                      {newClassCategory === 'Elementary' && (
                        ["1", "2", "3", "4", "5", "6"].map(g => (
                          <option key={g} value={g} className="bg-slate-900 text-white">Grade {g}</option>
                        ))
                      )}
                      {newClassCategory === 'JHS' && (
                        ["7", "8", "9", "10"].map(g => (
                          <option key={g} value={g} className="bg-slate-900 text-white">Grade {g}</option>
                        ))
                      )}
                      {newClassCategory === 'SHS' && (
                        ["11", "12"].map(g => (
                          <option key={g} value={g} className="bg-slate-900 text-white">Grade {g}</option>
                        ))
                      )}
                      {newClassCategory === 'College' && (
                        <option value="College" className="bg-slate-900 text-white">College</option>
                      )}
                    </select>
                    <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                  </div>
                </div>
              </div>

              {newClassLevelType === 'SHS' && (
                <div className="bg-indigo-500/5 p-4 rounded-2xl border border-indigo-500/20 space-y-4 animate-in fade-in slide-in-from-left-4 duration-300">
                  <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2 mb-1">
                    <School size={12} />
                    SHS Career Track & Framework
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block ml-1">Track</label>
                      <select
                        className="w-full text-xs px-3 py-2 bg-slate-950/50 border border-white/5 rounded-lg text-white outline-none focus:ring-1 focus:ring-indigo-500/50 shadow-inner"
                        value={newClassShsTrack}
                        onChange={e => setNewClassShsTrack(e.target.value as any)}
                      >
                        <option value="Academic" className="bg-slate-900">Academic Track</option>
                        <option value="Tech-Pro" className="bg-slate-900">Tech-Pro Track (Formerly TVL)</option>
                        <option value="Sports" className="bg-slate-900">Sports Track</option>
                        <option value="Arts & Design" className="bg-slate-900">Arts & Design</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block ml-1">Subject Type</label>
                      <select
                        className="w-full text-xs px-3 py-2 bg-slate-950/50 border border-white/5 rounded-lg text-white outline-none focus:ring-1 focus:ring-indigo-500/50 shadow-inner"
                        value={newClassShsSubjectType}
                        onChange={e => setNewClassShsSubjectType(e.target.value as any)}
                      >
                        <option value="Core" className="bg-slate-900">Core Subject</option>
                        <option value="Applied/Specialized" className="bg-slate-900">Applied/Spec</option>
                        <option value="Work Immersion/Research" className="bg-slate-900">Work/Res</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">Section (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Venus"
                  className="w-full text-xs px-4 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all shadow-inner"
                  value={newClassSec}
                  onChange={e => setNewClassSec(e.target.value)}
                />
              </div>

              {newClassGrade === 'Kinder' ? (
                <div className="space-y-2 bg-slate-900/30 p-3 rounded-2xl border border-white/5 animate-in fade-in duration-300">
                  <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block ml-1">
                    Quick Select Domain (Kindergarten)
                  </label>
                  <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {KINDER_SUBJECTS.map(s => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => {
                          setNewClassSubject(s.name);
                          setNewClassSubjectDesc(s.desc);
                        }}
                        title={s.desc}
                        className="px-3 py-2 text-[10px] font-bold bg-slate-950/60 border border-white/5 text-slate-300 rounded-xl hover:bg-indigo-600 hover:text-white hover:border-indigo-500 transition-all active:scale-95 text-left flex flex-col gap-0.5"
                      >
                        <span className="font-semibold text-slate-200">{s.name}</span>
                        <span className="text-[8.5px] text-slate-500 line-clamp-1 font-normal font-sans max-w-xs">{s.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : ['1', '2', '3', '4', '5', '6'].includes(newClassGrade) ? (
                <div className="space-y-2 bg-slate-900/30 p-3 rounded-2xl border border-white/5 animate-in fade-in duration-300">
                  <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block ml-1">
                    Quick Select Subject (Elementary)
                  </label>
                  <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
                    {ELEMENTARY_SUBJECTS.map(s => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => {
                          setNewClassSubject(s.name);
                          setNewClassSubjectDesc(s.desc);
                        }}
                        title={s.desc}
                        className="px-3 py-2 text-[10px] font-bold bg-slate-950/60 border border-white/5 text-slate-300 rounded-xl hover:bg-indigo-600 hover:text-white hover:border-indigo-500 transition-all active:scale-95 text-left flex flex-col gap-0.5"
                      >
                        <span className="font-semibold text-slate-200">{s.name}</span>
                        <span className="text-[8.5px] text-slate-500 line-clamp-1 font-normal font-sans max-w-xs">{s.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : ['7', '8', '9', '10'].includes(newClassGrade) ? (
                <div className="space-y-2 bg-slate-900/30 p-3 rounded-2xl border border-white/5 animate-in fade-in duration-300">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">
                    Quick Select Subject (JHS)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {JHS_SUBJECTS.map(s => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => {
                          setNewClassSubject(s.name);
                          setNewClassSubjectDesc(s.desc);
                        }}
                        className="px-3 py-1.5 text-[10px] font-bold bg-slate-950/50 border border-white/5 text-slate-400 rounded-xl hover:bg-indigo-600 hover:text-white hover:border-indigo-500 transition-all active:scale-95"
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (newClassLevelType === 'SHS' || ['11', '12'].includes(newClassGrade)) ? (
                <div className="space-y-2 bg-slate-900/30 p-3 rounded-2xl border border-white/5 animate-in fade-in duration-300">
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest block ml-1 animate-pulse">
                      Quick Select Subject (SHS - {newClassShsSubjectType})
                    </label>
                    {newClassShsSubjectType === 'Applied/Specialized' && (
                      <span className="text-[8px] bg-indigo-500/10 text-indigo-300 px-2 py-0.5 rounded-full font-mono font-bold uppercase tracking-wider border border-indigo-500/10">
                        {newClassShsTrack}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto pr-1">
                    {SHS_SUBJECTS.filter(s => {
                      if (s.type !== newClassShsSubjectType) return false;
                      if (s.tracks && !s.tracks.includes(newClassShsTrack)) return false;
                      return true;
                    }).map(s => (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => {
                          setNewClassSubject(s.name);
                          setNewClassSubjectDesc(s.desc);
                        }}
                        title={s.desc}
                        className="px-3 py-2 text-[10px] font-bold bg-slate-950/60 border border-white/5 text-slate-300 rounded-xl hover:bg-indigo-600 hover:text-white hover:border-indigo-500 transition-all active:scale-95 text-left flex flex-col gap-0.5"
                      >
                        <span className="font-semibold text-slate-200">{s.name}</span>
                        <span className="text-[8.5px] text-slate-500 line-clamp-1 font-normal font-sans max-w-xs">{s.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">Subject</label>
                  <input
                    type="text"
                    placeholder="e.g. Mathematics"
                    className="w-full text-xs px-4 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all shadow-inner"
                    value={newClassSubject}
                    onChange={e => setNewClassSubject(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block ml-1">Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Advanced Algebra"
                    className="w-full text-xs px-4 py-2.5 bg-slate-950/50 border border-white/5 rounded-xl text-white placeholder-slate-500 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 outline-none transition-all shadow-inner"
                    value={newClassSubjectDesc}
                    onChange={e => setNewClassSubjectDesc(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddClass(false)}
                  className="text-xs font-bold px-5 py-2.5 rounded-xl border border-white/5 text-slate-400 hover:bg-slate-900 hover:text-slate-200 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="text-xs font-black px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-900/20 transition-all active:scale-95"
                >
                  SAVE CLASS
                </button>
              </div>
            </form>
          )}

          {/* Quick List Selector */}
          <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-2 custom-theme-scrollbar">
            {filteredClassroomsByTeacher.map(c => {
              const isActive = selectedClassroom?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => onSelectClassroom(c)}
                  className={`group p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between animate-in fade-in duration-300 ${
                    isActive 
                      ? 'bg-indigo-600 border-indigo-500 shadow-xl shadow-indigo-900/20 ring-1 ring-white/10' 
                      : 'bg-slate-900/30 border-white/5 hover:bg-slate-800/50 hover:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`p-2.5 rounded-xl transition-colors ${isActive ? 'bg-white/20 text-white' : 'bg-slate-950 text-slate-500 group-hover:text-indigo-400'}`}>
                      <Users size={18} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className={`text-xs font-bold tracking-tight ${isActive ? 'text-white' : 'text-slate-200'}`}>{c.name}</h3>
                        {c.schoolYear && (
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-lg border uppercase font-mono tracking-wider ${
                            isActive ? 'bg-white/20 border-white/30 text-white' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                          }`}>
                            {c.schoolYear}
                          </span>
                        )}
                      </div>
                      <div className={`text-[10px] font-medium mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 ${isActive ? 'text-indigo-100' : 'text-slate-500'}`}>
                        <span>Grade {c.gradeLevel}</span>
                        {c.section && <><span className="opacity-30">•</span><span>{c.section}</span></>}
                        {c.subject && <><span className="opacity-30">•</span><span>{c.subject}</span></>}
                        {c.levelType === 'SHS' && (
                          <span className={`font-black uppercase tracking-tighter ${isActive ? 'text-white' : 'text-indigo-400'}`}>
                            [{c.shsTrack}]
                          </span>
                        )}
                        <span className="opacity-30">•</span>
                        <span>{c.students.length} Student{c.students.length !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  </div>
                  
                  {classrooms.length > 1 && (
                    <div className="flex items-center gap-2">
                      {classIdToConfirm === c.id ? (
                        <div className="flex items-center gap-1.5 bg-red-500/20 border border-red-500/30 p-1 rounded-xl animate-in zoom-in-95 duration-200 text-[9px]">
                          <span className="font-black text-red-200 px-1">ERASE?</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClass(c.id, true);
                            }}
                            className="px-2 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white font-black active:scale-90 transition-all"
                          >
                            YES
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setClassIdToConfirm(null);
                            }}
                            className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 font-black active:scale-90 transition-all"
                          >
                            NO
                          </button>
                        </div>
                      ) : (
                        isAdmin && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setClassIdToConfirm(c.id);
                            }}
                            className={`p-2 rounded-xl transition-all active:scale-90 ${
                              isActive 
                                ? 'text-white/40 hover:text-white hover:bg-white/10' 
                                : 'text-slate-600 hover:text-red-400 hover:bg-red-500/10 opacity-0 group-hover:opacity-100'
                            }`}
                            title="Delete Class"
                          >
                            <Trash2 size={15} />
                          </button>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Middle/Right Columns: Student and response setup controls */}
        {selectedClassroom ? (
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-xs p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between pb-3 border-b border-gray-50 gap-3">
              <div className="flex-1">
                {isEditingClassName ? (
                  <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 animate-fade-in max-w-lg mb-2">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider font-mono">Edit Class Details</h3>
                      <button 
                        type="button" 
                        onClick={() => setIsEditingClassName(false)} 
                        className="text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="col-span-2 space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Class/Room Name</label>
                        <input
                          type="text"
                          className="w-full bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          value={editingClassNameVal}
                          onChange={e => setEditingClassNameVal(e.target.value)}
                          placeholder="e.g. Grade 10 - Rizal"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">System Type</label>
                        <select
                          className="w-full bg-white border border-slate-300 outline-none rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                          value={editingClassCategory}
                          onChange={e => {
                            const val = e.target.value as 'Kindergarten' | 'Elementary' | 'JHS' | 'SHS' | 'College';
                            setEditingClassCategory(val);
                            if (val === 'Kindergarten') {
                              setEditingClassLevelType('K-10');
                              setEditingClassGrade('Kinder');
                            } else if (val === 'Elementary') {
                              setEditingClassLevelType('K-10');
                              setEditingClassGrade('1');
                            } else if (val === 'JHS') {
                              setEditingClassLevelType('K-10');
                              setEditingClassGrade('10');
                            } else if (val === 'SHS') {
                              setEditingClassLevelType('SHS');
                              setEditingClassGrade('11');
                            } else if (val === 'College') {
                              setEditingClassLevelType('K-10');
                              setEditingClassGrade('College');
                            }
                          }}
                        >
                          <option value="Kindergarten">Kindergarten</option>
                          <option value="Elementary">Elementary (Grade 1-6)</option>
                          <option value="JHS">Junior High (Grade 7-10)</option>
                          <option value="SHS">Senior High (Grade 11-12)</option>
                          <option value="College">College & Others</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Grade Level</label>
                        <select
                          className="w-full bg-white border border-slate-300 outline-none rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                          value={editingClassGrade}
                          onChange={e => {
                            const val = e.target.value;
                            setEditingClassGrade(val);
                            if (val === 'Kinder') {
                              setEditingClassLevelType('K-10');
                              setEditingClassCategory('Kindergarten');
                            } else if (['1', '2', '3', '4', '5', '6'].includes(val)) {
                              setEditingClassLevelType('K-10');
                              setEditingClassCategory('Elementary');
                            } else if (['7', '8', '9', '10'].includes(val)) {
                              setEditingClassLevelType('K-10');
                              setEditingClassCategory('JHS');
                            } else if (val === '11' || val === '12') {
                              setEditingClassLevelType('SHS');
                              setEditingClassCategory('SHS');
                            } else {
                              setEditingClassLevelType('K-10');
                              setEditingClassCategory('College');
                            }
                          }}
                        >
                          {editingClassCategory === 'Kindergarten' && (
                            <option value="Kinder">Kindergarten</option>
                          )}
                          {editingClassCategory === 'Elementary' && (
                            ["1", "2", "3", "4", "5", "6"].map(g => (
                              <option key={g} value={g}>Grade {g}</option>
                            ))
                          )}
                          {editingClassCategory === 'JHS' && (
                            ["7", "8", "9", "10"].map(g => (
                              <option key={g} value={g}>Grade {g}</option>
                            ))
                          )}
                          {editingClassCategory === 'SHS' && (
                            ["11", "12"].map(g => (
                              <option key={g} value={g}>Grade {g}</option>
                            ))
                          )}
                          {editingClassCategory === 'College' && (
                            <option value="College">College</option>
                          )}
                        </select>
                      </div>

                      {editingClassLevelType === 'SHS' && (
                        <div className="col-span-2 grid grid-cols-2 gap-2 bg-slate-100 p-2 rounded-lg border border-slate-200">
                          <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-500 uppercase tracking-tight">SHS Track</label>
                            <select
                              className="w-full bg-white border border-slate-300 outline-none rounded px-1.5 py-1 text-[11px] font-semibold text-slate-900"
                              value={editingClassShsTrack}
                              onChange={e => setEditingClassShsTrack(e.target.value as any)}
                            >
                              <option value="Academic">Academic Track</option>
                              <option value="Tech-Pro">Tech-Pro Track (Formerly TVL)</option>
                              <option value="Sports">Sports Track</option>
                              <option value="Arts & Design">Arts & Design</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] font-bold text-slate-500 uppercase tracking-tight">Subject Type</label>
                            <select
                              className="w-full bg-white border border-slate-300 outline-none rounded px-1.5 py-1 text-[11px] font-semibold text-slate-900"
                              value={editingClassShsSubjectType}
                              onChange={e => setEditingClassShsSubjectType(e.target.value as any)}
                            >
                              <option value="Core">Core</option>
                              <option value="Applied/Specialized">Applied/Spec</option>
                              <option value="Work Immersion/Research">Work Immersion</option>
                            </select>
                          </div>
                        </div>
                      )}

                      {/* Edit Quick Select Subject */}
                      <div className="col-span-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                        <label className="text-[9.5px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                          {editingClassGrade === 'Kinder' ? 'Quick Select Domain (Kindergarten)' :
                           ['1', '2', '3', '4', '5', '6'].includes(editingClassGrade) ? 'Quick Select Subject (Elementary)' :
                           ['7', '8', '9', '10'].includes(editingClassGrade) ? 'Quick Select Subject (JHS)' :
                           editingClassLevelType === 'SHS' ? `Quick Select Subject (SHS - ${editingClassShsSubjectType})` :
                           'Quick Select Subject'
                          }
                        </label>
                        <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                          {editingClassGrade === 'Kinder' ? (
                            KINDER_SUBJECTS.map(s => (
                              <button
                                key={s.name}
                                type="button"
                                onClick={() => setEditingClassSubject(s.name)}
                                title={s.desc}
                                className="px-2 py-0.5 text-[9px] font-semibold bg-white border border-slate-300 text-slate-600 rounded-md hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer whitespace-nowrap text-left"
                              >
                                {s.name}
                              </button>
                            ))
                          ) : ['1', '2', '3', '4', '5', '6'].includes(editingClassGrade) ? (
                            ELEMENTARY_SUBJECTS.map(s => (
                              <button
                                key={s.name}
                                type="button"
                                onClick={() => setEditingClassSubject(s.name)}
                                title={s.desc}
                                className="px-2 py-0.5 text-[9px] font-semibold bg-white border border-slate-300 text-slate-600 rounded-md hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer whitespace-nowrap text-left"
                              >
                                {s.name}
                              </button>
                            ))
                          ) : ['7', '8', '9', '10'].includes(editingClassGrade) ? (
                            JHS_SUBJECTS.map(s => (
                              <button
                                key={s.name}
                                type="button"
                                onClick={() => setEditingClassSubject(s.name)}
                                className="px-2 py-0.5 text-[9px] font-semibold bg-white border border-slate-300 text-slate-600 rounded-md hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer whitespace-nowrap"
                              >
                                {s.name}
                              </button>
                            ))
                          ) : (
                            SHS_SUBJECTS.filter(s => {
                              if (s.type !== editingClassShsSubjectType) return false;
                              if (s.tracks && !s.tracks.includes(editingClassShsTrack)) return false;
                              return true;
                            }).map(s => (
                              <button
                                key={s.name}
                                type="button"
                                onClick={() => setEditingClassSubject(s.name)}
                                title={s.desc}
                                className="px-2 py-0.5 text-[9px] font-semibold bg-white border border-slate-300 text-slate-600 rounded-md hover:bg-indigo-600 hover:text-white hover:border-indigo-600 transition-all cursor-pointer whitespace-nowrap text-left"
                              >
                                {s.name}
                              </button>
                            ))
                          )}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Section</label>
                        <input
                          type="text"
                          className="w-full bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          value={editingClassSection}
                          onChange={e => setEditingClassSection(e.target.value)}
                          placeholder="e.g. Rizal"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Subject</label>
                        <input
                          type="text"
                          className="w-full bg-white border border-slate-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                          value={editingClassSubject}
                          onChange={e => setEditingClassSubject(e.target.value)}
                          placeholder="e.g. Science"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">School Year</label>
                        <select
                          className="w-full bg-white border border-slate-300 outline-none rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-900 cursor-pointer"
                          value={editingClassSchoolYear}
                          onChange={e => setEditingClassSchoolYear(e.target.value)}
                        >
                          {schoolYears.map(sy => (
                            <option key={sy} value={sy}>{sy}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setIsEditingClassName(false)}
                        className="px-3 py-1 rounded-lg text-xs font-bold border border-slate-200 text-slate-500 hover:bg-slate-100 transition-all cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleUpdateClassDetails}
                        className="px-3 py-1 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-all cursor-pointer shadow-sm"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2 className="font-semibold text-gray-950 flex items-center gap-2 flex-wrap">
                      <span className="bg-indigo-100 text-indigo-700 text-xs px-2.5 py-1 rounded-md font-mono font-bold">
                        Class: {selectedClassroom.name}
                      </span>
                      <button
                        type="button"
                        onClick={startEditingClass}
                        className="p-1 hover:bg-slate-100 text-indigo-650 hover:text-indigo-800 rounded-md transition-all cursor-pointer border border-slate-100"
                        title="Edit Class Details"
                      >
                        <Edit2 size={12} />
                      </button>
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">
                      Add student records and edit student test inputs directly inside the spreadsheet grid
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {isAdmin && (
                  <button
                    type="button"
                    disabled={isMatrixLocked}
                    onClick={() => setShowBulkPaste(!showBulkPaste)}
                    className={`text-xs px-2.5 py-1.5 rounded-lg border flex items-center gap-1 font-medium transition-colors ${
                      isMatrixLocked
                        ? 'border-slate-150 bg-slate-50 text-slate-400 cursor-not-allowed opacity-65'
                        : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                    }`}
                    title={isMatrixLocked ? "Unlock active gradebook response matrix to parse student records" : "Bulk Importation"}
                  >
                    <FileSpreadsheet size={14} />
                    <span>Bulk Importation</span>
                  </button>
                )}
              </div>
            </div>

            {isMatrixLocked && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-xs">
                <Lock size={15} className="text-amber-600 shrink-0" />
                <span>Active gradebook responses matrix is currently <strong>LOCKED</strong>. Additions, edits, and student deletions are disabled for this session. Use the lock controls below to unlock if editing is required.</span>
              </div>
            )}

            {/* Bulk Importation zone */}
            {isAdmin && showBulkPaste && !isMatrixLocked && (
              <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 space-y-4">
                {/* Tab buttons */}
                <div className="flex border-b border-gray-200">
                  <button
                    type="button"
                    onClick={() => { setBulkImportMode('paste'); setSf1ParsedStudents(null); setSf1File(null); }}
                    className={`pb-2 px-4 text-xs font-bold transition-all ${
                      bulkImportMode === 'paste'
                        ? 'border-b-2 border-indigo-600 text-indigo-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Keyboard size={14} />
                      <span>Copy-Paste MCQ Answers</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setBulkImportMode('sf1'); }}
                    className={`pb-2 px-4 text-xs font-bold transition-all ${
                      bulkImportMode === 'sf1'
                        ? 'border-b-2 border-indigo-600 text-indigo-600'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <FileSpreadsheet size={14} />
                      <span>SF1 School Register Import</span>
                    </div>
                  </button>
                </div>

                {bulkImportMode === 'paste' ? (
                  <form onSubmit={handleBulkPaste} className="space-y-3">
                    <div className="flex justify-between items-center">
                      <div className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <Keyboard size={14} className="text-indigo-600" />
                        <span>Copy-paste responses from Excel or Sheets</span>
                      </div>
                      <a 
                        href="#" 
                        onClick={(e) => { e.preventDefault(); alert("Format:\n[Student Name][Tab/Comma][Resp 1][Tab/Comma][Resp 2]\n\nExample:\nMaria Clara,A,B,C,D,A\nFelipe Santos,A,C,C,B,B"); }}
                        className="text-[10px] text-indigo-650 hover:underline font-semibold"
                      >
                        View Format Helper
                      </a>
                    </div>
                    <p className="text-[11px] text-gray-500 leading-relaxed">
                      Paste rows directly here. The active test currently has <strong>{selectedTestQuestions.length} questions</strong>.
                      The first column is the student's name, followed by their answer keys (e.g. A, B, C, D) for each question.
                    </p>
                    <textarea
                      className="w-full h-24 text-xs p-3 font-mono bg-white border border-gray-200 rounded-lg text-slate-800 outline-hidden placeholder-slate-400"
                      placeholder="e.g.&#10;Alice Smith,A,C,C,B,A,B,C,D,D,D&#10;John Anderson,B,C,B,B,A,C,C,A,D,A"
                      value={bulkPasteInput}
                      onChange={e => setBulkPasteInput(e.target.value)}
                      required
                    />
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => setShowBulkPaste(false)}
                        className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                      >
                        Parse and Insert
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="text-xs font-bold text-slate-700 flex items-center gap-1">
                        <FileSpreadsheet size={14} className="text-emerald-600" />
                        <span>Upload SF1 School Register Spreadsheet</span>
                      </div>
                      <p className="text-[11px] text-gray-500 leading-relaxed">
                        Upload your official DepEd SF1 Excel sheet (.xlsx, .xls) or a CSV file. The importer will automatically scan columns for LRN, Student Name (or Last, First, Middle names), Sex, Birthdate, Mother Tongue, Religion, Address, Parent/Guardian information, and Remarks to populate their detailed profiles.
                      </p>
                    </div>

                    <div className="bg-white rounded-lg border border-dashed border-gray-300 p-6 flex flex-col items-center justify-center gap-3 transition-colors hover:bg-gray-50 relative">
                      <input
                        type="file"
                        accept=".xlsx,.xls,.csv"
                        onChange={handleSF1FileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                        id="sf1-file-input"
                      />
                      <FileSpreadsheet className="text-slate-400" size={32} />
                      <div className="text-center">
                        <span className="text-xs font-semibold text-indigo-600 block">
                          {sf1File ? sf1File.name : "Click to select or drag & drop SF1 file"}
                        </span>
                        <span className="text-[10px] text-gray-400 block mt-0.5">
                          Supports standard Excel (.xlsx, .xls) or CSV files
                        </span>
                      </div>
                    </div>

                    {sf1ParseError && (
                      <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs font-semibold">
                        {sf1ParseError}
                      </div>
                    )}

                    {sf1ParsedStudents && sf1ParsedStudents.length > 0 && (
                      <div className="bg-white rounded-xl border border-gray-150 p-4 space-y-4 animate-fade-in shadow-xs">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                          <span className="text-xs font-bold text-gray-850 flex items-center gap-1">
                            <span className="bg-emerald-100 text-emerald-800 rounded-md px-1.5 py-0.5 text-[10px] font-mono">
                              Parsed Successfully
                            </span>
                            <span>{sf1ParsedStudents.length} Students Detected</span>
                          </span>
                        </div>

                        {/* Roster preview */}
                        <div className="max-h-36 overflow-y-auto border border-white/5 rounded-xl divide-y divide-white/5 text-[11px] bg-slate-900/40 custom-theme-scrollbar">
                          {sf1ParsedStudents.slice(0, 5).map((student, idx) => (
                            <div key={idx} className="p-2.5 flex items-center justify-between gap-4">
                              <div className="font-bold text-white truncate">
                                {idx + 1}. {student.name}
                              </div>
                              <div className="flex items-center gap-2 text-slate-500 shrink-0">
                                <span>{student.gender}</span>
                                {student.lrn && (
                                  <span className="font-mono bg-white/5 text-slate-400 px-1.5 rounded text-[10px] border border-white/5">
                                    LRN: {student.lrn}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                          {sf1ParsedStudents.length > 5 && (
                            <div className="p-2 text-center text-gray-400 font-medium italic text-[10px]">
                              + {sf1ParsedStudents.length - 5} more students...
                            </div>
                          )}
                        </div>

                        {/* Import strategy selector */}
                        <div className="space-y-2">
                          <span className="text-xs font-bold text-gray-700 block">Import Method:</span>
                          <div className="grid grid-cols-2 gap-3">
                            <label className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                              sf1ImportAction === 'append'
                                ? 'border-indigo-600 bg-indigo-50/20'
                                : 'border-gray-200 hover:bg-slate-50'
                            }`}>
                              <input
                                type="radio"
                                name="sf1ImportAction"
                                checked={sf1ImportAction === 'append'}
                                onChange={() => setSf1ImportAction('append')}
                                className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                              />
                              <div>
                                <span className="text-xs font-bold text-gray-850 block">Merge & Update (Recommended)</span>
                                <span className="text-[10px] text-gray-400 block mt-0.5">
                                  Appends new students and merges background profile info (LRN, birthdate, etc.) into existing students without erasing their current responses or scores.
                                </span>
                              </div>
                            </label>

                            <label className={`flex items-start gap-2.5 p-3 rounded-lg border cursor-pointer transition-all ${
                              sf1ImportAction === 'replace'
                                ? 'border-red-600 bg-red-50/10'
                                : 'border-gray-200 hover:bg-slate-50'
                            }`}>
                              <input
                                type="radio"
                                name="sf1ImportAction"
                                checked={sf1ImportAction === 'replace'}
                                onChange={() => setSf1ImportAction('replace')}
                                className="mt-0.5 text-red-600 focus:ring-red-500"
                              />
                              <div>
                                <span className="text-xs font-bold text-gray-850 block">Overwrite Roster</span>
                                <span className="text-[10px] text-gray-400 block mt-0.5">
                                  Replaces the entire student list with the imported SF1 records. Warning: This clears all existing responses and scores!
                                </span>
                              </div>
                            </label>
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex justify-end gap-2 border-t border-gray-100 pt-3">
                          <button
                            type="button"
                            onClick={() => { setSf1File(null); setSf1ParsedStudents(null); }}
                            className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmSF1Import}
                            className="text-xs px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs"
                          >
                            Confirm SF1 Importation
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {isAdmin && (
              <div className="flex flex-col gap-4">
                {/* Inline Add Student Form */}
                <form onSubmit={handleAddStudent} className="flex gap-2 items-center bg-surface-theme/50 p-3 rounded-2xl border border-white/5 shadow-sm">
                  <input
                    type="text"
                    disabled={isMatrixLocked}
                    placeholder={isMatrixLocked ? "Unlock active gradebook responses matrix to add students..." : "Enter Student Full Name..."}
                    className="flex-1 text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg text-slate-800 placeholder-slate-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-hidden disabled:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-75"
                    value={newStudentName}
                    onChange={e => setNewStudentName(e.target.value)}
                    required
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-gray-500 font-medium font-sans">Sex:</span>
                    <select
                      disabled={isMatrixLocked}
                      value={newStudentGender}
                      onChange={e => setNewStudentGender(e.target.value as 'Male' | 'Female')}
                      className="text-xs px-2.5 py-2 bg-white border border-gray-200 rounded-lg text-slate-800 font-bold outline-hidden cursor-pointer"
                    >
                      <option value="Male">Male ♂</option>
                      <option value="Female">Female ♀</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={isMatrixLocked}
                    className={`text-xs font-semibold px-4 py-2 rounded-lg text-white shadow-xs flex items-center gap-1.5 transition-colors ${
                      isMatrixLocked
                        ? 'bg-slate-300 opacity-60 cursor-not-allowed'
                        : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    <Plus size={14} />
                    <span>Add Student</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="lg:col-span-2 py-12 text-center text-gray-400 bg-white border border-gray-100 rounded-xl">
            Select or create a classroom to edit student responses
          </div>
        )}
      </div>

      {/* Roster Spreadsheet Grid */}
      {selectedClassroom && (
        <div className="bg-surface-theme rounded-xl overflow-hidden shadow-xl">
          <div className="p-3.5 bg-header-theme flex flex-col gap-3">
            {/* Row 1: Header Title and Search Roster Box */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-gray-900 tracking-tight font-sans">Active Gradebook Responses Matrix ({selectedClassroom.students.length} students)</h3>
                <p className="text-[10px] text-gray-400 leading-normal">Values auto-save immediately. Use Tab or Arrow keys to change cells.</p>
                
                {lastSavedTime && (
                  <div className="flex items-center gap-1.5 text-[9.5px] font-bold badge-success-theme rounded-lg px-2.5 py-1 w-fit shadow-sm animate-fade-in mt-1">
                    <CheckCircle size={11} className="animate-pulse" />
                    <span>Manual Backup Saved: {lastSavedTime}</span>
                  </div>
                )}
                
                {/* Lock Warning Badge / Indicator */}
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-lg shadow-sm ${
                    isMatrixLocked ? 'badge-warning-theme' : 'badge-success-theme'
                  }`}>
                    {isMatrixLocked ? <Lock size={10} /> : <Unlock size={10} />}
                    <span>{isMatrixLocked ? 'Locked Matrix' : 'Unlocked Matrix'}</span>
                  </span>
                </div>
              </div>

              {/* Search Box on the Right */}
              <div className="w-full lg:w-56 shrink-0">
                <input
                  type="text"
                  placeholder="Search roster/student..."
                  className="w-full text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-3xs animate-fade-in"
                  value={studentSearch}
                  onChange={e => setStudentSearch(e.target.value)}
                />
              </div>
            </div>

            {/* Row 2: Facility Actions Utility Panel */}
            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-gray-100">
              {/* Lock/Unlock Toggle Button */}
              {selectedTest && (
                <button
                  type="button"
                  id="btn-toggle-matrix-lock"
                  onClick={handleToggleLock}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer ${
                    isMatrixLocked
                      ? 'bg-amber-600 hover:bg-amber-700 text-white'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border border-gray-200'
                  }`}
                  title={isMatrixLocked ? "Unlock gradebook responses matrix" : "Lock gradebook responses matrix"}
                >
                  {isMatrixLocked ? <Unlock size={13} /> : <Lock size={13} />}
                  <span>{isMatrixLocked ? 'Unlock Matrix' : 'Lock Matrix'}</span>
                </button>
              )}

              {/* Emergency Quick Save Button */}
              {selectedClassroom && (
                <button
                  type="button"
                  id="btn-emergency-quick-save"
                  onClick={triggerEmergencyQuickSave}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer ${
                    emergencySaveActive
                      ? 'bg-emerald-600 text-white animate-pulse'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                  title="Manually force an instant backup and save of active gradebook responses to browser storage"
                >
                  {emergencySaveActive ? (
                    <>
                      <CheckCircle size={13} className="text-white animate-bounce" />
                      <span>Saved Securely!</span>
                    </>
                  ) : (
                    <>
                      <Save size={13} className="text-white" />
                      <span>QUICK SAVE</span>
                    </>
                  )}
                </button>
              )}

              {/* PIN Lock Settings Toggle */}
              {selectedTest && (
                <button
                  type="button"
                  id="btn-class-pin-lock-settings"
                  onClick={() => {
                    setPinError('');
                    setPinInput('');
                    setSetupPin('');
                    setSetupVerifyPin('');
                    setSetupStep(1);
                    setPinModalMode(storedPin ? 'settings' : 'setup');
                    setPinModalOpen(true);
                  }}
                  className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                    storedPin
                      ? 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                  }`}
                  title={storedPin ? "Configure or Disable security PIN" : "Protect gradebook response lock keys with a security PIN code"}
                >
                  <Shield size={12} className={storedPin ? 'text-indigo-600' : 'text-slate-400'} />
                  <span>{storedPin ? 'PIN LOCK ACTIVE' : 'SET PIN LOCK'}</span>
                </button>
              )}
            </div>

            {/* Row 2.5: Matrix Mode Switcher */}
            <div className="flex flex-col gap-2 pt-3 border-t border-gray-100">
              <div className="flex flex-col sm:flex-row items-baseline sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl overflow-x-auto max-w-full no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setMatrixTab('mcq')}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                      matrixTab === 'mcq'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50/50'
                    }`}
                  >
                    <Keyboard size={13} />
                    <span>MCQ Item-Analysis</span>
                  </button>
                  
                  
                  
                  
                </div>
                
                {matrixTab !== 'mcq' && (
                  <button
                    type="button"
                    id="btn-export-wppt-excel"
                    onClick={handleExportToExcel}
                    className="px-3.5 py-1.5 text-xs font-extrabold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs hover:scale-[1.02] flex items-center gap-1.5 cursor-pointer transition-all shrink-0 self-end sm:self-auto"
                    title="Export Written & Performance Tasks Gradesheet to Excel (.xlsx)"
                  >
                    <Download size={13} />
                    <span>Export to Excel</span>
                  </button>
                )}
              </div>
              
              <div className="text-[10px] text-slate-400 font-medium px-1">
                {matrixTab === 'mcq' ? (
                  "Input option keys (A, B, C...) for multiple-choice diagnostic item analysis. Live calculations updated instanstly."
                ) : matrixTab === 'trajectory' ? (
                  "Visual analysis of chronological learning progress and performance trends across all academic terms."
                ) : (
                  "Record numerical task scores with given dates. Sums & scores recalculate live."
                )}
              </div>
            </div>

            {/* Row 3: Active Roster Sorter Group (Premium Sorting Keys) */}
            <div className="flex flex-wrap items-center gap-3 p-3 bg-indigo-50/20 border border-indigo-100/30 rounded-xl text-[11px] font-semibold text-slate-600">
              <div className="flex items-center gap-1.5 text-slate-500 uppercase tracking-wider text-[9px] font-extrabold mr-1 shrink-0">
                <ArrowUpDown size={12} className="text-slate-400" />
                <span>Active Roster Sorting Keys:</span>
              </div>

              {/* Photo Size Controller */}
              <div className="flex items-center gap-2 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-3xs shrink-0">
                <span className="text-[10px] text-gray-500 font-medium font-sans">Photo Size:</span>
                <button
                  type="button"
                  onClick={decreaseThumbnailSize}
                  disabled={thumbnailSize === 24}
                  className={`p-0.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-center cursor-pointer ${thumbnailSize === 24 ? 'text-gray-300 cursor-not-allowed' : 'text-slate-600 font-bold'}`}
                  title="Decrease photo thumbnail size"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                </button>
                <span className="text-[10px] font-bold text-indigo-950 min-w-[26px] text-center font-mono">{thumbnailSize}px</span>
                <button
                  type="button"
                  onClick={increaseThumbnailSize}
                  disabled={thumbnailSize === 40}
                  className={`p-0.5 rounded-md hover:bg-slate-100 transition-colors flex items-center justify-center cursor-pointer ${thumbnailSize === 40 ? 'text-gray-300 cursor-not-allowed' : 'text-slate-600 font-bold'}`}
                  title="Increase photo thumbnail size"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
                </button>
              </div>
              
              {/* Display Rows Viewport Limits Selector */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-3xs shrink-0">
                <span className="text-[10px] text-gray-400 font-bold font-sans uppercase tracking-wider">Display Rows:</span>
                <select
                  className="bg-transparent border-none outline-none font-black text-slate-800 cursor-pointer pr-1 text-[11px] focus:ring-0"
                  value={maxRosterDisplayRows}
                  onChange={(e) => setMaxRosterDisplayRows(e.target.value as 'all' | '5')}
                >
                  <option value="5">Compact (5 Students)</option>
                  <option value="all">Full List (Show All)</option>
                </select>
              </div>
              
              {/* Student Sorting Selectors */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-3xs shrink-0">
                <span className="text-[10px] text-gray-500 font-medium font-sans">Students:</span>
                <select
                  className="bg-transparent border-none outline-none font-bold text-slate-700 cursor-pointer pr-1 text-[11px] focus:ring-0"
                  value={`${studentSortField}-${studentSortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split('-');
                    setStudentSortField(field as 'default' | 'name' | 'score' | 'gender');
                    setStudentSortOrder(order as 'asc' | 'desc');
                  }}
                >
                  <option value="default-asc">Creation Order (Default)</option>
                  <option value="name-asc">Name: A to Z</option>
                  <option value="name-desc">Name: Z to A</option>
                  <option value="gender-asc">Sex: Male first then Female</option>
                  <option value="gender-desc">Sex: Female first then Male</option>
                  <option value="score-desc">Score: Highest to Lowest</option>
                  <option value="score-asc">Score: Lowest to Highest</option>
                </select>
              </div>

              {/* Question sorting selectors */}
              <div className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-lg border border-gray-200 shadow-3xs shrink-0">
                <span className="text-[10px] text-gray-500 font-medium font-sans">Questions:</span>
                <select
                  className="bg-transparent border-none outline-none font-bold text-slate-700 cursor-pointer pr-1 text-[11px] focus:ring-0"
                  value={`${questionSortField}-${questionSortOrder}`}
                  onChange={(e) => {
                    const [field, order] = e.target.value.split('-');
                    setQuestionSortField(field as 'default' | 'id' | 'correctness');
                    setQuestionSortOrder(order as 'asc' | 'desc');
                  }}
                >
                  <option value="default-asc">Sequential Order (Default)</option>
                  <option value="id-asc">Question ID: Low to High</option>
                  <option value="id-desc">Question ID: High to Low</option>
                  <option value="correctness-desc">Pass Rate: Easiest First</option>
                  <option value="correctness-asc">Failure Rate: Hardest First</option>
                </select>
              </div>

              {/* Clear All Sort keys button */}
              {(studentSortField !== 'default' || questionSortField !== 'default') && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentSortField('default');
                    setStudentSortOrder('asc');
                    setQuestionSortField('default');
                    setQuestionSortOrder('asc');
                  }}
                  className="ml-auto text-rose-600 hover:text-rose-700 font-extrabold hover:bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200 text-[10px] cursor-pointer transition-colors shrink-0"
                >
                  Reset Sorting
                </button>
              )}
            </div>
          </div>

          {matrixTab === 'mcq' && (
            <div className="flex flex-col lg:flex-row gap-3 items-stretch w-full mb-1" id="mcq-encoding-stats-section">
              {/* Left Column: Progress Overview */}
              <div 
                className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-surface-theme border border-white/5 rounded-2xl shadow-lg" 
                id="mcq-encoding-stats-above-matrix"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-1.5 h-3 bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]"></div>
                  <span className="text-[11px] font-black uppercase text-white tracking-widest font-sans">
                    Roster Encoding Progress Overview
                  </span>
                  <span className="text-[10px] text-slate-500 font-bold hidden sm:inline tracking-tight">
                    | Live tracking indicator of student diagnostics
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {/* Any response encoded */}
                  <div 
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl badge-warning-theme text-[11px] font-black shadow-sm hover:brightness-110 transition-all cursor-default"
                    title="Students with at least one MCQ answer encoded"
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.5)]"></span>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-tighter">Partial/Any:</span>
                    <span className="text-white font-black font-mono">{MCQEncodingStats.anyEncoded} / {MCQEncodingStats.total}</span>
                    <span className="text-[10px] text-amber-500 font-black font-mono bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                      {MCQEncodingStats.total > 0 ? ((MCQEncodingStats.anyEncoded / MCQEncodingStats.total) * 100).toFixed(0) : 0}%
                    </span>
                  </div>

                  {/* Fully completed responses encoded */}
                  <div 
                    className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl badge-success-theme text-[11px] font-black shadow-sm hover:brightness-110 transition-all cursor-default"
                    title="Students with all MCQ answers fully encoded"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                    <span className="text-slate-400 font-bold text-[10px] uppercase tracking-tighter">100% Completed:</span>
                    <span className="text-white font-black font-mono">{MCQEncodingStats.fullyEncoded} / {MCQEncodingStats.total}</span>
                    <span className="text-[10px] text-emerald-500 font-black font-mono bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                      {MCQEncodingStats.total > 0 ? ((MCQEncodingStats.fullyEncoded / MCQEncodingStats.total) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Column: Active Focused Student Card (Focus Mode) */}
              {focusedStudent && (
                <div 
                  className="flex items-center gap-3 p-2.5 bg-indigo-950 border border-indigo-900 rounded-xl text-white shadow-3xs shrink-0 w-full lg:w-auto lg:min-w-[290px] lg:max-w-[450px] hover:bg-indigo-900/95 transition-all duration-250 animate-fade-in" 
                  id="focused-student-card-above-matrix"
                >
                  {/* Photo exact 1 inch x 1 inch = 96px x 96px */}
                  <div 
                    onClick={() => !isMatrixLocked && setActivePhotoStudent(focusedStudent)}
                    title={isMatrixLocked ? "Matrix locked" : "Click to take photo with webcam or upload file"}
                    className={`relative shrink-0 rounded-lg overflow-hidden border border-white/20 shadow-3xs bg-slate-800 ${isMatrixLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer group/focusavatar'}`}
                    style={{ width: '96px', height: '96px' }}
                  >
                    {focusedStudent.avatar ? (
                      <img 
                        src={focusedStudent.avatar} 
                        alt={focusedStudent.name} 
                        className="w-full h-full object-cover" 
                      />
                    ) : (
                      <div className={`w-full h-full flex items-center justify-center text-2xl font-black tracking-tight ${getAvatarGradient(focusedStudent.id)}`}>
                        {getInitials(focusedStudent.name)}
                      </div>
                    )}
                    {/* Active blinking badge inside the picture corner */}
                    <span className="absolute bottom-1 right-1 flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                    </span>
                    {!isMatrixLocked && (
                      <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center opacity-0 group-hover/focusavatar:opacity-100 transition-opacity z-10">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest block mb-0.5 animate-pulse">FOCUS ROW</span>
                    <h4 className="text-xs font-black text-slate-100 flex items-center gap-1.5 min-w-0" title={focusedStudent.name}>
                      <span className="whitespace-normal break-words leading-tight">{focusedStudent.name}</span>
                      <span className={`shrink-0 text-[8px] font-black px-1.5 py-0.5 rounded ${focusedStudent.gender === 'Female' ? 'bg-pink-500/20 text-pink-300' : 'bg-sky-500/20 text-sky-300'}`}>
                        {focusedStudent.gender === 'Female' ? '♀ Female' : '♂ Male'}
                      </span>
                    </h4>
                    <p className="text-[10px] text-slate-350 font-semibold mt-1">
                      {(() => {
                        const keys = Object.keys(focusedStudent.responses || {});
                        const filled = keys.filter(k => (focusedStudent.responses?.[k] || '').trim() !== '').length;
                        return `Encoded: ${filled} / ${selectedTestQuestions.length}`;
                      })()}
                    </p>
                    <div className="mt-1.5 w-full bg-slate-800 rounded-full h-1 overflow-hidden">
                      {(() => {
                        const keys = Object.keys(focusedStudent.responses || {});
                        const total = selectedTestQuestions.length;
                        if (total === 0) return null;
                        const filled = keys.filter(k => (focusedStudent.responses?.[k] || '').trim() !== '').length;
                        const pct = Math.min(100, Math.round((filled / total) * 100));
                        return <div className="bg-emerald-500 h-1 rounded-full transition-all duration-300" style={{ width: `${pct}%` }}></div>;
                      })()}
                    </div>
                    
                    <div className="mt-3 flex gap-2">
                       <button
                        onClick={() => {
                          setOmrTargetStudentId(focusedStudent.id);
                          setShowOMR(true);
                        }}
                        disabled={isMatrixLocked}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all shadow-sm text-[10px] font-bold ${
                          isMatrixLocked
                            ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        <Scan size={12} />
                        Scan Answer Sheet
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

        {matrixTab !== 'trajectory' && (
          <div 
            style={{ maxHeight: maxRosterDisplayRows === '5' ? '300px' : '580px' }}
            className="overflow-auto border border-gray-200/85 rounded-xl shadow-xs relative custom-gradebook-scrollbar"
          >
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                {matrixTab === 'mcq' ? (
                  <tr className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-gray-100">
                    <th 
                      onClick={() => toggleStudentSort('name')}
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                      className="py-2 px-3 border-r border-gray-100 cursor-pointer select-none hover:bg-slate-100 transition-colors sticky left-0 top-0 z-30 bg-slate-50 shadow-[2px_1px_3px_rgba(0,0,0,0.06)]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Student Name</span>
                        {studentSortField === 'name' ? (
                          studentSortOrder === 'asc' ? <ArrowUp size={12} className="text-teal-600 font-bold shrink-0" /> : <ArrowDown size={12} className="text-teal-600 font-bold shrink-0" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400 shrink-0 opacity-45" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => toggleStudentSort('gender')}
                      style={{ left: `${nameColumnWidth}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                      className="py-2 px-1 text-center border-r border-gray-100 cursor-pointer select-none hover:bg-slate-100 transition-colors sticky top-0 z-30 bg-slate-50 shadow-[2px_1px_3px_rgba(0,0,0,0.06)]"
                      title="Student sex/gender. Click to sort roster by sex."
                    >
                      <div className="flex items-center justify-center gap-0.5 text-[11px]">
                        <span>Sex</span>
                        {studentSortField === 'gender' ? (
                          studentSortOrder === 'asc' ? <ArrowUp size={11} className="text-teal-600 font-bold shrink-0" /> : <ArrowDown size={11} className="text-teal-600 font-bold shrink-0" />
                        ) : (
                          <ArrowUpDown size={10} className="text-slate-400 shrink-0 opacity-45" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => toggleStudentSort('score')}
                      style={{ left: `${nameColumnWidth + 72}px` }}
                      className="py-2 px-3 text-center w-[90px] min-w-[90px] max-w-[90px] border-r border-gray-100 bg-indigo-50/90 text-indigo-950 font-bold cursor-pointer select-none hover:bg-indigo-100/30 transition-colors sticky top-0 z-30 border-b border-gray-100 sticky-score-column shadow-[2px_1px_3px_rgba(0,0,0,0.06)]"
                      title="Total correct response score. Click to sort roster by score."
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>Score</span>
                        {studentSortField === 'score' ? (
                          studentSortOrder === 'asc' ? <ArrowUp size={12} className="text-indigo-600 shrink-0" /> : <ArrowDown size={12} className="text-indigo-600 shrink-0" />
                        ) : (
                          <ArrowUpDown size={11} className="text-indigo-400/60 shrink-0 opacity-45" />
                        )}
                      </div>
                    </th>
                    {sortedQuestions.map((q, idx) => {
                      const rate = selectedClassroom ? getQuestionCorrectness(q, selectedClassroom.students) : 0;
                      return (
                        <th 
                          key={q.id} 
                          onClick={() => {
                            if (questionSortField === 'id') {
                              setQuestionSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                            } else {
                              setQuestionSortField('id');
                              setQuestionSortOrder('asc');
                            }
                          }}
                          className="py-2 px-1.5 text-center min-w-[65px] border-r border-gray-100 font-mono cursor-pointer select-none hover:bg-slate-100/60 transition-colors sticky top-0 z-20 bg-slate-50 border-b border-gray-100" 
                          title={`${q.text}\n\nPass Rate: ${(rate * 100).toFixed(0)}%\n\nClick to sort columns alphabetically by ID.`}
                        >
                          <div className="flex items-center justify-center gap-0.5">
                            <span>{q.id}</span>
                            {questionSortField === 'id' ? (
                              questionSortOrder === 'asc' ? <ArrowUp size={10} className="text-slate-600 shrink-0" /> : <ArrowDown size={10} className="text-slate-600 shrink-0" />
                            ) : (
                              questionSortField === 'correctness' && (
                                questionSortOrder === 'asc' ? <ArrowUp size={10} className="text-teal-600 shrink-0" /> : <ArrowDown size={10} className="text-teal-600 shrink-0" />
                              )
                            )}
                          </div>
                          <span className="block text-[8px] text-gray-400 font-normal mt-0.5">Key: {q.correctResponse}</span>
                        </th>
                      );
                    })}
                  </tr>
                ) : (
                  <tr className="bg-slate-50 text-[11px] font-semibold text-slate-500 border-b border-gray-100">
                    <th 
                      onClick={() => toggleStudentSort('name')}
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                      className="py-2 px-3 border-r border-gray-100 cursor-pointer select-none hover:bg-slate-100 transition-colors sticky left-0 top-0 z-30 bg-slate-50 shadow-[2px_1px_3px_rgba(0,0,0,0.06)]"
                    >
                      <div className="flex items-center gap-1.5">
                        <span>Student Name</span>
                        {studentSortField === 'name' ? (
                          studentSortOrder === 'asc' ? <ArrowUp size={12} className="text-teal-600 font-bold shrink-0" /> : <ArrowDown size={12} className="text-teal-600 font-bold shrink-0" />
                        ) : (
                          <ArrowUpDown size={11} className="text-slate-400 shrink-0 opacity-45" />
                        )}
                      </div>
                    </th>
                    <th 
                      onClick={() => toggleStudentSort('gender')}
                      style={{ left: `${nameColumnWidth}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                      className="py-2 px-1 text-center border-r border-gray-100 cursor-pointer select-none hover:bg-slate-100 transition-colors sticky top-0 z-30 bg-slate-50 shadow-[2px_1px_3px_rgba(0,0,0,0.06)]"
                      title="Student sex/gender. Click to sort roster by sex."
                    >
                      <div className="flex items-center justify-center gap-0.5 text-[11px]">
                        <span>Sex</span>
                        {studentSortField === 'gender' ? (
                          studentSortOrder === 'asc' ? <ArrowUp size={11} className="text-teal-600 font-bold shrink-0" /> : <ArrowDown size={11} className="text-teal-600 font-bold shrink-0" />
                        ) : (
                          <ArrowUpDown size={10} className="text-slate-400 shrink-0 opacity-45" />
                        )}
                      </div>
                    </th>

                    {/* 5 Written Tasks headers */}
                    {activeKeys.wt.map((wtKey, idx) => {
                      const maxScore = selectedClassroom.writtenMaxScores?.[wtKey] ?? 0;
                      const dateGiven = selectedClassroom.writtenDatesGiven?.[wtKey] ?? '';
                      return (
                        <th 
                          key={wtKey}
                          className="py-2 text-center min-w-[140px] border-r border-gray-100 bg-emerald-50/10 text-emerald-950 sticky top-0 z-20 border-b border-gray-100"
                        >
                          <div className="font-bold text-[10px] text-emerald-800">WW {idx + 1} ({selectedTerm})</div>
                          <div className="mt-1.5 flex flex-col gap-1 items-center font-sans font-normal text-gray-700">
                            <label className="flex items-center gap-1 text-[9px]">
                              <span className="text-slate-400">Max:</span>
                              <input
                                type="number"
                                min="0"
                                disabled={isMatrixLocked}
                                value={maxScore}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value);
                                  handleUpdateWrittenMaxScore(wtKey, isNaN(v) ? 0 : v);
                                }}
                                className="w-10 text-center text-[10px] py-0.5 px-0.5 border border-slate-200 rounded font-bold text-slate-800 bg-white"
                              />
                            </label>
                            <label className="flex flex-col items-center">
                              <span className="text-[7px] text-slate-400 font-bold leading-none mb-0.5">Date Given:</span>
                              <input
                                type="date"
                                disabled={isMatrixLocked}
                                value={dateGiven}
                                onChange={(e) => handleUpdateWrittenDateGiven(wtKey, e.target.value)}
                                className="w-[110px] text-[8.5px] py-0.5 px-1 border border-slate-200 rounded font-mono text-slate-700 bg-white text-center"
                              />
                            </label>
                          </div>
                        </th>
                      );
                    })}

                    <th className="py-2 px-2 text-center bg-teal-500 text-white font-black min-w-[85px] border-r border-gray-100 sticky top-0 z-20 border-b border-gray-100">
                      <div className="text-[9.5px] text-white font-black">TOTAL WT</div>
                      <div className="text-[7.5px] text-slate-150 text-white/90 font-bold leading-normal">Summing</div>
                    </th>

                    {/* 3 Performance Tasks headers */}
                    {activeKeys.pt.map((ptKey, idx) => {
                      const maxScore = selectedClassroom.performanceMaxScores?.[ptKey] ?? 0;
                      const dateConducted = selectedClassroom.performanceDatesConducted?.[ptKey] ?? '';
                      return (
                        <th 
                          key={ptKey}
                          className="py-2 text-center min-w-[140px] border-r border-gray-100 bg-amber-50/10 text-amber-950 sticky top-0 z-20 border-b border-gray-100"
                        >
                          <div className="font-bold text-[10px] text-orange-850 text-amber-800">PT {idx + 1} ({selectedTerm})</div>
                          <div className="mt-1.5 flex flex-col gap-1 items-center font-sans font-normal text-gray-700">
                            <label className="flex items-center gap-1 text-[9px]">
                              <span className="text-slate-400">Max:</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                disabled={isMatrixLocked}
                                value={maxScore}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value);
                                  const val = isNaN(v) ? 0 : v;
                                  handleUpdatePerformanceMaxScore(ptKey, val > 100 ? 100 : val);
                                }}
                                className="w-10 text-center text-[10px] py-0.5 px-0.5 border border-slate-200 rounded font-bold text-slate-800 bg-white"
                              />
                            </label>
                            <label className="flex flex-col items-center">
                              <span className="text-[7px] text-slate-400 font-bold leading-none mb-0.5">Date Conduct:</span>
                              <input
                                type="date"
                                disabled={isMatrixLocked}
                                value={dateConducted}
                                onChange={(e) => handleUpdatePerformanceDateConducted(ptKey, e.target.value)}
                                className="w-[110px] text-[8.5px] py-0.5 px-1 border border-slate-200 rounded font-mono text-slate-700 bg-white text-center"
                              />
                            </label>
                          </div>
                        </th>
                      );
                    })}

                    <th className="py-2 px-2 text-center bg-orange-550 bg-orange-600 text-white font-black min-w-[85px] border-r border-gray-100 sticky top-0 z-20 border-b border-gray-100">
                      <div className="text-[9.5px] text-white font-black">TOTAL PT</div>
                      <div className="text-[7.5px] text-white/95 font-bold leading-normal">Summing</div>
                    </th>

                    {/* Summative 1, Summative 2, and Term Exam headers */}
                    {activeKeys.st.map((stKey, idx) => {
                      const label = idx === 2 ? 'Term Exam' : `Summative ${idx + 1}`;
                      const defaultMax = idx === 2 ? 50 : 20;
                      const maxScore = selectedClassroom.summativeMaxScores?.[stKey] ?? defaultMax;
                      const linkedTest = tests?.find(t => t.testCategory === 'graded' && t.linkedGradesheetColumn === stKey);
                      return (
                        <th 
                          key={stKey}
                          className="py-2 text-center min-w-[120px] border-r border-gray-100 bg-blue-50/15 text-blue-950 sticky top-0 z-20 border-b border-gray-100"
                        >
                          <div className="font-bold text-[10px] text-blue-800">{label} ({selectedTerm})</div>
                          
                          {linkedTest && (
                            <div className="text-[8px] bg-emerald-500/10 text-emerald-700 px-1.5 py-0.5 rounded-full inline-block font-sans font-bold mt-1 max-w-[110px] truncate border border-emerald-500/20" title={`Synced: ${linkedTest.title}`}>
                              🔗 Synced: {linkedTest.title}
                            </div>
                          )}

                          <div className="mt-1.5 flex flex-col gap-1 items-center font-sans font-normal text-gray-700">
                            <label className="flex items-center gap-1 text-[9px]">
                              <span className="text-slate-400">Max:</span>
                              <input
                                type="number"
                                min="0"
                                disabled={isMatrixLocked || !!linkedTest}
                                value={maxScore}
                                onChange={(e) => {
                                  const v = parseInt(e.target.value);
                                  handleUpdateSummativeMaxScore(stKey, isNaN(v) ? 0 : v);
                                }}
                                className="w-10 text-center text-[10px] py-0.5 px-0.5 border border-slate-200 rounded font-bold text-slate-800 bg-white disabled:bg-slate-50 disabled:text-slate-400"
                              />
                            </label>
                          </div>
                        </th>
                      );
                    })}

                    <th className="py-2 px-2 text-center bg-indigo-650 bg-indigo-700 text-white font-black min-w-[95px] sticky top-0 z-20 border-b border-gray-100 border-r border-gray-100">
                      <div className="text-[9.5px] text-white font-black">GRAND TOTAL</div>
                      <div className="text-[7.5px] text-indigo-100 font-bold">WW + PT + ST</div>
                    </th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-gray-50 text-xs">
                {filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={matrixTab === 'mcq' ? (sortedQuestions.length + 3) : 16} className="py-8 text-center text-gray-400 font-medium">
                      {studentSearch ? 'No students matched search filter' : 'No students registered. Add students above or bulk import.'}
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map((student) => {
                    return (
                      <tr 
                        key={student.id} 
                        onFocus={() => setFocusedStudentId(student.id)}
                        onBlur={(e) => {
                          const nextTarget = e.relatedTarget as HTMLElement;
                          if (nextTarget && e.currentTarget.contains(nextTarget)) {
                            return;
                          }
                          setFocusedStudentId(null);
                        }}
                        className={`transition-colors duration-150 group/student ${
                          focusedStudentId === student.id 
                            ? 'focus-row-active' 
                            : 'hover:bg-slate-50/40'
                        }`}
                      >
                                             {/* Student Name and Editing */}
                        <td 
                          style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                          className="py-1 px-2.5 font-semibold text-gray-800 border-r border-gray-100 sticky left-0 z-10 bg-white group-hover/student:bg-slate-50 transition-colors shadow-[2px_0_4px_rgba(0,0,0,0.03)] sticky-student-name"
                        >
                          <div className="flex items-center gap-2">
                            {/* Student Avatar Picker Thumbnail */}
                            <div className="relative group/avatar shrink-0">
                              <div 
                                onClick={() => !isMatrixLocked && setActivePhotoStudent(student)}
                                title={isMatrixLocked ? "Matrix locked" : "Click to take photo with webcam or upload file"}
                                className={`block relative ${isMatrixLocked ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'}`}
                              >
                                {student.avatar ? (
                                  <img 
                                    src={student.avatar} 
                                    alt={student.name} 
                                    style={{ width: `${thumbnailSize}px`, height: `${thumbnailSize}px` }}
                                    className="rounded-full object-cover border border-slate-200 shadow-3xs" 
                                  />
                                ) : (
                                  <div 
                                    style={{ 
                                      width: `${thumbnailSize}px`, 
                                      height: `${thumbnailSize}px`, 
                                      fontSize: `${Math.max(8, Math.floor(thumbnailSize * 0.35))}px` 
                                    }}
                                    className={`rounded-sm flex items-center justify-center font-black tracking-tighter shadow-3xs border border-slate-200/50 ${getAvatarGradient(student.id)}`}
                                  >
                                    {getInitials(student.name)}
                                  </div>
                                )}
                                
                                {/* Hover Camera Overlay if not locked */}
                                {!isMatrixLocked && (
                                  <div className="absolute inset-0 bg-slate-900/60 rounded-sm flex items-center justify-center opacity-0 group-hover/avatar:opacity-100 transition-opacity">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="text-white"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                                  </div>
                                )}
                              </div>
                            </div>

                            {editingStudentId === student.id ? (
                              <div className="flex items-center gap-1.5 focus-within:ring-1 focus-within:ring-indigo-500 rounded p-1 bg-white flex-1 min-w-0">
                                <input
                                  type="text"
                                  className="w-full text-[15px] px-1.5 py-0.5 border border-slate-200 rounded outline-hidden font-semibold text-gray-900"
                                  value={editingStudentName}
                                  onChange={e => setEditingStudentName(e.target.value)}
                                  autoFocus
                                />
                                <button 
                                  onClick={() => saveStudentName(student.id)} 
                                  className="text-emerald-600 hover:text-emerald-700 p-0.5 shrink-0"
                                >
                                  <Save size={13} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between group/name flex-1 min-w-0">
                                <span 
                                  onClick={() => {
                                    setQuickEditStudent(student);
                                    setQuickEditResponses({...student.responses});
                                  }}
                                  className="truncate min-w-0 pr-1 text-[15px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer leading-snug" 
                                  title={`${student.name} - Click to quick edit responses`}
                                >
                                  {student.name}
                                </span>
                                {isAdmin && studentIdToConfirm === student.id ? (
                                  <div className="flex items-center gap-1 text-[10px] animate-fade-in text-red-700 shrink-0 bg-white shadow-xs p-0.5 px-1 rounded border border-red-200">
                                    <span className="font-bold">Rem?</span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteStudent(student.id, true)}
                                      className="px-1.5 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold animate-pulse cursor-pointer"
                                    >
                                      Yes
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setStudentIdToConfirm(null)}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 cursor-pointer"
                                    >
                                      No
                                    </button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    {isAdmin && (
                                      <button 
                                        onClick={() => startEditingStudent(student)} 
                                        disabled={isMatrixLocked}
                                        className={`p-1 transition-all ${
                                          isMatrixLocked 
                                            ? 'text-slate-200 cursor-not-allowed opacity-40' 
                                            : 'text-slate-400 hover:text-indigo-600 cursor-pointer'
                                        }`}
                                        title={isMatrixLocked ? "Matrix is locked" : "Rename student"}
                                      >
                                        <Edit2 size={13} />
                                      </button>
                                    )}
                                    <button 
                                      onClick={() => {
                                        setOmrTargetStudentId(student.id);
                                        setShowOMR(true);
                                      }}
                                      disabled={isMatrixLocked}
                                      className={`p-1 transition-all ${
                                        isMatrixLocked 
                                          ? 'text-slate-200 cursor-not-allowed opacity-40' 
                                          : 'text-slate-400 hover:text-indigo-600 cursor-pointer'
                                      }`}
                                      title={isMatrixLocked ? "Matrix is locked" : "Scan Student Answer Sheet (AI)"}
                                    >
                                      <Scan size={13} />
                                    </button>
                                    {isAdmin && (
                                      <button
                                        type="button"
                                        disabled={isMatrixLocked}
                                        onClick={() => handleDeleteStudent(student.id)}
                                        className={`p-1 transition-colors ${
                                          isMatrixLocked
                                            ? 'text-slate-200 cursor-not-allowed opacity-40'
                                            : 'text-slate-400 hover:text-red-600 cursor-pointer'
                                        }`}
                                        title={isMatrixLocked ? "Matrix is locked" : "Remove student"}
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Dedicated Sex/Gender Column */}
                        <td 
                          style={{ left: `${nameColumnWidth}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                          className="py-1 px-1 text-center border-r border-gray-100 sticky z-10 bg-white sticky-sex-column shadow-[2px_0_4px_rgba(0,0,0,0.03)]"
                        >
                          <button
                            type="button"
                            disabled={isMatrixLocked}
                            onClick={() => {
                              const nextGender = student.gender === 'Female' ? 'Male' : 'Female';
                              handleUpdateStudentGender(student.id, nextGender);
                            }}
                            className={`shrink-0 text-[10px] font-bold px-1.5 py-0.5 rounded-md cursor-pointer transition-all border leading-none select-none mx-auto block ${
                              student.gender === 'Female'
                                ? 'bg-rose-50 text-rose-700 border-rose-200/60 hover:bg-rose-100'
                                : 'bg-indigo-50 text-indigo-700 border-indigo-200/60 hover:bg-indigo-100'
                            } ${isMatrixLocked ? 'cursor-not-allowed opacity-80' : ''}`}
                            title="Click to toggle student sex/gender (Male ♂ / Female ♀)"
                          >
                            {student.gender === 'Female' ? '♀ Female' : '♂ Male'}
                          </button>
                        </td>

                        {/* MCQ Columns vs Written/Performance columns */}
                        {matrixTab === 'mcq' ? (
                          <>
                            {/* Sum of Correct Responses Column */}
                            <td 
                              style={{ left: `${nameColumnWidth + 72}px` }}
                              className="py-1.5 px-2.5 text-center border-r border-gray-100 sticky z-10 w-[90px] min-w-[90px] max-w-[90px] shadow-[2px_0_4px_rgba(0,0,0,0.03)] sticky-score-column transition-colors"
                            >
                              {(() => {
                                const correctCount = selectedTestQuestions.filter(q => {
                                  const currentResponse = student.responses[q.id] || '';
                                  return currentResponse.toUpperCase().trim() === q.correctResponse.toUpperCase().trim();
                                }).length;
                                const totalCount = selectedTestQuestions.length;
                                const percentage = totalCount > 0 ? (correctCount / totalCount) * 100 : 0;
                                return (
                                  <div className="flex flex-col items-center justify-center gap-0.5 font-mono">
                                    <div className="flex items-baseline gap-0.5">
                                      <span className="text-xs font-black text-indigo-700">{correctCount}</span>
                                      <span className="text-[9px] text-slate-400 font-bold">/{totalCount}</span>
                                    </div>
                                    <span className={`text-[8.5px] font-extrabold px-1 py-0.5 rounded-sm shadow-3xs ${
                                      percentage >= 75 
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60' 
                                        : percentage >= 50
                                          ? 'bg-amber-50 text-amber-800 border border-amber-200/60'
                                          : 'bg-rose-50 text-rose-800 border border-rose-200/60'
                                    }`}>
                                      {percentage.toFixed(0)}%
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>

                            {/* Interactive response inputs */}
                            {sortedQuestions.map((q) => {
                              const currentResponse = student.responses[q.id] || '';
                              const isCorrect = currentResponse.toUpperCase().trim() === q.correctResponse.toUpperCase().trim();
                              
                              return (
                                <td key={q.id} className={`py-1.5 px-1 border-r border-gray-100 text-center ${
                                  currentResponse === '' 
                                    ? 'bg-amber-50/20' 
                                    : isCorrect 
                                      ? 'bg-emerald-500/5' 
                                      : 'bg-rose-500/5'
                                }`}>
                                  <input
                                    type="text"
                                    disabled={isMatrixLocked}
                                    className={`text-[11px] font-semibold font-mono mx-auto w-14 text-center rounded border bg-white focus:ring-1 focus:ring-indigo-500 outline-none transition-all ${
                                      isMatrixLocked 
                                        ? 'opacity-65 cursor-not-allowed bg-slate-50 border-slate-200' 
                                        : 'hover:border-slate-300'
                                    } ${
                                      currentResponse === ''
                                        ? 'border-gray-200 text-gray-400'
                                        : isCorrect 
                                          ? 'border-emerald-200 text-emerald-700' 
                                          : 'border-rose-200 text-rose-700'
                                    }`}
                                    value={currentResponse}
                                    onChange={(e) => handleUpdateResponse(student.id, q.id, e.target.value)}
                                    placeholder="-"
                                  />
                                </td>
                              );
                            })}
                          </>
                        ) : (
                          <>
                            {/* 5 Written Tasks Score Inputs */}
                            {activeKeys.wt.map((wtKey) => {
                              const maxScore = selectedClassroom.writtenMaxScores?.[wtKey] ?? 0;
                              const scoreVal = student.writtenScores?.[wtKey];
                              return (
                                <td key={wtKey} className={`py-2 px-1 text-center border-r border-gray-100 ${student.manualOverrides?.[wtKey] ? 'bg-amber-100/30' : 'bg-emerald-50/5'}`}>
                                  <input
                                    type="number"
                                    min="0"
                                    max={maxScore}
                                    placeholder="-"
                                    disabled={isMatrixLocked}
                                    value={scoreVal !== undefined ? scoreVal : ''}
                                    onChange={(e) => {
                                      const valStr = e.target.value;
                                      if (valStr === '') {
                                        handleUpdateWrittenScore(student.id, wtKey, undefined as any);
                                      } else {
                                        let v = parseFloat(valStr);
                                        if (isNaN(v)) v = 0;
                                        if (v < 0) v = 0;
                                        if (v > maxScore) v = maxScore;
                                        handleUpdateWrittenScore(student.id, wtKey, v);
                                      }
                                    }}
                                    title={student.manualOverrides?.[wtKey] ? "Manually re-entried / overridden" : ""}
                                    className={`w-14 text-center text-[11px] font-bold font-mono py-1 px-1 border border-emerald-100/80 rounded focus:ring-1 focus:ring-emerald-500 hover:border-emerald-300 disabled:opacity-65 ${student.manualOverrides?.[wtKey] ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-white text-emerald-900'}`}
                                  />
                                </td>
                              );
                            })}

                            {/* Total WT Sum and Percentage */}
                            <td className="py-2 px-3 text-center border-r border-gray-100 bg-teal-50/30">
                              {(() => {
                                const wtSum = activeKeys.wt.reduce((acc, wtKey) => {
                                  const val = student.writtenScores?.[wtKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const wtMax = activeKeys.wt.reduce((acc, wtKey) => {
                                  return acc + (selectedClassroom.writtenMaxScores?.[wtKey] ?? 0);
                                }, 0);
                                return (
                                  <div className="flex flex-col items-center justify-center font-mono">
                                    <div className="flex items-baseline gap-0.5">
                                      <span className="text-xs font-black text-teal-800">{wtSum}</span>
                                      <span className="text-[9px] text-slate-400 font-bold">/{wtMax}</span>
                                    </div>
                                    <span className="text-[8.5px] font-extrabold bg-teal-100 text-teal-800 pointer-events-none border border-teal-250/50 px-1 py-0.5 rounded-sm mt-0.5">
                                      {wtMax > 0 ? ((wtSum / wtMax) * 100).toFixed(0) : 0}%
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>

                            {/* 3 Performance Tasks Score Inputs */}
                            {activeKeys.pt.map((ptKey) => {
                              const maxScore = selectedClassroom.performanceMaxScores?.[ptKey] ?? 0;
                              const scoreVal = student.performanceScores?.[ptKey];
                              return (
                                <td key={ptKey} className={`py-2 px-1 text-center border-r border-gray-100 ${student.manualOverrides?.[ptKey] ? 'bg-amber-100/30' : 'bg-orange-50/5'}`}>
                                  <input
                                    type="number"
                                    min="0"
                                    max={maxScore}
                                    placeholder="-"
                                    disabled={isMatrixLocked}
                                    value={scoreVal !== undefined ? scoreVal : ''}
                                    onChange={(e) => {
                                      const valStr = e.target.value;
                                      if (valStr === '') {
                                        handleUpdatePerformanceScore(student.id, ptKey, undefined as any);
                                      } else {
                                        let v = parseFloat(valStr);
                                        if (isNaN(v)) v = 0;
                                        if (v < 0) v = 0;
                                        if (v > maxScore) v = maxScore;
                                        handleUpdatePerformanceScore(student.id, ptKey, v);
                                      }
                                    }}
                                    title={student.manualOverrides?.[ptKey] ? "Manually re-entried / overridden" : ""}
                                    className={`w-14 text-center text-[11px] font-bold font-mono py-1 px-1 border border-orange-100/80 rounded focus:ring-1 focus:ring-orange-500 hover:border-orange-300 disabled:opacity-65 ${student.manualOverrides?.[ptKey] ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-white text-orange-900'}`}
                                  />
                                </td>
                              );
                            })}

                            {/* Total PT Sum and Percentage */}
                            <td className="py-2 px-3 text-center border-r border-gray-100 bg-amber-50/30">
                              {(() => {
                                const ptSum = activeKeys.pt.reduce((acc, ptKey) => {
                                  const val = student.performanceScores?.[ptKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const ptMax = activeKeys.pt.reduce((acc, ptKey) => {
                                  return acc + (selectedClassroom.performanceMaxScores?.[ptKey] ?? 0);
                                }, 0);
                                return (
                                  <div className="flex flex-col items-center justify-center font-mono">
                                    <div className="flex items-baseline gap-0.5">
                                      <span className="text-xs font-black text-amber-800">{ptSum}</span>
                                      <span className="text-[9px] text-slate-400 font-bold">/{ptMax}</span>
                                    </div>
                                    <span className="text-[8.5px] font-extrabold bg-amber-100 text-amber-800 pointer-events-none border border-amber-250/50 px-1 py-0.5 rounded-sm mt-0.5">
                                      {ptMax > 0 ? ((ptSum / ptMax) * 100).toFixed(0) : 0}%
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>

                            {/* Grand Total Written & Performance Sum and Badge */}
                            <td className="py-2 px-3 text-center border-r border-gray-100 bg-indigo-50/30">
                              {(() => {
                                const wtSum = activeKeys.wt.reduce((acc, wtKey) => {
                                  const val = student.writtenScores?.[wtKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const wtMax = activeKeys.wt.reduce((acc, wtKey) => {
                                  return acc + (selectedClassroom.writtenMaxScores?.[wtKey] ?? 0);
                                }, 0);
                                const ptSum = activeKeys.pt.reduce((acc, ptKey) => {
                                  const val = student.performanceScores?.[ptKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const ptMax = activeKeys.pt.reduce((acc, ptKey) => {
                                  return acc + (selectedClassroom.performanceMaxScores?.[ptKey] ?? 0);
                                }, 0);

                                return (
                                  <div className="flex flex-col items-center justify-center font-mono text-slate-500">
                                    <div className="flex items-baseline gap-0.5">
                                      <span className="text-xs font-bold">{wtSum + ptSum}</span>
                                      <span className="text-[9px] text-slate-400">/{wtMax + ptMax}</span>
                                    </div>
                                  </div>
                                );
                              })()}
                            </td>

                             {/* 3 Summative/Exam Score Inputs */}
                             {activeKeys.st.map((stKey, idx) => {
                               const defaultMax = idx === 2 ? 50 : 20;
                               const maxScore = selectedClassroom.summativeMaxScores?.[stKey] ?? defaultMax;
                               const scoreVal = student.summativeScores?.[stKey];
                               const linkedTest = tests?.find(t => t.testCategory === 'graded' && t.linkedGradesheetColumn === stKey);
                               return (
                                 <td 
                                   key={stKey} 
                                   className={`py-2 px-1 text-center border-r border-gray-100 transition-colors ${
                                     student.manualOverrides?.[stKey] ? 'bg-amber-100/30' : (linkedTest ? 'bg-emerald-50/25 border-emerald-50' : 'bg-blue-50/5')
                                   }`}
                                 >
                                   <div className="flex flex-col items-center gap-0.5">
                                     <input
                                       type="number"
                                       min="0"
                                       max={maxScore}
                                       placeholder="-"
                                       disabled={isMatrixLocked || (!!linkedTest && !isAdviserOfSelected)}
                                       value={scoreVal !== undefined ? scoreVal : ''}
                                       onChange={(e) => {
                                         const valStr = e.target.value;
                                         if (valStr === '') {
                                           handleUpdateSummativeScore(student.id, stKey, undefined as any);
                                         } else {
                                           let v = parseFloat(valStr);
                                           if (isNaN(v)) v = 0;
                                           if (v < 0) v = 0;
                                           if (v > maxScore) v = maxScore;
                                           handleUpdateSummativeScore(student.id, stKey, v);
                                         }
                                       }}
                                        className={`w-14 text-center text-[11px] font-bold font-mono py-1 px-1 border rounded focus:ring-1 disabled:opacity-65 transition-all ${student.manualOverrides?.[stKey] ? "bg-amber-50 text-amber-900 border-amber-300" : linkedTest ? "border-emerald-200 text-emerald-800 bg-emerald-50/50" : "bg-white border-blue-100/80 focus:ring-blue-500 hover:border-blue-300"}`}
                                     />
                                     {linkedTest && (
                                       <span className="text-[7.5px] font-semibold text-emerald-600 uppercase font-mono tracking-wide">
                                         Synced
                                       </span>
                                     )}
                                   </div>
                                 </td>
                               );
                             })}

                            {/* Final Grand Total including WW, PT, and Summative assessments */}
                            <td className="py-2 px-3 text-center border-r border-gray-100 bg-indigo-100/40">
                              {(() => {
                                const wtSum = activeKeys.wt.reduce((acc, wtKey) => {
                                  const val = student.writtenScores?.[wtKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const wtMax = activeKeys.wt.reduce((acc, wtKey) => {
                                  return acc + (selectedClassroom.writtenMaxScores?.[wtKey] ?? 0);
                                }, 0);
                                const ptSum = activeKeys.pt.reduce((acc, ptKey) => {
                                  const val = student.performanceScores?.[ptKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const ptMax = activeKeys.pt.reduce((acc, ptKey) => {
                                  return acc + (selectedClassroom.performanceMaxScores?.[ptKey] ?? 0);
                                }, 0);
                                const stSum = activeKeys.st.reduce((acc, stKey) => {
                                  const val = student.summativeScores?.[stKey];
                                  return acc + (val !== undefined ? val : 0);
                                }, 0);
                                const stMax = activeKeys.st.reduce((acc, stKey, idx) => {
                                  const defaultMax = idx === 2 ? 50 : 20;
                                  return acc + (selectedClassroom.summativeMaxScores?.[stKey] ?? defaultMax);
                                }, 0);

                                const grandSum = wtSum + ptSum + stSum;
                                const grandMax = wtMax + ptMax + stMax;
                                const percent = grandMax > 0 ? (grandSum / grandMax) * 100 : 0;

                                return (
                                  <div className="flex flex-col items-center justify-center font-mono">
                                    <div className="flex items-baseline gap-0.5">
                                      <span className="text-xs font-black text-indigo-950">{grandSum}</span>
                                      <span className="text-[9px] text-slate-400 font-bold">/{grandMax}</span>
                                    </div>
                                    <span className={`text-[8.5px] font-black px-2 py-0.5 rounded-full shadow-2xs border ${
                                      percent >= 75 
                                        ? 'bg-emerald-600 text-white border-emerald-600' 
                                        : percent >= 50
                                          ? 'bg-amber-500 text-white border-amber-500'
                                          : 'bg-rose-600 text-white border-rose-600'
                                    }`}>
                                      {percent.toFixed(0)}%
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {selectedClassroom && (matrixTab.startsWith('wppt') || matrixTab === 'trajectory') && (
            <StudentProgressGraph
              classroom={selectedClassroom}
              focusedStudentId={focusedStudentId}
              onSelectStudentId={setFocusedStudentId}
              onSeedDemoGrades={handleSeedDemoGrades}
              selectedTerm={selectedTerm as any}
            />
          )}
        </div>
      )}

      <OMRRecognizer 
        isOpen={showOMR}
        onClose={() => setShowOMR(false)}
        onResult={handleOMRResult}
        testTitle={selectedTest?.title}
      />

      {/* PIN LOCK DIALOG/MODAL */}
      {pinModalOpen && (
        <div className="fixed inset-0 z-55 overflow-y-auto flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-fade-in text-slate-800">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl max-w-sm w-full font-sans overflow-hidden">
            
            {/* Header banner */}
            <div className="bg-slate-50 border-b border-slate-150 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-indigo-600" />
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-tight">
                  {pinModalMode === 'authorize' && "Security PIN Check"}
                  {pinModalMode === 'setup' && "Create Lock PIN"}
                  {pinModalMode === 'settings' && "PIN Lock Configuration"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="p-1 rounded-sm text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Content body */}
            <div className="p-6 text-center space-y-4">
              
              {/* Context Specific text */}
              {pinModalMode === 'authorize' && (
                <div>
                  <p className="text-xs text-slate-600 font-medium">To edit or toggle the gradebook response matrix status, please verify the 4-digit security PIN.</p>
                </div>
              )}

              {pinModalMode === 'setup' && (
                <div>
                  <p className="text-xs text-slate-600 font-medium">
                    {setupStep === 1 
                      ? "Create a 4-digit security PIN to prevent unauthorized alterations in the gradebook matrix."
                      : "Re-enter the 4-digit PIN code to confirm security lock."
                    }
                  </p>
                </div>
              )}

              {pinModalMode === 'settings' && (
                <div className="space-y-1 text-center">
                  <p className="text-xs text-slate-600 font-semibold">Security PIN protection is currently active.</p>
                  <p className="text-[10px] text-slate-400 font-medium">To disable, enter your current active PIN below.</p>
                </div>
              )}

              {/* Indicator dots for password input */}
              <div className="flex justify-center gap-3 py-2">
                {Array.from({ length: 4 }).map((_, idx) => {
                  let filled = false;
                  if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
                    filled = idx < pinInput.length;
                  } else if (pinModalMode === 'setup') {
                    filled = setupStep === 1 ? idx < setupPin.length : idx < setupVerifyPin.length;
                  }
                  return (
                    <div
                      key={idx}
                      className={`w-4 h-4 rounded-full border transition-all ${
                        filled 
                          ? 'bg-indigo-600 border-indigo-700 scale-110 shadow-3xs' 
                          : 'bg-slate-100 border-slate-300'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Invisible input target to listen to physical keyboard for mobile/desktop typing */}
              <input
                type="password"
                maxLength={4}
                pattern="[0-9]*"
                inputMode="numeric"
                autoFocus
                className="absolute opacity-0 pointer-events-none"
                value={
                  pinModalMode === 'authorize' || pinModalMode === 'settings'
                    ? pinInput
                    : setupStep === 1 ? setupPin : setupVerifyPin
                }
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinError('');
                  if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
                    setPinInput(val);
                  } else if (pinModalMode === 'setup') {
                    if (setupStep === 1) {
                      setSetupPin(val);
                    } else {
                      setSetupVerifyPin(val);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handlePinSubmit();
                  }
                }}
              />

              {/* Access feedback text */}
              <p className="text-[10px] text-slate-400 font-bold block select-none">
                Click keypad or use your physical numeric keyboard
              </p>

              {/* Error messages if any */}
              {pinError && (
                <div className="text-[11px] text-red-600 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg font-bold">
                  {pinError}
                </div>
              )}

              {/* Keypad elements layout */}
              <div className="space-y-3 max-w-[280px] mx-auto">
                <div className="grid grid-cols-3 gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleKeypadClick(k)}
                      className="h-12 text-sm font-bold bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-800 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200/80 active:scale-95 shadow-3xs"
                    >
                      {k}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleClear}
                    className="h-12 text-[11px] font-bold bg-slate-50 hover:bg-red-50 text-red-600 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200/80 active:scale-95 shadow-3xs"
                  >
                    CLEAR
                  </button>
                  <button
                    type="button"
                    onClick={() => handleKeypadClick('0')}
                    className="h-12 text-sm font-bold bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-800 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200/80 active:scale-95 shadow-3xs"
                  >
                    0
                  </button>
                  <button
                    type="button"
                    onClick={handleBackspace}
                    className="h-12 text-[11px] font-bold bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-slate-700 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-slate-200/80 active:scale-95 shadow-3xs"
                  >
                    DELETE
                  </button>
                </div>
              </div>

              {/* Submission action bar */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePinSubmit}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <KeyRound size={12} />
                  <span>
                    {pinModalMode === 'authorize' && "Unlock Matrix"}
                    {pinModalMode === 'setup' && (setupStep === 1 ? "Next Step" : "Confirm PIN")}
                    {pinModalMode === 'settings' && "Disable PIN Lock"}
                  </span>
                </button>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* Student Photo Modal (Webcam / File Upload) */}
      <StudentPhotoModal
        isOpen={!!activePhotoStudent}
        onClose={() => setActivePhotoStudent(null)}
        student={activePhotoStudent}
        onUpdateAvatar={handleUpdateStudentAvatar}
        isLocked={isMatrixLocked}
      />

      {/* Quick Edit Responses Modal */}
      {quickEditStudent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in no-print">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden border border-slate-200 flex flex-col">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${getAvatarGradient(quickEditStudent.id)} shadow-sm border border-white/20`}>
                  {quickEditStudent.avatar ? (
                    <img src={quickEditStudent.avatar} className="w-full h-full rounded-full object-cover" alt="" />
                  ) : getInitials(quickEditStudent.name)}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-tight">Quick Response Entry: {quickEditStudent.name}</h3>
                  <p className="text-[11px] text-slate-500 font-medium">Test: {selectedTest?.title || 'Active Evaluation'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (questionSortField === 'default') {
                      setQuestionSortField('id');
                      setQuestionSortOrder('asc');
                    } else {
                      setQuestionSortOrder(prev => prev === 'asc' ? 'desc' : 'asc');
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 cursor-pointer transition-colors"
                >
                  {questionSortField === 'id' ? (
                    questionSortOrder === 'asc' ? <ArrowUp size={14} className="text-indigo-600" /> : <ArrowDown size={14} className="text-indigo-600" />
                  ) : <ArrowUpDown size={14} />}
                  <span>Sort</span>
                </button>
                <button 
                  onClick={() => setQuickEditStudent(null)}
                  className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto flex-1 bg-slate-50/20">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {[0, 1, 2].map(colIdx => {
                  const size = Math.ceil(sortedQuestions.length / 3);
                  const questionsInCol = sortedQuestions.slice(colIdx * size, (colIdx + 1) * size);
                  
                  if (questionsInCol.length === 0) return null;

                  return (
                    <div key={colIdx} className="space-y-2">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100 pb-1 mb-2">
                        Questions {colIdx * size + 1} - {Math.min((colIdx + 1) * size, sortedQuestions.length)}
                      </div>
                      <div className="space-y-1">
                        {questionsInCol.map(q => {
                          const currentResp = quickEditResponses[q.id] || '';
                          const isCorrect = currentResp.toUpperCase() === q.correctResponse.toUpperCase();
                          return (
                            <div key={q.id} className="flex items-center gap-3 group bg-white p-1.5 rounded-lg border border-slate-100 hover:border-indigo-100 transition-colors">
                              <span className="w-8 text-[11px] font-bold text-slate-400 font-mono text-right">{q.id}.</span>
                              <input
                                type="text"
                                className={`w-12 h-8 text-center text-xs font-bold border rounded-lg transition-all focus:ring-2 focus:ring-indigo-500/20 outline-none ${
                                  currentResp === '' 
                                    ? 'border-slate-200 bg-slate-50/50 text-slate-400' 
                                    : isCorrect 
                                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700' 
                                      : 'border-rose-200 bg-rose-50 text-rose-700'
                                }`}
                                value={currentResp}
                                onChange={(e) => {
                                  const val = e.target.value.toUpperCase().trim();
                                  setQuickEditResponses(prev => ({ ...prev, [q.id]: val }));
                                }}
                                maxLength={5}
                              />
                              <div className="flex-1 text-[10px] font-medium text-slate-400 truncate group-hover:text-slate-600 transition-colors">
                                Key: <span className="font-bold text-slate-500">{q.correctResponse}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              {sortedQuestions.length === 0 && (
                <div className="text-center py-12 flex flex-col items-center justify-center space-y-4">
                  <div className="text-slate-400 text-sm italic font-medium">
                    No questions found on the active test key.
                  </div>
                  <button 
                    onClick={() => {
                      setQuickEditStudent(null);
                      const btn = document.getElementById('btn-manage-examination-test');
                      if (btn) btn.click();
                    }}
                    className="px-4 py-2 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-sm font-bold transition-colors"
                  >
                    Go to Test Creator to Add Questions
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-[11px] text-slate-500 font-medium italic">
                * Responses are automatically capitalized. Enter correct letter key or textual answer.
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setQuickEditStudent(null)}
                  className="px-5 py-2 text-xs font-bold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleQuickSaveResponses}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl shadow-md hover:shadow-indigo-600/20 transition-all flex items-center gap-2 active:scale-95"
                >
                  <Save size={14} />
                  <span>QUICK SAVE & CLOSE</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

