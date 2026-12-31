import React, { useState, useEffect, useMemo } from 'react';
import { Classroom, Student } from '../types';
import { 
  Award, 
  Download, 
  Printer, 
  Users, 
  BookOpen, 
  ChevronRight, 
  CheckCircle2, 
  Search, 
  Plus, 
  Save, 
  Sparkles, 
  TrendingUp, 
  Trash2, 
  FileSpreadsheet, 
  Undo2,
  RefreshCw,
  HelpCircle,
  AlertCircle,
  Tag,
  Lock,
  Unlock,
  ArrowUpDown,
  User,
  ShieldCheck,
  Upload,
  X,
  ExternalLink,
  BarChart2,
  FileText
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { safeStorage } from '../utils/storage';
import { compressImage } from '../utils/imageCompression';
import { useAuth } from '../contexts/AuthContext';

interface AdviserSummaryGradeBookProps {
  classrooms: Classroom[];
  onUpdateClassrooms?: (newClassrooms: Classroom[]) => void;
  isFullView?: boolean;
  onToggleFullView?: () => void;
}

// -------------------------------------------------------------
// GRADE CALCULATOR & TRANSMUTATION ENGINE (DepEd K to 12 compliant)
// -------------------------------------------------------------
const getWS = (student: Student, classroom: Classroom, prefix: string) => {
  const wtKeys = ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`);
  const wtSum = wtKeys.reduce((acc, k) => acc + (student.writtenScores?.[k] || 0), 0);
  const wtMax = wtKeys.reduce((acc, k) => acc + (classroom.writtenMaxScores?.[k] || 0), 0);
  return wtMax > 0 ? (wtSum / wtMax) * 100 : 0;
};

const getPS = (student: Student, classroom: Classroom, prefix: string) => {
  const ptKeys = ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`);
  const ptSum = ptKeys.reduce((acc, k) => acc + (student.performanceScores?.[k] || 0), 0);
  const ptMax = ptKeys.reduce((acc, k) => acc + (classroom.performanceMaxScores?.[k] || 0), 0);
  return ptMax > 0 ? (ptSum / ptMax) * 100 : 0;
};

