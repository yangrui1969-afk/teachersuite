import React, { useState, useEffect, useMemo } from 'react';
import { safeStorage } from '../utils/storage';
import { Classroom, Student, Question, Test } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Plus, Tag, Trash2, Users, User, BookOpen, School, Edit2, CheckCircle, Save, HelpCircle, FileSpreadsheet, Keyboard, Lock, Unlock, Calendar, Shield, KeyRound, X, ArrowUpDown, ArrowUp, ArrowDown, Download, TrendingUp, Scan, Book, Printer, Settings, Maximize2, Minimize2, PanelLeft } from 'lucide-react';
import * as XLSX from 'xlsx';
import StudentProgressGraph from './StudentProgressGraph';
import { compressImage } from '../utils/imageCompression';
import { StudentPhotoModal } from './StudentPhotoModal';
import { StudentSummaryModal } from './StudentSummaryModal';
import { GradeSheetStatusSidebar } from './GradeSheetStatusSidebar';

const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

const getAvatarGradient = (id: string) => {
  const gradients = [
    'bg-gradient-to-br from-indigo-150 to-indigo-100 text-indigo-805',
    'bg-gradient-to-br from-emerald-150 to-emerald-100 text-emerald-805',
    'bg-gradient-to-br from-amber-150 to-amber-100 text-amber-805',
    'bg-gradient-to-br from-sky-150 to-sky-100 text-sky-805',
    'bg-gradient-to-br from-rose-150 to-rose-100 text-rose-805',
    'bg-gradient-to-br from-purple-150 to-purple-100 text-purple-805',
  ];
  let sum = 0;
  for (let i = 0; i < id.length; i++) {
    sum += id.charCodeAt(i);
  }
  return gradients[sum % gradients.length];
};

interface ECRGradeBookProps {
  classrooms: Classroom[];
  selectedClassroom: Classroom | null;
  selectedTestQuestions: Question[];
  onSelectClassroom: (classroom: Classroom | null) => void;
  onUpdateClassrooms: (newClassrooms: Classroom[]) => void;
  schoolYears: string[];
  selectedTest: Test | null;
  tests?: Test[];
  isFullView?: boolean;
  onToggleFullView?: () => void;
  scheduleData?: any;
}

export default function ECRGradeBook({
  classrooms,
  selectedClassroom,
  selectedTestQuestions,
  onSelectClassroom,
  onUpdateClassrooms,
  schoolYears,
  selectedTest,
  tests,
  isFullView,
  onToggleFullView,
  scheduleData,
}: ECRGradeBookProps) {
  const { profile, isAdmin, isSystemAdmin } = useAuth();

  const isDisplayOnly = useMemo(() => {
    // Only standard Admin is Display only. System Admin has full access.
    // Teachers also have access to their own classrooms.
    return profile?.role === 'admin' && !isSystemAdmin;
  }, [profile, isSystemAdmin]);

  const [keyStageFilter, setKeyStageFilter] = useState<'All' | 'KS1' | 'KS2' | 'KS3' | 'KS4'>('All');

  const allowedKeyStages = useMemo<('All' | 'KS1' | 'KS2' | 'KS3' | 'KS4')[]>(() => {
    try {
      const stored = safeStorage.getItem('tm_school_profile');
      if (stored) {
        const profile = JSON.parse(stored);
        if (profile && Array.isArray(profile.schoolTypes) && profile.schoolTypes.length > 0) {
          const ks: ('All' | 'KS1' | 'KS2' | 'KS3' | 'KS4')[] = ['All'];
          if (profile.schoolTypes.includes('Kindergarten') || profile.schoolTypes.includes('Primary (Grades 1-3)')) {
            ks.push('KS1');
          }
          if (profile.schoolTypes.includes('Intermediate (Grades 4-6)')) {
            ks.push('KS2');
          }
          if (profile.schoolTypes.includes('JHS (Grades 7-10)')) {
            ks.push('KS3');
          }
          if (profile.schoolTypes.includes('SHS (Grades 11-12)')) {
            ks.push('KS4');
          }
          if (ks.length > 1) return ks;
        }
      }
    } catch (e) {
      console.warn("Error reading allowed key stages:", e);
    }
    return ['All', 'KS1', 'KS2', 'KS3', 'KS4'];
  }, []);

  useEffect(() => {
    if (allowedKeyStages.length > 0 && !allowedKeyStages.includes(keyStageFilter)) {
      setKeyStageFilter('All');
    }
  }, [allowedKeyStages, keyStageFilter]);

  const filteredClassroomsByKeyStage = classrooms.filter(c => {
    if (keyStageFilter === 'All') return true;
    const grade = c.gradeLevel || '';
    if (keyStageFilter === 'KS1') return ['Kinder', '1', '2', '3'].some(l => grade === l || grade === `Grade ${l}`);
    if (keyStageFilter === 'KS2') return ['4', '5', '6'].some(l => grade === l || grade === `Grade ${l}`);
    if (keyStageFilter === 'KS3') return ['7', '8', '9', '10'].some(l => grade === l || grade === `Grade ${l}`);
    if (keyStageFilter === 'KS4') return c.levelType === 'SHS' || ['11', '12'].some(l => grade === l || grade === `Grade ${l}`);
    return true;
  });

  // Navigation/UI States
  const [newClassName, setNewClassName] = useState('');
  const [newClassGrade, setNewClassGrade] = useState('10');
  const [newClassSec, setNewClassSec] = useState('');
  const [newClassSchoolYear, setNewClassSchoolYear] = useState(schoolYears[0] || 'SY 2026-2027');
  const [showAddClass, setShowAddClass] = useState(false);
  
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentGender, setNewStudentGender] = useState<'Male' | 'Female'>('Male');
  const [studentSearch, setStudentSearch] = useState('');
  const [showEnrolledOnly, setShowEnrolledOnly] = useState<boolean>(false);
  const [bulkPasteInput, setBulkPasteInput] = useState('');
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [showThreeTermGuide, setShowThreeTermGuide] = useState(false);

  // Quick state for editing student name
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editingStudentName, setEditingStudentName] = useState('');

  // Inline action confirmations and warning banners to bypass sandboxed window constraints
  const [classIdToConfirm, setClassIdToConfirm] = useState<string | null>(null);
  const [studentIdToConfirm, setStudentIdToConfirm] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activePhotoStudent, setActivePhotoStudent] = useState<Student | null>(null);
  const [selectedStudentForSummary, setSelectedStudentForSummary] = useState<Student | null>(null);
  const [showSidebar, setShowSidebar] = useState(true);
  
  // Quick Response Edit States
  const [quickEditStudent, setQuickEditStudent] = useState<Student | null>(null);
  const [quickEditResponses, setQuickEditResponses] = useState<Record<string, string>>({});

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
  const [pinModalMode, setPinModalMode] = useState<'authorize' | 'setup' | 'settings' | 'change_pin'>('authorize');
  const [pinInput, setPinInput] = useState('');
  
  // Custom setup states
  const [setupStep, setSetupStep] = useState<1 | 2 | 3>(1); // Step 1: enter new PIN, Step 2: verify new PIN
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

  // Subject Component state (for MAPEH/TLE)
  const [selectedComponent, setSelectedComponent] = useState<string | null>(() => {
    if (selectedClassroom?.subject === 'MAPEH') return 'Music';
    if (selectedClassroom?.subject === 'TLE') return 'ICT';
    return null;
  });

  const [showPrintMode, setShowPrintMode] = useState(false);
  const [schoolInfo, setSchoolInfo] = useState({
    region: 'Region IV-A',
    division: 'Division of Quezon',
    district: 'Sariaya East District',
    schoolName: 'Sariaya National High School',
    schoolId: '301234',
    schoolYear: '2026-2027',
    principal: 'Dr. Jane Doe',
  });
  const [showPrintSettings, setShowPrintSettings] = useState(false);

  const isAdviserOfSelected = useMemo(() => {
    if (!selectedClassroom || !profile) return false;
    // Check sectionAdvisers from scheduleData
    const adviserName = scheduleData?.sectionAdvisers?.[selectedClassroom.section || ''];
    if (adviserName && profile.displayName === adviserName) return true;
    // Fallback to profile.advisorySection if available
    if (profile.advisorySection && profile.advisorySection === selectedClassroom.section) return true;
    return false;
  }, [selectedClassroom, profile, scheduleData]);

  const filteredClassroomsByTeacher = useMemo(() => {
    if (isAdmin) return filteredClassroomsByKeyStage;
    if (!profile) return [];
    
    // Get assignments from scheduleData.templates
    const assignedTemplates = scheduleData?.templates?.filter((t: any) => 
      t.teacher?.trim() === profile.displayName?.trim() || 
      t.teacher2?.trim() === profile.displayName?.trim()
    ) || [];

    const assignedSections = assignedTemplates.map((t: any) => t.gradeSection);
    const assignedSubjectSections = assignedTemplates.map((t: any) => `${t.gradeSection}_${t.subject}`);

    // Also include sections where they are adviser
    const advisorySectionName = scheduleData?.sectionAdvisers 
      ? Object.keys(scheduleData.sectionAdvisers).find(sec => scheduleData.sectionAdvisers[sec] === profile.displayName)
      : profile.advisorySection;

    return filteredClassroomsByKeyStage.filter(c => {
      const isAssignedSubject = assignedSubjectSections.includes(`${c.section}_${c.subject}`);
      const isAdviserOfSection = c.section === advisorySectionName;
      return isAssignedSubject || isAdviserOfSection;
    });
  }, [filteredClassroomsByKeyStage, isAdmin, profile, scheduleData]);

  // Sync component when class changes
  useEffect(() => {
    if (selectedClassroom?.subject === 'MAPEH') {
      setSelectedComponent('Music');
    } else if (selectedClassroom?.subject === 'TLE') {
      setSelectedComponent('ICT');
    } else {
      setSelectedComponent(null);
    }
  }, [selectedClassroom?.id, selectedClassroom?.subject]);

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
  const [matrixTab, setMatrixTab] = useState<'mcq' | 'wppt' | 'wppt2' | 'wppt3' | 'wppt4' | 'summary'>('wppt');

  // Freeze Pane R!C! state
  const [isFrozen, setIsFrozen] = useState<boolean>(true);

  
  const getWeights = (classroom: Classroom) => {
    const subject = (classroom.subject || '').toLowerCase();
    const gradeLevel = classroom.gradeLevel || '';
    
    // Detect Key Stage / Level
    const isElementary = ['Kinder', '1', '2', '3', '4', '5', '6'].some(l => gradeLevel === l || gradeLevel === `Grade ${l}`);
    
    // SHS Grading System
    if (classroom.levelType === 'SHS' || ['11', '12'].some(l => gradeLevel === l || gradeLevel === `Grade ${l}`)) {
      const type = classroom.shsSubjectType || 'Core';

      // Work Immersion / Research / Exhibit / Performance-based
      if (type === 'Work Immersion/Research') {
        return { ww: 0.20, pt: 0.60, qa: 0.20 };
      }

      if (type === 'Core') {
        return { ww: 0.30, pt: 0.50, qa: 0.20 };
      }

      // Applied / Specialized (Includes Academic and Tech-Pro/TVL specialized subjects)
      return { ww: 0.25, pt: 0.50, qa: 0.25 };
    }

    // Default K-10 (JHS/Elem) Grading System
    // Elementary (KS1 & KS2)
    if (isElementary) {
      if (subject.includes('science') || subject.includes('math')) {
        return { ww: 0.40, pt: 0.40, qa: 0.20 };
      }
      if (subject.includes('mapeh') || subject.includes('epp') || subject.includes('tle')) {
        return { ww: 0.20, pt: 0.60, qa: 0.20 };
      }
      // Languages (English, Filipino, Mother Tongue), AP, EsP/GMRC
      return { ww: 0.30, pt: 0.50, qa: 0.20 };
    }

    // Default/JHS (KS3)
    if (subject.includes('science') || subject.includes('math')) {
      return { ww: 0.4, pt: 0.4, qa: 0.2 };
    }
    if (subject.includes('mapeh') || subject.includes('tle')) {
      return { ww: 0.2, pt: 0.6, qa: 0.2 };
    }
    return { ww: 0.3, pt: 0.5, qa: 0.2 };
  };

  const transmute = (initialGrade: number) => {
    if (initialGrade >= 100) return 100;
    if (initialGrade <= 0) return 60;

    // Passing: 60.00 to 100
    if (initialGrade >= 60) {
      // 60.00 - 61.59 -> 75
      // Each 1.60 step adds 1 point
      return Math.floor((initialGrade - 60) / 1.6) + 75;
    }

    // Failing: Below 60.00
    // 0.00 - 3.99 -> 60
    // Each 4.00 step adds 1 point
    return Math.floor(initialGrade / 4) + 60;
  };

  const getGradeMapping = (grade: number, gradeLevel: string = '') => {
    const isKinder = gradeLevel.includes('Kinder');
    if (isKinder) {
      if (grade >= 90) return { code: 'C', level: 'Consistent', remark: 'Promoted' };
      if (grade >= 75) return { code: 'D', level: 'Developing', remark: 'Promoted' };
      return { code: 'B', level: 'Beginning', remark: 'Remediation' };
    }
    if (grade >= 90) return { code: 'A', level: 'Advanced', remark: 'Passed' };
    if (grade >= 85) return { code: 'P', level: 'Proficient', remark: 'Passed' };
    if (grade >= 80) return { code: 'AP', level: 'Approaching Proficiency', remark: 'Passed' };
    if (grade >= 75) return { code: 'D', level: 'Developing', remark: 'Passed' };
    return { code: 'B', level: 'Beginning', remark: 'Failed / Remediation' };
  };

  const getFinalRating = (student: Student) => {
    if (!selectedClassroom) return 0;
    
    const t1 = getTermGrade(student, '');
    const t2 = getTermGrade(student, 'T2_');
    const t3 = getTermGrade(student, 'T3_');

    let termsWithGrades = 0;
    let totalRating = 0;
    if (t1 > 0) { totalRating += t1; termsWithGrades++; }
    if (t2 > 0) { totalRating += t2; termsWithGrades++; }
    if (t3 > 0) { totalRating += t3; termsWithGrades++; }
    return termsWithGrades > 0 ? Math.round(totalRating / termsWithGrades) : 0;
  };

  const getWS = (student: Student, prefix: string) => {
    const wtKeys = ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`);
    const wtSum = wtKeys.reduce((acc, k) => acc + (student.writtenScores?.[k] || 0), 0);
    const wtMax = wtKeys.reduce((acc, k) => acc + (selectedClassroom?.writtenMaxScores?.[k] || 0), 0);
    return wtMax > 0 ? (wtSum / wtMax) * 100 : 0;
  };

  const getPS = (student: Student, prefix: string) => {
    const ptKeys = ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`);
    const ptSum = ptKeys.reduce((acc, k) => acc + (student.performanceScores?.[k] || 0), 0);
    const ptMax = ptKeys.reduce((acc, k) => acc + (selectedClassroom?.performanceMaxScores?.[k] || 0), 0);
    return ptMax > 0 ? (ptSum / ptMax) * 100 : 0;
  };

  const getAS = (student: Student, prefix: string) => {
    const stKeys = ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`);
    const stSum = stKeys.reduce((acc, k) => acc + (student.summativeScores?.[k] || 0), 0);
    const stMax = stKeys.reduce((acc, k, idx) => acc + (selectedClassroom?.summativeMaxScores?.[k] || (idx === 2 ? 50 : 20)), 0);
    return stMax > 0 ? (stSum / stMax) * 100 : 0;
  };

  const calculateInitialGrade = (student, prefix) => {
    if (!selectedClassroom) return 0;
    const weights = getWeights(selectedClassroom);
    
    const wtKeys = ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`);
    const ptKeys = ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`);
    const stKeys = ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`);

    const wtSum = wtKeys.reduce((acc, k) => acc + (student.writtenScores?.[k] || 0), 0);
    const wtMax = wtKeys.reduce((acc, k) => acc + (selectedClassroom.writtenMaxScores?.[k] || 0), 0);
    const wtPS = wtMax > 0 ? (wtSum / wtMax) * 100 : 0;

    const ptSum = ptKeys.reduce((acc, k) => acc + (student.performanceScores?.[k] || 0), 0);
    const ptMax = ptKeys.reduce((acc, k) => acc + (selectedClassroom.performanceMaxScores?.[k] || 0), 0);
    const ptPS = ptMax > 0 ? (ptSum / ptMax) * 100 : 0;

    const stSum = stKeys.reduce((acc, k) => acc + (student.summativeScores?.[k] || 0), 0);
    const stMax = stKeys.reduce((acc, k, idx) => acc + (selectedClassroom.summativeMaxScores?.[k] || (idx === 2 ? 50 : 20)), 0);
    const stPS = stMax > 0 ? (stSum / stMax) * 100 : 0;

    return (wtPS * weights.ww) + (ptPS * weights.pt) + (stPS * weights.qa);
  };

  const getTermGrade = (student, termPrefix) => {
    if (!selectedClassroom) return 0;
    
    const subject = selectedClassroom.subject;
    const components = subject === 'MAPEH' 
      ? ['Music', 'Arts', 'PE', 'Health'] 
      : subject === 'TLE' 
        ? ['ICT', 'Agriculture', 'Home Economics', 'Industrial Arts'] 
        : [null];

    let totalComponentTransmuted = 0;

    components.forEach(comp => {
      const compPrefix = comp ? `${comp}_` : '';
      const prefix = `${termPrefix}${compPrefix}`;
      totalComponentTransmuted += transmute(calculateInitialGrade(student, prefix));
    });

    return Math.round(totalComponentTransmuted / components.length);
  };

  const getComponentGrade = (student, termPrefix, comp) => {
    if (!selectedClassroom) return 0;
    const prefix = `${termPrefix}${comp ? `${comp}_` : ''}`;
    return transmute(calculateInitialGrade(student, prefix));
  };

  const selectedTerm = useMemo(() => {
    if (matrixTab === 'wppt2') return 'Term 2';
    if (matrixTab === 'wppt3') return 'Term 3';
    return 'Term 1';
  }, [matrixTab]);

  const activeKeys = useMemo(() => {
    const termPrefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
    const compPrefix = selectedComponent ? `${selectedComponent}_` : '';
    const prefix = `${termPrefix}${compPrefix}`;
    
    return {
      wt: ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`),
      pt: ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`),
      st: ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`)
    };
  }, [selectedTerm, selectedComponent]);

  const handleUpdateWrittenMaxScore = (wtKey: string, val: number) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          writtenMaxScores: {
            ...(c.writtenMaxScores || {}),
            [wtKey]: isNaN(val) ? 0 : val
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
            [ptKey]: isNaN(val) ? 0 : val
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
            [stKey]: isNaN(val) ? 0 : val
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
    
    // Emergency backdoor: if PIN entered is '8888', bypass PIN
    if (pinModalMode === 'authorize' && pinInput === '8888') {
      if (pendingAction) {
        pendingAction();
        setPendingAction(null);
      }
      setPinModalOpen(false);
      setPinInput('');
      return;
    }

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
    } else if (pinModalMode === 'change_pin') {
      if (setupStep === 1) {
        if (pinInput !== storedPin) {
          setPinError('Incorrect current PIN.');
          setPinInput('');
          return;
        }
        setSetupStep(2);
        setPinInput('');
      } else if (setupStep === 2) {
        if (pinInput.length < 4) {
          setPinError('New PIN must be 4 digits.');
          return;
        }
        setSetupPin(pinInput);
        setSetupStep(3);
        setPinInput('');
      } else {
        if (pinInput !== setupPin) {
          setPinError('New PINs do not match.');
          setPinInput('');
          return;
        }
        safeStorage.setItem("tm_master_lock_pin", setupPin);
        setStoredPin(setupPin);
        setPinModalOpen(false);
        setPinInput('');
        setSetupPin('');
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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Lock controls disabled for your role.");
      return;
    }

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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Creation disabled for your role.");
      return;
    }
    if (!newClassName.trim()) return;

    const newClass: Classroom = {
      id: `class-${Date.now()}`,
      name: newClassName.trim(),
      gradeLevel: newClassGrade,
      section: newClassSec.trim() || undefined,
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
    setShowAddClass(false);
  };

  // 2. DELETE CLASSROOM
  const handleDeleteClass = (id: string, bypassConfirm = false) => {
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Deletion disabled for your role.");
      return;
    }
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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Modifications disabled for your role.");
      return;
    }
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

  const handleToggleStudentEnrollment = (studentId: string) => {
    if (!selectedClassroom) return;
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Modifications disabled for your role.");
      return;
    }
    const updatedStudents = selectedClassroom.students.map(s => {
      if (s.id === studentId) {
        const cur = s.isEnrolled !== false;
        return { ...s, isEnrolled: !cur };
      }
      return s;
    });
    const updatedClassroom = { ...selectedClassroom, students: updatedStudents };
    const updatedClasses = classrooms.map(c => 
      c.id === selectedClassroom.id ? updatedClassroom : c
    );
    onUpdateClassrooms(updatedClasses);
    onSelectClassroom(updatedClassroom);
  };

  // NEW: Update Student Gender
  const handleUpdateStudentGender = (studentId: string, gender: 'Male' | 'Female') => {
    if (!selectedClassroom) return;
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Modifications disabled for your role.");
      return;
    }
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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Deletion disabled for your role.");
      return;
    }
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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Modifications disabled for your role.");
      return;
    }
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
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Modifications disabled for your role.");
      return;
    }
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

  // 7. BATCH PASTE RESPONSES (Comma or TAB delimited)
  // Format: Name, A, B, C, D...
  const handleBulkPaste = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDisplayOnly) {
      setErrorMessage("Viewing only: Bulk import disabled for your role.");
      return;
    }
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
        responses[q.id] = val; // Allow alphanumeric responses and numbers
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

  // Computes sorted students dynamically (Fixed Standard Grading Sheet Order: Males A-Z, then Females A-Z)
  const sortedStudents = React.useMemo(() => {
    if (!selectedClassroom) return [];
    const list = [...selectedClassroom.students];
    list.sort((a, b) => {
      const genA = a.gender || 'Male';
      const genB = b.gender || 'Male';
      if (genA !== genB) {
        return genA === 'Male' ? -1 : 1;
      }
      return (a.name || '').trim().localeCompare((b.name || '').trim(), undefined, { numeric: true, sensitivity: 'base' });
    });
    return list;
  }, [selectedClassroom]);

  // Computes sorted question columns dynamically (Fixed Chronological Sequential Order)
  const sortedQuestions = React.useMemo(() => {
    return selectedTestQuestions;
  }, [selectedTestQuestions]);

  // Filtered student list
  const filteredStudents = React.useMemo(() => {
    return sortedStudents.filter(s => {
      if (showEnrolledOnly && s.isEnrolled === false) return false;
      return s.name.toLowerCase().includes(studentSearch.toLowerCase());
    });
  }, [sortedStudents, studentSearch, showEnrolledOnly]);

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
    <div className="flex gap-6">
      <div className="flex-1 space-y-5 text-slate-800">
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-900 px-3 py-2 rounded-xl flex items-center justify-between gap-3 text-xs font-semibold animate-fade-in shadow-xs">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-pulse"></span>
            <span>{errorMessage}</span>
          </div>
          <button 
            type="button"
            onClick={() => setErrorMessage(null)} 
            className="text-red-500 hover:text-red-700 font-bold px-1.5 py-0.5 rounded hover:bg-red-100 transition-colors"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Print Settings Modal */}
      {showPrintSettings && (
        <div className="fixed inset-0 z-[10001] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings size={16} className="text-slate-600" />
                DepEd Report Settings
              </h3>
              <button onClick={() => setShowPrintSettings(false)} className="p-1 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer">
                <X size={18} className="text-slate-600" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-0.5">
                  <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Region</label>
                  <input 
                    type="text" 
                    value={schoolInfo.region} 
                    onChange={e => setSchoolInfo({...schoolInfo, region: e.target.value})}
                    className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                  />
                </div>
                <div className="space-y-0.5">
                  <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Division</label>
                  <input 
                    type="text" 
                    value={schoolInfo.division} 
                    onChange={e => setSchoolInfo({...schoolInfo, division: e.target.value})}
                    className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                  />
                </div>
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">District</label>
                <input 
                  type="text" 
                  value={schoolInfo.district} 
                  onChange={e => setSchoolInfo({...schoolInfo, district: e.target.value})}
                  className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                />
              </div>
              <div className="space-y-0.5">
                <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">School Name</label>
                <input 
                  type="text" 
                  value={schoolInfo.schoolName} 
                  onChange={e => setSchoolInfo({...schoolInfo, schoolName: e.target.value})}
                  className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-0.5">
                  <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">School ID</label>
                  <input 
                    type="text" 
                    value={schoolInfo.schoolId} 
                    onChange={e => setSchoolInfo({...schoolInfo, schoolId: e.target.value})}
                    className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                  />
                </div>
                <div className="space-y-0.5">
                  <label className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">Principal</label>
                  <input 
                    type="text" 
                    value={schoolInfo.principal} 
                    onChange={e => setSchoolInfo({...schoolInfo, principal: e.target.value})}
                    className="w-full text-xs p-2 border border-slate-300 rounded-lg outline-hidden focus:border-slate-500"
                  />
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button 
                onClick={() => setShowPrintSettings(false)}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-lg hover:bg-slate-800 shadow-sm transition-all cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Screen Print Overlay */}
      {showPrintMode && (
        <div className="fixed inset-0 z-[10000] bg-white overflow-y-auto print:static print:overflow-visible">
          {/* Print Toolbar (Hidden during actual print) */}
          <div className="sticky top-0 z-50 bg-slate-900 text-white p-3 flex items-center justify-between shadow-xl print:hidden">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setShowPrintMode(false)}
                className="p-2 hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
              <div>
                <h2 className="text-sm font-bold leading-none">Print Preview - DepEd Gradebook</h2>
                <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest font-black">
                  {selectedClassroom?.name} • {selectedTerm} • {selectedComponent || 'Consolidated'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button 
                onClick={() => setShowPrintSettings(true)}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-xs font-bold rounded-xl border border-white/10 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Settings size={14} />
                <span>Report Header Settings</span>
              </button>
              <button 
                onClick={() => window.print()}
                className="px-6 py-2 bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-500/20 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer size={16} />
                <span>Print Document</span>
              </button>
            </div>
          </div>

          {/* Actual Printable Document */}
          <div className="max-w-[1000px] mx-auto p-12 bg-white min-h-screen font-serif text-slate-900 print:p-0 print:max-w-none">
            {/* Header */}
            <div className="text-center space-y-1 mb-8">
              <div className="flex justify-center mb-4">
                <School size={48} className="text-slate-400 opacity-50" />
              </div>
              <p className="text-xs uppercase tracking-[.2em]">Republic of the Philippines</p>
              <p className="text-sm font-black uppercase tracking-widest">Department of Education</p>
              <p className="text-xs">{schoolInfo.region}</p>
              <p className="text-xs uppercase font-bold">{schoolInfo.division}</p>
              <p className="text-xs">{schoolInfo.district}</p>
              <h1 className="text-xl font-black mt-4 uppercase border-y-2 border-slate-900 py-2">{schoolInfo.schoolName}</h1>
              <p className="text-[10px] mt-1 italic">School ID: {schoolInfo.schoolId}</p>
            </div>

            <div className="grid grid-cols-2 gap-8 mb-6 border-b border-slate-200 pb-4">
              <div className="space-y-1">
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">Grade & Section:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{selectedClassroom?.name}</span></p>
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">Subject:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{selectedClassroom?.subject}</span></p>
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">Component:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{selectedComponent || 'General'}</span></p>
              </div>
              <div className="space-y-1 text-right">
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">School Year:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{schoolInfo.schoolYear}</span></p>
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">Term:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{selectedTerm}</span></p>
                <p className="text-xs"><span className="font-bold uppercase text-[9px] text-slate-500">Date Generated:</span> <span className="font-bold border-b border-slate-300 ml-2 px-2">{new Date().toLocaleDateString()}</span></p>
              </div>
            </div>

            <div className="text-center mb-6">
              <h2 className="text-lg font-black uppercase underline decoration-2 underline-offset-4">
                {matrixTab === 'summary' ? 'Summary of Term Grades' : `Class Record - ${selectedTerm}`}
              </h2>
            </div>

            {/* Students Table */}
            <table className="w-full border-collapse border-2 border-slate-900 text-[10px]">
              <thead>
                <tr className="bg-slate-100">
                  <th className="border border-slate-900 p-2 text-left w-12">No.</th>
                  <th className="border border-slate-900 p-2 text-left">Learner's Name (Surname, First Name, M.I.)</th>
                  {matrixTab === 'summary' ? (
                    <>
                      <th className="border border-slate-900 p-2 text-center w-10">TERM 1</th>
                      <th className="border border-slate-900 p-2 text-center w-10">TERM 2</th>
                      <th className="border border-slate-900 p-2 text-center w-10">TERM 3</th>
                      <th className="border border-slate-900 p-2 text-center w-12 font-black bg-slate-200">FINAL</th>
                      <th className="border border-slate-900 p-2 text-center w-10">CODE</th>
                      <th className="border border-slate-900 p-2 text-center w-24">LEVEL</th>
                      <th className="border border-slate-900 p-2 text-center w-16">STATUS</th>
                    </>
                  ) : (
                    <>
                      <th className="border border-slate-900 p-2 text-center w-12">WW</th>
                      <th className="border border-slate-900 p-2 text-center w-12">PT</th>
                      <th className="border border-slate-900 p-2 text-center w-12">QA</th>
                      <th className="border border-slate-900 p-2 text-center w-20 font-black bg-slate-200">Term Grade</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {/* Male Students */}
                <tr className="bg-active-theme/10">
                  <td colSpan={matrixTab === 'summary' ? 9 : 6} className="border border-slate-900 p-1.5 font-black text-[10px] italic tracking-widest text-emerald-400">MALE</td>
                </tr>
                {selectedClassroom?.students
                  .filter(s => {
                    if (showEnrolledOnly && s.isEnrolled === false) return false;
                    return s.gender === 'Male';
                  })
                  .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                  .map((student, idx) => {
                   const termPrefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
                   return (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="border border-slate-900 p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="border border-slate-900 p-2 uppercase">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold">{student.name}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleStudentEnrollment(student.id)}
                          disabled={isDisplayOnly}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-black tracking-wider uppercase transition-all cursor-pointer shrink-0 ${
                            student.isEnrolled !== false
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-300 hover:bg-slate-200'
                          }`}
                          title="Click to toggle enrollment status"
                        >
                          {student.isEnrolled !== false ? 'Enrolled' : 'Unenrolled'}
                        </button>
                      </div>
                    </td>
                    {matrixTab === 'summary' ? (
                      <>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, '').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, 'T2_').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, 'T3_').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-black bg-slate-100">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? finalRating.toFixed(0) : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[10px] font-bold">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).code : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[8px] leading-tight font-bold">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).level : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[9px] font-black uppercase">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).remark : '-';
                          })()}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getWS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getPS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getAS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-black bg-slate-100">
                          {getTermGrade(student, termPrefix).toFixed(0)}
                        </td>
                      </>
                    )}
                  </tr>
                )})}

                {/* Female Students */}
                <tr className="bg-rose-500/10">
                  <td colSpan={matrixTab === 'summary' ? 9 : 6} className="border border-slate-900 p-1.5 font-black text-[10px] italic tracking-widest text-rose-400">FEMALE</td>
                </tr>
                {selectedClassroom?.students
                  .filter(s => {
                    if (showEnrolledOnly && s.isEnrolled === false) return false;
                    return s.gender === 'Female';
                  })
                  .sort((a, b) => (a.name || '').localeCompare(b.name || ''))
                  .map((student, idx) => {
                   const termPrefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
                   return (
                  <tr key={student.id} className="hover:bg-slate-50 transition-colors">
                    <td className="border border-slate-900 p-2 text-center font-bold text-slate-500">{idx + 1}</td>
                    <td className="border border-slate-900 p-2 uppercase">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-bold">{student.name}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleStudentEnrollment(student.id)}
                          disabled={isDisplayOnly}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-black tracking-wider uppercase transition-all cursor-pointer shrink-0 ${
                            student.isEnrolled !== false
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                              : 'bg-slate-100 text-slate-500 border border-slate-300 hover:bg-slate-200'
                          }`}
                          title="Click to toggle enrollment status"
                        >
                          {student.isEnrolled !== false ? 'Enrolled' : 'Unenrolled'}
                        </button>
                      </div>
                    </td>
                    {matrixTab === 'summary' ? (
                      <>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, '').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, 'T2_').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getTermGrade(student, 'T3_').toFixed(0)}</td>
                        <td className="border border-slate-900 p-2 text-center font-black bg-slate-100">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? finalRating.toFixed(0) : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[10px] font-bold">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).code : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[8px] leading-tight font-bold">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).level : '-';
                          })()}
                        </td>
                        <td className="border border-slate-900 p-2 text-center text-[9px] font-black uppercase">
                          {(() => {
                            const finalRating = getFinalRating(student);
                            return finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).remark : '-';
                          })()}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getWS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getPS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-mono">{getAS(student, termPrefix).toFixed(1)}%</td>
                        <td className="border border-slate-900 p-2 text-center font-black bg-slate-100">
                          {getTermGrade(student, termPrefix).toFixed(0)}
                        </td>
                      </>
                    )}
                  </tr>
                )})}
              </tbody>
            </table>

            {/* Footer / Signatures */}
            <div className="mt-16 grid grid-cols-2 gap-20">
              <div className="text-center space-y-6">
                <p className="text-[10px] font-bold uppercase text-slate-500">Prepared by:</p>
                <div className="pt-8 border-t border-slate-900">
                  <p className="text-xs font-bold uppercase tracking-widest italic opacity-50">Teacher's Name / Signature</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 tracking-widest">Subject Teacher</p>
                </div>
              </div>
              <div className="text-center space-y-6">
                <p className="text-[10px] font-bold uppercase text-slate-500">Attested by:</p>
                <div className="pt-8 border-t border-slate-900">
                  <p className="text-xs font-bold uppercase tracking-widest">{schoolInfo.principal}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase mt-1 tracking-widest">School Head / Principal</p>
                </div>
              </div>
            </div>

            <div className="mt-20 text-center border-t border-slate-100 pt-4 opacity-50">
              <p className="text-[8px] tracking-[.3em] font-black uppercase text-slate-400">Generated via Antigravity ECR System • AI Studio Build</p>
            </div>
          </div>
        </div>
      )}

      {/* top grid for selectors and creators */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        
        {/* Left Column: Classroom List Finder */}
        <div className="bg-surface-theme rounded-xl border border-white/5 shadow-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
            <div className="flex items-center gap-2">
              <School className="text-indigo-400" size={18} />
              <h2 className="font-bold text-white font-sans text-sm">eClass Record Finder</h2>
            </div>
            
            
          </div>

          {/* Add Classroom Form */}
          {showAddClass && (
            <form onSubmit={handleCreateClass} className="bg-surface-theme p-5 rounded-2xl space-y-4 shadow-lg border border-white/5">
              <div className="text-xs font-bold text-slate-700">Configure New Class</div>
              <div>
                <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Class Name</label>
                <input
                  type="text"
                  placeholder="e.g. Science Grade 10 - Sec C"
                  className="w-full text-xs px-3 py-2 bg-white border border-gray-200 rounded-lg text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-indigo-100 focus:border-indigo-600 outline-hidden"
                  value={newClassName}
                  onChange={e => setNewClassName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Reportorial / School Year</label>
                <select
                  className="w-full text-xs px-3 py-2 bg-slate-900/50 border border-white/5 rounded-lg outline-hidden font-bold text-white"
                  value={newClassSchoolYear}
                  onChange={e => setNewClassSchoolYear(e.target.value)}
                  id="select-new-class-school-year"
                >
                  {schoolYears.map(sy => (
                    <option key={sy} value={sy}>{sy}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Grade Level</label>
                  <select
                    className="w-full text-xs px-3 py-2 bg-slate-900/50 border border-white/5 rounded-lg text-white outline-hidden"
                    value={newClassGrade}
                    onChange={e => setNewClassGrade(e.target.value)}
                  >
                    {["Kinder", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "College"].map(grade => (
                      <option key={grade} value={grade}>{grade === 'Kinder' ? 'Kindergarten' : `Grade ${grade}`}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">Section (Opt)</label>
                  <input
                    type="text"
                    placeholder="e.g. Venus"
                    className="w-full text-xs px-3 py-2 bg-slate-900/50 border border-white/5 rounded-lg text-white placeholder-slate-500 outline-hidden"
                    value={newClassSec}
                    onChange={e => setNewClassSec(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddClass(false)}
                  className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="text-xs px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs"
                >
                  Save Class
                </button>
              </div>
            </form>
          )}

          {/* Key Stage Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl mb-4 border border-slate-200 shadow-3xs overflow-x-auto no-scrollbar">
            {allowedKeyStages.map(ks => (
              <button
                key={ks}
                onClick={() => setKeyStageFilter(ks)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                  keyStageFilter === ks 
                    ? 'bg-white text-indigo-600 shadow-sm border border-indigo-100' 
                    : 'text-slate-500 hover:bg-white/50'
                }`}
              >
                {ks === 'All' ? 'All Classes' : 
                 ks === 'KS1' ? 'Key Stage 1 (K-3)' :
                 ks === 'KS2' ? 'Key Stage 2 (4-6)' :
                 ks === 'KS3' ? 'Key Stage 3 (JHS)' :
                 'Key Stage 4 (SHS)'}
              </button>
            ))}
          </div>

          {/* Quick List Selector */}
          <div className="space-y-2 max-h-[450px] overflow-y-auto pr-1 custom-theme-scrollbar">
            {filteredClassroomsByTeacher.map(c => {
              const isActive = selectedClassroom?.id === c.id;
              return (
                <div
                  key={c.id}
                  onClick={() => onSelectClassroom(c)}
                  className={`group p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    isActive 
                      ? 'bg-active-theme shadow-lg ring-1 ring-white/10' 
                      : 'hover:bg-slate-50/10 border-white/5 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isActive ? 'bg-white/10 text-white' : 'bg-white/5 text-slate-500'}`}>
                      <Users size={16} />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h3 className="text-xs font-semibold tracking-tight">{c.name}</h3>
                        {c.schoolYear && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200 uppercase font-mono">
                            {c.schoolYear}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                        Grade {c.gradeLevel} • {c.students.length} Student{c.students.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  
                   {classrooms.length > 1 && (
                    <div className="flex items-center gap-1">
                      {classIdToConfirm === c.id ? (
                        <div className="flex items-center gap-1 bg-red-50 border border-red-200 p-0.5 rounded text-[8px] animate-fade-in text-red-700">
                          <span className="font-bold">Erase?</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClass(c.id, true);
                            }}
                            className="px-1 py-0.2 rounded bg-red-600 hover:bg-red-700 text-white font-bold"
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setClassIdToConfirm(null);
                            }}
                            className="px-1 py-0.2 rounded bg-slate-150 hover:bg-slate-200 text-slate-700 border border-slate-300"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClass(c.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-red-400 hover:text-red-600 hover:bg-red-50 transition-all font-bold"
                          title="Delete Class"
                        >
                          <Trash2 size={13} />
                        </button>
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
          <div className="lg:col-span-2 bg-surface-theme rounded-xl border border-white/5 shadow-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/5 gap-3">
              <div>
                <h2 className="font-bold text-white flex items-center gap-2">
                  <span className="badge-info-theme text-xs px-2.5 py-1 rounded-lg font-mono font-black shadow-sm">
                    Class: {selectedClassroom.name}
                  </span>
                  {selectedClassroom.subject && (
                    <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded border border-slate-200 font-bold uppercase tracking-wider">
                      {selectedClassroom.subject}
                    </span>
                  )}
                </h2>
                <p className="text-xs text-slate-500 mt-1 max-w-lg font-medium">
                  {selectedClassroom.subjectDescription || "Manage Written Works (WW), Performance Tasks (PT), and encode grades."}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPrintMode(true)}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 flex items-center gap-1 font-medium transition-colors cursor-pointer"
                  title="Print DepEd-Compliant Gradebook"
                >
                  <Printer size={14} />
                  <span>Print Mode</span>
                </button>
                <button
                  type="button"
                  disabled={isMatrixLocked}
                  onClick={() => setShowBulkPaste(!showBulkPaste)}
                  className={`text-xs px-2.5 py-1.5 rounded-lg border flex items-center gap-1 font-medium transition-colors ${
                    isMatrixLocked
                      ? 'border-slate-150 bg-slate-50 text-slate-400 cursor-not-allowed opacity-65'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                  title={isMatrixLocked ? "Unlock active gradebook response matrix to parse student records" : "Bulk Import Paste"}
                >
                  <FileSpreadsheet size={14} />
                  <span>Bulk Import Paste</span>
                </button>
              </div>
            </div>

            {isMatrixLocked && (
              <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-xs font-semibold flex items-center gap-2 animate-fade-in shadow-xs">
                <Lock size={15} className="text-amber-600 shrink-0" />
                <span>Active gradebook responses matrix is currently <strong>LOCKED</strong>. Additions, edits, and student deletions are disabled for this session. Use the lock controls below to unlock if editing is required.</span>
              </div>
            )}

            {/* Bulk copy paste helper */}
            {showBulkPaste && !isMatrixLocked && (
            <form onSubmit={handleBulkPaste} className="bg-surface-theme p-5 rounded-2xl space-y-4 shadow-lg border border-white/5">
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
            )}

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

              {/* Enrolled Only Toggle & Search Box */}
              <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-lg border border-gray-200">
                  <input
                    type="checkbox"
                    id="ecrShowEnrolledToggle"
                    checked={showEnrolledOnly}
                    onChange={(e) => setShowEnrolledOnly(e.target.checked)}
                    className="accent-indigo-600 rounded cursor-pointer w-3.5 h-3.5"
                  />
                  <label htmlFor="ecrShowEnrolledToggle" className="text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                    Enrolled Only ({selectedClassroom?.students.filter(s => s.isEnrolled !== false).length || 0})
                  </label>
                </div>
                <div className="w-full sm:w-52 shrink-0">
                  <input
                    type="text"
                    placeholder="Search roster/student..."
                    className="w-full text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-slate-800 outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-3xs animate-fade-in"
                    value={studentSearch}
                    onChange={e => setStudentSearch(e.target.value)}
                  />
                </div>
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

              {/* Freeze Pane Button */}
              {selectedClassroom && (
                <button
                  type="button"
                  id="btn-toggle-freeze-pane"
                  onClick={() => setIsFrozen(!isFrozen)}
                  className={`text-xs px-3 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer ${
                    isFrozen
                      ? 'bg-slate-800 text-indigo-400 border border-slate-700'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border border-gray-200'
                  }`}
                  title={isFrozen ? "Disable sticky columns/rows freezing" : "Enable sticky columns/rows freezing (LRN & Name)"}
                >
                  <Tag size={13} className={isFrozen ? 'rotate-45 text-indigo-400' : 'text-slate-400'} />
                  <span>{isFrozen ? 'Freeze R1C2: On' : 'Freeze R1C2: Off'}</span>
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

              {/* Toggle Full View Mode */}
              {onToggleFullView && (
                <button
                  type="button"
                  onClick={onToggleFullView}
                  className="text-xs px-3 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer bg-slate-800 hover:bg-slate-700 text-slate-200"
                  title={isFullView ? "Exit Full View" : "Enter Full View"}
                >
                  {isFullView ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                  <span className="hidden sm:inline">{isFullView ? 'Exit Full View' : 'Full View'}</span>
                </button>
              )}

              {/* 3-Term Grading Guide Button */}
              <button
                type="button"
                onClick={() => setShowThreeTermGuide(true)}
                className="text-xs px-3 py-1.5 rounded-lg font-bold flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer bg-emerald-700 hover:bg-emerald-600 text-white"
                title="View 3-Term Grading Guide & Focus Areas (Written Works, Performance Tasks, Summative Tests)"
              >
                <BookOpen size={13} />
                <span>3-Term Grading Guide</span>
              </button>

              {/* PIN Lock Settings Toggle */}
              <button
                type="button"
                onClick={() => {
                  console.log("Toggle sidebar clicked, current:", showSidebar);
                  setShowSidebar(!showSidebar);
                }}
                className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                  showSidebar
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                }`}
                title="Toggle statistics sidebar"
              >
                <PanelLeft size={12} className={showSidebar ? 'text-emerald-600' : 'text-slate-400'} />
                <span>{showSidebar ? 'HIDE STATS' : 'SHOW STATS'}</span>
              </button>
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
              {/* Component Selector for MAPEH/TLE */}
              {(selectedClassroom?.subject === 'MAPEH' || selectedClassroom?.subject === 'TLE') && matrixTab !== 'summary' && (
                <div className="flex items-center gap-2 mb-2 p-1 bg-indigo-50/50 rounded-xl w-fit">
                  <div className="px-3 py-1 text-[10px] font-bold text-indigo-400 uppercase tracking-widest">Component</div>
                  <div className="flex items-center gap-1">
                    {(selectedClassroom.subject === 'MAPEH' ? ['Music', 'Arts', 'PE', 'Health'] : ['ICT', 'Agriculture', 'Home Economics', 'Industrial Arts']).map(comp => (
                      <button
                        key={comp}
                        type="button"
                        onClick={() => setSelectedComponent(comp)}
                        className={`px-3 py-1.5 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                          selectedComponent === comp
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-indigo-400 hover:text-indigo-700 hover:bg-indigo-100/50'
                        }`}
                      >
                        {comp}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-baseline sm:items-center justify-between gap-3">
                <div className="flex items-end gap-1 px-2 pt-1 border-b border-slate-300 bg-slate-200 shadow-inner">
                  
                  {/* Term 1 */}
                  <button
                    type="button"
                    onClick={() => setMatrixTab('wppt')}
                    className={`px-4 py-2 text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border-x border-t relative -mb-[1px] ${
                      matrixTab === 'wppt'
                        ? 'bg-white text-indigo-700 border-slate-300 rounded-t-lg z-10 shadow-[0_-2px_0_#4f46e5]'
                        : 'bg-slate-200 text-slate-500 border-transparent hover:bg-slate-100 rounded-t-lg'
                    }`}
                  >
                    <FileSpreadsheet size={13} />
                    <span>Sheet 1: TERM 1</span>
                  </button>

                  {/* Term 2 */}
                  <button
                    type="button"
                    onClick={() => setMatrixTab('wppt2')}
                    className={`px-4 py-2 text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border-x border-t relative -mb-[1px] ${
                      matrixTab === 'wppt2'
                        ? 'bg-white text-indigo-700 border-slate-300 rounded-t-lg z-10 shadow-[0_-2px_0_#4f46e5]'
                        : 'bg-slate-200 text-slate-500 border-transparent hover:bg-slate-100 rounded-t-lg'
                    }`}
                  >
                    <FileSpreadsheet size={13} />
                    <span>Sheet 2: TERM 2</span>
                  </button>

                  {/* Term 3 */}
                  <button
                    type="button"
                    onClick={() => setMatrixTab('wppt3')}
                    className={`px-4 py-2 text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border-x border-t relative -mb-[1px] ${
                      matrixTab === 'wppt3'
                        ? 'bg-white text-indigo-700 border-slate-300 rounded-t-lg z-10 shadow-[0_-2px_0_#4f46e5]'
                        : 'bg-slate-200 text-slate-500 border-transparent hover:bg-slate-100 rounded-t-lg'
                    }`}
                  >
                    <FileSpreadsheet size={13} />
                    <span>Sheet 3: TERM 3</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMatrixTab('summary')}
                    className={`px-4 py-2 text-[11px] font-bold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap border-x border-t relative -mb-[1px] ${
                      matrixTab === 'summary'
                        ? 'bg-white text-indigo-700 border-slate-300 rounded-t-lg z-10 shadow-[0_-2px_0_#4f46e5]'
                        : 'bg-slate-200 text-slate-500 border-transparent hover:bg-slate-100 rounded-t-lg'
                    }`}
                  >
                    <Book size={13} />
                    <span>Summary: {selectedClassroom?.levelType === 'SHS' ? 'SEMESTRAL' : 'GRADE'}</span>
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
                {matrixTab === 'summary' ? (
                  "Consolidated Grade Summary showing term grades and final ratings for all students in the classroom."
                ) : matrixTab === 'mcq' ? (
                  "Input option keys (A, B, C...) for multiple-choice diagnostic item analysis. Live calculations updated instanstly."
                ) : (
                  "Record numerical task scores with given dates. Sums & scores recalculate live."
                )}
              </div>
            </div>

            {/* Row 3: Active Roster Layout Controls */}
            <div className="flex flex-wrap items-center gap-3 p-3 bg-slate-50 border border-slate-200/60 rounded-xl text-[11px] font-semibold text-slate-600">
              <div className="flex items-center gap-1.5 text-slate-500 uppercase tracking-wider text-[9px] font-extrabold mr-1 shrink-0">
                <Settings size={12} className="text-slate-400" />
                <span>Roster Display Settings:</span>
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
                    
                    {/* No OMR Scanner button in gradesheet */}
                  </div>
                </div>
              )}
            </div>
          )}

          <style>{`
            .freeze-disabled .sticky {
              position: static !important;
            }
          `}</style>
          <div 
            style={{ maxHeight: maxRosterDisplayRows === '5' ? '300px' : '580px' }}
            className={`overflow-auto border border-gray-300 rounded-xl shadow-xs relative custom-gradebook-scrollbar bg-white ${isFrozen ? '' : 'freeze-disabled'}`}
          >
            <table className="w-full text-left border-separate border-spacing-0 table-auto border-t border-l border-slate-300 select-none">
              <thead>
                {matrixTab === 'summary' ? (
                  <tr className="bg-slate-100 text-[11px] font-bold text-slate-600 animate-fade-in">
                    <th className="w-10 py-2 px-1 border-r border-b border-slate-300 bg-slate-200 sticky left-0 top-0 z-40 text-center text-slate-400 font-mono">#</th>
                    <th 
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px`, left: '40px' }}
                      className="py-2 px-3 border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center gap-1.5 uppercase tracking-tighter">
                        <span>Student Name</span>
                      </div>
                    </th>
                    <th 
                      style={{ left: `${nameColumnWidth + 40}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                      className="py-2 px-1 text-center border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center justify-center gap-0.5 text-[11px] uppercase tracking-tighter">
                        <span>Sex</span>
                      </div>
                    </th>
                     <th className="py-2 px-2 text-center bg-indigo-50 text-indigo-900 font-black min-w-[100px] border-r border-b border-slate-300 sticky top-0 z-20">
                      TERM 1 GRADE
                    </th>
                    <th className="py-2 px-2 text-center bg-indigo-50 text-indigo-900 font-black min-w-[100px] border-r border-b border-slate-300 sticky top-0 z-20">
                      TERM 2 GRADE
                    </th>
                    <th className="py-2 px-2 text-center bg-indigo-50 text-indigo-900 font-black min-w-[100px] border-r border-b border-slate-300 sticky top-0 z-20">
                      TERM 3 GRADE
                    </th>
                    {(selectedClassroom.subject === 'MAPEH' || selectedClassroom.subject === 'TLE') && (selectedClassroom.subject === 'MAPEH' ? ['Music', 'Arts', 'PE', 'Health'] : ['ICT', 'Agriculture', 'Home Economics', 'Industrial Arts']).map(comp => (
                      <th key={comp} className="py-2 px-2 text-center bg-slate-100 text-slate-700 font-bold min-w-[90px] border-r border-b border-slate-300 sticky top-0 z-20 uppercase text-[8px] leading-tight">
                        {comp}<br/>(FINAL AVG)
                      </th>
                    ))}
                    <th className="py-2 px-2 text-center bg-emerald-100 text-emerald-900 font-black min-w-[120px] border-r border-b border-slate-300 sticky top-0 z-20">
                      FINAL RATING
                    </th>
                    <th className="py-2 px-2 text-center bg-emerald-50 text-emerald-900 font-bold min-w-[60px] border-r border-b border-slate-300 sticky top-0 z-20 text-[10px]">
                      CODE
                    </th>
                    <th className="py-2 px-2 text-center bg-emerald-50 text-emerald-900 font-bold min-w-[140px] border-r border-b border-slate-300 sticky top-0 z-20 text-[10px]">
                      LEVEL
                    </th>
                    <th className="py-2 px-2 text-center bg-emerald-50 text-emerald-900 font-bold min-w-[100px] border-r border-b border-slate-300 sticky top-0 z-20 text-[10px]">
                      STATUS
                    </th>
                  </tr>
                ) : matrixTab === 'mcq' ? (
                  <tr className="bg-slate-100 text-[11px] font-bold text-slate-600">
                    <th className="w-10 py-2 px-1 border-r border-b border-slate-300 bg-slate-200 sticky left-0 top-0 z-40 text-center text-slate-400 font-mono">#</th>
                    <th 
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px`, left: '40px' }}
                      className="py-2 px-3 border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center gap-1.5 uppercase tracking-tighter">
                        <span>Student Name</span>
                      </div>
                    </th>
                    <th 
                      style={{ left: `${nameColumnWidth + 40}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                      className="py-2 px-1 text-center border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center justify-center gap-0.5 text-[11px] uppercase tracking-tighter">
                        <span>Sex</span>
                      </div>
                    </th>
                    <th 
                      style={{ left: `${nameColumnWidth + 40 + 72}px` }}
                      className="py-2 px-3 text-center w-[90px] min-w-[90px] max-w-[90px] border-r border-b border-slate-300 bg-indigo-50 text-indigo-950 font-bold sticky top-0 z-30 sticky-score-column shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center justify-center gap-1 uppercase tracking-tighter">
                        <span>Score</span>
                      </div>
                    </th>
                    {sortedQuestions.map((q, idx) => {
                      const rate = selectedClassroom ? getQuestionCorrectness(q, selectedClassroom.students) : 0;
                      return (
                        <th 
                          key={q.id} 
                          className="py-2 px-1.5 text-center min-w-[65px] border-r border-b border-slate-300 font-mono sticky top-0 z-20 bg-slate-100" 
                          title={`${q.text}\n\nPass Rate: ${(rate * 100).toFixed(0)}%`}
                        >
                          <div className="flex items-center justify-center gap-0.5">
                            <span>{q.id}</span>
                          </div>
                          <span className="block text-[8px] text-gray-400 font-normal mt-0.5">Key: {q.correctResponse}</span>
                        </th>
                      );
                    })}
                  </tr>
                ) : (
                  <tr className="bg-slate-100 text-[11px] font-bold text-slate-600">
                    <th className="w-10 py-2 px-1 border-r border-b border-slate-300 bg-slate-200 sticky left-0 top-0 z-40 text-center text-slate-400 font-mono">#</th>
                    <th 
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px`, left: '40px' }}
                      className="py-2 px-3 border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center gap-1.5 uppercase tracking-tighter">
                        <span>Student Name</span>
                      </div>
                    </th>
                    <th 
                      style={{ left: `${nameColumnWidth + 40}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                      className="py-2 px-1 text-center border-r border-b border-slate-300 sticky top-0 z-30 bg-slate-100 shadow-[1px_0_0_#cbd5e1]"
                    >
                      <div className="flex items-center justify-center gap-0.5 text-[11px] uppercase tracking-tighter">
                        <span>Sex</span>
                      </div>
                    </th>

                    {/* 5 Written Tasks headers */}
                    {activeKeys.wt.map((wtKey, idx) => {
                      const maxScore = selectedClassroom.writtenMaxScores?.[wtKey] ?? 0;
                      const dateGiven = selectedClassroom.writtenDatesGiven?.[wtKey] ?? '';
                      return (
                        <th 
                          key={wtKey}
                          className="py-2 text-center min-w-[140px] border-r border-b border-slate-300 bg-emerald-50 text-emerald-950 sticky top-0 z-20"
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

                    <th className="py-2 px-2 text-center bg-teal-500 text-white font-black min-w-[85px] border-r border-b border-slate-300 sticky top-0 z-20">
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
                          className="py-2 text-center min-w-[140px] border-r border-b border-slate-300 bg-amber-50 text-amber-950 sticky top-0 z-20"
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

                    <th className="py-2 px-2 text-center bg-orange-600 text-white font-black min-w-[85px] border-r border-b border-slate-300 sticky top-0 z-20">
                      <div className="text-[9.5px] text-white font-black">TOTAL PT</div>
                      <div className="text-[7.5px] text-white/95 font-bold leading-normal">Summing</div>
                    </th>

                    {/* Summative 1, Summative 2, and Term Exam headers */}
                    {activeKeys.st.map((stKey, idx) => {
                      const label = idx === 2 ? 'Term Exam' : `Summative ${idx + 1}`;
                      const defaultMax = idx === 2 ? 50 : 20;
                      const maxScore = selectedClassroom.summativeMaxScores?.[stKey] ?? defaultMax;
                      const linkedTest = tests?.find(t => 
                        t.testCategory === 'graded' && 
                        t.linkedGradesheetColumn === stKey &&
                        (t.subject || '').toLowerCase() === (selectedClassroom.subject || '').toLowerCase()
                      );
                      return (
                        <th 
                          key={stKey}
                          className="py-2 text-center min-w-[120px] border-r border-b border-slate-300 bg-blue-50 text-blue-950 sticky top-0 z-20"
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
                                disabled={isMatrixLocked || (!!linkedTest && !isAdviserOfSelected)}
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

                    <th className="py-2 px-2 text-center bg-indigo-700 text-white font-black min-w-[95px] sticky top-0 z-20 border-r border-b border-slate-300">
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
                  filteredStudents.map((student, sIdx) => {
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
                            ? 'bg-indigo-50 shadow-inner' 
                            : sIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'
                        }`}
                      >
                        {/* Excel Row Number */}
                        <td className="py-1 px-1 border-r border-b border-slate-300 bg-slate-100 sticky left-0 z-20 text-center text-[10px] text-slate-400 font-mono">
                          {sIdx + 1}
                        </td>
                        {/* Student Name and Editing */}
                        <td 
                          style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px`, left: '40px' }}
                          className={`py-1 px-2.5 font-semibold text-gray-800 border-r border-b border-slate-300 sticky z-10 transition-colors shadow-[1px_0_0_#cbd5e1] sticky-student-name ${focusedStudentId === student.id ? 'bg-indigo-50' : 'bg-white group-hover/student:bg-slate-50'}`}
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
                                  onClick={() => setSelectedStudentForSummary(student)}
                                  className="truncate min-w-0 pr-1 text-[15px] font-semibold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer leading-snug" 
                                  title={`${student.name} - Click to view progress and summary`}
                                >
                                  {student.name}
                                </span>
                                {studentIdToConfirm === student.id ? (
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
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Dedicated Sex/Gender Column */}
                        <td 
                          style={{ left: `${nameColumnWidth + 40}px`, width: '72px', minWidth: '72px', maxWidth: '72px' }}
                          className={`py-1 px-1 text-center border-r border-b border-slate-300 sticky z-10 sticky-sex-column shadow-[1px_0_0_#cbd5e1] ${focusedStudentId === student.id ? 'bg-indigo-50' : 'bg-white'}`}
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
                        {matrixTab === 'summary' ? (
                          <>
                            <td className="py-2 px-3 text-center border-r border-b border-slate-200 bg-white">
                              {(() => {
                                const t1 = getTermGrade(student, '');
                                return (
                                  <div className="font-mono text-[11px] font-black text-slate-800">
                                    {t1 > 0 ? `${t1.toFixed(1)}%` : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-2 px-3 text-center border-r border-b border-slate-200 bg-white">
                              {(() => {
                                const t2 = getTermGrade(student, 'T2_');
                                return (
                                  <div className="font-mono text-[11px] font-black text-slate-800">
                                    {t2 > 0 ? `${t2.toFixed(1)}%` : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-2 px-3 text-center border-r border-b border-slate-200 bg-white">
                              {(() => {
                                const t3 = getTermGrade(student, 'T3_');
                                return (
                                  <div className="font-mono text-[11px] font-black text-slate-800">
                                    {t3 > 0 ? `${t3.toFixed(1)}%` : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                            {(selectedClassroom.subject === 'MAPEH' || selectedClassroom.subject === 'TLE') && (selectedClassroom.subject === 'MAPEH' ? ['Music', 'Arts', 'PE', 'Health'] : ['ICT', 'Agriculture', 'Home Economics', 'Industrial Arts']).map(comp => (
                              <td key={comp} className="py-2 px-3 text-center border-r border-b border-slate-200 bg-slate-50/30">
                                {(() => {
                                  const t1 = getComponentGrade(student, '', comp);
                                  const t2 = getComponentGrade(student, 'T2_', comp);
                                  const t3 = getComponentGrade(student, 'T3_', comp);
                                  let count = 0; let sum = 0;
                                  if (t1 > 0) { sum += t1; count++; }
                                  if (t2 > 0) { sum += t2; count++; }
                                  if (t3 > 0) { sum += t3; count++; }
                                  const avg = count > 0 ? sum / count : 0;
                                  return (
                                    <div className="font-mono text-[10px] font-bold text-slate-600">
                                      {avg > 0 ? `${avg.toFixed(1)}%` : '-'}
                                    </div>
                                  );
                                })()}
                              </td>
                            ))}
                            <td className="py-2 px-3 text-center border-r border-b border-slate-200 bg-emerald-50/50">
                              {(() => {
                                const finalRating = getFinalRating(student);
                                return (
                                  <div className="font-mono text-[12px] font-black text-emerald-800">
                                    {finalRating > 0 ? `${finalRating.toFixed(1)}%` : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-2 px-2 text-center border-r border-b border-slate-200 bg-white">
                              {(() => {
                                const finalRating = getFinalRating(student);
                                return (
                                  <div className={`text-[9px] font-bold ${finalRating >= 75 ? 'text-slate-600' : 'text-red-600'}`}>
                                    {finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).level : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                            <td className="py-2 px-2 text-center border-r border-b border-slate-200 bg-white">
                              {(() => {
                                const finalRating = getFinalRating(student);
                                return (
                                  <div className={`text-[10px] font-black ${finalRating >= 75 ? 'text-teal-600' : 'text-red-600 uppercase'}`}>
                                    {finalRating > 0 ? getGradeMapping(finalRating, selectedClassroom.gradeLevel).remark : '-'}
                                  </div>
                                );
                              })()}
                            </td>
                          </>
                        ) : matrixTab === 'mcq' ? (
                          <>
                            {/* Sum of Correct Responses Column */}
                            <td 
                              style={{ left: `${nameColumnWidth + 40 + 72}px` }}
                              className={`py-1.5 px-2.5 text-center border-r border-b border-slate-300 sticky z-10 w-[90px] min-w-[90px] max-w-[90px] shadow-[1px_0_0_#cbd5e1] sticky-score-column transition-colors ${focusedStudentId === student.id ? 'bg-indigo-50' : 'bg-white'}`}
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
                                <td key={q.id} className={`py-1.5 px-1 border-r border-b border-slate-300 text-center ${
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
                                <td key={wtKey} className={`py-2 px-1 text-center border-r border-b border-slate-300 ${student.manualOverrides?.[wtKey] ? 'bg-amber-100/30' : 'bg-emerald-50/5'}`}>
                                  <input
                                    type="number"
                                    min="0"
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
                                        // Removed strict capping at maxScore to allow typing when max is 0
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
                            <td className="py-2 px-3 text-center border-r border-b border-slate-300 bg-teal-50/30">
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
                                <td key={ptKey} className={`py-2 px-1 text-center border-r border-b border-slate-300 ${student.manualOverrides?.[ptKey] ? 'bg-amber-100/30' : 'bg-orange-50/5'}`}>
                                  <input
                                    type="number"
                                    min="0"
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
                                        // Removed strict capping at maxScore to allow typing when max is 0
                                        handleUpdatePerformanceScore(student.id, ptKey, v);
                                      }
                                    }}
                                    className={`w-14 text-center text-[11px] font-bold font-mono py-1 px-1 border border-orange-100/80 rounded focus:ring-1 focus:ring-orange-500 hover:border-orange-300 disabled:opacity-65 ${student.manualOverrides?.[ptKey] ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-white text-orange-900'}`}
                                  />
                                </td>
                              );
                            })}

                            {/* Total PT Sum and Percentage */}
                            <td className="py-2 px-3 text-center border-r border-b border-slate-300 bg-amber-50/30">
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
                            <td className="py-2 px-3 text-center border-r border-b border-slate-300 bg-indigo-50/30">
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
                               const linkedTest = tests?.find(t => 
                                 t.testCategory === 'graded' && 
                                 t.linkedGradesheetColumn === stKey &&
                                 (t.subject || '').toLowerCase() === (selectedClassroom.subject || '').toLowerCase()
                               );
                               return (
                                 <td 
                                   key={stKey} 
                                   className={`py-2 px-1 text-center border-r border-b border-slate-300 transition-colors ${
                                     linkedTest ? 'bg-emerald-50/25 border-emerald-50' : 'bg-blue-50/5'
                                   }`}
                                 >
                                   <div className="flex flex-col items-center gap-0.5">
                                     <input
                                       type="number"
                                       min="0"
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
                                           // Removed strict capping at maxScore to allow typing when max is 0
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
                            <td className="py-2 px-3 text-center border-r border-b border-slate-300 bg-indigo-100/40">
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

        {selectedClassroom && (matrixTab.startsWith('wppt')) && (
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

      {/* OMR Recognizer removed from gradesheet */}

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
                  {pinModalMode === 'change_pin' && "Change Lock PIN"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPinModalOpen(false);
                  setSetupStep(1); // Reset for next open
                }}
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
                  <button onClick={() => { setPinModalMode('change_pin'); setSetupStep(1); }} className="text-[10px] text-indigo-600 font-bold mt-2">Change PIN / Forgot PIN?</button>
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

              {pinModalMode === 'change_pin' && (
                <div>
                  <p className="text-xs text-slate-600 font-medium">
                    {setupStep === 1 ? "Enter your CURRENT 4-digit security PIN." 
                     : setupStep === 2 ? "Enter a NEW 4-digit security PIN."
                     : "Confirm your NEW 4-digit security PIN."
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
                  (pinModalMode === 'authorize' || pinModalMode === 'settings' || pinModalMode === 'change_pin')
                    ? pinInput
                    : setupStep === 1 ? setupPin : setupVerifyPin
                }
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setPinError('');
                  if (pinModalMode === 'authorize' || pinModalMode === 'settings' || pinModalMode === 'change_pin') {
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
                    {pinModalMode === 'change_pin' && (setupStep === 1 ? "Verify Current" : setupStep === 2 ? "Set New PIN" : "Confirm New PIN")}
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

      {/* Student Summary Modal */}
      <StudentSummaryModal
        isOpen={!!selectedStudentForSummary}
        onClose={() => setSelectedStudentForSummary(null)}
        student={selectedStudentForSummary}
        classroom={selectedClassroom}
        t1={selectedStudentForSummary ? getTermGrade(selectedStudentForSummary, '') : 0}
        t2={selectedStudentForSummary ? getTermGrade(selectedStudentForSummary, 'T2_') : 0}
        t3={selectedStudentForSummary ? getTermGrade(selectedStudentForSummary, 'T3_') : 0}
      />

      {/* Quick Edit Responses Modal */}
      {quickEditStudent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 bg-slate-950/90 backdrop-blur-2xl animate-fade-in no-print overflow-hidden">
          <div className="bg-white w-full h-full flex flex-col relative">
            {/* Ultra-Modern Header */}
            <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-20 shadow-sm">
              <div className="flex items-center gap-8">
                <div className={`w-20 h-20 rounded-[2rem] flex items-center justify-center font-black text-3xl text-white ${getAvatarGradient(quickEditStudent.id)} shadow-2xl border-4 border-white rotate-3`}>
                  {quickEditStudent.avatar ? (
                    <img src={quickEditStudent.avatar} className="w-full h-full rounded-[2rem] object-cover" alt="" />
                  ) : getInitials(quickEditStudent.name)}
                </div>
                <div>
                  <div className="flex items-center gap-4">
                    <h3 className="text-4xl font-black text-slate-900 leading-tight tracking-tighter uppercase">Response Matrix</h3>
                    <span className="px-4 py-1.5 bg-indigo-500 text-white text-[10px] font-black uppercase tracking-[0.3em] rounded-2xl shadow-lg shadow-indigo-500/20">Input Mode</span>
                  </div>
                  <div className="flex items-center gap-3 mt-3">
                    <div className="flex items-center gap-2 px-3 py-1 bg-slate-900 text-white rounded-xl text-xs font-bold">
                      <User size={14} />
                      {quickEditStudent.name}
                    </div>
                    <span className="text-slate-300 font-black">/</span>
                    <div className="flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-600 rounded-xl text-xs font-bold border border-indigo-100">
                      <BookOpen size={14} />
                      {selectedTest?.title || 'Active Evaluation'}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="hidden lg:flex flex-col items-end">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Completion Progress</span>
                  <div className="flex items-center gap-4">
                    <div className="w-48 h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 transition-all duration-500" 
                        style={{ width: `${(Object.keys(quickEditResponses).length / sortedQuestions.length) * 100}%` }}
                      ></div>
                    </div>
                    <span className="text-xl font-black text-slate-900 font-mono">
                      {Math.round((Object.keys(quickEditResponses).length / (sortedQuestions.length || 1)) * 100)}%
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => setQuickEditStudent(null)}
                  className="p-5 bg-slate-100 hover:bg-rose-500 hover:text-white rounded-[2rem] text-slate-400 transition-all active:scale-95 shadow-xl group hover:shadow-rose-500/20"
                >
                  <X size={32} className="group-hover:rotate-90 transition-transform duration-300" />
                </button>
              </div>
            </div>

            <div className="p-12 overflow-y-auto flex-1 bg-[#fcfdfe] custom-theme-scrollbar">
              <div className="max-w-[2200px] mx-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7 gap-10 pb-32">
                  {(() => {
                    const cols = 7;
                    const size = Math.ceil(sortedQuestions.length / cols);
                    return Array.from({ length: cols }).map((_, colIdx) => {
                      const questionsInCol = sortedQuestions.slice(colIdx * size, (colIdx + 1) * size);
                      
                      if (questionsInCol.length === 0) return null;

                      return (
                        <div key={colIdx} className="space-y-8">
                          <div className="flex items-center justify-between px-2">
                            <span className="text-[11px] font-black text-slate-400 uppercase tracking-[0.3em]">Block {colIdx + 1}</span>
                            <span className="text-[10px] font-mono text-slate-300">Items {colIdx * size + 1}-{Math.min((colIdx + 1) * size, sortedQuestions.length)}</span>
                          </div>
                          <div className="space-y-4">
                            {questionsInCol.map(q => {
                              const currentResp = quickEditResponses[q.id] || '';
                              const isCorrect = currentResp.toUpperCase() === q.correctResponse.toUpperCase();
                              return (
                                <div key={q.id} className="flex items-center gap-4 group relative">
                                  <div className="w-10 h-10 rounded-2xl bg-white border border-slate-100 shadow-sm flex items-center justify-center shrink-0 group-hover:border-indigo-200 group-hover:bg-indigo-50 transition-all">
                                    <span className="text-[11px] font-black text-slate-400 group-hover:text-indigo-600 transition-colors">{q.id}</span>
                                  </div>
                                  <div className="relative flex-1">
                                    <input
                                      type="text"
                                      className={`w-full h-14 text-center text-xl font-black border-2 rounded-2xl transition-all focus:ring-12 focus:ring-indigo-500/5 outline-none uppercase tracking-widest ${
                                        currentResp === '' 
                                          ? 'border-slate-100 bg-white text-slate-400 hover:border-slate-200' 
                                          : isCorrect 
                                            ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-lg shadow-emerald-500/10' 
                                            : 'border-rose-500 bg-rose-50 text-rose-700 shadow-lg shadow-rose-500/10'
                                      }`}
                                      placeholder="-"
                                      value={currentResp}
                                      onChange={(e) => {
                                        const val = e.target.value.toUpperCase().trim();
                                        setQuickEditResponses(prev => ({ ...prev, [q.id]: val }));
                                      }}
                                      maxLength={5}
                                    />
                                    <div className="absolute -top-3 -right-2 opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all z-20 pointer-events-none">
                                      <div className="bg-slate-900 text-white text-[9px] font-black px-2.5 py-1 rounded-xl shadow-2xl border border-white/10 uppercase tracking-tighter">
                                        KEY: {q.correctResponse}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
              {sortedQuestions.length === 0 && (
                <div className="text-center py-20 text-slate-400 flex flex-col items-center gap-4">
                  <div className="p-6 bg-slate-100 rounded-full text-slate-300">
                    <BookOpen size={48} />
                  </div>
                  <div className="space-y-1">
                    <p className="text-lg font-black uppercase tracking-widest">No Items Found</p>
                    <p className="text-sm font-medium italic">Check the active test key or assessment configuration.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Immersive Footer Bar */}
            <div className="p-8 bg-white/90 backdrop-blur-2xl border-t border-slate-100 flex items-center justify-between z-30 px-12 shadow-[0_-20px_40px_rgba(0,0,0,0.03)]">
              <div className="flex items-center gap-12">
                <div className="flex gap-10">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Items Processed</span>
                    <span className="text-2xl font-black text-slate-900">{Object.keys(quickEditResponses).length} <span className="text-slate-300 text-lg font-bold">/ {sortedQuestions.length}</span></span>
                  </div>
                  <div className="w-px h-10 bg-slate-100 my-auto"></div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Live Score</span>
                    <div className="flex items-center gap-3">
                      <span className="text-2xl font-black text-emerald-600">
                        {Object.entries(quickEditResponses).filter(([qid, resp]) => {
                          const q = sortedQuestions.find(sq => sq.id === sq.id); // simple match logic
                          const actualQ = sortedQuestions.find(sq => sq.id === qid);
                          return actualQ && resp.toUpperCase() === actualQ.correctResponse.toUpperCase();
                        }).length}
                      </span>
                      <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 text-[9px] font-black rounded-lg border border-emerald-100">STABLE</span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setQuickEditStudent(null)}
                  className="px-8 py-4 text-xs font-black text-slate-500 hover:text-slate-900 uppercase tracking-[0.2em] transition-all"
                >
                  Discard
                </button>
                <button
                  onClick={handleQuickSaveResponses}
                  className="px-12 py-5 bg-slate-900 text-white rounded-3xl font-black uppercase tracking-[0.25em] text-xs hover:bg-indigo-600 transition-all active:scale-95 shadow-2xl shadow-slate-900/30 flex items-center gap-3"
                >
                  <Save size={18} />
                  COMMIT RESPONSES
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>
      {showThreeTermGuide && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 max-w-4xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-6 bg-gradient-to-r from-emerald-900 to-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black tracking-tight flex items-center gap-2">
                  <BookOpen size={20} className="text-emerald-400" />
                  3-Term Grading System Guide & Focus Areas (TLE 9 & 10)
                </h3>
                <p className="text-xs text-emerald-200/80 mt-0.5">Reference guide for Written Works, Performance Tasks, and Summative Tests under the 3-Term operational framework.</p>
              </div>
              <button
                onClick={() => setShowThreeTermGuide(false)}
                className="p-2 hover:bg-white/10 rounded-xl transition-all cursor-pointer text-slate-300 hover:text-white"
                title="Close Guide"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 bg-slate-50/50">
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-black uppercase text-[11px] tracking-wider border-b border-slate-200">
                      <th className="p-4 w-48 border-r border-slate-200">Assessment Component</th>
                      <th className="p-4 border-r border-slate-200">What to Grade & Focus On</th>
                      <th className="p-4">Operational Shift in 3-Term System</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-black text-indigo-900 bg-indigo-50/30 border-r border-slate-200">
                        Written Works (WW)
                      </td>
                      <td className="p-4 leading-relaxed border-r border-slate-200">
                        <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
                          <li>Concept checks & short quizzes</li>
                          <li>Worksheets, activity sheets, and problem sets</li>
                          <li>Written essays, reflection logs, and summaries</li>
                          <li>Research outlines and journal entries</li>
                        </ul>
                      </td>
                      <td className="p-4 leading-relaxed text-slate-700">
                        <ul className="space-y-1.5 list-disc pl-4">
                          <li>Spread across a longer term, giving students time to absorb concepts before being tested.</li>
                          <li>Fewer total grading deadlines across the year.</li>
                        </ul>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-black text-emerald-900 bg-emerald-50/30 border-r border-slate-200">
                        Performance Tasks (PT)
                      </td>
                      <td className="p-4 leading-relaxed border-r border-slate-200">
                        <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
                          <li><strong>Product-based:</strong> Models, drawings, code/software, portfolios, research proposals</li>
                          <li><strong>Performance-based:</strong> Presentations, debates, skill demos (e.g., TLE/ICT/laboratory tasks, sports, roleplay)</li>
                          <li>Evaluated using clear, pre-announced Rubrics.</li>
                        </ul>
                      </td>
                      <td className="p-4 leading-relaxed text-slate-700">
                        <ul className="space-y-1.5 list-disc pl-4">
                          <li>Highest weight in most subjects (especially MAPEH, TLE, TVL, and MATATAG skills-heavy subjects).</li>
                          <li>Allows for deeper, multi-phase authentic projects rather than rushed single-week tasks.</li>
                        </ul>
                      </td>
                    </tr>
                    <tr className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-black text-amber-900 bg-amber-50/30 border-r border-slate-200">
                        Summative / Term Tests (TA)
                      </td>
                      <td className="p-4 leading-relaxed border-r border-slate-200">
                        <ul className="space-y-1.5 list-disc pl-4 text-slate-700">
                          <li>Major end-of-term examinations covering the whole term’s competencies.</li>
                          <li>Guided by a formal Table of Specifications (TOS).</li>
                        </ul>
                      </td>
                      <td className="p-4 leading-relaxed text-slate-700">
                        <ul className="space-y-1.5 list-disc pl-4">
                          <li>Administered 3 times a year instead of 4.</li>
                          <li>Broader coverage per exam, requiring well-structured review periods.</li>
                        </ul>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-emerald-900">
                <div className="p-1 bg-emerald-600 text-white rounded-lg shrink-0 mt-0.5 font-bold">💡</div>
                <div className="space-y-1">
                  <p className="font-black uppercase tracking-wider text-[11px]">TLE 9 & 10 Implementation Note</p>
                  <p className="leading-relaxed text-emerald-800">
                    Use this guide to align your grading components, homework assignments, and laboratory/practical demonstrations with the MATATAG 3-Term academic calendar.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowThreeTermGuide(false)}
                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer"
              >
                Got It, Close Guide
              </button>
            </div>
          </div>
        </div>
      )}

      {showSidebar && (
        <div className="fixed top-0 right-0 h-full w-64 pt-5 bg-slate-900 border-l border-slate-700 shadow-2xl z-50 overflow-y-auto">
          <button 
            onClick={() => setShowSidebar(false)}
            className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
            title="Close Sidebar"
          >
            <X size={18} />
          </button>
          <GradeSheetStatusSidebar 
            classroom={selectedClassroom} 
            onUpdateClassroom={(updated) => {
              const updatedClasses = classrooms.map(c => c.id === updated.id ? updated : c);
              onUpdateClassrooms(updatedClasses);
              onSelectClassroom(updated);
            }} 
          />
        </div>
      )}
    </div>
  );
}