const getAS = (student: Student, classroom: Classroom, prefix: string) => {
  const stKeys = ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`);
  const stSum = stKeys.reduce((acc, k) => acc + (student.summativeScores?.[k] || 0), 0);
  const stMax = stKeys.reduce((acc, k, idx) => acc + (classroom.summativeMaxScores?.[k] || (idx === 2 ? 50 : 20)), 0);
  return stMax > 0 ? (stSum / stMax) * 100 : 0;
};

const getWeights = (classroom: Classroom) => {
  const gradeLevel = classroom.gradeLevel || '';
  const isSHS = classroom.levelType === 'SHS' || ['11', '12'].some(l => gradeLevel === l || gradeLevel === `Grade ${l}`);

  if (isSHS) {
    const type = classroom.shsSubjectType || 'Core';
    if (type === 'Work Immersion/Research') {
      return { ww: 0.20, pt: 0.60, qa: 0.20 };
    }
    if (type === 'Core') {
      return { ww: 0.30, pt: 0.50, qa: 0.20 };
    }
    // Applied / Specialized
    return { ww: 0.25, pt: 0.50, qa: 0.25 };
  }

  const subject = (classroom.subject || '').toLowerCase();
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
  if (initialGrade >= 60) {
    return Math.floor((initialGrade - 60) / 1.6) + 75;
  }
  return Math.floor(initialGrade / 4) + 60;
};

const calculateInitialGrade = (student: Student, classroom: Classroom, prefix: string) => {
  const weights = getWeights(classroom);
  const wtPS = getWS(student, classroom, prefix);
  const ptPS = getPS(student, classroom, prefix);
  const stPS = getAS(student, classroom, prefix);
  return (wtPS * weights.ww) + (ptPS * weights.pt) + (stPS * weights.qa);
};

const getTermGrade = (student: Student, classroom: Classroom, termPrefix: string) => {
  const subject = classroom.subject || '';
  const components = subject === 'MAPEH' 
    ? ['Music', 'Arts', 'PE', 'Health'] 
    : subject === 'TLE' 
      ? ['ICT', 'Agriculture', 'Home Economics', 'Industrial Arts'] 
      : [null];

  let totalComponentTransmuted = 0;
  components.forEach(comp => {
    const compPrefix = comp ? `${comp}_` : '';
    const prefix = `${termPrefix}${compPrefix}`;
    totalComponentTransmuted += transmute(calculateInitialGrade(student, classroom, prefix));
  });

  return Math.round(totalComponentTransmuted / components.length);
};

const getFinalRating = (student: Student, classroom: Classroom) => {
  const t1 = getTermGrade(student, classroom, '');
  const t2 = getTermGrade(student, classroom, 'T2_');
  const t3 = getTermGrade(student, classroom, 'T3_');

  let termsWithGrades = 0;
  let totalRating = 0;
  if (t1 > 0) { totalRating += t1; termsWithGrades++; }
  if (t2 > 0) { totalRating += t2; termsWithGrades++; }
  if (t3 > 0) { totalRating += t3; termsWithGrades++; }
  return termsWithGrades > 0 ? Math.round(totalRating / termsWithGrades) : 0;
};

// Standard Core Subjects in DepEd K-12
const CORE_SUBJECTS = [
  'English',
  'Mathematics',
  'Science',
  'Filipino',
  'Araling Panlipunan (AP)',
  'EsP / Values Ed',
  'TLE',
  'MAPEH',
  'Homeroom'
];

export default function AdviserSummaryGradeBook({ 
  classrooms, 
  onUpdateClassrooms,
  isFullView,
  onToggleFullView
}: AdviserSummaryGradeBookProps) {
  const { profile, isSystemAdmin } = useAuth();

  const isDisplayOnly = useMemo(() => {
    return profile?.role === 'admin' && !isSystemAdmin;
  }, [profile, isSystemAdmin]);

  // 1. CHOOSE CLASS & SECTION
  const sections = useMemo(() => {
    const map = new Map<string, { gradeLevel: string; section: string }>();
    classrooms.forEach(c => {
      if (c.gradeLevel && c.section) {
        const key = `Grade ${c.gradeLevel} - ${c.section}`;
        map.set(key, { gradeLevel: c.gradeLevel, section: c.section });
      }
    });
    return Array.from(map.entries()).map(([key, value]) => ({
      key,
      ...value
    })).sort((a, b) => {
      const getGradeOrder = (g: string) => {
        if (g.toLowerCase() === 'kinder' || g.toLowerCase() === 'kindergarten') return 0;
        const num = parseInt(g, 10);
        return isNaN(num) ? 999 : num;
      };
      const gradeOrderA = getGradeOrder(a.gradeLevel);
      const gradeOrderB = getGradeOrder(b.gradeLevel);
      if (gradeOrderA !== gradeOrderB) return gradeOrderA - gradeOrderB;
      return (a.section || '').localeCompare(b.section || '');
    });
  }, [classrooms]);

  const [selectedSectionKey, setSelectedSectionKey] = useState<string>(() => {
    return sections[0]?.key || '';
  });

  // Sync selected section key if it becomes empty or invalid
  useEffect(() => {
    if (!selectedSectionKey && sections.length > 0) {
      setSelectedSectionKey(sections[0].key);
    }
  }, [sections, selectedSectionKey]);

  const activeSection = useMemo(() => {
    return sections.find(s => s.key === selectedSectionKey);
  }, [selectedSectionKey, sections]);

  // Active Summary Tab: Term 1, Term 2, Term 3, or Full SY
  const [activeSummaryTab, setActiveSummaryTab] = useState<'T1' | 'T2' | 'T3' | 'SY'>('SY');

  // Adviser Name state (Ownership Lock)
  const [adviserName, setAdviserName] = useState(() => {
    return safeStorage.getItem('tm_adviser_owner') || '';
  });

  const [isLocked, setIsLocked] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  // Adviser Verification & Lock UI state
  const [isVerified, setIsVerified] = useState(false);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [pinBuffer, setPinBuffer] = useState("");
  const [pinError, setPinError] = useState(false);

  // Parse templates from localStorage
  const generatorTemplates = useMemo(() => {
    try {
      // 1. Try from full data first
      const fullDataStr = localStorage.getItem('teacher_schedule_full_data');
      if (fullDataStr) {
        const data = JSON.parse(fullDataStr);
        if (data && data.templates) {
          return data.templates;
        }
      }
      // 2. Fallback to individual key
      const saved = localStorage.getItem('schedule_generator_templates');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error parsing generator templates:', e);
    }
    return [];
  }, [selectedSectionKey, activeSummaryTab]);

  const getSubjectTeacher = (subjName: string) => {
    if (!selectedSectionKey) return null;
    
    // Normalize subject name for comparison
    const normalizedSubj = subjName.toLowerCase().replace(/[\.\s]/g, '').trim();
    
    // Find a template where gradeSection matches selectedSectionKey and subject matches (or is a part of MAPEH)
    // First, try exact subject match (normalized)
    let match = generatorTemplates.find((t: any) => {
      const isMatchingSection = t.gradeSection === selectedSectionKey;
      if (!isMatchingSection) return false;
      
      const tSubj = (t.subject || '').toLowerCase().replace(/[\.\s]/g, '').trim();
      return tSubj === normalizedSubj;
    });
    
    if (!match) {
      // If we are looking for a MAPEH component (Music, Arts, PE, Health) but there is only 'MAPEH' template, or vice versa
      const isMapehGroup = ['music', 'arts', 'pe', 'health', 'mapeh', 'mapehave'].includes(normalizedSubj);
      if (isMapehGroup) {
        match = generatorTemplates.find((t: any) => {
          const isMatchingSection = t.gradeSection === selectedSectionKey;
          if (!isMatchingSection) return false;
          
          const tSubj = (t.subject || '').toLowerCase().replace(/[\.\s]/g, '').trim();
          return ['music', 'arts', 'pe', 'health', 'mapeh', 'mapehave'].includes(tSubj);
        });
      }
    }

    if (!match) {
      // If still not found, try substring matching
      match = generatorTemplates.find((t: any) => {
        const isMatchingSection = t.gradeSection === selectedSectionKey;
        if (!isMatchingSection) return false;
        
        const tSubj = (t.subject || '').toLowerCase().replace(/[\.\s]/g, '').trim();
        return tSubj.includes(normalizedSubj) || normalizedSubj.includes(tSubj);
      });
    }

    if (match && match.teacher) {
      if (match.teacher2) {
        return `${match.teacher} / ${match.teacher2}`;
      }
      return match.teacher;
    }
    
    return null;
  };

  // Load adviser name when selected section changes
  useEffect(() => {
    if (!selectedSectionKey) return;
    try {
      // 1. Try schedule_generator_advisers
      const savedAdvisersStr = localStorage.getItem('schedule_generator_advisers');
      if (savedAdvisersStr) {
        const advisers = JSON.parse(savedAdvisersStr);
        if (advisers && advisers[selectedSectionKey]?.adviser) {
          setAdviserName(advisers[selectedSectionKey].adviser);
          return;
        }
      }
      
      // 2. Try teacher_schedule_full_data
      const fullDataStr = localStorage.getItem('teacher_schedule_full_data');
      if (fullDataStr) {
        const fullData = JSON.parse(fullDataStr);
        if (fullData && fullData.sectionAdvisers && fullData.sectionAdvisers[selectedSectionKey]?.adviser) {
          setAdviserName(fullData.sectionAdvisers[selectedSectionKey].adviser);
          return;
        }
      }
    } catch (e) {
      console.error('Error loading section adviser:', e);
    }
    
    // Fallback to global or empty
    const globalName = safeStorage.getItem('tm_teacher_name') || '';
    setAdviserName(globalName);
  }, [selectedSectionKey]);

  const handleAdviserNameChange = (val: string) => {
    if (isDisplayOnly) return;
    setAdviserName(val);
    safeStorage.setItem('tm_adviser_owner', val);
  };

  // Tag adviser to list of teachers (Teachers Schedule Manager presets)
  const handleTagToTeachers = () => {
    if (!adviserName.trim()) {
      alert('Please enter a valid Class Adviser name first.');
      return;
    }
    const name = adviserName.trim();
    const upperName = name.toUpperCase();
    
    const defaultTeachers: string[] = [];

    // 1. Tag to schedule_generator_teachers list
    try {
      const savedTeachersStr = localStorage.getItem('schedule_generator_teachers');
      let teachersList: string[] = [];
      if (savedTeachersStr) {
        teachersList = JSON.parse(savedTeachersStr);
      } else {
        teachersList = [...defaultTeachers];
      }
      
      const exists = teachersList.some(t => t.toUpperCase() === upperName);
      if (!exists) {
        teachersList.push(upperName);
        localStorage.setItem('schedule_generator_teachers', JSON.stringify(teachersList));
      }
    } catch (e) {
      console.error('Error tagging teacher list:', e);
    }

    // 2. Assign as adviser of this section in schedule_generator_advisers
    if (activeSection) {
      const sectionKey = `Grade ${activeSection.gradeLevel} - ${activeSection.section}`;
      try {
        const savedAdvisersStr = localStorage.getItem('schedule_generator_advisers');
        let sectionAdvisers: Record<string, { adviser: string; coAdviser: string }> = {};
        if (savedAdvisersStr) {
          sectionAdvisers = JSON.parse(savedAdvisersStr);
        }
        
        sectionAdvisers[sectionKey] = {
          adviser: name,
          coAdviser: sectionAdvisers[sectionKey]?.coAdviser || ''
        };
        localStorage.setItem('schedule_generator_advisers', JSON.stringify(sectionAdvisers));
      } catch (e) {
        console.error('Error assigning section adviser:', e);
      }

      // 3. Update teacher_schedule_full_data as well if it exists
      try {
        const fullDataStr = localStorage.getItem('teacher_schedule_full_data');
        if (fullDataStr) {
          const fullData = JSON.parse(fullDataStr);
          if (fullData) {
            // Update teachers
            const teachersList = fullData.teachers || [...defaultTeachers];
            const exists = teachersList.some((t: string) => t.toUpperCase() === upperName);
            if (!exists) {
              teachersList.push(upperName);
              fullData.teachers = teachersList;
            }

            // Update section advisers
            if (!fullData.sectionAdvisers) fullData.sectionAdvisers = {};
            fullData.sectionAdvisers[sectionKey] = {
              adviser: name,
              coAdviser: fullData.sectionAdvisers[sectionKey]?.coAdviser || ''
            };

            localStorage.setItem('teacher_schedule_full_data', JSON.stringify(fullData));
          }
        }
      } catch (e) {
        console.error('Error updating full schedule data:', e);
      }
    }

    alert(`Successfully tagged "${name}" as the Class Adviser of Grade ${activeSection?.gradeLevel} - ${activeSection?.section} and added them to the Teachers List!`);
  };

  // Helper to fetch MAPEH components (Music, Arts, PE, Health)
  const getMapehComponentGrade = (student: Student, component: 'Music' | 'Arts' | 'PE' | 'Health', term: 'T1' | 'T2' | 'T3' | 'SY' = activeSummaryTab) => {
    // 1. Check term-specific override for this component
    const overrideKey = `${student.id || student.name}_MAPEH_${component}_${term}`;
    if (overrideGrades[overrideKey] !== undefined) {
      return overrideGrades[overrideKey];
    }

    // 2. Try to find matching MAPEH classroom to load from automatic grades
    const matchingClassroom = sectionClassrooms.find(c => (c.subject || '').toLowerCase() === 'mapeh');
    if (matchingClassroom) {
      const classStudent = matchingClassroom.students.find(s => s.name === student.name || s.id === student.id);
      if (classStudent) {
        if (term === 'T1') {
          return transmute(calculateInitialGrade(classStudent, matchingClassroom, `${component}_`));
        }
        if (term === 'T2') {
          return transmute(calculateInitialGrade(classStudent, matchingClassroom, `T2_${component}_`));
        }
        if (term === 'T3') {
          return transmute(calculateInitialGrade(classStudent, matchingClassroom, `T3_${component}_`));
        }
        
        // For SY, average T1, T2, T3 component grades
        const t1 = transmute(calculateInitialGrade(classStudent, matchingClassroom, `${component}_`));
        const t2 = transmute(calculateInitialGrade(classStudent, matchingClassroom, `T2_${component}_`));
        const t3 = transmute(calculateInitialGrade(classStudent, matchingClassroom, `T3_${component}_`));
        let count = 0;
        let sum = 0;
        if (t1 > 0) { sum += t1; count++; }
        if (t2 > 0) { sum += t2; count++; }
        if (t3 > 0) { sum += t3; count++; }
        return count > 0 ? Math.round(sum / count) : 0;
      }
    }

    // 3. Fallback: If term is 'SY', and we have overrides, compute average
    if (term === 'SY') {
      const t1 = overrideGrades[`${student.id || student.name}_MAPEH_${component}_T1`] || 0;
      const t2 = overrideGrades[`${student.id || student.name}_MAPEH_${component}_T2`] || 0;
      const t3 = overrideGrades[`${student.id || student.name}_MAPEH_${component}_T3`] || 0;
      let count = 0;
      let sum = 0;
      if (t1 > 0) { sum += t1; count++; }
      if (t2 > 0) { sum += t2; count++; }
      if (t3 > 0) { sum += t3; count++; }
      return count > 0 ? Math.round(sum / count) : 0;
    }

    return 0;
  };

  // 2. RETRIEVE ALL CLASSROOMS & STUDENTS BELONGING TO THIS SECTION
  const sectionClassrooms = useMemo(() => {
    if (!activeSection) return [];
    return classrooms.filter(
      c => c.gradeLevel === activeSection.gradeLevel && c.section === activeSection.section
    );
  }, [activeSection, classrooms]);

  // Union all unique students inside this section
  const sectionStudents = useMemo(() => {
    if (sectionClassrooms.length === 0) return [];
    
    // Use student name/id map to unique-fy
    const studentMap = new Map<string, Student>();
    sectionClassrooms.forEach(c => {
      c.students.forEach(s => {
        const key = s.name.trim().toLowerCase();
        if (!studentMap.has(key)) {
          studentMap.set(key, s);
        } else {
          // Merge responses, writtenScores, etc.
          const existing = studentMap.get(key)!;
          studentMap.set(key, {
            ...existing,
            responses: { ...(existing.responses || {}), ...(s.responses || {}) },
            writtenScores: { ...(existing.writtenScores || {}), ...(s.writtenScores || {}) },
            performanceScores: { ...(existing.performanceScores || {}), ...(s.performanceScores || {}) },
            summativeScores: { ...(existing.summativeScores || {}), ...(s.summativeScores || {}) },
          });
        }
      });
    });
    
    return Array.from(studentMap.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [sectionClassrooms]);

  // Separated Male and Female
  const maleStudents = useMemo(() => sectionStudents.filter(s => s.gender === 'Male'), [sectionStudents]);
  const femaleStudents = useMemo(() => sectionStudents.filter(s => s.gender !== 'Male'), [sectionStudents]);

  // 3. MANUAL OVERRIDES FOR GRADES
  // Structure: { [studentId_subject_term]: grade } or legacy { [studentId_subject]: grade } for SY
  const [overrideGrades, setOverrideGrades] = useState<Record<string, number>>(() => {
    const stored = safeStorage.getItem('tm_adviser_override_grades');
    return stored ? JSON.parse(stored) : {};
  });

  const saveOverrides = (newOverrides: Record<string, number>) => {
    setOverrideGrades(newOverrides);
    safeStorage.setItem('tm_adviser_override_grades', JSON.stringify(newOverrides));
  };

  const [emergencySaveActive, setEmergencySaveActive] = useState<boolean>(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  const triggerEmergencyQuickSave = () => {
    try {
      safeStorage.setItem('tm_adviser_override_grades', JSON.stringify(overrideGrades));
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

  // 4. SUBJECT LIST - Dynamic based on existing classrooms + standard subjects
  const [customSubjects, setCustomSubjects] = useState<string[]>(() => {
    const stored = safeStorage.getItem('tm_adviser_custom_subjects');
    return stored ? JSON.parse(stored) : CORE_SUBJECTS;
  });

  const [newSubjectInput, setNewSubjectInput] = useState('');
  const [isAddingSubject, setIsAddingSubject] = useState(false);

  const handleAddCustomSubject = () => {
    if (!newSubjectInput.trim()) return;
    const subj = newSubjectInput.trim();
    if (!customSubjects.includes(subj)) {
      const updated = [...customSubjects, subj];
      setCustomSubjects(updated);
      safeStorage.setItem('tm_adviser_custom_subjects', JSON.stringify(updated));
    }
    setNewSubjectInput('');
    setIsAddingSubject(false);
  };

  const handleRemoveSubject = (subj: string) => {
    const updated = customSubjects.filter(s => s !== subj);
    setCustomSubjects(updated);
    safeStorage.setItem('tm_adviser_custom_subjects', JSON.stringify(updated));
  };

  // Migration: Split combined subjects and migrate grades on mount
  useEffect(() => {
    const storedSubj = safeStorage.getItem('tm_adviser_custom_subjects');
    let subjects = storedSubj ? JSON.parse(storedSubj) : CORE_SUBJECTS;
    let changed = false;
    let subjectsToRemove: string[] = [];
    
    subjects.forEach((subj: string) => {
      const lower = subj.toLowerCase();
      if ((lower.includes('aralin') || lower.includes('araling')) && lower.includes('tle')) {
        subjectsToRemove.push(subj);
      }
    });

    if (subjectsToRemove.length > 0) {
      subjects = subjects.filter((s: string) => !subjectsToRemove.includes(s));
      if (!subjects.includes('Araling Panlipunan (AP)')) subjects.push('Araling Panlipunan (AP)');
      if (!subjects.includes('TLE')) subjects.push('TLE');
      setCustomSubjects(subjects);
      safeStorage.setItem('tm_adviser_custom_subjects', JSON.stringify(subjects));
      changed = true;

      // Migrate override grades for these removed combined subjects to both individual subjects
      const storedOverrides = safeStorage.getItem('tm_adviser_override_grades');
      const currentOverrides = storedOverrides ? JSON.parse(storedOverrides) : {};
      const newOverrides = { ...currentOverrides };
      let overridesChanged = false;

      Object.entries(currentOverrides).forEach(([key, grade]) => {
        subjectsToRemove.forEach(remSubj => {
          const t1Suffix = `_${remSubj}_T1`;
          const t2Suffix = `_${remSubj}_T2`;
          const t3Suffix = `_${remSubj}_T3`;
          const sySuffix = `_${remSubj}_SY`;
          const plainSuffix = `_${remSubj}`;

          if (key.endsWith(t1Suffix)) {
            const baseId = key.substring(0, key.length - t1Suffix.length);
            newOverrides[`${baseId}_Araling Panlipunan (AP)_T1`] = grade;
            newOverrides[`${baseId}_TLE_T1`] = grade;
            overridesChanged = true;
          } else if (key.endsWith(t2Suffix)) {
            const baseId = key.substring(0, key.length - t2Suffix.length);
            newOverrides[`${baseId}_Araling Panlipunan (AP)_T2`] = grade;
            newOverrides[`${baseId}_TLE_T2`] = grade;
            overridesChanged = true;
          } else if (key.endsWith(t3Suffix)) {
            const baseId = key.substring(0, key.length - t3Suffix.length);
            newOverrides[`${baseId}_Araling Panlipunan (AP)_T3`] = grade;
            newOverrides[`${baseId}_TLE_T3`] = grade;
            overridesChanged = true;
          } else if (key.endsWith(sySuffix)) {
            const baseId = key.substring(0, key.length - sySuffix.length);
            newOverrides[`${baseId}_Araling Panlipunan (AP)_SY`] = grade;
            newOverrides[`${baseId}_TLE_SY`] = grade;
            overridesChanged = true;
          } else if (key.endsWith(plainSuffix)) {
            const baseId = key.substring(0, key.length - plainSuffix.length);
            newOverrides[`${baseId}_Araling Panlipunan (AP)`] = grade;
            newOverrides[`${baseId}_TLE`] = grade;
            overridesChanged = true;
          }
        });
      });

      if (overridesChanged) {
        setOverrideGrades(newOverrides);
        safeStorage.setItem('tm_adviser_override_grades', JSON.stringify(newOverrides));
      }
    }
  }, []);

  // Helper to determine the source of a subject grade
  // Looks for a matching classroom of that subject first, otherwise falls back to override
  const getSubjectGrade = (student: Student, subject: string, term: 'T1' | 'T2' | 'T3' | 'SY' = activeSummaryTab) => {
    if (subject === 'MAPEH') {
      // 1. Direct MAPEH override
      const directKey = `${student.id || student.name}_MAPEH_${term}`;
      if (overrideGrades[directKey] !== undefined) {
        return overrideGrades[directKey];
      }

      // 2. Average of 4 components
      const m = getMapehComponentGrade(student, 'Music', term);
      const a = getMapehComponentGrade(student, 'Arts', term);
      const p = getMapehComponentGrade(student, 'PE', term);
      const h = getMapehComponentGrade(student, 'Health', term);
      
      let sum = 0;
      let count = 0;
      if (m > 0) { sum += m; count++; }
      if (a > 0) { sum += a; count++; }
      if (p > 0) { sum += p; count++; }
      if (h > 0) { sum += h; count++; }
      
      if (count > 0) {
        return Math.round(sum / count);
      }
    }

    // 1. Term-specific override
    const termOverrideKey = `${student.id || student.name}_${subject}_${term}`;
    if (overrideGrades[termOverrideKey] !== undefined) {
      return overrideGrades[termOverrideKey];
    }

    // 2. Fallback to generic override (for backwards compatibility if term is 'SY')
    if (term === 'SY') {
      const genericOverrideKey = `${student.id || student.name}_${subject}`;
      if (overrideGrades[genericOverrideKey] !== undefined) {
        return overrideGrades[genericOverrideKey];
      }
    }

    // 3. Try to find matching classroom to pull automatically
    const matchingClassroom = sectionClassrooms.find(c => {
      const classSubj = (c.subject || '').toLowerCase();
      const sLower = subject.toLowerCase();
      return classSubj === sLower || sLower.includes(classSubj) || classSubj.includes(sLower);
    });

    if (matchingClassroom) {
      const classStudent = matchingClassroom.students.find(s => s.name === student.name || s.id === student.id);
      if (classStudent) {
        if (term === 'T1') {
          return getTermGrade(classStudent, matchingClassroom, '');
        }
        if (term === 'T2') {
          return getTermGrade(classStudent, matchingClassroom, 'T2_');
        }
        if (term === 'T3') {
          return getTermGrade(classStudent, matchingClassroom, 'T3_');
        }
        
        // For SY (Full School Year), if there are no overrides or classroom final rating, let's average T1, T2, and T3 automatically!
        const finalRating = getFinalRating(classStudent, matchingClassroom);
        if (finalRating > 0) return finalRating;
        
        const t1 = getTermGrade(classStudent, matchingClassroom, '');
        const t2 = getTermGrade(classStudent, matchingClassroom, 'T2_');
        const t3 = getTermGrade(classStudent, matchingClassroom, 'T3_');
        let count = 0;
        let sum = 0;
        if (t1 > 0) { sum += t1; count++; }
        if (t2 > 0) { sum += t2; count++; }
        if (t3 > 0) { sum += t3; count++; }
        return count > 0 ? Math.round(sum / count) : 0;
      }
    }

    // 4. If no classroom, but we have term overrides, calculate SY as the average of T1, T2, T3 overrides
    if (term === 'SY') {
      const t1 = overrideGrades[`${student.id || student.name}_${subject}_T1`] || 0;
      const t2 = overrideGrades[`${student.id || student.name}_${subject}_T2`] || 0;
      const t3 = overrideGrades[`${student.id || student.name}_${subject}_T3`] || 0;
      let count = 0;
      let sum = 0;
      if (t1 > 0) { sum += t1; count++; }
      if (t2 > 0) { sum += t2; count++; }
      if (t3 > 0) { sum += t3; count++; }
      return count > 0 ? Math.round(sum / count) : 0;
    }

    return 0; // No grade
  };

  // Get GPA
  const getStudentGPA = (student: Student, term: 'T1' | 'T2' | 'T3' | 'SY' = activeSummaryTab) => {
    let sum = 0;
    let count = 0;
    customSubjects.forEach(subj => {
      const grade = getSubjectGrade(student, subj, term);
      if (grade > 0) {
        sum += grade;
        count++;
      }
    });
    return count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
  };

  // Get honor description with explicit Academic Excellence tags for GPA 90+
  const getHonorStatus = (gpa: number) => {
    if (gpa >= 90 && gpa <= 100) return 'Academic Excellence';
    return null;
  };

  const getStudentInitials = (name: string) => {
    if (!name) return '??';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const getStudentAvatarGradient = (id: string) => {
    const gradients = [
      'from-indigo-600 to-purple-600',
      'from-emerald-600 to-teal-600',
      'from-amber-600 to-orange-600',
      'from-sky-600 to-blue-600',
      'from-rose-600 to-pink-600',
      'from-violet-600 to-fuchsia-600',
    ];
    let sum = 0;
    const key = id || 'student';
    for (let i = 0; i < key.length; i++) {
      sum += key.charCodeAt(i);
    }
    return gradients[sum % gradients.length];
  };

  // 5. INTERACTIVE MODAL & SEEDING
  const [selectedStudentForDetail, setSelectedStudentForDetail] = useState<Student | null>(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'All' | 'Male' | 'Female'>('All');
  const [isPrintMode, setIsPrintMode] = useState(false);

  // Adviser Verification & Lock UI state already declared above

  // Advanced views, lock modes, and sorting
  const [displayView, setDisplayView] = useState<'compact' | 'full-list' | 'full-view'>('full-list');
  const [sortBy, setSortBy] = useState<'name' | 'gpa-desc' | 'gpa-asc'>('name');
  const [isFrozen, setIsFrozen] = useState(true);
  const [activeViewMode, setActiveViewMode] = useState<'grid' | 'analytics'>('grid');
  const [studentProfileTab, setStudentProfileTab] = useState<'grades' | 'analytics' | 'sf10'>('grades');
  const [isSf10Printing, setIsSf10Printing] = useState(false);
  const [sf10Data, setSf10Data] = useState(() => {
    let globalProfile: any = {};
    try {
      const stored = safeStorage.getItem('tm_school_profile');
      if (stored) globalProfile = JSON.parse(stored);
    } catch(e) {}

    return {
      schoolName: globalProfile.schoolName || "La Medalla High School",
      schoolId: globalProfile.schoolId || "301540",
      district: globalProfile.district || "Camarines Sur District I",
      division: globalProfile.division || "Camarines Sur",
      region: globalProfile.region || "Region V (Bicol)",
      elemSchool: "La Medalla Elementary School",
      elemSchoolId: "112233",
      elemGradYear: "2022",
      elemGpa: "88.5",
      dateOfAdmission: "June 1, 2022",
      trackStrand: "",
      sectionAdviser: "",
      schoolHeadName: globalProfile.schoolHeadName || ""
    };
  });

  // Reset student profile tab when a different student is selected
  useEffect(() => {
    if (selectedStudentForDetail) {
      setStudentProfileTab('grades');
    }
  }, [selectedStudentForDetail]);

  useEffect(() => {
    if (selectedStudentForDetail) {
      const key = `tm_sf10_${selectedStudentForDetail.id}`;
      const saved = safeStorage.getItem(key);
      
      let globalProfile: any = {};
      try {
        const stored = safeStorage.getItem('tm_school_profile');
        if (stored) globalProfile = JSON.parse(stored);
      } catch(e) {}
      
      const currentSchoolName = globalProfile.schoolName || safeStorage.getItem("print_school_name") || "La Medalla High School";
      const currentSchoolId = globalProfile.schoolId || safeStorage.getItem("print_school_id") || "301540";
      const currentAdviser = safeStorage.getItem("print_teacher_name") || adviserName || "Sandy M. Cosa";
      const currentPrincipal = globalProfile.schoolHeadName || safeStorage.getItem("print_school_head") || "Dr. Juanito Del Prado, CESO VI";
      
      const gRegion = globalProfile.region || "Region V (Bicol)";
      const gDivision = globalProfile.division || "Camarines Sur";
      const gDistrict = globalProfile.district || "Camarines Sur District I";

      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          setSf10Data({
            schoolName: globalProfile.schoolName || parsed.schoolName || currentSchoolName,
            schoolId: globalProfile.schoolId || parsed.schoolId || currentSchoolId,
            district: globalProfile.district || parsed.district || gDistrict,
            division: globalProfile.division || parsed.division || gDivision,
            region: globalProfile.region || parsed.region || gRegion,
            elemSchool: parsed.elemSchool || "La Medalla Elementary School",
            elemSchoolId: parsed.elemSchoolId || "112233",
            elemGradYear: parsed.elemGradYear || "2022",
            elemGpa: parsed.elemGpa || "88.5",
            dateOfAdmission: parsed.dateOfAdmission || "June 1, 2022",
            trackStrand: parsed.trackStrand || (Number(activeSection?.gradeLevel) >= 11 ? "TVL - ICT" : ""),
            sectionAdviser: parsed.sectionAdviser || currentAdviser,
            schoolHeadName: globalProfile.schoolHeadName || parsed.schoolHeadName || currentPrincipal
          });
        } catch (e) {
          console.error(e);
        }
      } else {
        setSf10Data({
          schoolName: currentSchoolName,
          schoolId: currentSchoolId,
          district: gDistrict,
          division: gDivision,
          region: gRegion,
          elemSchool: "La Medalla Elementary School",
          elemSchoolId: "112233",
          elemGradYear: "2022",
          elemGpa: "88.5",
          dateOfAdmission: "June 1, 2022",
          trackStrand: Number(activeSection?.gradeLevel) >= 11 ? "TVL - ICT" : "",
          sectionAdviser: currentAdviser,
          schoolHeadName: currentPrincipal
        });
      }
    }
  }, [selectedStudentForDetail, adviserName, activeSection?.gradeLevel]);

  useEffect(() => {
    if (selectedStudentForDetail) {
      const key = `tm_sf10_${selectedStudentForDetail.id}`;
      safeStorage.setItem(key, JSON.stringify(sf10Data));
    }
  }, [sf10Data, selectedStudentForDetail?.id]);

  // Sync with parent layout mode
  useEffect(() => {
    if (displayView === 'full-view' && !isFullView && onToggleFullView) {
      onToggleFullView();
    } else if (displayView !== 'full-view' && isFullView && onToggleFullView) {
      onToggleFullView();
    }
  }, [displayView, isFullView, onToggleFullView]);

  // Handler to update student avatar photo across all classrooms of this section
  const handleUpdateStudentAvatar = (studentId: string, base64Image?: string) => {
    if (!onUpdateClassrooms) return;
    
    const updatedClassrooms = classrooms.map(c => {
      if (c.gradeLevel === activeSection?.gradeLevel && c.section === activeSection?.section) {
        return {
          ...c,
          students: c.students.map(s => {
            if (s.id === studentId || s.name === selectedStudentForDetail?.name) {
              return { ...s, avatar: base64Image };
            }
            return s;
          })
        };
      }
      return c;
    });
    
    onUpdateClassrooms(updatedClassrooms);
    
    if (selectedStudentForDetail) {
      setSelectedStudentForDetail(prev => prev ? { ...prev, avatar: base64Image } : null);
    }
  };

  // Auto-seed sample grades for all empty cells
  const handleAutoSeedGrades = () => {
    const newOverrides = { ...overrideGrades };
    const comps = ['Music', 'Arts', 'PE', 'Health'];

    sectionStudents.forEach(student => {
      customSubjects.forEach(subj => {
        if (subj === 'MAPEH') {
          // Seed each component of MAPEH
          if (activeSummaryTab === 'SY') {
            ['T1', 'T2', 'T3'].forEach(term => {
              comps.forEach(comp => {
                const key = `${student.id || student.name}_MAPEH_${comp}_${term}`;
                const current = getMapehComponentGrade(student, comp as any, term as any);
                if (current === 0) {
                  const isHighAchiever = Math.random() > 0.65;
                  const grade = isHighAchiever 
                    ? Math.floor(Math.random() * 8) + 90  // 90 to 97
                    : Math.floor(Math.random() * 12) + 78; // 78 to 89
                  newOverrides[key] = grade;
                }
              });
            });
          } else {
            comps.forEach(comp => {
              const key = `${student.id || student.name}_MAPEH_${comp}_${activeSummaryTab}`;
              const current = getMapehComponentGrade(student, comp as any, activeSummaryTab);
              if (current === 0) {
                const isHighAchiever = Math.random() > 0.65;
                const grade = isHighAchiever 
                  ? Math.floor(Math.random() * 8) + 90  // 90 to 97
                  : Math.floor(Math.random() * 12) + 78; // 78 to 89
                newOverrides[key] = grade;
              }
            });
          }
        } else {
          // If we are on SY, let's seed all 3 terms so the average computes naturally
          if (activeSummaryTab === 'SY') {
            ['T1', 'T2', 'T3'].forEach(term => {
              const key = `${student.id || student.name}_${subj}_${term}`;
              const current = getSubjectGrade(student, subj, term as any);
              if (current === 0) {
                const isHighAchiever = Math.random() > 0.65;
                const grade = isHighAchiever 
                  ? Math.floor(Math.random() * 8) + 90  // 90 to 97
                  : Math.floor(Math.random() * 12) + 78; // 78 to 89
                newOverrides[key] = grade;
              }
            });
          } else {
            // Just seed the current active term
            const key = `${student.id || student.name}_${subj}_${activeSummaryTab}`;
            const current = getSubjectGrade(student, subj, activeSummaryTab);
            if (current === 0) {
              const isHighAchiever = Math.random() > 0.65;
              const grade = isHighAchiever 
                ? Math.floor(Math.random() * 8) + 90  // 90 to 97
                : Math.floor(Math.random() * 12) + 78; // 78 to 89
              newOverrides[key] = grade;
            }
          }
        }
      });
    });
    saveOverrides(newOverrides);
  };

  const handleClearAllOverrides = () => {
    if (window.confirm('Are you sure you want to clear all manual grade overrides for this section?')) {
      saveOverrides({});
    }
  };

  const handleGradeChange = (student: Student, subject: string, val: string) => {
    if (isDisplayOnly) return;
    const overrideKey = `${student.id || student.name}_${subject}_${activeSummaryTab}`;
    const grade = parseFloat(val);
    if (isNaN(grade) || val === '') {
      const copy = { ...overrideGrades };
      delete copy[overrideKey];
      
      // Also delete legacy generic key just in case
      if (activeSummaryTab === 'SY') {
        delete copy[`${student.id || student.name}_${subject}`];
      }
      saveOverrides(copy);
    } else {
      // Relaxed strict capping during typing to prevent snap-back to 50
      saveOverrides({
        ...overrideGrades,
        [overrideKey]: grade
      });
    }
  };

  // Filter students based on search and gender
  const filteredStudents = useMemo(() => {
    let list = sectionStudents;
    if (genderFilter === 'Male') {
      list = maleStudents;
    } else if (genderFilter === 'Female') {
      list = femaleStudents;
    }

    if (studentSearch.trim()) {
      const query = studentSearch.toLowerCase();
      list = list.filter(s => s.name.toLowerCase().includes(query));
    }
    return list;
  }, [sectionStudents, maleStudents, femaleStudents, genderFilter, studentSearch]);

  // Sorted and sliced students based on Search, Sort, and View Modes
  const visibleMaleStudents = useMemo(() => {
    let list = filteredStudents.filter(s => s.gender === 'Male');
    
    // Apply sorting
    if (sortBy === 'gpa-desc') {
      list = [...list].sort((a, b) => getStudentGPA(b, activeSummaryTab) - getStudentGPA(a, activeSummaryTab));
    } else if (sortBy === 'gpa-asc') {
      list = [...list].sort((a, b) => getStudentGPA(a, activeSummaryTab) - getStudentGPA(b, activeSummaryTab));
    } else {
      list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    // Apply compact view slicing
    if (displayView === 'compact') {
      list = list.slice(0, 5);
    }
    
    return list;
  }, [filteredStudents, sortBy, displayView, activeSummaryTab, overrideGrades]);

  const visibleFemaleStudents = useMemo(() => {
    let list = filteredStudents.filter(s => s.gender !== 'Male');
    
    // Apply sorting
    if (sortBy === 'gpa-desc') {
      list = [...list].sort((a, b) => getStudentGPA(b, activeSummaryTab) - getStudentGPA(a, activeSummaryTab));
    } else if (sortBy === 'gpa-asc') {
      list = [...list].sort((a, b) => getStudentGPA(a, activeSummaryTab) - getStudentGPA(b, activeSummaryTab));
    } else {
      list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    // Apply compact view slicing
    if (displayView === 'compact') {
      list = list.slice(0, 5);
    }
    
    return list;
  }, [filteredStudents, sortBy, displayView, activeSummaryTab, overrideGrades]);

  // Sticky class utility functions for Row 1 Column 4 freezing (R1C4)
  const stickyHeaderClass = (col: 'no' | 'name' | 'gender' | 'average' | 'other') => {
    if (isPrintMode || !isFrozen) return '';
    if (col === 'no') {
      return 'sticky top-0 left-0 z-50 bg-[#0f172a] shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]';
    }
    if (col === 'name') {
      return 'sticky top-0 left-12 z-50 bg-[#0f172a] shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]';
    }
    if (col === 'gender') {
      return 'sticky top-0 left-[288px] z-50 bg-[#0f172a] shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]';
    }
    if (col === 'average') {
      return 'sticky top-0 left-[360px] z-50 bg-[#0f172a] shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]';
    }
    return 'sticky top-0 z-30 bg-[#0f172a]/95 shadow-[inset_0_-1px_0_rgba(255,255,255,0.1)]';
  };

  const stickyCellClass = (col: 'no' | 'name' | 'gender' | 'average') => {
    if (isPrintMode || !isFrozen) return '';
    if (col === 'no') {
      return 'sticky left-0 z-20 bg-[#0c1524] group-hover:bg-[#162238] transition-colors shadow-[1px_0_0_rgba(255,255,255,0.05)]';
    }
    if (col === 'name') {
      return 'sticky left-12 z-20 bg-[#0c1524] group-hover:bg-[#162238] transition-colors shadow-[1px_0_0_rgba(255,255,255,0.05)]';
    }
    if (col === 'gender') {
      return 'sticky left-[288px] z-20 bg-[#0c1524] group-hover:bg-[#162238] transition-colors shadow-[1px_0_0_rgba(255,255,255,0.05)]';
    }
    if (col === 'average') {
      return 'sticky left-[360px] z-20 bg-[#11192e] group-hover:bg-[#1a2542] transition-colors shadow-[1px_0_0_rgba(255,255,255,0.05)]';
    }
    return '';
  };

  const getSubjectColumnsCount = () => {
    let count = 0;
    customSubjects.forEach(s => {
      if (s === 'MAPEH') {
        count += 5; // Music, Arts, PE, Health, and MAPEH Average
      } else {
        count += 1;
      }
    });
    return count;
  };

  // Statistics calculation
  const stats = useMemo(() => {
    if (sectionStudents.length === 0) return null;
    
    let totalGPA = 0;
    let studentsWithGPA = 0;
    let totalHonors = 0;
    
    // Subject average accumulator
    const subjSums: Record<string, number> = {};
    const subjCounts: Record<string, number> = {};
    customSubjects.forEach(s => {
      subjSums[s] = 0;
      subjCounts[s] = 0;
    });

    sectionStudents.forEach(s => {
      const gpa = getStudentGPA(s, activeSummaryTab);
      if (gpa > 0) {
        totalGPA += gpa;
        studentsWithGPA++;
        
        const honor = getHonorStatus(gpa);
        if (honor) {
          totalHonors++;
        }
      }

      customSubjects.forEach(subj => {
        const grade = getSubjectGrade(s, subj, activeSummaryTab);
        if (grade > 0) {
          subjSums[subj] += grade;
          subjCounts[subj]++;
        }
      });
    });

    const subjectAverages = customSubjects.map(subj => {
      const count = subjCounts[subj];
      const avg = count > 0 ? Math.round((subjSums[subj] / count) * 10) / 10 : 0;
      return { subject: subj, average: avg, count };
    });

    const extraComponentAverages: { subject: string; average: number; count: number }[] = [];
    if (customSubjects.includes('MAPEH')) {
      const components: ('Music' | 'Arts' | 'PE' | 'Health')[] = ['Music', 'Arts', 'PE', 'Health'];
      components.forEach(comp => {
        let sum = 0;
        let count = 0;
        sectionStudents.forEach(s => {
          const g = getMapehComponentGrade(s, comp, activeSummaryTab);
          if (g > 0) {
            sum += g;
            count++;
          }
        });
        const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
        extraComponentAverages.push({ subject: `MAPEH - ${comp}`, average: avg, count });
      });
    }

    const overallAvg = studentsWithGPA > 0 ? Math.round((totalGPA / studentsWithGPA) * 10) / 10 : 0;

    return {
      overallAvg,
      studentsWithGPA,
      withHighest: 0,
      withHigh: 0,
      withHonors: totalHonors,
      totalHonors,
      subjectAverages: [
        ...subjectAverages,
        ...extraComponentAverages
      ]
    };
  }, [sectionStudents, customSubjects, overrideGrades, sectionClassrooms, activeSummaryTab]);

  // Comprehensive Grade Analytics Memo
  const analyticsData = useMemo(() => {
    if (sectionStudents.length === 0) return null;

    let outstandingCount = 0;       // 95-100
    let verySatisfactoryCount = 0;  // 90-94
    let satisfactoryCount = 0;      // 85-89
    let fairlySatisfactoryCount = 0;// 80-84
    let passingCount = 0;           // 75-79
    let failingCount = 0;           // below 75

    let maleSum = 0;
    let maleCount = 0;
    let femaleSum = 0;
    let femaleCount = 0;
    
    let maleHonorsCount = 0;
    let femaleHonorsCount = 0;

    let topStudent: Student | null = null;
    let topGpa = 0;

    sectionStudents.forEach(student => {
      const gpa = getStudentGPA(student, activeSummaryTab);
      if (gpa > 0) {
        if (gpa >= 95) outstandingCount++;
        else if (gpa >= 90) verySatisfactoryCount++;
        else if (gpa >= 85) satisfactoryCount++;
        else if (gpa >= 80) fairlySatisfactoryCount++;
        else if (gpa >= 75) passingCount++;
        else failingCount++;

        if (gpa > topGpa) {
          topGpa = gpa;
          topStudent = student;
        }

        const genderStr = student.gender?.toLowerCase();
        if (genderStr === 'male') {
          maleSum += gpa;
          maleCount++;
          if (gpa >= 90) maleHonorsCount++;
        } else if (genderStr === 'female') {
          femaleSum += gpa;
          femaleCount++;
          if (gpa >= 90) femaleHonorsCount++;
        }
      }
    });

    const maleAvg = maleCount > 0 ? Math.round((maleSum / maleCount) * 10) / 10 : 0;
    const femaleAvg = femaleCount > 0 ? Math.round((femaleSum / femaleCount) * 10) / 10 : 0;

    const totalWithGPA = maleCount + femaleCount;
    const passingRate = totalWithGPA > 0 ? Math.round(((totalWithGPA - failingCount) / totalWithGPA) * 100) : 0;
    const honorsRate = totalWithGPA > 0 ? Math.round(((outstandingCount + verySatisfactoryCount) / totalWithGPA) * 100) : 0;

    return {
      outstandingCount,
      verySatisfactoryCount,
      satisfactoryCount,
      fairlySatisfactoryCount,
      passingCount,
      failingCount,
      maleAvg,
      femaleAvg,
      maleCount,
      femaleCount,
      maleHonorsCount,
      femaleHonorsCount,
      topStudent,
      topGpa,
      passingRate,
      honorsRate,
      totalWithGPA
    };
  }, [sectionStudents, activeSummaryTab, overrideGrades]);

  // Individual Student Academic Analytics computation
  const individualAnalytics = useMemo(() => {
    if (!selectedStudentForDetail) return null;

    // 1. Term History progression
    const termsList = ['T1', 'T2', 'T3', 'SY'] as const;
    const termHistory = termsList.map(term => {
      const gpa = getStudentGPA(selectedStudentForDetail, term);
      return { term, gpa };
    });

    // 2. Strengths and Development Opportunities
    let highestSub = '';
    let highestGrade = 0;
    let lowestSub = '';
    let lowestGrade = 101;

    customSubjects.forEach(subj => {
      const grade = getSubjectGrade(selectedStudentForDetail, subj, 'SY');
      if (grade > 0) {
        if (grade > highestGrade) {
          highestGrade = grade;
          highestSub = subj;
        }
        if (grade < lowestGrade) {
          lowestGrade = grade;
          lowestSub = subj;
        }
      }
    });

    if (lowestGrade === 101) lowestGrade = 0;

    // 3. Section standing and standing status
    const totalStudents = sectionStudents.length;

    // 4. GPA Comparison
    const studentSyGpa = getStudentGPA(selectedStudentForDetail, 'SY');
    const classSyGpa = stats ? Number(stats.overallAvg) : 0;
    const gpaDiff = studentSyGpa > 0 && classSyGpa > 0 
      ? Math.round((studentSyGpa - classSyGpa) * 10) / 10 
      : 0;

    return {
      termHistory,
      highestSub,
      highestGrade,
      lowestSub,
      lowestGrade,
      totalStudents,
      studentSyGpa,
      classSyGpa,
      gpaDiff
    };
  }, [selectedStudentForDetail, sectionStudents, customSubjects, activeSummaryTab, overrideGrades, stats]);

  // Export to Excel representing the current selected Summary Tab view
  const handleExportToExcel = () => {
    if (!activeSection) return;
    const workbook = XLSX.utils.book_new();

    const viewLabel = activeSummaryTab === 'SY' 
      ? 'FULL SCHOOL YEAR (SY) CONSOLIDATED RATING' 
      : `TERM ${activeSummaryTab.substring(1)} SUMMARY`;

    const headerRow = ['LRN', 'Student Name', 'Gender', 'General Average', 'Honors / Award'];
    customSubjects.forEach(s => {
      if (s === 'MAPEH') {
        headerRow.push('MAPEH - Music', 'MAPEH - Arts', 'MAPEH - PE', 'MAPEH - Health', 'MAPEH (Ave)');
      } else {
        headerRow.push(s);
      }
    });

    const rows: any[][] = [
      ['DEPARTMENT OF EDUCATION'],
      [`DIVISION OFFICE - Grade ${activeSection.gradeLevel} Section ${activeSection.section}`],
      [`${viewLabel} & ACADEMIC EXCELLENCE TRACKER`],
      [`Class Adviser: ${adviserName || 'N/A'}`],
      [''],
      headerRow
    ];

    // Male Students
    rows.push(['MALE STUDENTS']);
    maleStudents.forEach((s) => {
      const gpa = getStudentGPA(s, activeSummaryTab);
      const grades: any[] = [];
      customSubjects.forEach(sub => {
        if (sub === 'MAPEH') {
          grades.push(
            getMapehComponentGrade(s, 'Music', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'Arts', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'PE', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'Health', activeSummaryTab) || '-',
            getSubjectGrade(s, 'MAPEH', activeSummaryTab) || '-'
          );
        } else {
          grades.push(getSubjectGrade(s, sub, activeSummaryTab) || '-');
        }
      });
      const honor = getHonorStatus(gpa) || 'Passed';
      rows.push([s.lrn || 'N/A', s.name, 'Male', gpa || '0', gpa >= 90 ? honor : '', ...grades]);
    });

    rows.push(['']);
    // Female Students
    rows.push(['FEMALE STUDENTS']);
    femaleStudents.forEach((s) => {
      const gpa = getStudentGPA(s, activeSummaryTab);
      const grades: any[] = [];
      customSubjects.forEach(sub => {
        if (sub === 'MAPEH') {
          grades.push(
            getMapehComponentGrade(s, 'Music', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'Arts', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'PE', activeSummaryTab) || '-',
            getMapehComponentGrade(s, 'Health', activeSummaryTab) || '-',
            getSubjectGrade(s, 'MAPEH', activeSummaryTab) || '-'
          );
        } else {
          grades.push(getSubjectGrade(s, sub, activeSummaryTab) || '-');
        }
      });
      const honor = getHonorStatus(gpa) || 'Passed';
      rows.push([s.lrn || 'N/A', s.name, 'Female', gpa || '0', gpa >= 90 ? honor : '', ...grades]);
    });

    rows.push(['']);
    rows.push(['SECTION STATISTICS SUMMARY']);
    if (stats) {
      rows.push(['Overall Section GPA', stats.overallAvg]);
      rows.push(['Total Academic Excellence Qualifiers (GPA 90+)', stats.totalHonors]);
    }

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    const colWidths = [
      { wch: 15 }, // LRN
      { wch: 28 }, // Name
      { wch: 10 }  // Gender
    ];
    customSubjects.forEach(s => {
      if (s === 'MAPEH') {
        colWidths.push({ wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 });
      } else {
        colWidths.push({ wch: 12 });
      }
    });
    colWidths.push({ wch: 15 }, { wch: 22 });
    worksheet['!cols'] = colWidths;

    XLSX.utils.book_append_sheet(workbook, worksheet, activeSummaryTab);
    XLSX.writeFile(workbook, `Adviser_Summary_${activeSummaryTab}_Grade${activeSection.gradeLevel}_${activeSection.section}.xlsx`);
  };

  if (isSf10Printing && selectedStudentForDetail) {
    const isSHS = Number(activeSection?.gradeLevel) >= 11;
    return (
      <div className="fixed inset-0 z-[200] bg-white text-slate-950 overflow-y-auto p-8 font-serif leading-relaxed">
        {/* Print Controller Banner - Hidden on print */}
        <div className="print:hidden bg-slate-100 border border-slate-300 p-4 rounded-xl flex items-center justify-between mb-8 font-sans max-w-4xl mx-auto shadow-md">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
            <p className="text-xs font-bold text-slate-800">
              SF10 Print Preview Mode — Ready for PDF Export / System Print
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setIsSf10Printing(false)}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs rounded-lg transition-all cursor-pointer border border-slate-400"
            >
              ← Return to Dashboard
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-lg transition-all cursor-pointer shadow-md"
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* SF10 Official Document Paper */}
        <div className="max-w-4xl mx-auto border-2 border-slate-800 p-8 shadow-sm print:p-0 print:border-none print:shadow-none bg-white space-y-6 text-left text-xs">
          {/* Document Header */}
          <div className="text-center space-y-1 pb-4 border-b border-slate-400">
            <p className="text-[9px] uppercase tracking-wider font-sans font-bold text-slate-600">Republic of the Philippines</p>
            <p className="text-xs uppercase font-sans font-black text-slate-850">Department of Education</p>
            <h2 className="text-sm font-sans font-black tracking-wide uppercase mt-1">
              {isSHS ? "SF10-SHS (LEARNER'S PERMANENT ACADEMIC RECORD FOR SENIOR HIGH SCHOOL)" : "SF10-JHS (LEARNER'S PERMANENT ACADEMIC RECORD FOR JUNIOR HIGH SCHOOL)"}
            </h2>
            <p className="text-[9px] text-slate-500 italic">(Formerly Form 137)</p>

            <div className="grid grid-cols-4 gap-2 pt-3 font-sans text-[10px] font-bold text-slate-700">
              <div>Region: <span className="underline">{sf10Data.region}</span></div>
              <div>Division: <span className="underline">{sf10Data.division}</span></div>
              <div>District: <span className="underline">{sf10Data.district}</span></div>
              <div>School ID: <span className="underline">{sf10Data.schoolId}</span></div>
            </div>
            <div className="pt-1 font-sans text-[10px] font-bold text-slate-700">
              School Name: <span className="underline uppercase">{sf10Data.schoolName}</span>
            </div>
          </div>

          {/* Section I: Learner's Personal Information */}
          <div className="space-y-2">
            <div className="bg-slate-100 px-2 py-0.5 font-sans font-black text-[9px] uppercase tracking-wider text-slate-700 border border-slate-300">
              I. Learner's Personal Information
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1.5 font-sans text-[10px] text-slate-800">
              <div className="col-span-2">Learner's Name: <span className="font-bold underline uppercase">{selectedStudentForDetail.name}</span></div>
              <div>LRN: <span className="font-mono font-bold underline">{selectedStudentForDetail.lrn || 'N/A'}</span></div>
              <div>Gender: <span className="font-bold underline">{selectedStudentForDetail.gender || 'N/A'}</span></div>
              <div>Date of Birth: <span className="font-bold underline">{selectedStudentForDetail.birthdate || 'N/A'}</span></div>
              <div>Date of Admission: <span className="font-bold underline">{sf10Data.dateOfAdmission || 'N/A'}</span></div>
              <div className="col-span-2">Elem School: <span className="font-bold underline">{sf10Data.elemSchool || 'N/A'}</span></div>
              <div>Elem General Ave: <span className="font-bold underline">{sf10Data.elemGpa || 'N/A'}</span></div>
            </div>
          </div>

          {/* Section II: Scholastic Record */}
          <div className="space-y-2">
            <div className="bg-slate-100 px-2 py-0.5 font-sans font-black text-[9px] uppercase tracking-wider text-slate-700 border border-slate-300 flex justify-between">
              <span>II. Scholastic Record</span>
              <span className="font-mono font-bold text-right">Grade Level: {activeSection?.gradeLevel || 'N/A'} | Section: {activeSection?.section || 'N/A'} | SY: {classrooms.find(c => c.gradeLevel === activeSection?.gradeLevel && c.section === activeSection?.section)?.schoolYear || 'N/A'}</span>
            </div>
            {isSHS && sf10Data.trackStrand && (
              <p className="font-sans text-[10px] font-bold text-slate-700">
                Track / Strand: <span className="underline uppercase">{sf10Data.trackStrand}</span>
              </p>
            )}
            <table className="w-full text-left border-collapse border border-slate-400 font-sans text-[10px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-400">
                  <th className="p-2 border-r border-slate-400 font-black">Subject Area</th>
                  <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 1</th>
                  <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 2</th>
                  <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 3</th>
                  <th className="p-2 border-r border-slate-400 text-center font-black w-20 bg-slate-100 font-black text-indigo-900">Final Rating</th>
                  <th className="p-2 text-center font-black w-24">Action Taken</th>
                </tr>
              </thead>
              <tbody>
                {customSubjects.map(subj => {
                  const t1 = getSubjectGrade(selectedStudentForDetail, subj, 'T1');
                  const t2 = getSubjectGrade(selectedStudentForDetail, subj, 'T2');
                  const t3 = getSubjectGrade(selectedStudentForDetail, subj, 'T3');
                  const sy = getSubjectGrade(selectedStudentForDetail, subj, 'SY');
                  const isSubjPassed = sy >= 75;
                  return (
                    <React.Fragment key={subj}>
                      <tr className="border-b border-slate-300">
                        <td className="p-2 border-r border-slate-400 font-bold uppercase text-slate-850">{subj}</td>
                        <td className="p-2 border-r border-slate-400 text-center font-mono">{t1 > 0 ? t1 : '-'}</td>
                        <td className="p-2 border-r border-slate-400 text-center font-mono">{t2 > 0 ? t2 : '-'}</td>
                        <td className="p-2 border-r border-slate-400 text-center font-mono">{t3 > 0 ? t3 : '-'}</td>
                        <td className="p-2 border-r border-slate-400 text-center font-mono font-black bg-slate-100 text-indigo-900">{sy > 0 ? sy : '-'}</td>
                        <td className="p-2 text-center">
                          {sy > 0 ? (isSubjPassed ? 'PASSED' : 'FAILED') : '-'}
                        </td>
                      </tr>
                      {subj === 'MAPEH' && ['Music', 'Arts', 'PE', 'Health'].map(comp => {
                        const ct1 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T1');
                        const ct2 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T2');
                        const ct3 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T3');
                        const csy = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'SY');
                        const isCompPassed = csy >= 75;
                        return (
                          <tr key={`mapeh-comp-print-${comp}`} className="border-b border-slate-300 text-[9px] text-slate-600 bg-slate-50/50">
                            <td className="p-1 pl-6 border-r border-slate-400 italic">↳ {comp}</td>
                            <td className="p-1 border-r border-slate-400 text-center font-mono">{ct1 > 0 ? ct1 : '-'}</td>
                            <td className="p-1 border-r border-slate-400 text-center font-mono">{ct2 > 0 ? ct2 : '-'}</td>
                            <td className="p-1 border-r border-slate-400 text-center font-mono">{ct3 > 0 ? ct3 : '-'}</td>
                            <td className="p-1 border-r border-slate-400 text-center font-mono font-bold bg-slate-100 text-indigo-900">{csy > 0 ? csy : '-'}</td>
                            <td className="p-1 text-center font-bold">
                              {csy > 0 ? (isCompPassed ? 'PASSED' : 'FAILED') : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  );
                })}
                {/* General Average Row */}
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                  <td className="p-2 border-r border-slate-400 font-black uppercase text-slate-900">GENERAL AVERAGE</td>
                  <td className="p-2 border-r border-slate-400"></td>
                  <td className="p-2 border-r border-slate-400"></td>
                  <td className="p-2 border-r border-slate-400"></td>
                  <td className="p-2 border-r border-slate-400 text-center font-black font-mono text-indigo-950 text-xs bg-slate-200">
                    {getStudentGPA(selectedStudentForDetail, 'SY') || '-'}
                  </td>
                  <td className="p-2 text-center text-[9px] font-black uppercase tracking-wider">
                    {getStudentGPA(selectedStudentForDetail, 'SY') >= 75 ? (
                      <span className="text-green-800 font-black">PROMOTED</span>
                    ) : getStudentGPA(selectedStudentForDetail, 'SY') > 0 ? (
                      <span className="text-rose-800 font-black">RETAINED</span>
                    ) : '-'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Section III: Certificate of Transfer / Signatures */}
          <div className="pt-8 grid grid-cols-2 gap-12 text-[10px] font-sans text-slate-800 border-t border-dashed border-slate-400">
            <div className="space-y-6">
              <p className="italic leading-normal">
                "I CERTIFY that this is a true copy of the permanent scholastic record of the learner."
              </p>
              <div className="pt-4">
                <p className="font-bold border-b border-slate-950 pb-0.5 uppercase tracking-wide">
                  {sf10Data.sectionAdviser || 'MS. SANDY M. COSA'}
                </p>
                <p className="text-[9px] text-slate-500 uppercase font-bold mt-1">Section Adviser (Designated)</p>
              </div>
            </div>
            <div className="space-y-6 flex flex-col justify-end">
              <div className="pt-4">
                <p className="font-bold border-b border-slate-950 pb-0.5 uppercase tracking-wide">
                  {sf10Data.schoolHeadName || 'DR. JUANITO DEL PRADO'}
                </p>
                <p className="text-[9px] text-slate-500 uppercase font-bold mt-1">School Principal / Registrar</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`space-y-6 ${isPrintMode ? 'bg-white text-slate-900 p-8' : ''} ${displayView === 'full-view' ? 'max-w-none px-2 w-full' : 'max-w-7xl mx-auto'}`} id="adviser-grade-book-main">
      
      {/* 1. TOP TITLE HEADER BAR */}
      {!isPrintMode && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/40 p-6 rounded-3xl border border-slate-900 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
            <Award size={180} className="text-indigo-400" />
          </div>
          <div className="space-y-2 z-10">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 bg-indigo-500/10 border border-indigo-550/20 text-indigo-400 rounded-full text-xs font-black tracking-widest uppercase font-mono">
                Adviser Dashboard
              </span>
              <span className="px-3 py-1 bg-amber-500/10 border border-amber-550/20 text-amber-400 rounded-full text-xs font-black tracking-widest uppercase font-mono flex items-center gap-1">
                <Sparkles size={11} /> Academic Excellence Qualifiers (GPA 90+)
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black tracking-tight text-white">
              Adviser Summary Grade Book
            </h1>
            <p className="text-sm text-slate-400 font-medium max-w-3xl">
              Consolidated academic performance record for class advisers. Pulls grades automatically from 
              matching subjects for each Term, calculating final GPA, and standardizing honor qualifications for <strong className="text-amber-400 font-bold">Academic Excellence</strong>.
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2 z-10">
            <button
              onClick={() => setIsPrintMode(true)}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-755 text-xs text-white border border-slate-700 font-bold rounded-xl flex items-center gap-2 transition-all cursor-pointer"
            >
              <Printer size={14} />
              Print / PDF Sheet
            </button>
            <button
              onClick={handleExportToExcel}
              disabled={sectionStudents.length === 0}
              className="px-4 py-2.5 bg-emerald-650 hover:bg-emerald-600 disabled:opacity-40 text-xs text-white border border-emerald-700 font-extrabold rounded-xl flex items-center gap-2 transition-all cursor-pointer"
            >
              <FileSpreadsheet size={14} />
              Export Excel
            </button>
          </div>
        </div>
      )}

      {/* PRINT MODE HEADER */}
      {isPrintMode && (
        <div className="text-center space-y-3 mb-8 border-b-2 border-slate-950 pb-6">
          <div className="flex justify-between items-center print:hidden mb-4">
            <button
              onClick={() => setIsPrintMode(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 text-xs font-bold text-slate-800 rounded-lg flex items-center gap-1"
            >
              <Undo2 size={13} /> Return to Interactive View
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-xs font-bold text-white rounded-lg flex items-center gap-1 shadow"
            >
              <Printer size={13} /> Print Document
            </button>
          </div>
          <p className="text-xs uppercase font-bold tracking-widest text-slate-650 font-mono">Republic of the Philippines</p>
          <h2 className="text-lg font-extrabold text-slate-900 uppercase">Department of Education</h2>
          <h3 className="text-base font-black text-slate-800 uppercase tracking-wide">
            CONSOLIDATED SUMMARY OF GRADES & HONOR ROLL
          </h3>
          <p className="text-sm font-mono font-bold text-slate-700 mt-1">
            Grade Level: {activeSection?.gradeLevel || 'N/A'} &nbsp;|&nbsp; Section: {activeSection?.section || 'N/A'} &nbsp;|&nbsp; Class Size: {sectionStudents.length} Learners
          </p>
          <p className="text-xs font-mono font-extrabold text-indigo-600 uppercase tracking-wider mt-1">
            Report Type: {activeSummaryTab === 'SY' ? 'Full School Year (Consolidated)' : `Term ${activeSummaryTab.substring(1)} Performance`}
          </p>
        </div>
      )}

      {/* 2. SECTION SELECTOR, ADVISER PROFILE, AND UTILITY PANEL */}
      {!isPrintMode && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Section & Adviser Profile Card */}
          <div className="lg:col-span-5 bg-slate-900/35 border border-slate-900 rounded-3xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Users size={12} className="text-indigo-400" />
                  Select Adviser Section
                </label>
                <select
                  value={selectedSectionKey}
                  onChange={e => setSelectedSectionKey(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-950 border border-slate-900 text-sm text-slate-100 font-extrabold rounded-2xl focus:outline-none focus:border-indigo-500 transition-all cursor-pointer"
                >
                  {sections.map(s => (
                    <option key={s.key} value={s.key}>
                      {s.key}
                    </option>
                  ))}
                  {sections.length === 0 && (
                    <option value="">No Active Sections Found</option>
                  )}
                </select>
              </div>

              {/* Adviser Tagging Input & Button */}
              <div className="space-y-2 pt-3 border-t border-slate-900/60">
                <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1.5">
                  <Tag size={12} className="text-amber-400" />
                  Class Adviser & Teacher Tagging
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter Class Adviser Name..."
                    value={adviserName}
                    onChange={e => handleAdviserNameChange(e.target.value)}
                    className="flex-1 px-3 py-2 bg-slate-950 border border-slate-900 text-xs text-slate-200 font-bold rounded-xl focus:outline-none focus:border-indigo-500 transition-all"
                  />
                  <button
                    onClick={handleTagToTeachers}
                    className="px-3 py-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/45 text-amber-400 font-mono text-[10px] font-black uppercase rounded-xl flex items-center gap-1 transition-all cursor-pointer"
                    title="Tag this adviser to the global Teacher Schedule presets and assign as section adviser"
                  >
                    <Plus size={11} />
                    Tag Adviser
                  </button>
                </div>
                <p className="text-[9px] text-slate-500 font-mono font-medium">
                  Saving automatically assigns them to this section and updates the Teachers Schedule Manager Teacher List.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-900/60 flex items-center justify-between text-xs font-mono text-slate-400 font-bold">
              <div>
                <p>Students: <span className="text-slate-100 font-sans font-black">{sectionStudents.length}</span></p>
                <p className="mt-1">Males: <span className="text-sky-400 font-sans font-black">{maleStudents.length}</span> | Females: <span className="text-pink-400 font-sans font-black">{femaleStudents.length}</span></p>
              </div>
              <div className="text-right">
                <p>Subjects: <span className="text-slate-100 font-sans font-black">{customSubjects.length}</span></p>
                <p className="mt-1 text-emerald-400 font-sans">DepEd K to 12</p>
              </div>
            </div>
          </div>

          {/* Quick Stats Summary Panel */}
          <div className="lg:col-span-7 bg-slate-900/20 border border-slate-900/80 rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-450 font-mono">
                  {activeSummaryTab === 'SY' ? 'SY General Average' : `Term ${activeSummaryTab.substring(1)} Average`}
                </span>
                <TrendingUp size={14} className="text-indigo-400" />
              </div>
              <div className="mt-4">
                <h3 className="text-3xl font-black text-white">{stats ? stats.overallAvg : 0}</h3>
                <p className="text-[10px] font-bold text-slate-500 font-mono uppercase mt-1">Section GPA ({activeSummaryTab})</p>
              </div>
            </div>

            <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-450 font-mono">
                  Honors Qualifiers
                </span>
                <Award size={14} className="text-amber-400 animate-pulse" />
              </div>
              <div className="mt-4">
                <h3 className="text-3xl font-black text-amber-400">
                  {stats ? stats.totalHonors : 0} 
                  <span className="text-sm font-bold text-slate-400 ml-1">
                    ({stats && sectionStudents.length ? Math.round((stats.totalHonors / sectionStudents.length) * 100) : 0}%)
                  </span>
                </h3>
                <p className="text-[10px] font-bold text-slate-500 font-mono uppercase mt-1">GPA of 90+ (Excellence)</p>
              </div>
            </div>

            <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-900/60 flex flex-col justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 font-mono flex items-center gap-1">
                <Award size={11} /> Award Criteria
              </span>
              <div className="space-y-1.5 mt-3 text-[11px] font-mono text-slate-400 font-medium">
                <p>
                  Any learner with a GPA of <strong className="text-amber-400 font-bold">90 and above</strong> is awarded the <strong className="text-slate-100 font-bold font-sans">Academic Excellence</strong> designation.
                </p>
                <p className="text-[9px] text-slate-500 italic mt-1">
                  * Aligned with <strong>DepEd Order No. 015, s. 2026</strong>. Awardees are presented alphabetically without numerical ranking.
                </p>
              </div>
            </div>

          </div>

        </div>
      )}

      {/* 3. PRIMARY CONTENT AND DATA GRID INTERFACE */}
      {sectionStudents.length === 0 ? (
        <div className="bg-slate-900/10 border border-slate-900/60 rounded-3xl p-12 text-center space-y-4">
          <AlertCircle size={48} className="text-slate-650 mx-auto" />
          <h3 className="text-lg font-black text-slate-300">No student roster records found for this section.</h3>
          <p className="text-xs text-slate-500 font-mono uppercase max-w-md mx-auto">
            Please make sure you have added students and created classrooms with subjects/grades under the <strong>Class Builder</strong> or <strong>eClass Record</strong> tab first.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          
          {/* Main Workspace Mode Switcher */}
          {!isPrintMode && (
            <div className="flex bg-slate-900/60 p-1 rounded-2xl border border-slate-900/60 gap-1 text-[11px] font-black uppercase tracking-wider font-mono">
              <button
                onClick={() => setActiveViewMode('grid')}
                className={`flex-1 py-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  activeViewMode === 'grid'
                    ? 'bg-indigo-650 text-white shadow-lg font-black'
                    : 'text-slate-400 hover:text-slate-200 font-bold'
                }`}
              >
                <FileSpreadsheet size={14} />
                <span>Adviser Summary Grid</span>
              </button>
              <button
                onClick={() => setActiveViewMode('analytics')}
                className={`flex-1 py-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                  activeViewMode === 'analytics'
                    ? 'bg-indigo-650 text-white shadow-lg font-black'
                    : 'text-slate-400 hover:text-slate-200 font-bold'
                }`}
              >
                <BarChart2 size={14} />
                <span>Grade Analytics Dashboard</span>
              </button>
            </div>
          )}
          
          {(activeViewMode === 'grid' || isPrintMode) && (
            <>
              {/* Summary Tab & Display Mode Selection Bar */}
              {!isPrintMode && (
                <div className="flex flex-col lg:flex-row bg-slate-950/40 p-3 rounded-2xl border border-slate-900/60 justify-between items-center gap-4">
              <div className="flex flex-col gap-1 w-full lg:w-auto">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider pl-1 font-mono">
                  Choose Academic Summary Report view:
                </span>
                <div className="flex flex-wrap bg-slate-900/80 p-1 rounded-xl border border-slate-800 gap-1 text-[11px] font-black uppercase tracking-wider font-mono">
                  {[
                    { id: 'T1', label: 'Term 1' },
                    { id: 'T2', label: 'Term 2' },
                    { id: 'T3', label: 'Term 3' },
                    { id: 'SY', label: 'Full SY Summary (Consolidated)' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => {
                        setActiveSummaryTab(tab.id as any);
                        setIsEditing(false); // disable edit mode during switches
                      }}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                        activeSummaryTab === tab.id
                          ? 'bg-indigo-650 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 w-full lg:w-auto">
                <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider pl-1 font-mono lg:text-right">
                  Table Display Mode:
                </span>
                <div className="flex flex-wrap bg-slate-900/80 p-1 rounded-xl border border-slate-800 gap-1 text-[11px] font-black uppercase tracking-wider font-mono">
                  {[
                    { id: 'compact', label: 'Compact View (5 Students)' },
                    { id: 'full-list', label: 'Full List View' },
                    { id: 'full-view', label: 'Full View' }
                  ].map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setDisplayView(v.id as any);
                        if (v.id !== 'full-view') {
                          setIsEditing(false);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                        displayView === v.id
                          ? 'bg-amber-600 text-white shadow'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Grid control bar */}
          {!isPrintMode && (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-950/30 p-4 rounded-2xl border border-slate-900">
              
              {/* Search and Filters */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    placeholder="Search student..."
                    value={studentSearch}
                    onChange={e => setStudentSearch(e.target.value)}
                    className="pl-9 pr-4 py-2 bg-slate-950 border border-slate-900 text-xs font-bold rounded-xl text-slate-100 focus:outline-none focus:border-indigo-550 w-full sm:w-[220px]"
                  />
                </div>

                <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-900 gap-1 text-[10px] font-black uppercase tracking-wider font-mono">
                  {['All', 'Male', 'Female'].map((g) => (
                    <button
                      key={g}
                      onClick={() => setGenderFilter(g as any)}
                      className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                        genderFilter === g 
                          ? 'bg-indigo-650 text-white shadow-sm' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {g}s
                    </button>
                  ))}
                </div>
              </div>

              {/* Utility and Actions */}
              <div className="flex flex-wrap items-center gap-2">
                
                {/* Adviser Identity Badge */}
                {!adviserName ? (
                  <button
                    onClick={() => setShowUnlockModal(true)}
                    className="px-3 py-2 bg-indigo-600/10 border border-indigo-500/30 text-indigo-400 text-[10px] font-black uppercase rounded-xl flex items-center gap-1.5 hover:bg-indigo-600/20 transition-all cursor-pointer"
                  >
                    <ShieldCheck size={11} />
                    Claim Module Ownership
                  </button>
                ) : (
                  <div className={`px-3 py-2 border rounded-xl flex items-center gap-2 transition-all ${
                    isVerified ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}>
                    <User size={12} className={isVerified ? 'text-indigo-400' : 'text-slate-600'} />
                    <span className="text-[10px] font-black uppercase tracking-tight truncate max-w-[120px]">
                      {isVerified ? `Adviser: ${adviserName}` : 'Locked Profile'}
                    </span>
                    {isVerified && (
                      <button 
                        onClick={() => {
                          setIsVerified(false);
                          setIsLocked(true);
                          setIsEditing(false);
                        }}
                        title="Lock Module & Session"
                        className="p-1 hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                      >
                        <Lock size={10} />
                      </button>
                    )}
                  </div>
                )}

                {/* Lock Mode Toggle */}
                <button
                  onClick={() => {
                    if (isDisplayOnly) {
                      alert('Display Only Mode: Lock controls disabled.');
                      return;
                    }
                    if (isLocked && adviserName && !isVerified) {
                      setShowUnlockModal(true);
                      return;
                    }
                    setIsLocked(!isLocked);
                    if (!isLocked) {
                      setIsEditing(false); // Force save/close editing when locking
                    }
                  }}
                  className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                    isLocked 
                      ? 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-400' 
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-550/20 font-extrabold shadow-sm'
                  }`}
                  title={isLocked ? "Unlock to modify data (Requires Adviser Privileges)" : "Lock Mode to protect grades from accidental edits"}
                >
                  {isLocked ? <Lock size={11} /> : <Unlock size={11} />}
                  {isLocked ? 'Locked' : 'Unlocked'}
                </button>

                {/* Edit Grades Manually */}
                <button
                  onClick={() => {
                    if (isDisplayOnly) {
                      alert('Display Only Mode: Manual editing disabled.');
                      return;
                    }
                    if (isLocked) {
                      alert('Please unlock the Lock Mode first to manually edit grades.');
                      return;
                    }
                    setIsEditing(!isEditing);
                  }}
                  className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                    isEditing 
                      ? 'bg-amber-600/20 border-amber-500 text-amber-400 hover:bg-amber-600/30' 
                      : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed'
                  }`}
                  disabled={isLocked}
                  title={isLocked ? 'Unlock Lock Mode first to edit grades manually' : 'Manually edit grades for active tab'}
                >
                  <Save size={11} />
                  {isEditing ? `Save ${activeSummaryTab} overrides` : `Edit Grades Manually (${activeSummaryTab})`}
                </button>

                {/* Sorting Select Button */}
                <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-[10px] font-black uppercase text-slate-300">
                  <ArrowUpDown size={11} className="text-slate-400" />
                  <span className="text-[9px] font-mono text-slate-500 uppercase">Sort:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="bg-transparent text-[10px] font-black uppercase text-slate-300 focus:outline-none cursor-pointer pr-1"
                  >
                    <option value="name" className="bg-slate-950">Name (A-Z)</option>
                    <option value="gpa-desc" className="bg-slate-950">GPA (High to Low)</option>
                    <option value="gpa-asc" className="bg-slate-950">GPA (Low to High)</option>
                  </select>
                </div>

                {/* Emergency Quick Save Button */}
                <button
                  onClick={triggerEmergencyQuickSave}
                  className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                    emergencySaveActive
                      ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400 animate-pulse'
                      : 'bg-indigo-600/20 hover:bg-indigo-600/30 border-indigo-500 text-indigo-400'
                  }`}
                  title="Force an instant backup of manual overrides and summary gradebook state to browser storage"
                >
                  <Save size={11} className={emergencySaveActive ? 'text-emerald-400 animate-bounce' : 'text-indigo-400'} />
                  {emergencySaveActive ? 'Overrides Saved!' : 'Emergency Quick Save'}
                </button>

                {/* Freeze R1C2 Toggle */}
                <button
                  onClick={() => setIsFrozen(!isFrozen)}
                  className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                    isFrozen
                      ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'
                      : 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-400'
                  }`}
                  title="Freeze Row 1 and Column 2 (LRN & Name) for horizontal scrolling"
                >
                  <Tag size={11} className={isFrozen ? 'rotate-45' : ''} />
                  {isFrozen ? 'Freeze R1C2: On' : 'Freeze R1C2: Off'}
                </button>

                {/* Subject management toggle */}
                <div className="relative">
                  <button
                    onClick={() => {
                      if (isLocked) {
                        alert('Please unlock the module to manage subjects.');
                        return;
                      }
                      setIsAddingSubject(!isAddingSubject);
                    }}
                    className={`px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[10px] font-black uppercase text-slate-300 rounded-xl flex items-center gap-1 cursor-pointer ${isLocked ? 'opacity-40 cursor-not-allowed' : ''}`}
                    disabled={isLocked}
                  >
                    <BookOpen size={11} />
                    Manage Subjects
                  </button>
                  
                  {isAddingSubject && (
                    <div className="absolute right-0 mt-2 w-[280px] bg-slate-950 border border-slate-800 p-4 rounded-2xl shadow-xl z-50 space-y-3">
                      <h4 className="text-xs font-black uppercase text-slate-200 tracking-wider font-mono">Custom Subjects</h4>
                      
                      <div className="max-h-[160px] overflow-y-auto pr-1 space-y-1.5 custom-scrollbar">
                        {customSubjects.map(sub => (
                          <div key={sub} className="flex items-center justify-between text-xs bg-slate-900/60 p-2 rounded-lg border border-slate-900">
                            <span className="font-bold text-slate-300">{sub}</span>
                            <button 
                              onClick={() => handleRemoveSubject(sub)}
                              className="text-rose-500 hover:text-rose-400 p-0.5 cursor-pointer"
                              title="Remove subject"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-1.5 pt-2 border-t border-slate-900">
                        <input
                          type="text"
                          placeholder="e.g. Science"
                          value={newSubjectInput}
                          onChange={e => setNewSubjectInput(e.target.value)}
                          className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs font-bold text-white focus:outline-none"
                        />
                        <button
                          onClick={handleAddCustomSubject}
                          className="p-1.5 bg-indigo-650 hover:bg-indigo-600 rounded-lg text-white font-extrabold text-xs cursor-pointer"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => {
                    if (isLocked) {
                      alert('Please unlock the module to seed demo grades.');
                      return;
                    }
                    handleAutoSeedGrades();
                  }}
                  disabled={isLocked}
                  className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                    isLocked 
                      ? 'bg-slate-900 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed' 
                      : 'bg-indigo-950/20 hover:bg-indigo-900/40 border-indigo-900/50 text-indigo-400 hover:text-indigo-300'
                  }`}
                  title={isLocked ? "Unlock module to enable demo seeding" : "Generate realistic grade values to see how GPA & Honors calculations behave"}
                >
                  <Sparkles size={11} />
                  Seed Demo Grades
                </button>

                {Object.keys(overrideGrades).length > 0 && (
                  <button
                    onClick={() => {
                      if (isLocked) {
                        alert('Please unlock the module to reset overrides.');
                        return;
                      }
                      handleClearAllOverrides();
                    }}
                    disabled={isLocked}
                    className={`px-3 py-2 border text-[10px] font-black uppercase rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                      isLocked 
                        ? 'bg-slate-900 border-slate-800 text-slate-600 opacity-40 cursor-not-allowed' 
                        : 'bg-rose-950/20 hover:bg-rose-900/40 border-rose-900/50 text-rose-450 hover:text-rose-400'
                    }`}
                    title={isLocked ? "Unlock module to reset overrides" : "Reset all overrides"}
                  >
                    <Trash2 size={11} />
                    Reset overrides
                  </button>
                )}

                {/* Autofitted Name Badge */}
                <span className="px-2.5 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-[9px] font-mono font-bold text-emerald-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Autofit Name Col
                </span>

              </div>

            </div>
          )}

          {/* MAIN GRADE DATA TABLE */}
          <div className={`w-full rounded-3xl border border-slate-900/80 bg-slate-950/25 shadow-xl custom-scrollbar relative overflow-hidden ${isPrintMode ? 'border-2 border-slate-950' : ''}`}>
            <div className={`w-full overflow-x-auto overflow-y-auto ${isPrintMode ? '' : 'max-h-[650px]'} custom-scrollbar`}>
              <table className={`w-full border-separate border-spacing-0 text-xs text-left ${isPrintMode ? 'text-slate-950' : 'text-slate-300'}`}>
                
                {/* TABLE HEAD */}
                <thead>
                  <tr className={`border-b ${isPrintMode ? 'bg-slate-100 border-slate-950 text-slate-900' : 'bg-slate-900/70 border-slate-900'}`}>
                    <th className={`p-3 font-mono text-[10px] uppercase font-black text-center w-12 min-w-[48px] max-w-[48px] border-r border-slate-900/40 ${stickyHeaderClass('no')}`}>No.</th>
                    <th className={`p-3 font-mono text-[10px] uppercase font-black tracking-wider border-r border-slate-900/40 whitespace-nowrap pr-8 w-[240px] min-w-[240px] max-w-[240px] truncate ${stickyHeaderClass('name')}`}>Learner's Full Name</th>
                    <th className={`p-3 font-mono text-[10px] uppercase font-black text-center w-[72px] min-w-[72px] max-w-[72px] border-r border-slate-900/40 ${stickyHeaderClass('gender')}`}>Gender</th>
                    
                    {/* General Average Column */}
                    <th className={`p-3 font-mono text-[10px] uppercase font-black text-center w-24 min-w-[96px] max-w-[96px] border-r border-slate-900/40 bg-indigo-950/15 text-indigo-400 ${stickyHeaderClass('average')}`}>
                      {activeSummaryTab === 'SY' ? 'SY Gen Ave' : `${activeSummaryTab} Average`}
                    </th>

                    {/* Academic Excellence Column */}
                    <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[140px] bg-amber-950/15 border-r border-slate-900/40 ${stickyHeaderClass('other')}`}>Academic Excellence / Honors</th>

                    {/* Subject columns */}
                    {customSubjects.map(sub => {
                      if (sub === 'MAPEH') {
                        return (
                          <React.Fragment key={sub}>
                            {/* MUSIC */}
                            <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[75px] border-r border-slate-900/40 text-amber-500 bg-amber-950/5 relative group cursor-help ${stickyHeaderClass('other')}`}>
                              <div className="flex flex-col items-center justify-center">
                                <span>Music</span>
                                {(() => {
                                  const teacher = getSubjectTeacher('Music');
                                  return teacher ? (
                                    <>
                                      <span className="text-[10px] text-amber-400/75 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-amber-300 transition-all truncate max-w-[70px] origin-center">
                                        {teacher.split(' ')[0]}
                                      </span>
                                      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                        <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                          <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">Music Subject Teacher</p>
                                          <p className="text-amber-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                          <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{selectedSectionKey}</p>
                                        </div>
                                        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                                  );
                                })()}
                              </div>
                            </th>

                            {/* ARTS */}
                            <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[75px] border-r border-slate-900/40 text-rose-500 bg-rose-950/5 relative group cursor-help ${stickyHeaderClass('other')}`}>
                              <div className="flex flex-col items-center justify-center">
                                <span>Arts</span>
                                {(() => {
                                  const teacher = getSubjectTeacher('Arts');
                                  return teacher ? (
                                    <>
                                      <span className="text-[10px] text-rose-400/75 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-rose-300 transition-all truncate max-w-[70px] origin-center">
                                        {teacher.split(' ')[0]}
                                      </span>
                                      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                        <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                          <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">Arts Subject Teacher</p>
                                          <p className="text-rose-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                          <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{selectedSectionKey}</p>
                                        </div>
                                        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                                  );
                                })()}
                              </div>
                            </th>

                            {/* PE */}
                            <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[75px] border-r border-slate-900/40 text-emerald-500 bg-emerald-950/5 relative group cursor-help ${stickyHeaderClass('other')}`}>
                              <div className="flex flex-col items-center justify-center">
                                <span>P.E.</span>
                                {(() => {
                                  const teacher = getSubjectTeacher('PE');
                                  return teacher ? (
                                    <>
                                      <span className="text-[10px] text-emerald-400/75 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-emerald-300 transition-all truncate max-w-[70px] origin-center">
                                        {teacher.split(' ')[0]}
                                      </span>
                                      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                        <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                          <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">P.E. Subject Teacher</p>
                                          <p className="text-emerald-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                          <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{selectedSectionKey}</p>
                                        </div>
                                        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                                  );
                                })()}
                              </div>
                            </th>

                            {/* HEALTH */}
                            <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[75px] border-r border-slate-900/40 text-sky-500 bg-sky-950/5 relative group cursor-help ${stickyHeaderClass('other')}`}>
                              <div className="flex flex-col items-center justify-center">
                                <span>Health</span>
                                {(() => {
                                  const teacher = getSubjectTeacher('Health');
                                  return teacher ? (
                                    <>
                                      <span className="text-[10px] text-sky-400/75 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-sky-300 transition-all truncate max-w-[70px] origin-center">
                                        {teacher.split(' ')[0]}
                                      </span>
                                      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                        <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                          <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">Health Subject Teacher</p>
                                          <p className="text-sky-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                          <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{selectedSectionKey}</p>
                                        </div>
                                        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                                  );
                                })()}
                              </div>
                            </th>

                            {/* MAPEH AVERAGE */}
                            <th className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[80px] border-r border-slate-900/40 bg-indigo-950/20 font-bold relative group cursor-help ${stickyHeaderClass('other')}`}>
                              <div className="flex flex-col items-center justify-center">
                                <span>MAPEH (Ave)</span>
                                {(() => {
                                  const teacher = getSubjectTeacher('MAPEH');
                                  return teacher ? (
                                    <>
                                      <span className="text-[10px] text-indigo-400 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-indigo-300 transition-all truncate max-w-[75px] origin-center">
                                        {teacher.split(' ')[0]}
                                      </span>
                                      <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                        <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                          <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">MAPEH Subject Teacher</p>
                                          <p className="text-indigo-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                          <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{selectedSectionKey}</p>
                                        </div>
                                        <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                      </div>
                                    </>
                                  ) : (
                                    <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                                  );
                                })()}
                              </div>
                            </th>
                          </React.Fragment>
                        );
                      }
                      return (
                        <th key={sub} className={`p-3 font-mono text-[10px] uppercase font-black text-center min-w-[90px] border-r border-slate-900/40 relative group cursor-help ${stickyHeaderClass('other')}`}>
                          <div className="flex flex-col items-center justify-center">
                            <span>{sub}</span>
                            {(() => {
                              const teacher = getSubjectTeacher(sub);
                              return teacher ? (
                                <>
                                  <span className="text-[10px] text-indigo-400/80 font-black lowercase tracking-normal font-sans opacity-80 group-hover:opacity-100 group-hover:scale-110 group-hover:text-indigo-300 transition-all truncate max-w-[85px] origin-center">
                                    {teacher.split(' ')[0]}
                                  </span>
                                  <div className="absolute bottom-full mb-2 left-1/2 transform -translate-x-1/2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                                    <div className="bg-slate-950 text-slate-100 text-[10px] font-sans font-bold py-2.5 px-4 rounded-2xl border border-slate-800 shadow-[0_20px_50px_rgba(0,0,0,0.5)] whitespace-nowrap leading-tight text-center">
                                      <p className="text-slate-400 text-[8px] uppercase tracking-wider font-mono">Subject Teacher</p>
                                      <p className="text-indigo-400 mt-1 font-black uppercase text-sm tracking-tight">{teacher}</p>
                                      <p className="text-slate-500 text-[9px] mt-0.5 font-mono">{sub} ({selectedSectionKey})</p>
                                    </div>
                                    <div className="w-1.5 h-1.5 bg-slate-950 border-r border-b border-slate-800 transform rotate-45 -mt-1"></div>
                                  </div>
                                </>
                              ) : (
                                <span className="text-[8px] text-slate-600/50 font-medium lowercase font-sans">no teacher</span>
                              );
                            })()}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
 
                {/* TABLE BODY */}
                <tbody className="divide-y divide-slate-900/50">
                  
                  {/* MALE STUDENTS SECTION HEADER */}
                  {filteredStudents.length > 0 && maleStudents.length > 0 && (genderFilter === 'All' || genderFilter === 'Male') && (
                    <tr className={`font-black uppercase tracking-widest ${isPrintMode ? 'bg-slate-50 border-t-2 border-slate-950 text-slate-800' : 'bg-sky-950/10 text-sky-400'}`}>
                      <td colSpan={3 + getSubjectColumnsCount() + 2} className="p-2.5 font-mono text-[10px] pl-4">
                        Male Students ({maleStudents.length})
                      </td>
                    </tr>
                  )}

                  {/* MALE ROWS */}
                  {(genderFilter === 'All' || genderFilter === 'Male') && visibleMaleStudents.map((student, idx) => {
                    const gpa = getStudentGPA(student, activeSummaryTab);
                    const honor = getHonorStatus(gpa);
                    
                    return (
                      <tr 
                        key={student.id || student.name} 
                        className={`group transition-colors ${
                          isPrintMode 
                            ? 'hover:bg-slate-50' 
                            : 'hover:bg-slate-900/30'
                        } ${gpa >= 90 ? (isPrintMode ? 'bg-amber-50/40' : 'bg-amber-500/[0.01]') : ''}`}
                      >
                        <td className={`p-3 text-center font-mono text-slate-500 font-bold border-r border-slate-900/40 w-12 min-w-[48px] max-w-[48px] ${stickyCellClass('no')}`}>{idx + 1}</td>
                        <td className={`p-3 font-bold border-r border-slate-900/40 whitespace-nowrap pr-8 w-[240px] min-w-[240px] max-w-[240px] truncate ${stickyCellClass('name')} ${isPrintMode ? 'bg-white text-slate-900' : 'text-slate-200'}`}>
                          <div className="flex items-center gap-2 truncate">
                            <button
                              onClick={() => setSelectedStudentForDetail(student)}
                              className="truncate text-indigo-400 hover:text-indigo-350 hover:underline font-extrabold text-left transition-colors flex items-center gap-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 rounded px-0.5"
                              title="Click to view full student report card & details"
                            >
                              <span className="truncate">{student.name}</span>
                            </button>
                            {student.lrn && (
                              <span className="text-[9px] font-mono opacity-50 px-1 bg-slate-900 border border-slate-800 rounded shrink-0">
                                LRN: {student.lrn}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className={`p-3 text-center font-mono font-bold text-slate-500 border-r border-slate-900/40 w-[72px] min-w-[72px] max-w-[72px] ${stickyCellClass('gender')}`}>Male</td>
                        
                        {/* GPA */}
                        <td className={`p-3 text-center border-r border-slate-900/40 w-24 min-w-[96px] max-w-[96px] ${stickyCellClass('average')}`}>
                          <span className={`text-sm font-black ${gpa >= 90 ? 'text-indigo-400' : (isPrintMode ? 'text-slate-850' : 'text-slate-300')}`}>
                            {gpa > 0 ? gpa : '-'}
                          </span>
                        </td>

                        {/* Honors Award with explicit Academic Excellence Tag */}
                        <td className="p-3 text-center bg-amber-950/10 border-r border-slate-900/40">
                          {honor && (
                            <div className="inline-flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider text-center bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              <span className="flex items-center gap-1"><Award size={9} /> Academic Excellence</span>
                            </div>
                          )}
                          {!honor && gpa >= 75 && (
                            <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">Passed</span>
                          )}
                          {gpa > 0 && gpa < 75 && (
                            <span className="text-[10px] font-mono text-rose-550 font-bold uppercase">Failed</span>
                          )}
                        </td>

                        {/* Grades */}
                        {customSubjects.map(sub => {
                          if (sub === 'MAPEH') {
                            const components: ('Music' | 'Arts' | 'PE' | 'Health')[] = ['Music', 'Arts', 'PE', 'Health'];
                            return (
                              <React.Fragment key={sub}>
                                {components.map(comp => {
                                  const compGrade = getMapehComponentGrade(student, comp, activeSummaryTab);
                                  const compOverrideKey = `${student.id || student.name}_MAPEH_${comp}_${activeSummaryTab}`;
                                  const isCompOverride = overrideGrades[compOverrideKey] !== undefined;
                                  
                                  return (
                                    <td key={comp} className="p-2.5 text-center font-mono border-r border-slate-900/40 bg-slate-900/[0.02]">
                                      {isEditing ? (
                                        <input
                                          type="number"
                                          min="50"
                                          max="100"
                                          value={compGrade > 0 ? compGrade : ''}
                                          placeholder="-"
                                          onChange={e => {
                                            const val = e.target.value;
                                            const grade = parseFloat(val);
                                            if (isNaN(grade) || val === '') {
                                              const copy = { ...overrideGrades };
                                              delete copy[compOverrideKey];
                                              saveOverrides(copy);
                                            } else {
                                              saveOverrides({
                                                ...overrideGrades,
                                                [compOverrideKey]: Math.min(100, Math.max(50, grade))
                                              });
                                            }
                                          }}
                                          className="w-12 bg-slate-950 border border-slate-850 text-slate-100 font-extrabold text-xs text-center py-1 rounded focus:outline-none focus:border-indigo-500"
                                        />
                                      ) : (
                                        <span className={`text-xs font-bold ${
                                          compGrade >= 90 
                                            ? 'text-amber-500' 
                                            : compGrade >= 75 
                                              ? (isPrintMode ? 'text-slate-700' : 'text-slate-300') 
                                              : 'text-rose-500'
                                        } ${isCompOverride && !isPrintMode ? 'underline decoration-dotted decoration-amber-500' : ''}`} title={isCompOverride ? 'Manual Override Component Grade' : 'Automatic Component Grade'}>
                                          {compGrade > 0 ? compGrade : '-'}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}

                                <td key="MAPEH_Ave" className="p-2.5 text-center font-mono border-r border-slate-900/40 bg-indigo-950/10 font-bold">
                                  {isEditing ? (
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      <span className="text-[10px] font-mono text-indigo-400 font-bold">Ave: {getSubjectGrade(student, 'MAPEH', activeSummaryTab) || '-'}</span>
                                      <input
                                        type="number"
                                        value={overrideGrades[`${student.id || student.name}_MAPEH_${activeSummaryTab}`] || ''}
                                        placeholder="Ovr"
                                        onChange={e => handleGradeChange(student, 'MAPEH', e.target.value)}
                                        className="w-12 bg-slate-950 border border-indigo-900/50 text-indigo-350 font-black text-[10px] text-center py-0.5 rounded focus:outline-none focus:border-indigo-500"
                                        title="Direct override for final MAPEH grade"
                                      />
                                    </div>
                                  ) : (
                                    (() => {
                                      const mapehGrade = getSubjectGrade(student, 'MAPEH', activeSummaryTab);
                                      const isMapehOverride = overrideGrades[`${student.id || student.name}_MAPEH_${activeSummaryTab}`] !== undefined;
                                      return (
                                        <span className={`text-xs font-black ${
                                          mapehGrade >= 90 
                                            ? 'text-indigo-400' 
                                            : mapehGrade >= 75 
                                              ? (isPrintMode ? 'text-slate-950' : 'text-indigo-200') 
                                              : 'text-rose-500'
                                        } ${isMapehOverride && !isPrintMode ? 'underline decoration-solid decoration-indigo-400' : ''}`} title={isMapehOverride ? 'Direct Manual Override MAPEH Grade' : 'Calculated MAPEH Grade'}>
                                          {mapehGrade > 0 ? mapehGrade : '-'}
                                        </span>
                                      );
                                    })()
                                  )}
                                </td>
                              </React.Fragment>
                            );
                          }

                          const grade = getSubjectGrade(student, sub, activeSummaryTab);
                          const isOverride = overrideGrades[`${student.id || student.name}_${sub}_${activeSummaryTab}`] !== undefined || (activeSummaryTab === 'SY' && overrideGrades[`${student.id || student.name}_${sub}`] !== undefined);
                          
                          return (
                            <td key={sub} className="p-2.5 text-center font-mono border-r border-slate-900/40">
                              {isEditing ? (
                                <input
                                  type="number"
                                  value={grade > 0 ? grade : ''}
                                  placeholder="-"
                                  onChange={e => handleGradeChange(student, sub, e.target.value)}
                                  className="w-16 bg-slate-950 border border-slate-800 text-slate-100 font-extrabold text-xs text-center py-1 rounded focus:outline-none focus:border-indigo-500"
                                />
                              ) : (
                                <span className={`text-xs font-black ${
                                  grade >= 90 
                                    ? 'text-amber-400' 
                                    : grade >= 75 
                                      ? (isPrintMode ? 'text-slate-800' : 'text-slate-200') 
                                      : 'text-rose-500'
                                } ${isOverride && !isPrintMode ? 'underline decoration-dotted decoration-amber-500' : ''}`} title={isOverride ? 'Manual Override Grade' : 'Automatic Grade'}>
                                  {grade > 0 ? grade : '-'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                  {/* FEMALE STUDENTS SECTION HEADER */}
                  {filteredStudents.length > 0 && femaleStudents.length > 0 && (genderFilter === 'All' || genderFilter === 'Female') && (
                    <tr className={`font-black uppercase tracking-widest ${isPrintMode ? 'bg-slate-50 border-t-2 border-slate-950 text-slate-800' : 'bg-pink-950/10 text-pink-400'}`}>
                      <td colSpan={3 + getSubjectColumnsCount() + 2} className="p-2.5 font-mono text-[10px] pl-4">
                        Female Students ({femaleStudents.length})
                      </td>
                    </tr>
                  )}

                  {/* FEMALE ROWS */}
                  {(genderFilter === 'All' || genderFilter === 'Female') && visibleFemaleStudents.map((student, idx) => {
                    const gpa = getStudentGPA(student, activeSummaryTab);
                    const honor = getHonorStatus(gpa);
                    
                    return (
                      <tr 
                        key={student.id || student.name} 
                        className={`group transition-colors ${
                          isPrintMode 
                            ? 'hover:bg-slate-50' 
                            : 'hover:bg-slate-900/30'
                        } ${gpa >= 90 ? (isPrintMode ? 'bg-amber-50/40' : 'bg-amber-500/[0.01]') : ''}`}
                      >
                        <td className={`p-3 text-center font-mono text-slate-500 font-bold border-r border-slate-900/40 w-12 min-w-[48px] max-w-[48px] ${stickyCellClass('no')}`}>{idx + 1}</td>
                        <td className={`p-3 font-bold border-r border-slate-900/40 whitespace-nowrap pr-8 w-[240px] min-w-[240px] max-w-[240px] truncate ${stickyCellClass('name')} ${isPrintMode ? 'bg-white text-slate-900' : 'text-slate-200'}`}>
                          <div className="flex items-center gap-2 truncate">
                            <button
                              onClick={() => setSelectedStudentForDetail(student)}
                              className="truncate text-indigo-400 hover:text-indigo-350 hover:underline font-extrabold text-left transition-colors flex items-center gap-1 focus:outline-none focus:ring-1 focus:ring-indigo-500 rounded px-0.5"
                              title="Click to view full student report card & details"
                            >
                              <span className="truncate">{student.name}</span>
                            </button>
                            {student.lrn && (
                              <span className="text-[9px] font-mono opacity-50 px-1 bg-slate-900 border border-slate-800 rounded shrink-0">
                                LRN: {student.lrn}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className={`p-3 text-center font-mono font-bold text-slate-500 border-r border-slate-900/40 w-[72px] min-w-[72px] max-w-[72px] ${stickyCellClass('gender')}`}>Female</td>
                        
                        {/* GPA */}
                        <td className={`p-3 text-center border-r border-slate-900/40 w-24 min-w-[96px] max-w-[96px] ${stickyCellClass('average')}`}>
                          <span className={`text-sm font-black ${gpa >= 90 ? 'text-indigo-400' : (isPrintMode ? 'text-slate-850' : 'text-slate-300')}`}>
                            {gpa > 0 ? gpa : '-'}
                          </span>
                        </td>

                        {/* Honors Award with explicit Academic Excellence Tag */}
                        <td className="p-3 text-center bg-amber-950/10 border-r border-slate-900/40">
                          {honor && (
                            <div className="inline-flex flex-col items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider text-center bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              <span className="flex items-center gap-1"><Award size={9} /> Academic Excellence</span>
                            </div>
                          )}
                          {!honor && gpa >= 75 && (
                            <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">Passed</span>
                          )}
                          {gpa > 0 && gpa < 75 && (
                            <span className="text-[10px] font-mono text-rose-550 font-bold uppercase">Failed</span>
                          )}
                        </td>

                        {/* Grades */}
                        {customSubjects.map(sub => {
                          if (sub === 'MAPEH') {
                            const components: ('Music' | 'Arts' | 'PE' | 'Health')[] = ['Music', 'Arts', 'PE', 'Health'];
                            return (
                              <React.Fragment key={sub}>
                                {components.map(comp => {
                                  const compGrade = getMapehComponentGrade(student, comp, activeSummaryTab);
                                  const compOverrideKey = `${student.id || student.name}_MAPEH_${comp}_${activeSummaryTab}`;
                                  const isCompOverride = overrideGrades[compOverrideKey] !== undefined;
                                  
                                  return (
                                    <td key={comp} className="p-2.5 text-center font-mono border-r border-slate-900/40 bg-slate-900/[0.02]">
                                      {isEditing ? (
                                        <input
                                          type="number"
                                          min="50"
                                          max="100"
                                          value={compGrade > 0 ? compGrade : ''}
                                          placeholder="-"
                                          onChange={e => {
                                            const val = e.target.value;
                                            const grade = parseFloat(val);
                                            if (isNaN(grade) || val === '') {
                                              const copy = { ...overrideGrades };
                                              delete copy[compOverrideKey];
                                              saveOverrides(copy);
                                            } else {
                                              saveOverrides({
                                                ...overrideGrades,
                                                [compOverrideKey]: Math.min(100, Math.max(50, grade))
                                              });
                                            }
                                          }}
                                          className="w-12 bg-slate-950 border border-slate-850 text-slate-100 font-extrabold text-xs text-center py-1 rounded focus:outline-none focus:border-indigo-550"
                                        />
                                      ) : (
                                        <span className={`text-xs font-bold ${
                                          compGrade >= 90 
                                            ? 'text-amber-500' 
                                            : compGrade >= 75 
                                              ? (isPrintMode ? 'text-slate-700' : 'text-slate-300') 
                                              : 'text-rose-500'
                                        } ${isCompOverride && !isPrintMode ? 'underline decoration-dotted decoration-amber-500' : ''}`} title={isCompOverride ? 'Manual Override Component Grade' : 'Automatic Component Grade'}>
                                          {compGrade > 0 ? compGrade : '-'}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}

                                <td key="MAPEH_Ave" className="p-2.5 text-center font-mono border-r border-slate-900/40 bg-indigo-950/10 font-bold">
                                  {isEditing ? (
                                    <div className="flex flex-col items-center justify-center gap-1">
                                      <span className="text-[10px] font-mono text-indigo-400 font-bold">Ave: {getSubjectGrade(student, 'MAPEH', activeSummaryTab) || '-'}</span>
                                      <input
                                        type="number"
                                        min="50"
                                        max="100"
                                        value={overrideGrades[`${student.id || student.name}_MAPEH_${activeSummaryTab}`] || ''}
                                        placeholder="Ovr"
                                        onChange={e => handleGradeChange(student, 'MAPEH', e.target.value)}
                                        className="w-12 bg-slate-950 border border-indigo-900/50 text-indigo-350 font-black text-[10px] text-center py-0.5 rounded focus:outline-none focus:border-indigo-550"
                                        title="Direct override for final MAPEH grade"
                                      />
                                    </div>
                                  ) : (
                                    (() => {
                                      const mapehGrade = getSubjectGrade(student, 'MAPEH', activeSummaryTab);
                                      const isMapehOverride = overrideGrades[`${student.id || student.name}_MAPEH_${activeSummaryTab}`] !== undefined;
                                      return (
                                        <span className={`text-xs font-black ${
                                          mapehGrade >= 90 
                                            ? 'text-indigo-400' 
                                            : mapehGrade >= 75 
                                              ? (isPrintMode ? 'text-slate-950' : 'text-indigo-200') 
                                              : 'text-rose-500'
                                        } ${isMapehOverride && !isPrintMode ? 'underline decoration-solid decoration-indigo-400' : ''}`} title={isMapehOverride ? 'Direct Manual Override MAPEH Grade' : 'Calculated MAPEH Grade'}>
                                          {mapehGrade > 0 ? mapehGrade : '-'}
                                        </span>
                                      );
                                    })()
                                  )}
                                </td>
                              </React.Fragment>
                            );
                          }

                          const grade = getSubjectGrade(student, sub, activeSummaryTab);
                          const isOverride = overrideGrades[`${student.id || student.name}_${sub}_${activeSummaryTab}`] !== undefined || (activeSummaryTab === 'SY' && overrideGrades[`${student.id || student.name}_${sub}`] !== undefined);
                          
                          return (
                            <td key={sub} className="p-2.5 text-center font-mono border-r border-slate-900/40">
                              {isEditing ? (
                                <input
                                  type="number"
                                  min="50"
                                  max="100"
                                  value={grade > 0 ? grade : ''}
                                  placeholder="-"
                                  onChange={e => handleGradeChange(student, sub, e.target.value)}
                                  className="w-16 bg-slate-950 border border-slate-800 text-slate-100 font-extrabold text-xs text-center py-1 rounded focus:outline-none focus:border-indigo-550"
                                />
                              ) : (
                                <span className={`text-xs font-black ${
                                  grade >= 90 
                                    ? 'text-amber-400' 
                                    : grade >= 75 
                                      ? (isPrintMode ? 'text-slate-800' : 'text-slate-200') 
                                      : 'text-rose-500'
                                } ${isOverride && !isPrintMode ? 'underline decoration-dotted decoration-amber-500' : ''}`} title={isOverride ? 'Manual Override Grade' : 'Automatic Grade'}>
                                  {grade > 0 ? grade : '-'}
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}

                </tbody>
              </table>
            </div>
          </div>

          {/* 4. HONORS LIST & PERFORMANCE ANALYTICS SECTION */}
          {!isPrintMode && stats && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
              
              {/* Honor Roll Card */}
              <div className="bg-slate-900/35 border border-slate-900 rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                    <Award size={15} className="text-amber-400" />
                    Honor Roll (GPA 90+) - {activeSummaryTab === 'SY' ? 'SY Overall' : activeSummaryTab}
                  </h3>
                  <span className="text-[10px] font-mono bg-amber-500/10 border border-amber-500/25 px-2.5 py-1 text-amber-400 rounded-lg uppercase">
                    {stats.totalHonors} Qualifiers
                  </span>
                </div>

                <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar">
                  {sectionStudents
                    .map(s => ({ student: s, gpa: getStudentGPA(s, activeSummaryTab) }))
                    .filter(x => x.gpa >= 90)
                    .sort((a, b) => b.gpa - a.gpa)
                    .map(({ student, gpa }, idx) => {
                      const honor = getHonorStatus(gpa);
                      return (
                        <div key={student.id || student.name} className="flex items-center justify-between p-3 bg-slate-950/60 rounded-2xl border border-slate-900">
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-mono font-bold text-slate-500">#{idx + 1}</span>
                            <div>
                              <button
                                onClick={() => setSelectedStudentForDetail(student)}
                                className="text-xs font-black text-slate-100 hover:text-indigo-400 hover:underline transition-colors text-left focus:outline-none"
                              >
                                {student.name}
                              </button>
                              <p className="text-[10px] font-mono text-slate-500 uppercase mt-0.5">{student.gender}</p>
                            </div>
                          </div>
                          
                          <div className="text-right flex items-center gap-3">
                            <div>
                              <p className="text-xs font-black text-indigo-400">{gpa}</p>
                              <p className="text-[8px] font-mono text-slate-500 uppercase mt-0.5">Average</p>
                            </div>
                            
                            <span className="text-[9px] font-black uppercase px-2 py-1 rounded border bg-amber-500/5 text-amber-400 border-amber-500/20">
                              Excellence
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  {stats.totalHonors === 0 && (
                    <div className="text-center py-8 text-slate-500 font-mono text-xs uppercase">
                      No honors students in this section for {activeSummaryTab} yet.
                    </div>
                  )}
                </div>
              </div>

              {/* Subject Performance averages card */}
              <div className="bg-slate-900/35 border border-slate-900 rounded-3xl p-5 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                  <TrendingUp size={15} className="text-indigo-400" />
                  Subject Average Grades Comparison ({activeSummaryTab})
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[280px] overflow-y-auto pr-1 custom-scrollbar">
                  {stats.subjectAverages.map(item => (
                    <div key={item.subject} className="bg-slate-950/40 p-3 rounded-2xl border border-slate-900 flex justify-between items-center">
                      <div className="space-y-0.5">
                        <p className="text-xs font-black text-slate-200">{item.subject}</p>
                        <p className="text-[9px] font-mono text-slate-500 uppercase">{item.count} Graded Learners</p>
                      </div>
                      
                      <div className="text-right">
                        <span className={`text-sm font-black ${
                          item.average >= 90 
                            ? 'text-amber-450 text-amber-400' 
                            : item.average >= 80 
                              ? 'text-indigo-400' 
                              : item.average > 0 
                                ? 'text-slate-300' 
                                : 'text-slate-600'
                        }`}>
                          {item.average > 0 ? item.average : 'N/A'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}
          
          </>
          )}

          {/* Grade Analytics Dashboard View */}
          {activeViewMode === 'analytics' && !isPrintMode && stats && analyticsData && (
            <div className="space-y-6 animate-fade-in text-slate-100">
              {/* Analytics Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                
                {/* Card 1: Section Average GPA */}
                <div className="bg-slate-900/40 p-5 rounded-3xl border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                      Section GPA Average
                    </span>
                    <TrendingUp size={16} className="text-indigo-400" />
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <h3 className="text-4xl font-black text-white">{stats.overallAvg}</h3>
                    <span className="text-xs font-mono text-slate-500 uppercase">/ 100</span>
                  </div>
                  <div className="mt-3 text-[10px] font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1 rounded border border-slate-800/60">
                    Calculated from {analyticsData.totalWithGPA} graded learners
                  </div>
                </div>

                {/* Card 2: Passing Rate */}
                <div className="bg-slate-900/40 p-5 rounded-3xl border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-450 font-mono">
                      Passing Rate
                    </span>
                    <CheckCircle2 size={16} className="text-emerald-400" />
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <h3 className="text-4xl font-black text-emerald-400">{analyticsData.passingRate}%</h3>
                    <span className="text-xs font-mono text-slate-500 uppercase">Passing</span>
                  </div>
                  <div className="mt-3 text-[10px] font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1 rounded border border-slate-800/60">
                    {analyticsData.totalWithGPA - analyticsData.failingCount} out of {analyticsData.totalWithGPA} passing (GPA &gt;= 75)
                  </div>
                </div>

                {/* Card 3: Academic Excellence (Honors) */}
                <div className="bg-slate-900/40 p-5 rounded-3xl border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-450 font-mono">
                      Honors Rate
                    </span>
                    <Award size={16} className="text-amber-400 animate-pulse" />
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <h3 className="text-4xl font-black text-amber-400">{analyticsData.honorsRate}%</h3>
                    <span className="text-xs font-mono text-slate-500 uppercase">Qualifiers</span>
                  </div>
                  <div className="mt-3 text-[10px] font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1 rounded border border-slate-800/60">
                    {stats.totalHonors} learners achieved GPA &gt;= 90
                  </div>
                </div>

                {/* Card 4: Top Learner */}
                <div className="bg-slate-900/40 p-5 rounded-3xl border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-slate-450 font-mono">
                      Section Top Achiever
                    </span>
                    <Sparkles size={16} className="text-indigo-400" />
                  </div>
                  <div className="mt-4">
                    <h4 className="text-sm font-black text-white truncate max-w-full">
                      {analyticsData.topStudent ? (analyticsData.topStudent as Student).name : 'No student yet'}
                    </h4>
                    <p className="text-xs font-mono text-indigo-400 font-bold mt-1">
                      GPA: {analyticsData.topGpa > 0 ? analyticsData.topGpa : '-'}
                    </p>
                  </div>
                  <div className="mt-3 text-[10px] font-mono text-slate-400 bg-slate-950/40 px-2.5 py-1 rounded border border-slate-800/60 truncate">
                    Highest Consolidated Rating ({activeSummaryTab})
                  </div>
                </div>

              </div>

              {/* Main Graphs Layout Section */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* GRAPH 1: GRADE DISTRIBUTION HISTOGRAM */}
                <div className="bg-slate-900/35 border border-slate-900 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                        <BarChart2 size={15} className="text-indigo-400" />
                        Grade Distribution Profile ({activeSummaryTab})
                      </h4>
                      <p className="text-[10px] font-mono text-slate-500 uppercase">Distribution of Learner General Averages</p>
                    </div>
                  </div>

                  {/* CUSTOM FULLY-RESPONSIVE SVG COLUMN GRAPH */}
                  <div className="h-[260px] w-full flex items-center justify-center pt-2">
                    {(() => {
                      const brackets = [
                        { label: '95-100', count: analyticsData.outstandingCount, color: '#f59e0b', desc: 'Outstanding' },
                        { label: '90-94', count: analyticsData.verySatisfactoryCount, color: '#fbbf24', desc: 'Very Satisfactory' },
                        { label: '85-89', count: analyticsData.satisfactoryCount, color: '#6366f1', desc: 'Satisfactory' },
                        { label: '80-84', count: analyticsData.fairlySatisfactoryCount, color: '#818cf8', desc: 'Fairly Satisfactory' },
                        { label: '75-79', count: analyticsData.passingCount, color: '#10b981', desc: 'Passing' },
                        { label: '<75', count: analyticsData.failingCount, color: '#f43f5e', desc: 'Failing' },
                      ];

                      const maxCount = Math.max(...brackets.map(b => b.count), 1);
                      const svgWidth = 500;
                      const svgHeight = 220;
                      const padding = { top: 25, right: 20, bottom: 35, left: 30 };
                      const chartWidth = svgWidth - padding.left - padding.right;
                      const chartHeight = svgHeight - padding.top - padding.bottom;

                      return (
                        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full select-none overflow-visible">
                          {/* Grid lines */}
                          {[0, 0.25, 0.5, 0.75, 1.0].map((ratio, i) => {
                            const y = padding.top + chartHeight * (1 - ratio);
                            const val = Math.round(ratio * maxCount);
                            return (
                              <g key={i} className="opacity-40">
                                <line 
                                  x1={padding.left} 
                                  y1={y} 
                                  x2={svgWidth - padding.right} 
                                  y2={y} 
                                  stroke="#1e293b" 
                                  strokeWidth="1" 
                                  strokeDasharray="4 4" 
                                />
                                <text 
                                  x={padding.left - 8} 
                                  y={y + 3} 
                                  fill="#64748b" 
                                  fontSize="9" 
                                  fontFamily="monospace" 
                                  textAnchor="end"
                                >
                                  {val}
                                </text>
                              </g>
                            );
                          })}

                          {/* Bars */}
                          {brackets.map((b, idx) => {
                            const barWidth = Math.min(45, chartWidth / brackets.length - 12);
                            const spaceWidth = chartWidth / brackets.length;
                            const x = padding.left + idx * spaceWidth + (spaceWidth - barWidth) / 2;
                            const barHeight = (b.count / maxCount) * chartHeight;
                            const y = padding.top + chartHeight - barHeight;

                            return (
                              <g key={b.label} className="group cursor-pointer">
                                {/* Invisible hover target area */}
                                <rect 
                                  x={x - 6} 
                                  y={padding.top} 
                                  width={barWidth + 12} 
                                  height={chartHeight + 10} 
                                  fill="transparent" 
                                />

                                {/* Bar shape */}
                                <rect
                                  x={x}
                                  y={y}
                                  width={barWidth}
                                  height={Math.max(barHeight, 2)}
                                  fill={b.color}
                                  opacity="0.85"
                                  className="transition-all duration-350 group-hover:opacity-100 group-hover:brightness-110"
                                  rx="5"
                                />

                                {/* Floating tooltip rating above bar */}
                                <text
                                  x={x + barWidth / 2}
                                  y={y - 8}
                                  fill="#f1f5f9"
                                  fontSize="10"
                                  fontWeight="black"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                  className="transition-all duration-300 opacity-80 group-hover:opacity-100 group-hover:scale-110 origin-bottom"
                                >
                                  {b.count}
                                </text>

                                {/* X-axis Labels */}
                                <text
                                  x={x + barWidth / 2}
                                  y={padding.top + chartHeight + 16}
                                  fill="#94a3b8"
                                  fontSize="9.5"
                                  fontWeight="bold"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                >
                                  {b.label}
                                </text>

                                <text
                                  x={x + barWidth / 2}
                                  y={padding.top + chartHeight + 28}
                                  fill="#475569"
                                  fontSize="7.5"
                                  fontWeight="black"
                                  fontFamily="monospace"
                                  textAnchor="middle"
                                  className="uppercase"
                                >
                                  {b.desc.substring(0, 10)}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}
                  </div>
                </div>

                {/* GRAPH 2: SUBJECT PERFORMANCE COMPARISON */}
                <div className="bg-slate-900/35 border border-slate-900 rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <h4 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                        <TrendingUp size={15} className="text-indigo-400" />
                        Subject Rank &amp; Performance Comparison ({activeSummaryTab})
                      </h4>
                      <p className="text-[10px] font-mono text-slate-500 uppercase">Average Grade per Subject Ordered by Ranking</p>
                    </div>
                  </div>

                  {/* HORIZONTAL SVG BAR GRAPH */}
                  <div className="h-[260px] w-full flex items-center justify-center pt-2 overflow-y-auto">
                    {(() => {
                      const validAverages = stats.subjectAverages
                        .filter(item => item.average > 0)
                        .sort((a, b) => b.average - a.average);

                      if (validAverages.length === 0) {
                        return (
                          <div className="text-slate-500 text-xs font-mono uppercase text-center py-12">
                            No subject grades seeded/recorded yet.
                          </div>
                        );
                      }

                      const maxAvg = 100;
                      const svgWidth = 500;
                      const svgHeight = Math.max(220, validAverages.length * 32 + 30);
                      const padding = { top: 10, right: 65, bottom: 20, left: 100 };
                      const chartWidth = svgWidth - padding.left - padding.right;
                      const chartHeight = svgHeight - padding.top - padding.bottom;

                      return (
                        <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full select-none overflow-visible">
                          {/* Grid line indicator lines */}
                          {[75, 80, 85, 90, 95, 100].map((gMark) => {
                            const x = padding.left + ((gMark - 60) / 40) * chartWidth;
                            if (x < padding.left || x > svgWidth - padding.right) return null;
                            return (
                              <g key={gMark} className="opacity-40">
                                <line 
                                  x1={x} 
                                  y1={padding.top} 
                                  x2={x} 
                                  y2={padding.top + chartHeight} 
                                  stroke="#1e293b" 
                                  strokeWidth="1" 
                                />
                                <text 
                                  x={x} 
                                  y={padding.top + chartHeight + 12} 
                                  fill="#475569" 
                                  fontSize="8" 
                                  fontFamily="monospace" 
                                  textAnchor="middle"
                                >
                                  {gMark}
                                </text>
                              </g>
                            );
                          })}

                          {/* Bars */}
                          {validAverages.map((item, idx) => {
                            const barHeight = 14;
                            const rowHeight = chartHeight / validAverages.length;
                            const y = padding.top + idx * rowHeight + (rowHeight - barHeight) / 2;
                            
                            // Map 60-100 grades to visual bar width
                            const minGradeLimit = 60;
                            const percentageOfRange = Math.max(0, (item.average - minGradeLimit) / (100 - minGradeLimit));
                            const barWidth = percentageOfRange * chartWidth;

                            // Color based on average performance
                            const barColor = item.average >= 90 
                              ? '#f59e0b' // Amber for excellence
                              : item.average >= 85
                                ? '#6366f1' // Indigo
                                : item.average >= 75
                                  ? '#10b981' // Emerald
                                  : '#f43f5e'; // Rose

                            return (
                              <g key={item.subject} className="group cursor-pointer">
                                {/* Subject Name text */}
                                <text
                                  x={padding.left - 10}
                                  y={y + barHeight - 2}
                                  fill="#cbd5e1"
                                  fontSize="10"
                                  fontWeight="black"
                                  textAnchor="end"
                                  className="truncate"
                                >
                                  {item.subject.length > 14 ? `${item.subject.substring(0, 12)}...` : item.subject}
                                </text>

                                {/* Background track */}
                                <rect
                                  x={padding.left}
                                  y={y}
                                  width={chartWidth}
                                  height={barHeight}
                                  fill="#0f172a"
                                  rx="3"
                                  opacity="0.5"
                                />

                                {/* Foreground colored rating fill */}
                                <rect
                                  x={padding.left}
                                  y={y}
                                  width={Math.max(10, barWidth)}
                                  height={barHeight}
                                  fill={barColor}
                                  opacity="0.85"
                                  className="transition-all duration-300 group-hover:opacity-100 group-hover:brightness-110"
                                  rx="3"
                                />

                                {/* Average Grade label value */}
                                <text
                                  x={padding.left + Math.max(10, barWidth) + 8}
                                  y={y + barHeight - 2}
                                  fill={barColor}
                                  fontSize="10"
                                  fontWeight="black"
                                  fontFamily="monospace"
                                >
                                  {item.average}
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      );
                    })()}
                  </div>
                </div>

              </div>

              {/* ROW 3: GENDER BREAKDOWN COMPARATIVE PANEL & INSIGHTS CARDS */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Gender Comparison */}
                <div className="lg:col-span-5 bg-slate-900/35 border border-slate-900 rounded-3xl p-6 space-y-4 flex flex-col justify-between">
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                      <Users size={15} className="text-indigo-400" />
                      Gender Academic Performance ({activeSummaryTab})
                    </h4>
                    <p className="text-[10px] font-mono text-slate-500 uppercase">Comparison of Academic Standings by Gender</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4 py-3">
                    
                    {/* Males Profile */}
                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-900/80 text-center space-y-2">
                      <div className="mx-auto w-10 h-10 rounded-full bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
                        <span className="text-xs font-black font-mono">M</span>
                      </div>
                      <p className="text-[9px] font-mono text-slate-500 uppercase">Male Average GPA</p>
                      <h3 className="text-2xl font-black text-sky-400">
                        {analyticsData.maleAvg > 0 ? analyticsData.maleAvg : 'N/A'}
                      </h3>
                      <div className="space-y-0.5 pt-1.5 border-t border-slate-900 text-[9px] font-mono text-slate-400">
                        <p>{analyticsData.maleCount} Total Students</p>
                        <p className="text-amber-400 font-bold">{analyticsData.maleHonorsCount} Honors Qualifiers</p>
                      </div>
                    </div>

                    {/* Females Profile */}
                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-900/80 text-center space-y-2">
                      <div className="mx-auto w-10 h-10 rounded-full bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-400">
                        <span className="text-xs font-black font-mono">F</span>
                      </div>
                      <p className="text-[9px] font-mono text-slate-500 uppercase">Female Average GPA</p>
                      <h3 className="text-2xl font-black text-pink-400">
                        {analyticsData.femaleAvg > 0 ? analyticsData.femaleAvg : 'N/A'}
                      </h3>
                      <div className="space-y-0.5 pt-1.5 border-t border-slate-900 text-[9px] font-mono text-slate-400">
                        <p>{analyticsData.femaleCount} Total Students</p>
                        <p className="text-amber-400 font-bold">{analyticsData.femaleHonorsCount} Honors Qualifiers</p>
                      </div>
                    </div>

                  </div>

                  {/* comparative bar */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[9px] font-mono uppercase text-slate-500">
                      <span>Male GPA: {analyticsData.maleAvg}</span>
                      <span>Female GPA: {analyticsData.femaleAvg}</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden bg-slate-950 flex">
                      {analyticsData.maleAvg + analyticsData.femaleAvg > 0 ? (
                        <>
                          <div 
                            className="bg-sky-500 transition-all duration-300"
                            style={{ width: `${(analyticsData.maleAvg / (analyticsData.maleAvg + analyticsData.femaleAvg)) * 100}%` }}
                          />
                          <div 
                            className="bg-pink-500 transition-all duration-300"
                            style={{ width: `${(analyticsData.femaleAvg / (analyticsData.maleAvg + analyticsData.femaleAvg)) * 100}%` }}
                          />
                        </>
                      ) : (
                        <div className="w-full bg-slate-800" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Actionable Educational Insights Card */}
                <div className="lg:col-span-7 bg-slate-900/35 border border-slate-900 rounded-3xl p-6 space-y-4">
                  <div className="space-y-0.5">
                    <h4 className="text-sm font-black uppercase tracking-wider text-white font-mono flex items-center gap-1.5">
                      <Sparkles size={15} className="text-indigo-400" />
                      Section Performance Insights ({activeSummaryTab})
                    </h4>
                    <p className="text-[10px] font-mono text-slate-500 uppercase">Automated Advisory Highlights &amp; Interventions</p>
                  </div>

                  <div className="space-y-3.5 pt-2">
                    {/* Academic Excellence Insight */}
                    {analyticsData.outstandingCount > 0 && (
                      <div className="flex items-start gap-3 p-3.5 bg-slate-950/40 border border-slate-900 rounded-2xl">
                        <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-black text-slate-100">Academic Excellence Spotlight</p>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                            A total of <strong className="text-amber-400 font-extrabold">{analyticsData.outstandingCount} students</strong> have achieved an outstanding GPA of 95 or above. These learners represent the peak of academic dedication in this section.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Lowest/Highest Subject Insights */}
                    {(() => {
                      const sortedAverages = [...stats.subjectAverages]
                        .filter(x => x.average > 0)
                        .sort((a, b) => a.average - b.average);
                      
                      if (sortedAverages.length === 0) return null;

                      const lowestSub = sortedAverages[0];
                      const highestSub = sortedAverages[sortedAverages.length - 1];

                      return (
                        <>
                          {/* Lowest subject remediation */}
                          {lowestSub && lowestSub.average < 85 && (
                            <div className="flex items-start gap-3 p-3.5 bg-slate-950/40 border border-slate-900 rounded-2xl">
                              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-xs font-black text-slate-100">Academic Remediation Advisory</p>
                                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                  The subject <strong className="text-slate-200 font-bold">{lowestSub.subject}</strong> is recorded with the lowest overall average of <strong className="text-rose-400 font-black">{lowestSub.average}</strong>. We highly recommend coordinating extra tutoring or remediation workshops for this subject area.
                                </p>
                              </div>
                            </div>
                          )}

                          {/* Strongest Subject */}
                          {highestSub && (
                            <div className="flex items-start gap-3 p-3.5 bg-slate-950/40 border border-slate-900 rounded-2xl">
                              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-xs font-black text-slate-100">Section Strength Highlight</p>
                                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                                  The class demonstrates strong mastery in <strong className="text-slate-200 font-bold">{highestSub.subject}</strong>, achieving a commendable section average of <strong className="text-emerald-400 font-black">{highestSub.average}</strong>. Great instruction and engagement are indicated here!
                                </p>
                              </div>
                            </div>
                          )}
                        </>
                      );
                    })()}

                    {/* Standings Summary */}
                    <div className="flex items-start gap-3 p-3.5 bg-slate-950/40 border border-slate-900 rounded-2xl">
                      <Users className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-black text-slate-100">Academic Standings Breakdown</p>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                          Out of <strong className="text-slate-200">{analyticsData.totalWithGPA}</strong> graded learners, <strong className="text-emerald-400">{analyticsData.passingRate}%</strong> are passing (grade &gt;= 75) and <strong className="text-amber-400">{analyticsData.honorsRate}%</strong> qualify for academic honors with a GPA &gt;= 90.
                        </p>
                      </div>
                    </div>

                  </div>
                </div>

              </div>

            </div>
          )}

          {/* SIGNATURE AREA FOR PRINT LAYOUT */}
          {isPrintMode && (
            <div className="grid grid-cols-2 gap-12 mt-16 pt-12 border-t border-slate-300 text-xs font-mono font-bold text-slate-850">
              <div className="space-y-12">
                <p>Prepared by:</p>
                <div>
                  <p className="border-b-2 border-slate-950 w-64 text-center pb-1 uppercase font-black text-slate-900">
                    {adviserName || 'Class Adviser'}
                  </p>
                  <p className="w-64 text-center mt-1 text-slate-500">Adviser / Teacher</p>
                </div>
              </div>

              <div className="space-y-12 ml-auto">
                <p>Certified Correct:</p>
                <div>
                  <p className="border-b-2 border-slate-950 w-64 text-center pb-1 uppercase font-black text-slate-900">
                    Dr. Jane Doe
                  </p>
                  <p className="w-64 text-center mt-1 text-slate-500">Principal / Registrar</p>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* DETAILED STUDENT ACADEMIC PROFILE MODAL */}
      {selectedStudentForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-6xl overflow-hidden shadow-2xl flex flex-col my-8 animate-fade-in text-slate-100">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-950/65 border-b border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-indigo-400" />
                <h3 className="font-bold text-sm tracking-wide text-slate-200 uppercase font-mono">Consolidated Academic Profile</h3>
              </div>
              <button
                onClick={() => setSelectedStudentForDetail(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors focus:outline-none"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6 overflow-y-auto max-h-[75vh] custom-scrollbar">
              {/* Profile Card Summary Banner */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 bg-slate-950/40 p-5 rounded-2xl border border-slate-800/60">
                {/* Photo 2in x 2in (192px x 192px) */}
                <div 
                  className="relative group overflow-hidden rounded-2xl border-2 border-slate-700/60 shadow-xl bg-slate-950 shrink-0 select-none" 
                  style={{ width: '2in', height: '2in' }}
                >
                  {selectedStudentForDetail.avatar ? (
                    <img
                      src={selectedStudentForDetail.avatar}
                      alt={selectedStudentForDetail.name}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className={`w-full h-full flex flex-col items-center justify-center text-center p-3 bg-gradient-to-br ${getStudentAvatarGradient(selectedStudentForDetail.id)} text-white`}>
                      <span className="text-3xl font-black tracking-tighter mb-1">
                        {getStudentInitials(selectedStudentForDetail.name)}
                      </span>
                      <span className="text-[9px] font-mono uppercase tracking-widest opacity-60">No Photo</span>
                    </div>
                  )}
                  {/* Photo Change trigger */}
                  <label className="absolute inset-0 bg-slate-950/75 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center text-center cursor-pointer text-white">
                    <Upload className="w-5 h-5 mb-1 text-indigo-400" />
                    <span className="text-[9px] font-mono uppercase tracking-wider font-bold">Change Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const compressed = await compressImage(file, 200, 200, 0.82);
                            handleUpdateStudentAvatar(selectedStudentForDetail.id, compressed);
                          } catch (err) {
                            console.error(err);
                          }
                        }
                      }}
                    />
                  </label>
                </div>

                {/* Profile Details */}
                <div className="flex-1 text-center sm:text-left space-y-3 py-1">
                  <div>
                    <h2 className="text-xl font-black text-white tracking-tight leading-tight">{selectedStudentForDetail.name}</h2>
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1.5">
                      <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full uppercase ${
                        selectedStudentForDetail.gender === 'Male' 
                          ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' 
                          : 'bg-pink-500/10 text-pink-400 border border-pink-500/20'
                      }`}>
                        {selectedStudentForDetail.gender || 'Not specified'}
                      </span>
                      {selectedStudentForDetail.lrn && (
                        <span className="text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700 px-2 py-0.5 rounded-full">
                          LRN: {selectedStudentForDetail.lrn}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-1.5 text-left border-t border-slate-800/60">
                    <div>
                      <p className="text-[9px] font-mono text-slate-500 uppercase">Grade & Section</p>
                      <p className="text-xs font-bold text-slate-200">
                        {activeSection ? `${activeSection.gradeLevel} - ${activeSection.section}` : 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] font-mono text-slate-500 uppercase">School Year</p>
                      <p className="text-xs font-bold text-slate-200">
                        {classrooms.find(c => c.gradeLevel === activeSection?.gradeLevel && c.section === activeSection?.section)?.schoolYear || 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Individual Profile Tab Selection Bar */}
              <div className="flex bg-slate-950/45 p-1 rounded-2xl border border-slate-800/80 gap-1 text-[11px] font-black uppercase tracking-wider font-mono shadow-inner select-none">
                <button
                  type="button"
                  onClick={() => setStudentProfileTab('grades')}
                  className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    studentProfileTab === 'grades'
                      ? 'bg-indigo-600 text-white font-black shadow-lg shadow-indigo-600/10 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                  }`}
                >
                  <BookOpen size={13} />
                  <span>Report Card</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentProfileTab('analytics')}
                  className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    studentProfileTab === 'analytics'
                      ? 'bg-indigo-600 text-white font-black shadow-lg shadow-indigo-600/10 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                  }`}
                >
                  <BarChart2 size={13} />
                  <span>Grade Analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentProfileTab('sf10')}
                  className={`flex-1 py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    studentProfileTab === 'sf10'
                      ? 'bg-indigo-600 text-white font-black shadow-lg shadow-indigo-600/10 border border-indigo-500/30'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                  }`}
                >
                  <FileText size={13} />
                  <span>SF10 Permanent Record</span>
                </button>
              </div>

              {studentProfileTab === 'grades' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in items-start text-slate-100">
                  {/* GPA & Academic Excellence Progress Cards */}
                  <div className="lg:col-span-4 space-y-3">
                    <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">Averages & Honors Progression</h4>
                    <div className="grid grid-cols-2 lg:grid-cols-1 gap-3">
                      {(['T1', 'T2', 'T3', 'SY'] as const).map(term => {
                        const termGpa = getStudentGPA(selectedStudentForDetail, term);
                        const isHonors = termGpa >= 90;
                        
                        return (
                          <div 
                            key={term} 
                            className={`p-3.5 rounded-2xl border transition-all ${
                              isHonors 
                                ? 'bg-amber-950/15 border-amber-500/20 shadow-lg shadow-amber-500/[0.02]' 
                                : termGpa > 0 
                                  ? 'bg-slate-950/30 border-slate-800' 
                                  : 'bg-slate-950/10 border-slate-800/40 opacity-70'
                            }`}
                          >
                            <p className="text-[10px] font-mono text-slate-500 uppercase tracking-wide font-black">
                              {term === 'SY' ? 'School Year' : `Term ${term.substring(1)}`}
                            </p>
                            <p className={`text-xl font-black mt-1 ${isHonors ? 'text-amber-400' : 'text-slate-200'}`}>
                              {termGpa > 0 ? termGpa : '-'}
                            </p>
                            
                            {isHonors ? (
                              <div className="mt-2 inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/20 animate-pulse">
                                <Award size={8} /> Honors
                              </div>
                            ) : termGpa >= 75 ? (
                              <div className="mt-2 inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                Passed
                              </div>
                            ) : termGpa > 0 ? (
                              <div className="mt-2 inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-400">
                                Failed
                              </div>
                            ) : (
                              <div className="mt-2 inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded text-slate-600">
                                No Grades
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Subject Averages Grid Table */}
                  <div className="lg:col-span-8 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold">Consolidated Subject Grades</h4>
                      <span className="text-[9px] font-mono text-slate-500 uppercase">DepEd K-12 Compliant</span>
                    </div>
                    <div className="border border-slate-800/60 rounded-2xl overflow-hidden bg-slate-950/20">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-800/80 bg-slate-950/60 text-[9px] font-mono uppercase text-slate-400 tracking-wider">
                            <th className="py-2.5 px-4 font-black">Subject Name</th>
                            <th className="py-2.5 px-3 text-center font-black">Term 1</th>
                            <th className="py-2.5 px-3 text-center font-black">Term 2</th>
                            <th className="py-2.5 px-3 text-center font-black">Term 3</th>
                            <th className="py-2.5 px-4 text-center font-black text-indigo-400 bg-indigo-950/5">SY Rating</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/40 font-mono text-slate-300">
                          {customSubjects.map(subj => {
                            const t1 = getSubjectGrade(selectedStudentForDetail, subj, 'T1');
                            const t2 = getSubjectGrade(selectedStudentForDetail, subj, 'T2');
                            const t3 = getSubjectGrade(selectedStudentForDetail, subj, 'T3');
                            const sy = getSubjectGrade(selectedStudentForDetail, subj, 'SY');
                            return (
                              <React.Fragment key={subj}>
                                <tr className="hover:bg-slate-800/20 transition-colors">
                                  <td className="py-2.5 px-4 font-sans font-black text-slate-200">{subj}</td>
                                  <td className="py-2.5 px-3 text-center">{t1 > 0 ? t1 : '-'}</td>
                                  <td className="py-2.5 px-3 text-center">{t2 > 0 ? t2 : '-'}</td>
                                  <td className="py-2.5 px-3 text-center">{t3 > 0 ? t3 : '-'}</td>
                                  <td className="py-2.5 px-4 text-center font-black text-indigo-400 bg-indigo-950/5">{sy > 0 ? sy : '-'}</td>
                                </tr>
                                
                                {subj === 'MAPEH' && ['Music', 'Arts', 'PE', 'Health'].map(comp => {
                                  const ct1 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T1');
                                  const ct2 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T2');
                                  const ct3 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T3');
                                  const csy = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'SY');
                                  return (
                                    <tr key={`mapeh-${comp}`} className="bg-slate-950/20 text-[11px] text-slate-400/80 border-slate-800/20">
                                      <td className="py-1.5 pl-8 pr-3 font-sans text-slate-400">↳ {comp}</td>
                                      <td className="py-1.5 px-3 text-center">{ct1 > 0 ? ct1 : '-'}</td>
                                      <td className="py-1.5 px-3 text-center">{ct2 > 0 ? ct2 : '-'}</td>
                                      <td className="py-1.5 px-3 text-center">{ct3 > 0 ? ct3 : '-'}</td>
                                      <td className="py-1.5 px-4 text-center font-bold text-indigo-400/80 bg-indigo-950/5">{csy > 0 ? csy : '-'}</td>
                                    </tr>
                                  );
                                })}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Dynamic Individual Student Analytics Tab */}
              {studentProfileTab === 'analytics' && individualAnalytics && (
                <div className="space-y-6 animate-fade-in text-slate-100">
                  {/* Analytics Standing Overview */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    
                    {/* Card 1: Achievement Status */}
                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/80 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                          Honors Eligibility
                        </span>
                        <Award size={14} className="text-amber-400" />
                      </div>
                      <div className="mt-3">
                        <span className={`text-sm font-black uppercase tracking-tight ${
                          individualAnalytics.studentSyGpa >= 90 ? "text-amber-400" : "text-slate-400"
                        }`}>
                          {individualAnalytics.studentSyGpa >= 90 ? "Academic Excellence Qualifier" : "Non-Qualifier"}
                        </span>
                      </div>
                      <div className="mt-2 text-[9px] font-mono text-slate-400 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-800/40 truncate">
                        Alphabetical Listing (DO 015, s. 2026)
                      </div>
                    </div>

                    {/* Card 2: GPA Deviation */}
                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/80 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                          vs Class Avg ({individualAnalytics.classSyGpa})
                        </span>
                        <TrendingUp size={14} className={individualAnalytics.gpaDiff >= 0 ? "text-emerald-400" : "text-rose-400"} />
                      </div>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className={`text-2xl font-black ${
                          individualAnalytics.gpaDiff >= 0 ? "text-emerald-400" : "text-rose-400"
                        }`}>
                          {individualAnalytics.gpaDiff >= 0 ? `+${individualAnalytics.gpaDiff}` : individualAnalytics.gpaDiff}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 uppercase">Points</span>
                      </div>
                      <div className="mt-2 text-[9px] font-mono text-slate-400 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-800/40 truncate">
                        {individualAnalytics.gpaDiff >= 0 ? "Performing above class standard" : "Needs supportive intervention"}
                      </div>
                    </div>

                    {/* Card 3: Performance Rating Tier */}
                    <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/80 flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 font-mono">
                          SY Achievement Status
                        </span>
                        <Sparkles size={14} className="text-indigo-400" />
                      </div>
                      <div className="mt-3">
                        <span className={`text-sm font-black uppercase tracking-tight ${
                          individualAnalytics.studentSyGpa >= 95 ? "text-amber-400" :
                          individualAnalytics.studentSyGpa >= 90 ? "text-yellow-400" :
                          individualAnalytics.studentSyGpa >= 85 ? "text-indigo-400" :
                          individualAnalytics.studentSyGpa >= 80 ? "text-slate-200" :
                          individualAnalytics.studentSyGpa >= 75 ? "text-emerald-400" : "text-rose-400"
                        }`}>
                          {individualAnalytics.studentSyGpa >= 95 ? "Outstanding" :
                           individualAnalytics.studentSyGpa >= 90 ? "Very Satisfactory" :
                           individualAnalytics.studentSyGpa >= 85 ? "Satisfactory" :
                           individualAnalytics.studentSyGpa >= 80 ? "Fairly Satisfactory" :
                           individualAnalytics.studentSyGpa >= 75 ? "Passing" : "Needs Support"}
                        </span>
                      </div>
                      <div className="mt-2 text-[9px] font-mono text-slate-400 bg-slate-900/60 px-2 py-0.5 rounded border border-slate-800/40 truncate">
                        Based on DepEd rating descriptors
                      </div>
                    </div>

                  </div>

                  {/* Term GPA Progression Graph */}
                  <div className="bg-slate-950/20 border border-slate-800/60 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                        <TrendingUp size={12} className="text-indigo-400" />
                        Term-by-Term GPA Academic Progression
                      </h5>
                      <span className="text-[9px] font-mono text-slate-500 uppercase">60-100 Rating Scale</span>
                    </div>
                    
                    <div className="h-[160px] w-full flex items-center justify-center">
                      {(() => {
                        const chartPoints = individualAnalytics.termHistory;
                        const hasPoints = chartPoints.some(p => p.gpa > 0);
                        
                        if (!hasPoints) {
                          return (
                            <div className="text-slate-500 text-xs font-mono uppercase text-center py-6">
                              No term grades recorded yet.
                            </div>
                          );
                        }

                        const svgWidth = 500;
                        const svgHeight = 130;
                        const padLeft = 35;
                        const padRight = 20;
                        const padTop = 15;
                        const padBottom = 20;
                        const cWidth = svgWidth - padLeft - padRight;
                        const cHeight = svgHeight - padTop - padBottom;

                        // Map indexes to X coordinates
                        const getX = (idx: number) => padLeft + (idx / (chartPoints.length - 1)) * cWidth;
                        
                        // Map GPA to Y coordinates (clamped 60 to 100)
                        const getY = (gpa: number) => {
                          const val = Math.max(60, Math.min(100, gpa));
                          return padTop + cHeight - ((val - 60) / 40) * cHeight;
                        };

                        // Generate path data string
                        let linePath = '';
                        let areaPath = '';
                        
                        chartPoints.forEach((pt, idx) => {
                          const x = getX(idx);
                          const y = getY(pt.gpa > 0 ? pt.gpa : 75);
                          
                          if (idx === 0) {
                            linePath = `M ${x} ${y}`;
                            areaPath = `M ${x} ${padTop + cHeight} L ${x} ${y}`;
                          } else {
                            linePath += ` L ${x} ${y}`;
                            areaPath += ` L ${x} ${y}`;
                          }
                          
                          if (idx === chartPoints.length - 1) {
                            areaPath += ` L ${x} ${padTop + cHeight} Z`;
                          }
                        });

                        return (
                          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-full select-none overflow-visible">
                            <defs>
                              <linearGradient id="indivTermAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>

                            {/* Horizontal Grid lines */}
                            {[70, 80, 90, 100].map((level) => {
                              const y = getY(level);
                              return (
                                <g key={level} className="opacity-30">
                                  <line 
                                    x1={padLeft} 
                                    y1={y} 
                                    x2={svgWidth - padRight} 
                                    y2={y} 
                                    stroke="#334155" 
                                    strokeWidth="0.8" 
                                    strokeDasharray="3 3" 
                                  />
                                  <text 
                                    x={padLeft - 6} 
                                    y={y + 3} 
                                    fill="#64748b" 
                                    fontSize="8.5" 
                                    fontFamily="monospace" 
                                    textAnchor="end"
                                  >
                                    {level}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Under-line Fill Area */}
                            {hasPoints && (
                              <path d={areaPath} fill="url(#indivTermAreaGrad)" />
                            )}

                            {/* Main Indigo Path Line */}
                            {hasPoints && (
                              <path 
                                d={linePath} 
                                fill="none" 
                                stroke="#6366f1" 
                                strokeWidth="2.5" 
                                strokeLinecap="round" 
                                strokeLinejoin="round" 
                              />
                            )}

                            {/* Data Points and Value Text Labels */}
                            {chartPoints.map((pt, idx) => {
                              if (pt.gpa === 0) return null;
                              const x = getX(idx);
                              const y = getY(pt.gpa);
                              const isHonors = pt.gpa >= 90;
                              
                              return (
                                <g key={pt.term} className="group cursor-pointer">
                                  <circle 
                                    cx={x} 
                                    cy={y} 
                                    r="6.5" 
                                    fill={isHonors ? "#fbbf24" : "#6366f1"} 
                                    stroke="#0f172a" 
                                    strokeWidth="2" 
                                    className="transition-all duration-200 group-hover:scale-135"
                                  />
                                  <text
                                    x={x}
                                    y={y - 10}
                                    fill={isHonors ? "#fbbf24" : "#f1f5f9"}
                                    fontSize="9.5"
                                    fontWeight="black"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                  >
                                    {pt.gpa}
                                  </text>
                                  <text
                                    x={x}
                                    y={padTop + cHeight + 14}
                                    fill="#64748b"
                                    fontSize="8.5"
                                    fontWeight="black"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                  >
                                    {pt.term === 'SY' ? 'School Year' : `Term ${pt.term.substring(1)}`}
                                  </text>
                                </g>
                              );
                            })}
                          </svg>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Comparative Subject Progress Bars vs. Section Average */}
                  <div className="bg-slate-950/20 border border-slate-800/60 rounded-2xl p-4 space-y-4">
                    <div className="flex items-center justify-between">
                      <h5 className="text-[10px] font-mono uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1.5">
                        <BarChart2 size={12} className="text-indigo-400" />
                        Subject performance vs. Section averages
                      </h5>
                      <span className="text-[9px] font-mono text-slate-500 uppercase font-bold">Consolidated SY ratings</span>
                    </div>

                    <div className="space-y-3.5">
                      {customSubjects.map(subj => {
                        const studentGrade = getSubjectGrade(selectedStudentForDetail, subj, 'SY');
                        const classAverageItem = stats?.subjectAverages.find(item => item.subject === subj);
                        const classAverage = classAverageItem ? classAverageItem.average : 0;

                        if (studentGrade === 0 && classAverage === 0) return null;

                        const isAbove = studentGrade >= classAverage;
                        
                        // Color scale depending on student's performance rating
                        const barColorClass = studentGrade >= 90
                          ? 'bg-amber-500'
                          : studentGrade >= 85
                            ? 'bg-indigo-500'
                            : studentGrade >= 75
                              ? 'bg-emerald-500'
                              : 'bg-rose-500';

                        return (
                          <div key={subj} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-sans font-black text-slate-200">{subj}</span>
                              <div className="flex items-center gap-2 font-mono text-[9.5px]">
                                <span className="text-slate-400">
                                  You: <strong className="text-slate-100 font-black text-[11px]">{studentGrade || '-'}</strong>
                                </span>
                                <span className="text-slate-700">|</span>
                                <span className="text-slate-400">
                                  Class: <strong className="text-slate-300">{classAverage || '-'}</strong>
                                </span>
                                {studentGrade > 0 && classAverage > 0 && (
                                  <span className={`px-1.5 py-0.2 rounded font-black text-[8.5px] ${
                                    isAbove ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                                  }`}>
                                    {isAbove ? `+${(studentGrade - classAverage).toFixed(1)}` : (studentGrade - classAverage).toFixed(1)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="relative h-2 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-900/60 flex items-center">
                              {/* Student grade performance fill bar */}
                              {studentGrade > 0 && (
                                <div 
                                  className={`h-full transition-all duration-500 rounded-full ${barColorClass}`}
                                  style={{ width: `${studentGrade}%` }}
                                />
                              )}

                              {/* Class section average pin line */}
                              {classAverage > 0 && (
                                <div 
                                  className="absolute w-1 h-3 bg-cyan-400 border border-slate-950 shadow z-10 transition-all duration-500"
                                  style={{ left: `${classAverage}%` }}
                                  title={`Section Average: ${classAverage}`}
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tailored Advisory Highlights */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    
                    {/* Strengths card */}
                    {individualAnalytics.highestSub && individualAnalytics.highestGrade > 0 && (
                      <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/60 flex items-start gap-3">
                        <div className="p-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl shrink-0 mt-0.5">
                          <Award size={15} />
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase text-slate-400 font-mono">Academic Strength</p>
                          <p className="text-xs font-black text-amber-400 mt-1">
                            {individualAnalytics.highestSub} ({individualAnalytics.highestGrade})
                          </p>
                          <p className="text-[10px] text-slate-400 leading-normal mt-1.5">
                            Excellent cognitive performance shown here. Suitable as a peer facilitator to lead student study groups, class presentations, or represent the section in academic challenges.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Development card */}
                    {individualAnalytics.lowestSub && individualAnalytics.lowestGrade > 0 && (
                      <div className="bg-slate-950/40 p-4 rounded-2xl border border-slate-800/60 flex items-start gap-3">
                        <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-xl shrink-0 mt-0.5">
                          <Sparkles size={15} />
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase text-slate-400 font-mono">Development Area</p>
                          <p className="text-xs font-black text-indigo-300 mt-1">
                            {individualAnalytics.lowestSub} ({individualAnalytics.lowestGrade})
                          </p>
                          <p className="text-[10px] text-slate-400 leading-normal mt-1.5">
                            Requires focused study strategy. Recommended review sessions, utilizing specialized worksheets, or dedicating an additional 15 minutes of quiet time to this subject daily.
                          </p>
                        </div>
                      </div>
                    )}

                  </div>

                </div>
              )}

              {/* SF10 TAB CONTENT */}
              {studentProfileTab === 'sf10' && (
                <div className="space-y-6 animate-fade-in text-slate-100">
                  {/* SF10 Settings and Quick Actions Panel */}
                  <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800/80 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                      <div>
                        <h4 className="font-extrabold text-sm text-slate-200 uppercase tracking-wide font-mono flex items-center gap-2">
                          <FileText className="text-amber-500" size={16} />
                          DepEd School Form 10 (SF10-Form 137) Generator
                        </h4>
                        <p className="text-xs text-slate-400 mt-1">
                          Learner's Permanent Academic Record (DepEd K-12 Compliant) for {Number(activeSection?.gradeLevel) >= 11 ? "Senior High School" : "Junior High School"}.
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setIsSf10Printing(true)}
                          className="px-4 py-2 bg-amber-600 hover:bg-amber-500 font-extrabold text-xs text-white rounded-xl flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-600/10"
                        >
                          <Printer size={13} />
                          Print / Export SF10 (PDF)
                        </button>
                      </div>
                    </div>

                    {/* Form Fields Quick-Editor */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Elementary School Name</label>
                        <input
                          type="text"
                          value={sf10Data.elemSchool}
                          onChange={(e) => setSf10Data(p => ({ ...p, elemSchool: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                          placeholder="La Medalla Elementary School"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Elementary Gen. Ave</label>
                        <input
                          type="text"
                          value={sf10Data.elemGpa}
                          onChange={(e) => setSf10Data(p => ({ ...p, elemGpa: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                          placeholder="e.g. 88.5"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Date of Admission</label>
                        <input
                          type="text"
                          value={sf10Data.dateOfAdmission}
                          onChange={(e) => setSf10Data(p => ({ ...p, dateOfAdmission: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                          placeholder="e.g. June 1, 2022"
                        />
                      </div>
                      {Number(activeSection?.gradeLevel) >= 11 && (
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Track & Strand (SHS)</label>
                          <input
                            type="text"
                            value={sf10Data.trackStrand}
                            onChange={(e) => setSf10Data(p => ({ ...p, trackStrand: e.target.value }))}
                            className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                            placeholder="e.g. TVL - ICT"
                          />
                        </div>
                      )}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-slate-400 font-mono">District</label>
                        <input
                          type="text"
                          value={sf10Data.district}
                          onChange={(e) => setSf10Data(p => ({ ...p, district: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-black uppercase text-slate-400 font-mono">Division</label>
                        <input
                          type="text"
                          value={sf10Data.division}
                          onChange={(e) => setSf10Data(p => ({ ...p, division: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3.5 py-2 font-bold text-slate-200 focus:border-indigo-500 transition-all outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* SF10 Document Preview Area */}
                  <div className="border border-slate-800/80 rounded-2xl overflow-hidden bg-white shadow-xl max-h-[500px] overflow-y-auto custom-scrollbar">
                    <div className="bg-slate-100 text-slate-500 text-center py-2 text-[10px] font-mono border-b border-slate-200 sticky top-0 uppercase tracking-widest font-black select-none z-10">
                      Live A4 Paper Preview — Scroll to view full record
                    </div>
                    <div className="p-8 text-slate-950 font-serif leading-relaxed bg-white text-xs max-w-4xl mx-auto space-y-5 text-left">
                      {/* Document Header */}
                      <div className="text-center space-y-1 pb-4 border-b border-slate-400">
                        <p className="text-[9px] uppercase tracking-wider font-sans font-bold text-slate-600">Republic of the Philippines</p>
                        <p className="text-xs uppercase font-sans font-black text-slate-850">Department of Education</p>
                        <h2 className="text-sm font-sans font-black tracking-wide uppercase mt-1">
                          {Number(activeSection?.gradeLevel) >= 11 ? "SF10-SHS (LEARNER'S PERMANENT ACADEMIC RECORD FOR SENIOR HIGH SCHOOL)" : "SF10-JHS (LEARNER'S PERMANENT ACADEMIC RECORD FOR JUNIOR HIGH SCHOOL)"}
                        </h2>
                        <p className="text-[9px] text-slate-500 italic">(Formerly Form 137)</p>

                        <div className="grid grid-cols-4 gap-2 pt-3 font-sans text-[10px] font-bold text-slate-700">
                          <div>Region: <span className="underline">{sf10Data.region}</span></div>
                          <div>Division: <span className="underline">{sf10Data.division}</span></div>
                          <div>District: <span className="underline">{sf10Data.district}</span></div>
                          <div>School ID: <span className="underline">{sf10Data.schoolId}</span></div>
                        </div>
                        <div className="pt-1 font-sans text-[10px] font-bold text-slate-700">
                          School Name: <span className="underline uppercase">{sf10Data.schoolName}</span>
                        </div>
                      </div>

                      {/* Section I: Learner's Personal Information */}
                      <div className="space-y-2">
                        <div className="bg-slate-100 px-2 py-0.5 font-sans font-black text-[9px] uppercase tracking-wider text-slate-700 border border-slate-300">
                          I. Learner's Personal Information
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-1.5 font-sans text-[10px] text-slate-800">
                          <div className="col-span-2">Learner's Name: <span className="font-bold underline uppercase">{selectedStudentForDetail.name}</span></div>
                          <div>LRN: <span className="font-mono font-bold underline">{selectedStudentForDetail.lrn || 'N/A'}</span></div>
                          <div>Gender: <span className="font-bold underline">{selectedStudentForDetail.gender || 'N/A'}</span></div>
                          <div>Date of Birth: <span className="font-bold underline">{selectedStudentForDetail.birthdate || 'N/A'}</span></div>
                          <div>Date of Admission: <span className="font-bold underline">{sf10Data.dateOfAdmission || 'N/A'}</span></div>
                          <div className="col-span-2">Elem School: <span className="font-bold underline">{sf10Data.elemSchool || 'N/A'}</span></div>
                          <div>Elem General Ave: <span className="font-bold underline">{sf10Data.elemGpa || 'N/A'}</span></div>
                        </div>
                      </div>

                      {/* Section II: Scholastic Record */}
                      <div className="space-y-2">
                        <div className="bg-slate-100 px-2 py-0.5 font-sans font-black text-[9px] uppercase tracking-wider text-slate-700 border border-slate-300 flex justify-between">
                          <span>II. Scholastic Record</span>
                          <span className="font-mono font-bold">Grade Level: {activeSection?.gradeLevel || 'N/A'} | Section: {activeSection?.section || 'N/A'} | SY: {classrooms.find(c => c.gradeLevel === activeSection?.gradeLevel && c.section === activeSection?.section)?.schoolYear || 'N/A'}</span>
                        </div>
                        {Number(activeSection?.gradeLevel) >= 11 && sf10Data.trackStrand && (
                          <p className="font-sans text-[10px] font-bold text-slate-700">
                            Track / Strand: <span className="underline uppercase">{sf10Data.trackStrand}</span>
                          </p>
                        )}
                        <table className="w-full text-left border-collapse border border-slate-400 font-sans text-[10px]">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-400">
                              <th className="p-2 border-r border-slate-400 font-black">Subject Area</th>
                              <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 1</th>
                              <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 2</th>
                              <th className="p-2 border-r border-slate-400 text-center font-black w-16">Term 3</th>
                              <th className="p-2 border-r border-slate-400 text-center font-black w-20 bg-slate-100">Final Rating</th>
                              <th className="p-2 text-center font-black w-24">Action Taken</th>
                            </tr>
                          </thead>
                          <tbody>
                            {customSubjects.map(subj => {
                              const t1 = getSubjectGrade(selectedStudentForDetail, subj, 'T1');
                              const t2 = getSubjectGrade(selectedStudentForDetail, subj, 'T2');
                              const t3 = getSubjectGrade(selectedStudentForDetail, subj, 'T3');
                              const sy = getSubjectGrade(selectedStudentForDetail, subj, 'SY');
                              const isSubjPassed = sy >= 75;
                              return (
                                <React.Fragment key={subj}>
                                  <tr className="border-b border-slate-300">
                                    <td className="p-2 border-r border-slate-400 font-bold uppercase text-slate-800">{subj}</td>
                                    <td className="p-2 border-r border-slate-400 text-center font-mono">{t1 > 0 ? t1 : '-'}</td>
                                    <td className="p-2 border-r border-slate-400 text-center font-mono">{t2 > 0 ? t2 : '-'}</td>
                                    <td className="p-2 border-r border-slate-400 text-center font-mono">{t3 > 0 ? t3 : '-'}</td>
                                    <td className="p-2 border-r border-slate-400 text-center font-mono font-black bg-slate-100">{sy > 0 ? sy : '-'}</td>
                                    <td className="p-2 text-center">
                                      {sy > 0 ? (
                                        <span className={`font-black uppercase tracking-wider text-[8px] px-1 py-0.5 rounded ${isSubjPassed ? 'text-green-800 bg-green-50' : 'text-rose-800 bg-rose-50'}`}>
                                          {isSubjPassed ? 'Passed' : 'Failed'}
                                        </span>
                                      ) : '-'}
                                    </td>
                                  </tr>
                                  {subj === 'MAPEH' && ['Music', 'Arts', 'PE', 'Health'].map(comp => {
                                    const ct1 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T1');
                                    const ct2 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T2');
                                    const ct3 = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'T3');
                                    const csy = getMapehComponentGrade(selectedStudentForDetail, comp as any, 'SY');
                                    const isCompPassed = csy >= 75;
                                    return (
                                      <tr key={`mapeh-comp-${comp}`} className="border-b border-slate-300 text-[9px] text-slate-600 bg-slate-50/50">
                                        <td className="p-1 pl-6 border-r border-slate-400 italic">↳ {comp}</td>
                                        <td className="p-1 border-r border-slate-400 text-center font-mono">{ct1 > 0 ? ct1 : '-'}</td>
                                        <td className="p-1 border-r border-slate-400 text-center font-mono">{ct2 > 0 ? ct2 : '-'}</td>
                                        <td className="p-1 border-r border-slate-400 text-center font-mono">{ct3 > 0 ? ct3 : '-'}</td>
                                        <td className="p-1 border-r border-slate-400 text-center font-mono font-bold bg-slate-100">{csy > 0 ? csy : '-'}</td>
                                        <td className="p-1 text-center font-bold">
                                          {csy > 0 ? (isCompPassed ? 'Passed' : 'Failed') : '-'}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </React.Fragment>
                              );
                            })}
                            {/* General Average Row */}
                            <tr className="bg-slate-100 font-bold border-t-2 border-slate-400">
                              <td className="p-2 border-r border-slate-400 font-black uppercase text-slate-900">GENERAL AVERAGE</td>
                              <td className="p-2 border-r border-slate-400"></td>
                              <td className="p-2 border-r border-slate-400"></td>
                              <td className="p-2 border-r border-slate-400"></td>
                              <td className="p-2 border-r border-slate-400 text-center font-black font-mono text-indigo-900 text-xs bg-slate-200">
                                {getStudentGPA(selectedStudentForDetail, 'SY') || '-'}
                              </td>
                              <td className="p-2 text-center text-[9px] font-black uppercase tracking-wider">
                                {getStudentGPA(selectedStudentForDetail, 'SY') >= 75 ? (
                                  <span className="text-green-800">PROMOTED</span>
                                ) : getStudentGPA(selectedStudentForDetail, 'SY') > 0 ? (
                                  <span className="text-rose-800">RETAINED</span>
                                ) : '-'}
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>

                      {/* Section III: Certificate of Transfer / Signatures */}
                      <div className="pt-6 grid grid-cols-2 gap-8 text-[10px] font-sans text-slate-800 border-t border-dashed border-slate-300">
                        <div className="space-y-4">
                          <p className="italic">
                            "I CERTIFY that this is a true copy of the permanent scholastic record of the learner."
                          </p>
                          <div className="pt-4">
                            <p className="font-bold border-b border-slate-950 pb-0.5 uppercase tracking-wide">
                              {sf10Data.sectionAdviser || 'MS. SANDY M. COSA'}
                            </p>
                            <p className="text-[9px] text-slate-500 uppercase font-bold mt-1">Section Adviser (Designated)</p>
                          </div>
                        </div>
                        <div className="space-y-4 flex flex-col justify-end">
                          <div className="pt-4">
                            <p className="font-bold border-b border-slate-950 pb-0.5 uppercase tracking-wide">
                              {sf10Data.schoolHeadName || 'DR. JUANITO DEL PRADO'}
                            </p>
                            <p className="text-[9px] text-slate-500 uppercase font-bold mt-1">School Principal / Registrar</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-950/40 border-t border-slate-800/80 flex justify-between items-center">
              <span className="text-[9px] font-mono text-slate-500 uppercase">
                ID: {selectedStudentForDetail.id}
              </span>
              <button
                type="button"
                onClick={() => setSelectedStudentForDetail(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs rounded-xl transition-colors font-mono uppercase tracking-wide"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADVISER UNLOCK MODAL */}
      {showUnlockModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-16 h-16 bg-slate-950 border border-slate-800 rounded-2xl flex items-center justify-center mb-4">
                <Lock className={pinError ? "text-rose-500 animate-shake" : "text-indigo-500"} size={32} />
              </div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight">Adviser Verification</h3>
              <p className="text-xs text-slate-500 mt-1 uppercase font-mono tracking-widest">
                Owner: {adviserName || 'Module Not Claimed'}
              </p>
            </div>

            <div className="flex justify-center gap-3 mb-8">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`w-3.5 h-3.5 rounded-full border-2 transition-all duration-200 ${
                    pinBuffer.length > i 
                      ? 'bg-indigo-500 border-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]' 
                      : 'border-slate-800 bg-slate-950'
                  }`}
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3 mb-6">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'DEL', 0, 'X'].map((val) => (
                <button
                  key={val.toString()}
                  onClick={() => {
                    if (val === 'X') {
                      setShowUnlockModal(false);
                      setPinBuffer("");
                      return;
                    }
                    if (val === 'DEL') {
                      setPinBuffer(prev => prev.slice(0, -1));
                      setPinError(false);
                      return;
                    }
                    
                    if (pinBuffer.length < 4) {
                      const newPin = pinBuffer + val;
                      setPinBuffer(newPin);
                      
                      if (newPin.length === 4) {
                        const storedPin = safeStorage.getItem("tm_app_pin") || "1234";
                        if (newPin === storedPin) {
                          setIsVerified(true);
                          setIsLocked(false);
                          setShowUnlockModal(false);
                          setPinBuffer("");
                        } else {
                          setPinError(true);
                          setTimeout(() => {
                            setPinBuffer("");
                            setPinError(false);
                          }, 800);
                        }
                      }
                    }
                  }}
                  className={`h-12 rounded-xl text-sm font-bold transition-all active:scale-95 flex items-center justify-center ${
                    val === 'X' || val === 'DEL'
                      ? 'bg-slate-950/40 text-slate-500 hover:text-white'
                      : 'bg-slate-800/40 text-white border border-slate-800/60 hover:bg-indigo-500/20 hover:border-indigo-500/30'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
            
            <p className="text-[10px] text-slate-600 text-center uppercase tracking-widest font-mono">
              Secure Module Access Required
            </p>
          </div>
        </div>
      )}

      {/* ADVISER IDENTITY SETUP MODAL */}
      {isVerified && !adviserName && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl">
            <div className="flex flex-col items-center text-center mb-6">
              <div className="w-16 h-16 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl flex items-center justify-center mb-4">
                <ShieldCheck className="text-indigo-400" size={32} />
              </div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight">Set Adviser Ownership</h3>
              <p className="text-xs text-slate-500 mt-1">
                Assign this Summary Grade Book to a specific adviser to enable sole user privileges.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase mb-1.5 block font-mono">Full Name / Designation</label>
                <input 
                  type="text" 
                  id="adviser-name-input"
                  placeholder="e.g. Juan Dela Cruz, LPT"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-white text-sm focus:border-indigo-500 transition-all outline-none"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const val = (e.target as HTMLInputElement).value;
                      if (val.trim()) {
                        setAdviserName(val.trim());
                        safeStorage.setItem("tm_adviser_owner", val.trim());
                      }
                    }
                  }}
                />
              </div>
              <button
                onClick={(e) => {
                  const input = document.getElementById('adviser-name-input') as HTMLInputElement;
                  if (input && input.value.trim()) {
                    setAdviserName(input.value.trim());
                    safeStorage.setItem("tm_adviser_owner", input.value.trim());
                  }
                }}
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-black uppercase text-xs rounded-xl transition-all shadow-lg shadow-indigo-600/20"
              >
                Claim Module Ownership
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
