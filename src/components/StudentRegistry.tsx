import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Classroom, Student, SchoolYearConfig } from '../types';
import { 
  Users, 
  Search, 
  Filter, 
  Plus, 
  Edit2, 
  Printer, 
  AlertCircle, 
  CheckCircle, 
  Sparkles, 
  BookOpen, 
  Info, 
  UserPlus, 
  Trash2, 
  Check, 
  X, 
  FileSpreadsheet, 
  ArrowRight, 
  ArrowLeftRight,
  Settings, 
  User, 
  Building,
  HeartHandshake,
  Camera,
  AlertOctagon,
  Calendar,
  Split,
  ChevronDown,
  ChevronUp,
  Save,
  HelpCircle,
  FileText,
  Upload,
  Keyboard,
  RotateCcw,
  AlertTriangle,
  QrCode,
  Download
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'motion/react';
import { requestCameraStream } from '../utils/cameraPermissions';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { db, doc, onSnapshot } from '../lib/firebase';

// Helper to calculate age as of school year start date
const calculateAgeAsOfStartDate = (birthdateStr?: string, schoolYear?: string, customStartDate?: string) => {
  if (!birthdateStr) return null;
  
  // Parse birthdate
  let birthDate: Date;
  if (birthdateStr.includes('/')) {
    const parts = birthdateStr.split('/');
    if (parts.length === 3) {
      // Expecting MM/DD/YYYY
      const m = parseInt(parts[0]) - 1;
      const d = parseInt(parts[1]);
      const y = parseInt(parts[2]);
      birthDate = new Date(y, m, d);
    } else {
      birthDate = new Date(birthdateStr);
    }
  } else {
    birthDate = new Date(birthdateStr);
  }
  
  if (isNaN(birthDate.getTime())) return null;

  let targetDate: Date;
  if (customStartDate) {
    targetDate = new Date(customStartDate);
  } else {
    // Extract starting year from school year string (e.g. "SY 2026-2027" -> 2026)
    const matchYear = schoolYear ? schoolYear.match(/\b(20\d{2})\b/) : null;
    // If no school year is provided or found, default to current year
    const targetYear = matchYear ? parseInt(matchYear[1]) : new Date().getFullYear();
    targetDate = new Date(targetYear, 5, 2); // Default to June 2 (month index 5 is June)
  }

  if (isNaN(targetDate.getTime())) return null;
  
  let age = targetDate.getFullYear() - birthDate.getFullYear();
  const m = targetDate.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && targetDate.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
};

// Helper to parse full name into Last Name, First Name, Extension, Middle Name
const parseSplitStudentName = (fullName: string) => {
  const cleanName = fullName.trim();
  const result = {
    lastName: '',
    firstName: '',
    middleName: '',
    extensionName: ''
  };

  if (!cleanName) return result;

  // Extensions commonly used in Philippines
  const extensions = ['Jr.', 'Jr', 'Sr.', 'Sr', 'III', 'II', 'IV', 'V', 'Ph.D.', 'MD'];

  // Check if there is a comma (e.g., "Dela Cruz, Juan Pedro Jr. III")
  if (cleanName.includes(',')) {
    const parts = cleanName.split(',');
    result.lastName = parts[0].trim();
    
    let remainder = parts[1].trim();
    
    // Check for extension in remainder
    extensions.forEach(ext => {
      const regex = new RegExp(`\\b${ext}\\b`, 'i');
      if (regex.test(remainder)) {
        result.extensionName = ext;
        remainder = remainder.replace(regex, '').trim();
      }
    });

    // Assume last word of remainder is Middle Name unless it is only one word
    const firstMiddleParts = remainder.split(/\s+/);
    if (firstMiddleParts.length >= 2) {
      result.middleName = firstMiddleParts.pop() || '';
      result.firstName = firstMiddleParts.join(' ');
    } else {
      result.firstName = remainder;
      result.middleName = '';
    }
  } else {
    // No comma: e.g. "Juan Pedro Jr Dela Cruz"
    let remainder = cleanName;
    
    // Check for extension
    extensions.forEach(ext => {
      const regex = new RegExp(`\\b${ext}\\b`, 'i');
      if (regex.test(remainder)) {
        result.extensionName = ext;
        remainder = remainder.replace(regex, '').trim();
      }
    });

    const words = remainder.split(/\s+/);
    if (words.length >= 3) {
      // Guessing: Last 1 is Last Name, second to last is Middle Name, rest is First Name
      result.lastName = words.pop() || '';
      result.middleName = words.pop() || '';
      result.firstName = words.join(' ');
    } else if (words.length === 2) {
      result.lastName = words.pop() || '';
      result.firstName = words.join(' ');
    } else {
      result.firstName = remainder;
    }
  }

  return result;
};

interface StudentRegistryProps {
  classrooms: Classroom[];
  selectedClassroom: Classroom | null;
  onSelectClassroom: (classroom: Classroom | null) => void;
  onUpdateClassrooms: (newClassrooms: Classroom[]) => void;
  schoolYears: string[];
  schoolYearConfigs?: SchoolYearConfig[];
}

export default function StudentRegistry({
  classrooms,
  selectedClassroom,
  onSelectClassroom,
  onUpdateClassrooms,
  schoolYears,
  schoolYearConfigs
}: StudentRegistryProps) {
  // Navigation & Search State
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'enrolled' | 'unenrolled' | 'male' | 'female' | 'cct' | 'ti' | 'to' | 'dropped'>('all');
  
  // Modal / Editing State
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeFormTab, setActiveFormTab] = useState<'personal' | 'cultural' | 'address' | 'parents' | 'remarks' | 'qrcode'>('personal');
  const [isBulkSplitterOpen, setIsBulkSplitterOpen] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [validationErrorsOnly, setValidationErrorsOnly] = useState(false);
  
  // ID Card Layout / Config States
  const [cardLayout, setCardLayout] = useState<'square' | 'portrait'>('portrait');
  const [schoolName, setSchoolName] = useState(() => {
    return localStorage.getItem('print_school_name') || 'Republic Central High School';
  });
  const [schoolIdVal, setSchoolIdVal] = useState(() => {
    return selectedClassroom?.schoolId || localStorage.getItem('print_school_id') || '301234';
  });

  // Global School Profile State fetched from Firestore in real-time
  const [globalSchoolProfile, setGlobalSchoolProfile] = useState<{ schoolId?: string; schoolName?: string }>({});

  useEffect(() => {
    const profileRef = doc(db, 'settings', 'school_profile');
    const unsubscribe = onSnapshot(profileRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setGlobalSchoolProfile({
          schoolId: data.schoolId || '',
          schoolName: data.schoolName || ''
        });
      }
    }, (err) => {
      console.warn("Global school profile sync inactive in StudentRegistry:", err);
    });
    return () => unsubscribe();
  }, []);

  // Determine active/default School Year ID from configs
  const activeSYId = useMemo(() => {
    if (!schoolYearConfigs || schoolYearConfigs.length === 0) return '';
    const active = schoolYearConfigs.find(c => c.isDefault) || schoolYearConfigs[0];
    return active ? active.id : '';
  }, [schoolYearConfigs]);
  
  // Import States
  const [showImportZone, setShowImportZone] = useState(false);
  const [sf1File, setSf1File] = useState<File | null>(null);
  const [sf1ParsedStudents, setSf1ParsedStudents] = useState<Student[] | null>(null);
  const [sf1ParseError, setSf1ParseError] = useState<string | null>(null);
  const [sf1ImportAction, setSf1ImportAction] = useState<'append' | 'replace'>('append');
  const [isDragging, setIsDragging] = useState(false);
  const [rosterBackup, setRosterBackup] = useState<any[] | null>(null);
  
  // Form State
  const [formData, setFormData] = useState<Partial<Student>>({});

  const activeSYConfig = useMemo(() => {
    if (!selectedClassroom?.schoolYear || !schoolYearConfigs) return null;
    return schoolYearConfigs.find(c => c.id === selectedClassroom.schoolYear);
  }, [selectedClassroom?.schoolYear, schoolYearConfigs]);

  const syStartDate = activeSYConfig?.startDate;
  const [classMetadata, setClassMetadata] = useState({
    schoolId: '',
    trackStrand: '',
    gradeLevel: '',
    section: '',
    schoolYear: ''
  });

  // Transfer / Relocation States
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferTargetClassId, setTransferTargetClassId] = useState<string>('');
  const [transferIncludeAcademicRecords, setTransferIncludeAcademicRecords] = useState(true);

  // Delete / Remove confirmation state
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [bulkDeleteActive, setBulkDeleteActive] = useState<boolean>(false);

  // Photo / Camera States & Refs
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    setIsCameraOpen(true);
    setCameraError(null);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("Webcam API not available in this browser or iframe.");
      }
      const stream = await requestCameraStream('user');
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        videoRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      console.error("Error accessing camera:", err);
      const isDenied = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
      setCameraError(
        isDenied 
          ? "Camera permission blocked. Please click the camera/lock icon in your browser address bar to allow camera access." 
          : (err.message || "Could not access camera. Please check permissions.")
      );
    }
  };

  const stopCamera = () => {
    setCameraError(null);
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraOpen(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Calculate crop to make it square (1x1)
      const size = Math.min(video.videoWidth, video.videoHeight);
      const startX = (video.videoWidth - size) / 2;
      const startY = (video.videoHeight - size) / 2;

      canvas.width = size;
      canvas.height = size;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Draw the square cropped portion of the video onto the canvas
        ctx.drawImage(video, startX, startY, size, size, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        setFormData(prev => ({ ...prev, avatar: dataUrl }));
        stopCamera();
      }
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setFormData(prev => ({ ...prev, avatar: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  // Keep metadata in sync with active classroom & automatically fetch/update school ID and active school year if blank/default
  useEffect(() => {
    if (selectedClassroom) {
      // Determine what schoolId to use
      let schoolIdToUse = selectedClassroom.schoolId || '';
      if ((!schoolIdToUse || schoolIdToUse === '301234') && globalSchoolProfile.schoolId) {
        schoolIdToUse = globalSchoolProfile.schoolId;
      } else if (!schoolIdToUse) {
        schoolIdToUse = '301234'; // fallback if no global is found
      }

      // Determine what schoolYear to use
      let schoolYearToUse = selectedClassroom.schoolYear || '';
      if (!schoolYearToUse && activeSYId) {
        schoolYearToUse = activeSYId;
      }

      setClassMetadata({
        schoolId: schoolIdToUse,
        trackStrand: selectedClassroom.trackStrand || '',
        gradeLevel: selectedClassroom.gradeLevel || '',
        section: selectedClassroom.section || '',
        schoolYear: schoolYearToUse
      });

      // Keep printer/card templates synchronized with active values
      setSchoolIdVal(schoolIdToUse);
      if (globalSchoolProfile.schoolName) {
        setSchoolName(globalSchoolProfile.schoolName);
      }

      setSelectedStudentIds([]);
    }
  }, [selectedClassroom, globalSchoolProfile.schoolId, globalSchoolProfile.schoolName, activeSYId]);

  // Handle classroom metadata save
  const handleSaveMetadata = () => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          schoolId: classMetadata.schoolId,
          trackStrand: classMetadata.trackStrand,
          gradeLevel: classMetadata.gradeLevel,
          section: classMetadata.section,
          schoolYear: classMetadata.schoolYear
        };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    // Force selectedClassroom state refresh by selecting the updated copy
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
  };

  // --- STUDENT LIST IMPORTATION IMPLEMENTATION ---

  const parseSF1Workbook = (workbook: XLSX.WorkBook): Student[] => {
    // Robust LRN helper to clean and extract 11-12 digit numbers
    const extractAndCleanLrn = (val: any): string => {
      if (val === undefined || val === null) return '';
      let str = String(val).trim();
      if (!str) return '';

      // Expand scientific notation if present (e.g. 1.12005E+11)
      if (/[eE]/.test(str)) {
        const num = Number(str);
        if (!isNaN(num)) {
          str = String(Math.round(num));
        }
      }

      // Split by decimal if it has one (e.g. 112005150017.00)
      str = str.split('.')[0];

      // Strip non-digit characters (dashes, spaces, quotes, etc.)
      str = str.replace(/[^0-9]/g, '');

      return str;
    };

    // Helper to find a LRN anywhere in the row if the designated cell is empty
    const findLrnInRow = (row: any[], lrnColIndex?: number): string => {
      // First, try the designated LRN column
      if (lrnColIndex !== undefined && row[lrnColIndex] !== undefined && row[lrnColIndex] !== null) {
        const lrn = extractAndCleanLrn(row[lrnColIndex]);
        if (lrn.length >= 11 && lrn.length <= 12) {
          return lrn;
        }
      }

      // If not found in designated column, scan all other columns
      for (let c = 0; c < row.length; c++) {
        if (c === lrnColIndex) continue;
        const val = row[c];
        if (val !== undefined && val !== null) {
          const lrn = extractAndCleanLrn(val);
          if (lrn.length >= 11 && lrn.length <= 12) {
            return lrn;
          }
        }
      }

      // If still not found, return whatever was in the designated column (even if invalid/short)
      if (lrnColIndex !== undefined && row[lrnColIndex] !== undefined && row[lrnColIndex] !== null) {
        return extractAndCleanLrn(row[lrnColIndex]);
      }

      return '';
    };

    // 1. SCAN ALL SHEETS to find the one with the highest count of 12-digit LRNs (indicating the main student roster sheet)
    let bestSheetName = workbook.SheetNames[0];
    let maxLrnCount = 0;
    let bestRawRows: any[][] = [];

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
      if (!rawRows || rawRows.length === 0) continue;

      let lrnCount = 0;
      for (let r = 0; r < Math.min(rawRows.length, 300); r++) {
        const row = rawRows[r];
        if (!row || !Array.isArray(row)) continue;
        for (let c = 0; c < row.length; c++) {
          const cell = row[c];
          if (cell !== undefined && cell !== null) {
            const cleanStr = extractAndCleanLrn(cell);
            if (/^\d{11,12}$/.test(cleanStr)) {
              lrnCount++;
            }
          }
        }
      }

      if (lrnCount > maxLrnCount) {
        maxLrnCount = lrnCount;
        bestSheetName = sheetName;
        bestRawRows = rawRows;
      }
    }

    // 2. If no sheet has 12-digit LRNs, find sheet with most Name-Gender row co-occurrences
    if (maxLrnCount === 0) {
      let maxNameGenderCount = 0;
      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
        if (!rawRows || rawRows.length === 0) continue;

        let nameGenderCount = 0;
        for (let r = 0; r < Math.min(rawRows.length, 300); r++) {
          const row = rawRows[r];
          if (!row || !Array.isArray(row)) continue;

          let hasName = false;
          let hasGender = false;
          row.forEach(cell => {
            if (cell === undefined || cell === null) return;
            const sVal = String(cell).trim();
            const upperVal = sVal.toUpperCase();
            if (upperVal === 'M' || upperVal === 'F' || upperVal === 'MALE' || upperVal === 'FEMALE') {
              hasGender = true;
            }
            if (sVal.includes(',') && /^[A-Za-z\s,\.\-Ññ]+$/.test(sVal) && sVal.length > 5) {
              hasName = true;
            }
          });

          if (hasName && hasGender) {
            nameGenderCount++;
          }
        }

        if (nameGenderCount > maxNameGenderCount) {
          maxNameGenderCount = nameGenderCount;
          bestSheetName = sheetName;
          bestRawRows = rawRows;
        }
      }
    }

    // 3. Fallback sheet names if still no rows found
    if (bestRawRows.length === 0) {
      const candidate = workbook.SheetNames.find(name => {
        const n = name.toLowerCase();
        return n.includes('sf1') || n.includes('school form 1') || n.includes('register') || n.includes('student') || n.includes('class') || n.includes('roster');
      }) || workbook.SheetNames[0];

      bestSheetName = candidate;
      const worksheet = workbook.Sheets[bestSheetName];
      bestRawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
    }

    const rawRows = bestRawRows;
    let colIndices: Record<string, number> = {};
    let headerRowIndex = -1;

    // Helper: auto-detect column layout by pattern analysis
    const discoverColumnsByPattern = (rows: any[][]) => {
      let maxCols = 0;
      rows.forEach(row => {
        if (row && row.length > maxCols) {
          maxCols = row.length;
        }
      });

      const lrnCounts = new Array(maxCols).fill(0);
      const nameCounts = new Array(maxCols).fill(0);
      const nameWithCommaCounts = new Array(maxCols).fill(0);
      const genderCounts = new Array(maxCols).fill(0);
      const birthdateCounts = new Array(maxCols).fill(0);
      const faceOrRemarksCounts = new Array(maxCols).fill(0);

      rows.forEach(row => {
        if (!row || !Array.isArray(row)) return;
        row.forEach((cell, c) => {
          if (cell === undefined || cell === null) return;
          const valStr = String(cell).trim();
          const upperVal = valStr.toUpperCase();

          // 1. LRN pattern with robust cleaning
          const sVal = extractAndCleanLrn(cell);
          if (/^\d{11,12}$/.test(sVal)) {
            lrnCounts[c]++;
          }

          // 2. Gender pattern
          if (upperVal === 'M' || upperVal === 'F' || upperVal === 'MALE' || upperVal === 'FEMALE') {
            genderCounts[c]++;
          }

          // 3. Birthdate pattern
          if (cell instanceof Date) {
            birthdateCounts[c]++;
          } else if (typeof cell === 'number' && cell > 25000 && cell < 50000) {
            birthdateCounts[c]++;
          } else if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(valStr) || /^\d{4}\-\d{2}\-\d{2}$/.test(valStr)) {
            birthdateCounts[c]++;
          }

          // 4. Name pattern (exclude common layout words and modality remarks like face-to-face)
          const isCommonWord = ['MALE', 'FEMALE', 'TOTAL', 'PREPARED', 'CERTIFIED', 'ADVISER', 'SCHOOL', 'TEACHER', 'GRADE', 'SECTION', 'LEARNER', 'STUDENT', 'NAME', 'GENDER', 'SEX', 'BIRTHDATE', 'BIRTH DATE', 'REMARKS', 'FACE-TO-FACE', 'FACE TO FACE', 'F2F', 'MODALITY', 'MODALITIES'].some(w => upperVal.includes(w));
          if (!isCommonWord && valStr.length > 3) {
            if (/^[A-Za-z\s,\.\-Ññ]+$/.test(valStr) && valStr.length > 5) {
              nameCounts[c]++;
              if (valStr.includes(',')) {
                nameWithCommaCounts[c]++;
              }
            }
          }

          // 5. Remarks / Modality filter
          if (upperVal.includes('FACE') || upperVal.includes('F2F') || upperVal.includes('MODALITY')) {
            faceOrRemarksCounts[c]++;
          }
        });
      });

      // Find the best column for LRN
      let bestLrnCol: number | undefined;
      let maxLrn = 0;
      for (let c = 0; c < maxCols; c++) {
        if (lrnCounts[c] > maxLrn) {
          maxLrn = lrnCounts[c];
          bestLrnCol = c;
        }
      }

      // Helper to identify parent, guardian, address, or secondary columns based on top rows/headers
      const isParentOrGuardianOrRemarksCol = (colIndex: number): boolean => {
        for (let r = 0; r < Math.min(rows.length, 12); r++) {
          const cell = rows[r]?.[colIndex];
          if (cell !== undefined && cell !== null) {
            const val = String(cell).toLowerCase().trim();
            if (!val) continue;

            if (
              val.includes('father') ||
              val.includes('mother') ||
              val.includes('guardian') ||
              val.includes('parent') ||
              val.includes('spouse') ||
              val.includes('contact') ||
              val.includes('relation') ||
              val.includes('address') ||
              val.includes('barangay') ||
              val.includes('municipality') ||
              val.includes('province') ||
              val.includes('purok') ||
              val.includes('sitio') ||
              val.includes('street') ||
              val.includes('occupation') ||
              val.includes('signature') ||
              val.includes('phone') ||
              val.includes('tel') ||
              val.includes('cellphone') ||
              val.includes('mobile') ||
              val.includes('hanapbuhay') ||
              val.includes('trabaho') ||
              /\bama\b/.test(val) || // tagalog for father (exact word)
              /\bina\b/.test(val) || // tagalog for mother (exact word)
              val.includes('pangalan ng ama') ||
              val.includes('pangalan ng ina') ||
              val.includes('magulang')
            ) {
              return true;
            }
          }
        }
        return false;
      };

      // Find the best column for Name using a two-pass leftmost scanner
      let bestNameCol: number | undefined;
      let maxNameScore = 0;
      const columnScores: { [col: number]: number } = {};

      for (let c = 0; c < maxCols; c++) {
        if (faceOrRemarksCounts[c] > 5) continue; // Skip columns containing "Face" / "Modality"
        if (isParentOrGuardianOrRemarksCol(c)) continue; // Skip columns corresponding to parents, guardians, addresses, contact details, or other metadata
        
        // Weight nameWithCommaCounts heavily because SF1 names are "LastName, FirstName"
        const score = nameCounts[c] + (nameWithCommaCounts[c] * 5);
        columnScores[c] = score;
        if (score > maxNameScore) {
          maxNameScore = score;
        }
      }

      // Second pass: scan from left to right and select the FIRST column with a substantial score
      // (at least 60% of the maximum score, and at least 5). This guarantees we select the student's name
      // column (always leftmost) over any parents' columns further right.
      for (let c = 0; c < maxCols; c++) {
        if (columnScores[c] !== undefined && columnScores[c] >= Math.max(5, maxNameScore * 0.6)) {
          bestNameCol = c;
          break;
        }
      }

      // Find the best column for Gender
      let bestGenderCol: number | undefined;
      let maxGender = 0;
      for (let c = 0; c < maxCols; c++) {
        if (genderCounts[c] > maxGender) {
          maxGender = genderCounts[c];
          bestGenderCol = c;
        }
      }

      // Find the best column for Birthdate
      let bestBirthdateCol: number | undefined;
      let maxBirthdate = 0;
      for (let c = 0; c < maxCols; c++) {
        if (birthdateCounts[c] > maxBirthdate) {
          maxBirthdate = birthdateCounts[c];
          bestBirthdateCol = c;
        }
      }

      // Find the first student row.
      let firstStudentRow = 10;
      if (bestNameCol !== undefined) {
        for (let r = 0; r < rows.length; r++) {
          const row = rows[r];
          if (!row || !Array.isArray(row)) continue;
          const nameVal = row[bestNameCol];
          if (nameVal !== undefined && nameVal !== null) {
            const nameStr = String(nameVal).trim();
            const upperStr = nameStr.toUpperCase();
            if (
              nameStr.length > 5 &&
              !upperStr.includes('TOTAL') &&
              !upperStr.includes('PREPARED') &&
              !upperStr.includes('CERTIFIED') &&
              !upperStr.includes('ADVISER') &&
              !upperStr.includes('SCHOOL') &&
              !upperStr.includes('TEACHER') &&
              !upperStr.includes('LEARNER') &&
              !upperStr.includes('STUDENT') &&
              !upperStr.includes('NAME') &&
              !upperStr.includes('REMARKS')
            ) {
              const genderVal = bestGenderCol !== undefined ? row[bestGenderCol] : undefined;
              if (genderVal !== undefined && genderVal !== null) {
                const gStr = String(genderVal).trim().toUpperCase();
                if (gStr === 'M' || gStr === 'F' || gStr === 'MALE' || gStr === 'FEMALE') {
                  firstStudentRow = r;
                  break;
                }
              }
            }
          }
        }
      }

      return {
        lrnCol: bestLrnCol,
        nameCol: bestNameCol,
        genderCol: bestGenderCol,
        birthdateCol: bestBirthdateCol,
        firstStudentRow
      };
    };

    const patternCols = discoverColumnsByPattern(rawRows);

    if (patternCols.nameCol !== undefined) {
      if (patternCols.lrnCol !== undefined) colIndices['lrn'] = patternCols.lrnCol;
      colIndices['name'] = patternCols.nameCol;
      if (patternCols.genderCol !== undefined) colIndices['gender'] = patternCols.genderCol;
      if (patternCols.birthdateCol !== undefined) colIndices['birthdate'] = patternCols.birthdateCol;

      const startRow = patternCols.firstStudentRow !== undefined ? patternCols.firstStudentRow : 10;
      headerRowIndex = Math.max(0, startRow - 1);

      // Match remaining headers by text scanning around the first student row
      for (let r = Math.max(0, startRow - 4); r <= startRow; r++) {
        const row = rawRows[r];
        if (!row || !Array.isArray(row)) continue;
        row.forEach((cell, c) => {
          if (cell === undefined || cell === null) return;
          const val = String(cell).toLowerCase().trim();

          if (val.includes('mother tongue') || val === 'tongue') {
            colIndices['motherTongue'] = c;
          } else if (val.includes('ethnic group') || val.includes('ethnicity') || val === 'ip' || val.includes('ip (')) {
            colIndices['ethnicGroup'] = c;
          } else if (val === 'religion') {
            colIndices['religion'] = c;
          } else if (val.includes('house address') || val === 'address' || val.includes('street') || val.includes('purok') || val.includes('sitio')) {
            colIndices['houseAddress'] = c;
          } else if (val === 'barangay') {
            colIndices['barangay'] = c;
          } else if (val.includes('municipality') || val === 'city' || val.includes('municipality')) {
            colIndices['municipality'] = c;
          } else if (val === 'province') {
            colIndices['province'] = c;
          } else if (val.includes("father's name") || val.includes("father name") || val === 'father') {
            colIndices['fatherName'] = c;
          } else if (val.includes("mother") || val.includes("maiden")) {
            colIndices['motherMaidenName'] = c;
          } else if (val.includes("guardian") || val.includes("guardian's name")) {
            colIndices['guardianName'] = c;
          } else if (val.includes("relationship") || val === 'relation') {
            colIndices['guardianRelationship'] = c;
          } else if (val.includes("contact") || val.includes("phone") || val.includes("mobile")) {
            colIndices['contactNumber'] = c;
          } else if (val.includes("remarks") || val.includes("status")) {
            colIndices['remarks'] = c;
          }
        });
      }
    } else {
      // 5. Traditional exact header-matching loop if pattern matching found no Name column
      let maxMatchCount = -1;
      let bestHeaderRowIndex = -1;
      let bestColIndices: Record<string, number> = {};

      for (let r = 0; r < Math.min(rawRows.length, 30); r++) {
        const row = rawRows[r];
        if (!row || !Array.isArray(row)) continue;

        let matchCount = 0;
        const tempIndices: Record<string, number> = {};

        row.forEach((cell, c) => {
          if (cell === undefined || cell === null) return;
          const val = String(cell).toLowerCase().trim();

          const isLrn = val === 'lrn' || val.includes("learner reference") || val.includes("lrn/") || val.includes("lrn no") || val.includes("lrn_no") || val === "lrn no." || val.includes("learner's reference") || val === "student no" || val === "student id" || val === "id no";
          
          const isName = (val.includes('name') || val.includes('pangalan') || val.includes('learner') || val.includes('student')) &&
                         !val.includes('father') &&
                         !val.includes('mother') &&
                         !val.includes('guardian') &&
                         !val.includes('extension') &&
                         !val.includes('school') &&
                         !val.includes('teacher') &&
                         !val.includes('adviser') &&
                         !val.includes('husband') &&
                         !val.includes('wife');

          if (isLrn) {
            tempIndices['lrn'] = c;
            matchCount++;
          } else if (isName) {
            tempIndices['name'] = c;
            matchCount++;
          } else if (val === 'last name' || val === 'lastname' || val === 'surname' || val === 'surnames' || val === 'last_name') {
            tempIndices['lastName'] = c;
            matchCount++;
          } else if (val === 'first name' || val === 'firstname' || val === 'given name' || val === 'first_name') {
            tempIndices['firstName'] = c;
            matchCount++;
          } else if (val === 'middle name' || val === 'middlename' || val === 'middle_name') {
            tempIndices['middleName'] = c;
            matchCount++;
          } else if (val === 'extension' || val === 'extension name' || val === 'suffix' || val.includes('extension name')) {
            tempIndices['extensionName'] = c;
            matchCount++;
          } else if (val === 'sex' || val === 'gender' || val === 'sex (male/female)' || val === 'kasarian') {
            tempIndices['gender'] = c;
            matchCount++;
          } else if (val.includes('birthdate') || val.includes('birth date') || val.includes('date of birth') || val === 'dob' || val.includes('kapanganakan') || val.includes('birthday')) {
            tempIndices['birthdate'] = c;
            matchCount++;
          } else if (val.includes('mother tongue') || val === 'tongue') {
            tempIndices['motherTongue'] = c;
            matchCount++;
          } else if (val.includes('ethnic group') || val.includes('ethnicity') || val === 'ip' || val.includes('ip (')) {
            tempIndices['ethnicGroup'] = c;
            matchCount++;
          } else if (val === 'religion') {
            tempIndices['religion'] = c;
            matchCount++;
          } else if (val.includes('house address') || val === 'address' || val.includes('street') || val.includes('purok') || val.includes('sitio')) {
            tempIndices['houseAddress'] = c;
            matchCount++;
          } else if (val === 'barangay') {
            tempIndices['barangay'] = c;
            matchCount++;
          } else if (val.includes('municipality') || val === 'city' || val.includes('municipality')) {
            tempIndices['municipality'] = c;
            matchCount++;
          } else if (val === 'province') {
            tempIndices['province'] = c;
            matchCount++;
          } else if (val.includes("father's name") || val.includes("father name") || val === 'father') {
            tempIndices['fatherName'] = c;
            matchCount++;
          } else if (val.includes("mother") || val.includes("maiden")) {
            tempIndices['motherMaidenName'] = c;
            matchCount++;
          } else if (val.includes("guardian") || val.includes("guardian's name")) {
            tempIndices['guardianName'] = c;
            matchCount++;
          } else if (val.includes("relationship") || val === 'relation') {
            tempIndices['guardianRelationship'] = c;
            matchCount++;
          } else if (val.includes("contact") || val.includes("phone") || val.includes("mobile")) {
            tempIndices['contactNumber'] = c;
            matchCount++;
          } else if (val.includes("remarks") || val.includes("status")) {
            tempIndices['remarks'] = c;
            matchCount++;
          }
        });

        if (matchCount > maxMatchCount) {
          maxMatchCount = matchCount;
          bestHeaderRowIndex = r;
          bestColIndices = tempIndices;
        }
      }

      if (maxMatchCount >= 2) {
        headerRowIndex = bestHeaderRowIndex;
        colIndices = bestColIndices;
      } else {
        headerRowIndex = 4;
        colIndices = {
          lrn: 1,
          name: 2,
          gender: 3,
          birthdate: 4,
          motherTongue: 6,
          ethnicGroup: 7,
          religion: 8,
          houseAddress: 9,
          barangay: 10,
          municipality: 11,
          province: 12,
          fatherName: 13,
          motherMaidenName: 14,
          guardianName: 15,
          guardianRelationship: 16,
          contactNumber: 17,
          remarks: 18
        };
      }
    }

    const parsedStudents: Student[] = [];

    for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (!row || !Array.isArray(row) || row.length === 0) continue;

      let lastName = '';
      let firstName = '';
      let middleName = '';
      let extensionName = '';
      let fullName = '';

      if (colIndices['lastName'] !== undefined && row[colIndices['lastName']] !== undefined) {
        lastName = String(row[colIndices['lastName']]).trim();
      }
      if (colIndices['firstName'] !== undefined && row[colIndices['firstName']] !== undefined) {
        firstName = String(row[colIndices['firstName']]).trim();
      }
      if (colIndices['middleName'] !== undefined && row[colIndices['middleName']] !== undefined) {
        middleName = String(row[colIndices['middleName']]).trim();
      }
      if (colIndices['extensionName'] !== undefined && row[colIndices['extensionName']] !== undefined) {
        extensionName = String(row[colIndices['extensionName']]).trim();
      }

      if (colIndices['name'] !== undefined && row[colIndices['name']] !== undefined) {
        fullName = String(row[colIndices['name']]).trim();
      }

      if ((lastName || firstName) && !fullName) {
        const mid = middleName ? ` ${middleName}` : '';
        const ext = extensionName ? ` ${extensionName}` : '';
        fullName = `${lastName}, ${firstName}${mid}${ext}`;
      } else if (fullName && !lastName && !firstName) {
        const parsed = parseSplitStudentName(fullName);
        lastName = parsed.lastName;
        firstName = parsed.firstName;
        middleName = parsed.middleName;
        extensionName = parsed.extensionName;
      }

      if (!fullName && !lastName && !firstName) {
        continue;
      }

      // Skip summary / divider / footer / helper rows
      const upperName = fullName.toUpperCase().trim();
      if (
        upperName.includes('TOTAL') || 
        upperName.includes('PREPARED BY') || 
        upperName.includes('CERTIFIED CORRECT') || 
        upperName.includes('CLASS ADVISER') || 
        upperName.includes('SCHOOL HEAD') || 
        upperName === 'MALE' || 
        upperName === 'FEMALE' || 
        upperName === 'M' || 
        upperName === 'F' ||
        upperName.startsWith('LIST OF') ||
        upperName.includes('SCHOOL ID') ||
        upperName.includes('LEARNER') ||
        upperName.includes('STUDENT') ||
        fullName.length < 3
      ) {
        continue;
      }

      const lrnVal = findLrnInRow(row, colIndices['lrn']);

      let genderVal: 'Male' | 'Female' = 'Male';
      if (colIndices['gender'] !== undefined && row[colIndices['gender']] !== undefined) {
        const g = String(row[colIndices['gender']]).trim().toLowerCase();
        if (g === 'f' || g === 'female' || g === 'girl' || g === '2' || g === '♀' || g.startsWith('fe')) {
          genderVal = 'Female';
        }
      }

      let birthdateVal = '';
      if (colIndices['birthdate'] !== undefined && row[colIndices['birthdate']] !== undefined) {
        const bdObj = row[colIndices['birthdate']];
        if (bdObj instanceof Date) {
          const m = String(bdObj.getMonth() + 1).padStart(2, '0');
          const d = String(bdObj.getDate()).padStart(2, '0');
          const y = bdObj.getFullYear();
          birthdateVal = `${m}/${d}/${y}`;
        } else if (typeof bdObj === 'number' && bdObj > 0) {
          try {
            // Handle Excel date serial numbers
            const excelEpoch = new Date(Date.UTC(1899, 11, 30));
            const date = new Date(excelEpoch.getTime() + bdObj * 86400000);
            if (!isNaN(date.getTime())) {
              const m = String(date.getUTCMonth() + 1).padStart(2, '0');
              const d = String(date.getUTCDate()).padStart(2, '0');
              const y = date.getUTCFullYear();
              birthdateVal = `${m}/${d}/${y}`;
            } else {
              birthdateVal = String(bdObj).trim();
            }
          } catch {
            birthdateVal = String(bdObj).trim();
          }
        } else {
          birthdateVal = String(bdObj).trim();
        }
      }

      let motherTongueVal = '';
      if (colIndices['motherTongue'] !== undefined && row[colIndices['motherTongue']] !== undefined) {
        motherTongueVal = String(row[colIndices['motherTongue']]).trim();
      }

      let ethnicGroupVal = '';
      if (colIndices['ethnicGroup'] !== undefined && row[colIndices['ethnicGroup']] !== undefined) {
        ethnicGroupVal = String(row[colIndices['ethnicGroup']]).trim();
      }

      let religionVal = '';
      if (colIndices['religion'] !== undefined && row[colIndices['religion']] !== undefined) {
        religionVal = String(row[colIndices['religion']]).trim();
      }

      let houseAddressVal = '';
      if (colIndices['houseAddress'] !== undefined && row[colIndices['houseAddress']] !== undefined) {
        houseAddressVal = String(row[colIndices['houseAddress']]).trim();
      }

      let barangayVal = '';
      if (colIndices['barangay'] !== undefined && row[colIndices['barangay']] !== undefined) {
        barangayVal = String(row[colIndices['barangay']]).trim();
      }

      let municipalityVal = '';
      if (colIndices['municipality'] !== undefined && row[colIndices['municipality']] !== undefined) {
        municipalityVal = String(row[colIndices['municipality']]).trim();
      }

      let provinceVal = '';
      if (colIndices['province'] !== undefined && row[colIndices['province']] !== undefined) {
        provinceVal = String(row[colIndices['province']]).trim();
      }

      let fatherNameVal = '';
      if (colIndices['fatherName'] !== undefined && row[colIndices['fatherName']] !== undefined) {
        fatherNameVal = String(row[colIndices['fatherName']]).trim();
      }

      let motherMaidenNameVal = '';
      if (colIndices['motherMaidenName'] !== undefined && row[colIndices['motherMaidenName']] !== undefined) {
        motherMaidenNameVal = String(row[colIndices['motherMaidenName']]).trim();
      }

      let guardianNameVal = '';
      if (colIndices['guardianName'] !== undefined && row[colIndices['guardianName']] !== undefined) {
        guardianNameVal = String(row[colIndices['guardianName']]).trim();
      }

      let guardianRelationshipVal = '';
      if (colIndices['guardianRelationship'] !== undefined && row[colIndices['guardianRelationship']] !== undefined) {
        guardianRelationshipVal = String(row[colIndices['guardianRelationship']]).trim();
      }

      let contactNumberVal = '';
      if (colIndices['contactNumber'] !== undefined && row[colIndices['contactNumber']] !== undefined) {
        contactNumberVal = String(row[colIndices['contactNumber']]).trim();
      }

      let cctBeneficiaryVal = false;
      if (colIndices['cctBeneficiary'] !== undefined && row[colIndices['cctBeneficiary']] !== undefined) {
        const c = String(row[colIndices['cctBeneficiary']]).trim().toLowerCase();
        if (c === 'yes' || c === 'y' || c === '1' || c === 'true' || c === '4ps') {
          cctBeneficiaryVal = true;
        }
      }

      let cctHouseholdIdVal = '';
      if (colIndices['cctHouseholdId'] !== undefined && row[colIndices['cctHouseholdId']] !== undefined) {
        cctHouseholdIdVal = String(row[colIndices['cctHouseholdId']]).trim();
      }

      let remarksVal = '';
      let remarksTypeVal: 'none' | 'transferred_in' | 'transferred_out' | 'dropped_out' = 'none';
      let remarksOriginSchoolVal = '';
      let remarksDestinationSchoolVal = '';
      let remarksDateVal = '';
      let remarksLfaReasonVal = '';

      if (colIndices['remarks'] !== undefined && row[colIndices['remarks']] !== undefined) {
        remarksVal = String(row[colIndices['remarks']]).trim();
        const rLower = remarksVal.toLowerCase();
        if (rLower.includes('transferred in') || rLower.includes('transfer in') || rLower.includes('t/i')) {
          remarksTypeVal = 'transferred_in';
          const dateMatch = remarksVal.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/);
          if (dateMatch) remarksDateVal = dateMatch[0];
          const schoolMatch = remarksVal.match(/from\s+([^,]+)/i);
          if (schoolMatch) remarksOriginSchoolVal = schoolMatch[1].trim();
        } else if (rLower.includes('transferred out') || rLower.includes('transfer out') || rLower.includes('t/o')) {
          remarksTypeVal = 'transferred_out';
          const dateMatch = remarksVal.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/);
          if (dateMatch) remarksDateVal = dateMatch[0];
          const schoolMatch = remarksVal.match(/to\s+([^,]+)/i);
          if (schoolMatch) remarksDestinationSchoolVal = schoolMatch[1].trim();
        } else if (rLower.includes('dropped') || rLower.includes('dropout') || rLower.includes('dropped out') || rLower.includes('lfa') || rLower.includes('absent')) {
          remarksTypeVal = 'dropped_out';
          remarksLfaReasonVal = remarksVal;
        }
      }

      parsedStudents.push({
        id: `S-sf1-${Date.now()}-${parsedStudents.length}`,
        name: fullName,
        lrn: lrnVal,
        lastName,
        firstName,
        middleName,
        extensionName,
        gender: genderVal,
        birthdate: birthdateVal,
        motherTongue: motherTongueVal,
        ethnicGroup: ethnicGroupVal,
        religion: religionVal,
        houseAddress: houseAddressVal,
        barangay: barangayVal,
        municipality: municipalityVal,
        province: provinceVal,
        fatherName: fatherNameVal,
        motherMaidenName: motherMaidenNameVal,
        guardianName: guardianNameVal,
        guardianRelationship: guardianRelationshipVal,
        contactNumber: contactNumberVal,
        cctBeneficiary: cctBeneficiaryVal,
        cctHouseholdId: cctHouseholdIdVal,
        remarksType: remarksTypeVal,
        remarksOriginSchool: remarksOriginSchoolVal,
        remarksDestinationSchool: remarksDestinationSchoolVal,
        remarksDate: remarksDateVal,
        remarksLfaReason: remarksLfaReasonVal,
        responses: {},
        writtenScores: {},
        performanceScores: {},
        summativeScores: {},
        attendanceDaily: {}
      });
    }

    return parsedStudents;
  };

  const processSF1File = (file: File) => {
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

  const handleSF1FileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSF1File(file);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files?.[0];
    if (file) {
      const name = file.name.toLowerCase();
      if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
        processSF1File(file);
      } else {
        setSf1ParseError("Unsupported file type. Please upload a standard SF1 Excel (.xlsx, .xls) or CSV (.csv) file.");
      }
    }
  };

  const handleConfirmSF1Import = () => {
    if (!selectedClassroom || !sf1ParsedStudents || sf1ParsedStudents.length === 0) return;

    // Create a deep copy backup of classrooms before modifying
    try {
      const backup = JSON.parse(JSON.stringify(classrooms));
      setRosterBackup(backup);
    } catch (err) {
      console.error("Failed to backup classrooms", err);
    }

    let updatedStudents: Student[] = [];

    if (sf1ImportAction === 'replace') {
      // Overwrite roster
      updatedStudents = sf1ParsedStudents;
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

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          students: updatedStudents
        };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);

    // Reset States
    setSf1File(null);
    setSf1ParsedStudents(null);
    setSf1ParseError(null);
    setShowImportZone(false);
  };

  // Computes alphabetically sorted student records: Males first A-Z, then Females first A-Z
  const sf1SortedStudents = useMemo(() => {
    if (!selectedClassroom) return [];
    
    const males = selectedClassroom.students.filter(s => (s.gender || 'Male') === 'Male');
    const females = selectedClassroom.students.filter(s => s.gender === 'Female');
    
    const sortByName = (a: Student, b: Student) => {
      const nameA = a.name.trim();
      const nameB = b.name.trim();
      return (nameA || '').localeCompare((nameB || ''), undefined, { numeric: true, sensitivity: 'base' });
    };

    males.sort(sortByName);
    females.sort(sortByName);
    
    return [...males, ...females];
  }, [selectedClassroom]);

  // Handle Student Edit Open
  const handleOpenEdit = (student: Student) => {
    setEditingStudent(student);
    
    // Auto populate or extract from split fields if they aren't filled yet
    const defaults = {
      avatar: student.avatar || '',
      lrn: student.lrn || '',
      lastName: student.lastName || '',
      firstName: student.firstName || '',
      middleName: student.middleName || '',
      extensionName: student.extensionName || '',
      birthdate: student.birthdate || '',
      gender: student.gender || 'Male',
      motherTongue: student.motherTongue || '',
      ethnicGroup: student.ethnicGroup || '',
      religion: student.religion || '',
      houseAddress: student.houseAddress || '',
      barangay: student.barangay || '',
      municipality: student.municipality || '',
      province: student.province || '',
      fatherName: student.fatherName || '',
      motherMaidenName: student.motherMaidenName || '',
      guardianName: student.guardianName || '',
      guardianRelationship: student.guardianRelationship || '',
      contactNumber: student.contactNumber || '',
      cctBeneficiary: student.cctBeneficiary || false,
      cctHouseholdId: student.cctHouseholdId || '',
      remarksType: student.remarksType || 'none',
      remarksOriginSchool: student.remarksOriginSchool || '',
      remarksDestinationSchool: student.remarksDestinationSchool || '',
      remarksDate: student.remarksDate || '',
      remarksLfaReason: student.remarksLfaReason || ''
    };

    // If split name fields are empty, pre-populate them using the splitting parser!
    if (!defaults.lastName && !defaults.firstName && student.name) {
      const parsed = parseSplitStudentName(student.name);
      defaults.lastName = parsed.lastName;
      defaults.firstName = parsed.firstName;
      defaults.middleName = parsed.middleName;
      defaults.extensionName = parsed.extensionName;
    }

    setFormData(defaults);
    setActiveFormTab('personal');
    setIsEditModalOpen(true);
  };

  // Download the Student's QR Code SVG
  const handleDownloadQRCode = () => {
    if (!editingStudent) return;
    const svgEl = document.getElementById(`student-qr-${editingStudent.id}`);
    if (!svgEl) return;
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    const downloadLink = document.createElement('a');
    downloadLink.href = svgUrl;
    downloadLink.download = `QR_${formData.lastName || 'Student'}_${formData.firstName || ''}.svg`;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(svgUrl);
  };

  // Download the Student's QR Code PNG
  const handleDownloadQRCodePNG = () => {
    if (!editingStudent) return;
    const svgEl = document.getElementById(`student-qr-${editingStudent.id}`);
    if (!svgEl) return;
    const svgString = new XMLSerializer().serializeToString(svgEl);
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);
    
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 512);
        ctx.drawImage(image, 32, 32, 448, 448);
        try {
          const pngUrl = canvas.toDataURL('image/png');
          const downloadLink = document.createElement('a');
          downloadLink.href = pngUrl;
          downloadLink.download = `QR_${formData.lastName || 'Student'}_${formData.firstName || ''}.png`;
          document.body.appendChild(downloadLink);
          downloadLink.click();
          document.body.removeChild(downloadLink);
        } catch (err) {
          console.error("Failed to export as PNG:", err);
        }
      }
      URL.revokeObjectURL(svgUrl);
    };
    image.src = svgUrl;
  };

  // Download single student ID card as Word Document
  const handleExportSingleStudentToWord = () => {
    if (!editingStudent) return;
    const studentNameStr = `${formData.lastName || 'LASTNAME'}, ${formData.firstName || 'FIRSTNAME'} ${formData.middleName ? formData.middleName[0] + '.' : ''}`;
    
    let cardContent = '';
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(editingStudent.id)}`;
    const avatarUrl = formData.avatar || '';
    
    if (cardLayout === 'portrait') {
      cardContent = `
        <div style="width: 2.0in; height: 3.5in; border: 2px solid #000000; border-radius: 8px; padding: 10px; margin: 0 auto; background-color: #ffffff; text-align: center; position: relative;">
          <div style="height: 6px; background-color: #4f46e5; margin: -10px -10px 6px -10px;"></div>
          <h5 style="font-size: 7pt; font-weight: bold; text-transform: uppercase; color: #4338ca; margin: 0; font-family: sans-serif; letter-spacing: 0.05em; line-height: 1.1;">DEPARTMENT OF EDUCATION</h5>
          <h4 style="font-size: 8pt; font-weight: 900; text-transform: uppercase; color: #0f172a; margin: 3px 0; font-family: sans-serif; line-height: 1.1;">${schoolName}</h4>
          <p style="font-size: 7pt; font-weight: bold; color: #64748b; margin: 0 0 6px 0; font-family: monospace;">SCHOOL ID: ${schoolIdVal}</p>
          
          <div style="width: 0.8in; height: 0.8in; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; overflow: hidden; background-color: #f8fafc; margin-bottom: 4px;">
            ${avatarUrl ? `<img src="${avatarUrl}" width="76" height="76" style="object-fit: cover;" />` : `<div style="font-size: 7pt; font-weight: bold; color: #94a3b8; line-height: 76px; text-transform: uppercase;">PHOTO</div>`}
          </div>
          
          <div style="margin: 4px 0;">
            <h4 style="font-size: 9pt; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; font-family: sans-serif; line-height: 1.1;">${studentNameStr}</h4>
            <p style="font-size: 7pt; font-family: monospace; color: #64748b; margin: 1px 0;">ID: ${editingStudent.id}</p>
            <p style="font-size: 8pt; font-weight: bold; color: #4f46e5; margin: 1px 0; font-family: sans-serif;">LRN: ${formData.lrn || 'N/A'}</p>
          </div>
          
          <div style="margin-top: 6px; display: inline-block; background-color: #ffffff; padding: 4px; border: 1px solid #cbd5e1; border-radius: 6px;">
            <img src="${qrUrl}" width="110" height="110" alt="QR Code" />
          </div>
        </div>
      `;
    } else {
      cardContent = `
        <div style="width: 3.3in; height: 3.3in; border: 2px solid #cbd5e1; border-radius: 16px; padding: 15px; margin: 0 auto; background-color: #ffffff; text-align: center; position: relative;">
          <div style="height: 8px; background-color: #4f46e5; margin: -15px -15px 10px -15px;"></div>
          <h5 style="font-size: 8pt; font-weight: bold; text-transform: uppercase; color: #4338ca; margin: 0; font-family: sans-serif;">DEPARTMENT OF EDUCATION</h5>
          <p style="font-size: 7pt; font-weight: bold; color: #64748b; margin: 2px 0 6px 0; font-family: sans-serif;">OFFICIAL ATTENDANCE PASS</p>
          
          <table style="width: 100%; border: none; border-collapse: collapse; margin-top: 10px; margin-bottom: 10px;">
            <tr>
              <td style="vertical-align: top; width: 55%; text-align: left; padding-right: 10px;">
                <h4 style="font-size: 10pt; font-weight: 950; color: #0f172a; margin: 0 0 4px 0; text-transform: uppercase; font-family: sans-serif; line-height: 1.2;">${studentNameStr}</h4>
                <p style="font-size: 8pt; font-weight: bold; color: #4f46e5; margin: 2px 0; font-family: sans-serif;">LRN: ${formData.lrn || 'N/A'}</p>
                <p style="font-size: 7pt; color: #64748b; margin: 1px 0; font-family: sans-serif;">ID: ${editingStudent.id}</p>
                <p style="font-size: 7pt; color: #64748b; margin: 1px 0; font-family: sans-serif;">Class: ${selectedClassroom?.name || 'N/A'}</p>
              </td>
              <td style="vertical-align: middle; width: 45%; text-align: right;">
                <div style="width: 80px; height: 80px; border: 1px solid #e2e8f0; border-radius: 8px; display: inline-block; overflow: hidden; background-color: #f8fafc;">
                  ${avatarUrl ? `<img src="${avatarUrl}" width="80" height="80" style="object-fit: cover;" />` : `<div style="font-size: 7pt; font-weight: bold; color: #94a3b8; line-height: 80px; text-align: center; text-transform: uppercase;">PHOTO</div>`}
                </div>
              </td>
            </tr>
          </table>
          
          <div style="margin-top: 5px; display: inline-block; background-color: #ffffff; padding: 4px; border: 1px solid #cbd5e1; border-radius: 6px;">
            <img src="${qrUrl}" width="96" height="96" alt="QR Code" />
          </div>
        </div>
      `;
    }

    const htmlString = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' 
            xmlns:w='urn:schemas-microsoft-com:office:word' 
            xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <title>Student ID Card - ${formData.lastName}</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
      </head>
      <body style="font-family: Arial, sans-serif; display: flex; align-items: center; justify-content: center; padding: 40px; background-color: #ffffff;">
        ${cardContent}
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff' + htmlString], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ID_Card_${formData.lastName || 'Student'}_${formData.firstName || ''}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Save student updates
  const handleSaveStudent = () => {
    if (!selectedClassroom || !editingStudent) return;

    // Construct the updated student name from split fields if modified
    let compiledName = editingStudent.name;
    if (formData.lastName && formData.firstName) {
      const ext = formData.extensionName ? ` ${formData.extensionName}` : '';
      const mid = formData.middleName ? ` ${formData.middleName}` : '';
      compiledName = `${formData.lastName}, ${formData.firstName}${mid}${ext}`;
    }

    const updatedStudents = selectedClassroom.students.map(s => {
      if (s.id === editingStudent.id) {
        return {
          ...s,
          ...formData,
          name: compiledName,
          gender: formData.gender as 'Male' | 'Female'
        };
      }
      return s;
    });

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          students: updatedStudents
        };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    // Refresh selected classroom
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
    setIsEditModalOpen(false);
    setEditingStudent(null);
  };

  const handleToggleStudentEnrollment = (studentId: string) => {
    if (!selectedClassroom) return;
    const updatedStudents = selectedClassroom.students.map(s => {
      if (s.id === studentId) {
        const cur = s.isEnrolled !== false;
        return { ...s, isEnrolled: !cur };
      }
      return s;
    });
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
  };

  const handleBulkSetEnrollment = (status: boolean) => {
    if (!selectedClassroom || selectedStudentIds.length === 0) return;
    const updatedStudents = selectedClassroom.students.map(s => {
      if (selectedStudentIds.includes(s.id)) {
        return { ...s, isEnrolled: status };
      }
      return s;
    });
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
    setSelectedStudentIds([]);
  };

  // Run Bulk Splitter on all students in the classroom
  const runBulkSplitter = () => {
    if (!selectedClassroom) return;
    
    const updatedStudents = selectedClassroom.students.map(s => {
      // Only split if lastName and firstName are currently empty
      if (!s.lastName && !s.firstName) {
        const parsed = parseSplitStudentName(s.name);
        return {
          ...s,
          lastName: parsed.lastName,
          firstName: parsed.firstName,
          middleName: parsed.middleName,
          extensionName: parsed.extensionName
        };
      }
      return s;
    });

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          students: updatedStudents
        };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);
    setIsBulkSplitterOpen(false);
  };

  // Execute student transfer/relocation between classrooms
  const handleExecuteTransfer = () => {
    if (!selectedClassroom || !transferTargetClassId) return;
    if (selectedStudentIds.length === 0) return;

    const targetClassroom = classrooms.find(c => c.id === transferTargetClassId);
    if (!targetClassroom) return;

    const studentsToTransfer = selectedClassroom.students.filter(s => 
      selectedStudentIds.includes(s.id)
    );

    if (studentsToTransfer.length === 0) return;

    const processedStudents = studentsToTransfer.map(s => {
      const cloned: Student = {
        ...s,
        id: s.id,
      };

      if (!transferIncludeAcademicRecords) {
        cloned.responses = {};
        cloned.writtenScores = {};
        cloned.performanceScores = {};
        cloned.summativeScores = {};
        cloned.attendanceDaily = {};
      }

      return cloned;
    });

    const updatedClassrooms = classrooms.map(c => {
      // 1. If source classroom, remove students
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          students: c.students.filter(s => !selectedStudentIds.includes(s.id))
        };
      }

      // 2. If target classroom, append new students safely
      if (c.id === targetClassroom.id) {
        const targetLrns = new Set(c.students.map(st => st.lrn).filter(Boolean));
        const nonDuplicateNewStudents = processedStudents.filter(st => !st.lrn || !targetLrns.has(st.lrn));

        const targetIds = new Set(c.students.map(st => st.id));
        const finalNewStudents = nonDuplicateNewStudents.map(st => {
          if (targetIds.has(st.id)) {
            return {
              ...st,
              id: `student-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`
            };
          }
          return st;
        });

        return {
          ...c,
          students: [...c.students, ...finalNewStudents]
        };
      }

      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    
    // Refresh active section
    const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
    onSelectClassroom(refreshed);

    setSelectedStudentIds([]);
    setIsTransferModalOpen(false);
    setTransferTargetClassId('');
  };

  // Validation function: checks if fields meet DepEd requirements
  const getValidationWarnings = (student: Student) => {
    const warnings: string[] = [];

    // LRN check
    if (!student.lrn) {
      warnings.push("Missing 12-digit Learner Reference Number (LRN).");
    } else if (!/^\d{12}$/.test(student.lrn.trim())) {
      warnings.push(`LRN "${student.lrn}" is invalid (must be exactly 12 numeric digits).`);
    }

    // Birthdate check
    if (!student.birthdate) {
      warnings.push("Missing birthdate.");
    } else {
      const age = calculateAgeAsOfStartDate(student.birthdate, selectedClassroom?.schoolYear, syStartDate);
      if (age === null) {
        warnings.push("Invalid birthdate formatting (must be MM/DD/YYYY).");
      } else if (age < 3 || age > 25) {
        warnings.push(`Calculated age (${age} yrs) is anomalous for basic education.`);
      }
    }

    // Mother's Maiden Name checks
    if (!student.motherMaidenName) {
      warnings.push("Missing Mother's Full Maiden Name (critical for LIS registration).");
    } else {
      // Often, mother's maiden name erroneously carries the father's surname
      const maidenParts = student.motherMaidenName.trim().split(/\s+/);
      const lastWord = maidenParts[maidenParts.length - 1]?.toLowerCase();
      
      if (student.lastName && lastWord === student.lastName.trim().toLowerCase()) {
        warnings.push("Potential Maiden Name Error: Mother's maiden name appears to use the husband's surname.");
      }
    }

    // Father's Name checks
    if (!student.fatherName && !student.motherMaidenName && !student.guardianName) {
      warnings.push("Registry requires at least one Parent or Legal Guardian.");
    }

    // Address elements
    const missingAddress = [];
    if (!student.houseAddress) missingAddress.push("house address");
    if (!student.barangay) missingAddress.push("barangay");
    if (!student.municipality) missingAddress.push("city/municipality");
    if (!student.province) missingAddress.push("province");

    if (missingAddress.length > 0) {
      warnings.push(`Incomplete Address. Missing: ${missingAddress.join(", ")}.`);
    }

    return warnings;
  };

  // Compute validation summary for the classroom
  const validationSummary = useMemo(() => {
    const summaryList: { student: Student; warnings: string[] }[] = [];
    sf1SortedStudents.forEach(s => {
      const warnings = getValidationWarnings(s);
      if (warnings.length > 0) {
        summaryList.push({ student: s, warnings });
      }
    });
    return summaryList;
  }, [sf1SortedStudents, selectedClassroom]);

  // Filtering based on search and pills
  const filteredStudents = useMemo(() => {
    return sf1SortedStudents.filter(student => {
      // Search text filter
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        student.name.toLowerCase().includes(searchLower) ||
        (student.lrn || '').includes(searchLower) ||
        (student.lastName || '').toLowerCase().includes(searchLower) ||
        (student.firstName || '').toLowerCase().includes(searchLower) ||
        (student.religion || '').toLowerCase().includes(searchLower) ||
        (student.barangay || '').toLowerCase().includes(searchLower);

      if (!matchesSearch) return false;

      // Pill filter
      if (activeFilter === 'male') return (student.gender || 'Male') === 'Male';
      if (activeFilter === 'female') return student.gender === 'Female';
      if (activeFilter === 'enrolled') return student.isEnrolled !== false;
      if (activeFilter === 'unenrolled') return student.isEnrolled === false;
      if (activeFilter === 'cct') return !!student.cctBeneficiary;
      if (activeFilter === 'ti') return student.remarksType === 'transferred_in';
      if (activeFilter === 'to') return student.remarksType === 'transferred_out';
      if (activeFilter === 'dropped') return student.remarksType === 'dropped_out';

      // Special Filter: Validation errors only
      if (validationErrorsOnly) {
        return getValidationWarnings(student).length > 0;
      }

      return true;
    });
  }, [sf1SortedStudents, searchTerm, activeFilter, validationErrorsOnly, selectedClassroom]);

  // Counts for summary metrics card
  const metrics = useMemo(() => {
    const total = sf1SortedStudents.length;
    const males = sf1SortedStudents.filter(s => (s.gender || 'Male') === 'Male').length;
    const females = sf1SortedStudents.filter(s => s.gender === 'Female').length;
    const cct = sf1SortedStudents.filter(s => s.cctBeneficiary).length;
    const ti = sf1SortedStudents.filter(s => s.remarksType === 'transferred_in').length;
    const to = sf1SortedStudents.filter(s => s.remarksType === 'transferred_out').length;
    const dropped = sf1SortedStudents.filter(s => s.remarksType === 'dropped_out').length;
    
    return { total, males, females, cct, ti, to, dropped };
  }, [sf1SortedStudents]);

  // Export to Excel / CSV format (compliant with DepEd structure)
  const handleExportSF1Excel = () => {
    if (!selectedClassroom) return;

    // Headers row
    const rows = [
      ["SCHOOL FORM 1 (SF1) - SCHOOL REGISTER"],
      [`School ID: ${selectedClassroom.schoolId || 'N/A'}`, `School Year: ${selectedClassroom.schoolYear || 'N/A'}`, `Grade Level & Section: Grade ${selectedClassroom.gradeLevel || 'N/A'} - ${selectedClassroom.section || 'N/A'}`],
      ["Track & Strand (for SHS): " + (selectedClassroom.trackStrand || 'N/A')],
      [],
      [
        "LRN", 
        "Last Name", 
        "First Name", 
        "Middle Name", 
        "Extension Name", 
        "Sex", 
        "Birthdate", 
        "Age as of Aug 31", 
        "Mother Tongue", 
        "Ethnic Group", 
        "Religion", 
        "House Address", 
        "Barangay", 
        "City/Municipality", 
        "Province",
        "Father's Name", 
        "Mother's Maiden Surname", 
        "Guardian's Name", 
        "Relationship", 
        "Contact Number", 
        "CCT Beneficiary", 
        "CCT Household ID",
        "Remarks / Status Details"
      ]
    ];

    filteredStudents.forEach(s => {
      const age = calculateAgeAsOfStartDate(s.birthdate, selectedClassroom.schoolYear, syStartDate);
      let remarks = "";
      if (s.remarksType === 'transferred_in') {
        remarks = `Transferred In from ${s.remarksOriginSchool || 'N/A'} on ${s.remarksDate || 'N/A'}`;
      } else if (s.remarksType === 'transferred_out') {
        remarks = `Transferred Out to ${s.remarksDestinationSchool || 'N/A'} on ${s.remarksDate || 'N/A'}`;
      } else if (s.remarksType === 'dropped_out') {
        remarks = `Dropped Out: ${s.remarksLfaReason || 'N/A'}`;
      }

      rows.push([
        s.lrn || '',
        s.lastName || '',
        s.firstName || '',
        s.middleName || '',
        s.extensionName || '',
        (s.gender || 'Male') === 'Male' ? 'M' : 'F',
        s.birthdate || '',
        age !== null ? String(age) : '',
        s.motherTongue || '',
        s.ethnicGroup || '',
        s.religion || '',
        s.houseAddress || '',
        s.barangay || '',
        s.municipality || '',
        s.province || '',
        s.fatherName || '',
        s.motherMaidenName || '',
        s.guardianName || '',
        s.guardianRelationship || '',
        s.contactNumber || '',
        s.cctBeneficiary ? "YES" : "NO",
        s.cctHouseholdId || '',
        remarks
      ]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "School Register SF1");
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const dataBlob = new Blob([excelBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    
    const sanitizedClassName = selectedClassroom.name.replace(/[^a-zA-Z0-9]/g, "_");
    saveAs(dataBlob, `SF1_School_Register_${sanitizedClassName}.xlsx`);
  };

  return (
    <div className="space-y-6">
      
      {rosterBackup && (
        <div className="bg-amber-950/40 border border-amber-800/80 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-amber-500/10 rounded-xl text-amber-400 mt-0.5">
              <AlertTriangle size={18} />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold text-slate-100 block">Class Roster Updated via SF1 Import</span>
              <span className="text-[10px] text-slate-400 block leading-relaxed">
                The student list has been modified. If student profiles or parent details parsed incorrectly, you can undo this action immediately to restore your previous class roster.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-center">
            <button
              onClick={() => setRosterBackup(null)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Dismiss
            </button>
            <button
              onClick={() => {
                onUpdateClassrooms(rosterBackup);
                const prevSelected = rosterBackup.find(c => c.id === selectedClassroom?.id) || null;
                if (prevSelected) {
                  onSelectClassroom(prevSelected);
                }
                setRosterBackup(null);
              }}
              className="px-4 py-1.5 bg-amber-600 hover:bg-amber-500 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>Undo Last Import</span>
            </button>
          </div>
        </div>
      )}
      
      {/* SECTION 1: HEADER & INSTITUTIONAL CONFIGURATION */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600/10 text-indigo-400 p-3 rounded-2xl border border-indigo-500/20">
              <BookOpen size={24} />
            </div>
            <div>
              <h1 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                School Form 1 (SF1) Student Registry
                <span className="text-xs font-black bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-md uppercase">
                  DepEd LIS Verified
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-1 font-semibold">
                Official class register and learner reference module mapping. Maintains standard LIS fields with data-validation warnings.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowImportZone(!showImportZone)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                showImportZone
                  ? 'bg-indigo-600 text-white border-indigo-700 active:scale-[0.98]'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border-slate-700 active:scale-[0.98]'
              }`}
              title="Bulk import student profiles from official SF1 Excel list"
            >
              <UserPlus size={14} className={showImportZone ? 'text-white' : 'text-indigo-400'} />
              <span>Import Student List</span>
            </button>
            <button
              onClick={() => setIsBulkSplitterOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 active:scale-[0.98] text-slate-200 hover:text-white rounded-xl text-xs font-bold transition-all border border-slate-700 cursor-pointer"
              title="Split combined Student Name into Last, First, Middle, and Extension names dynamically"
            >
              <Split size={14} className="text-amber-400" />
              <span>Split Combined Names</span>
            </button>
            <button
              onClick={handleExportSF1Excel}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-950/10 cursor-pointer"
              title="Download official register spreadsheet matching standard DepEd formatting"
            >
              <FileSpreadsheet size={14} />
              <span>Export SF1 Sheet</span>
            </button>
            <button
              onClick={() => setShowPrintPreview(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-950/10 cursor-pointer"
            >
              <Printer size={14} />
              <span>Print SF1 Register</span>
            </button>
          </div>
        </div>

        {/* INSTITUTIONAL META CONTROLS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 bg-slate-950/40 p-4 border border-slate-800 rounded-xl">
          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono flex items-center gap-1">
              <Building size={11} className="text-slate-500" />
              <span>School ID (6-digit)</span>
            </label>
            <input
              type="text"
              placeholder="e.g. 109847"
              maxLength={6}
              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-1.5 text-xs font-bold text-white font-mono"
              value={classMetadata.schoolId}
              onChange={e => setClassMetadata(prev => ({ ...prev, schoolId: e.target.value.replace(/\D/g, '') }))}
            />
            {globalSchoolProfile.schoolId && (
              <p className="text-[9px] font-semibold text-slate-500 font-mono leading-none mt-1">
                {classMetadata.schoolId === globalSchoolProfile.schoolId ? (
                  <span className="text-indigo-400 flex items-center gap-0.5">✨ Matches Active Profile</span>
                ) : (
                  <span className="text-amber-400/80">Custom (Profile is {globalSchoolProfile.schoolId})</span>
                )}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">School Year</label>
            <select
              className="w-full bg-slate-900 border border-slate-800 outline-none rounded-lg px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
              value={classMetadata.schoolYear}
              onChange={e => setClassMetadata(prev => ({ ...prev, schoolYear: e.target.value }))}
            >
              <option value="">No custom year</option>
              {schoolYears.map(sy => (
                <option key={sy} value={sy}>{sy}</option>
              ))}
            </select>
            {activeSYId && (
              <p className="text-[9px] font-semibold text-slate-500 font-mono leading-none mt-1">
                {classMetadata.schoolYear === activeSYId ? (
                  <span className="text-blue-400 flex items-center gap-0.5">✨ Matches Active SY</span>
                ) : (
                  <span className="text-amber-400/80">Custom (Active SY is {activeSYId})</span>
                )}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Grade Level</label>
            <input
              type="text"
              placeholder="e.g. 10"
              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-1.5 text-xs font-bold text-white"
              value={classMetadata.gradeLevel}
              onChange={e => setClassMetadata(prev => ({ ...prev, gradeLevel: e.target.value }))}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Section</label>
            <input
              type="text"
              placeholder="e.g. Acacia"
              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-1.5 text-xs font-bold text-white"
              value={classMetadata.section}
              onChange={e => setClassMetadata(prev => ({ ...prev, section: e.target.value }))}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">SHS Track & Strand</label>
            <input
              type="text"
              placeholder="e.g. TVL - ICT (If SHS)"
              className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-1.5 text-xs font-bold text-white"
              value={classMetadata.trackStrand}
              onChange={e => setClassMetadata(prev => ({ ...prev, trackStrand: e.target.value }))}
            />
          </div>
        </div>

        {/* META CONTROL ACTION */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            {(globalSchoolProfile.schoolId || activeSYId) && (
              <button
                type="button"
                onClick={() => {
                  setClassMetadata(prev => ({
                    ...prev,
                    schoolId: globalSchoolProfile.schoolId || prev.schoolId,
                    schoolYear: activeSYId || prev.schoolYear
                  }));
                }}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
                title="Force overwrite classroom inputs with active global values from School Profile settings"
              >
                <Sparkles size={11} className="text-indigo-400 animate-pulse" />
                <span>Sync with Global Profile</span>
              </button>
            )}
          </div>

          <button
            onClick={handleSaveMetadata}
            className="px-4 py-2 bg-indigo-650 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={13} />
            <span>Apply Metadata Settings</span>
          </button>
        </div>
      </div>

      {/* SECTION 1.5: COLLAPSIBLE IMPORTATION PANEL */}
      <AnimatePresence>
        {showImportZone && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6"
          >
            {!selectedClassroom ? (
              <div className="text-center py-6 space-y-2">
                <Users size={32} className="mx-auto text-indigo-400" />
                <h3 className="text-sm font-black text-white">No Active Class Selected</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">Please create a class or select an existing classroom section from the Gradebook dashboard to import a student roster list.</p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-2.5">
                    <div className="bg-indigo-600/15 text-indigo-400 p-2 rounded-xl">
                      <UserPlus size={18} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white">Roster List Importation</h3>
                      <p className="text-[10px] text-slate-400 font-semibold mt-0.5 font-sans">Bulk enroll or update learners for Section <span className="text-indigo-400 font-extrabold">{selectedClassroom.name}</span> via SF1 spreadsheet.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowImportZone(false)}
                    className="text-slate-400 hover:text-white p-1 hover:bg-slate-800 rounded-lg transition-all cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* TAB CONTENT: SF1 FILE EXCEL */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* File Upload Zone */}
                      <div className="space-y-3">
                        <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Upload School Form 1 Sheet</label>
                        <div 
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={`relative border-2 border-dashed rounded-xl p-8 transition-all flex flex-col items-center justify-center text-center group cursor-pointer ${
                            isDragging 
                              ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02] shadow-lg shadow-indigo-500/5' 
                              : 'border-slate-800 hover:border-indigo-500/50 bg-slate-950/20 hover:bg-slate-950/40'
                          }`}
                        >
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv"
                            onChange={handleSF1FileChange}
                            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                          />
                          <Upload size={28} className="text-slate-500 group-hover:text-indigo-400 transition-colors mb-2 animate-pulse" />
                          <span className="text-xs font-black text-slate-300">
                            {sf1File ? sf1File.name : 'Select or Drag & Drop SF1 Spreadsheet'}
                          </span>
                          <span className="text-[10px] text-slate-500 mt-1 font-semibold">Accepts standard DepEd SF1 .xlsx, .xls, and .csv files</span>
                        </div>

                        {sf1ParseError && (
                          <div className="flex items-start gap-2 p-3 bg-red-950/20 border border-red-900/35 rounded-xl text-red-400 text-xs">
                            <AlertCircle size={14} className="mt-0.5 shrink-0" />
                            <span>{sf1ParseError}</span>
                          </div>
                        )}
                      </div>

                      {/* Settings and Actions */}
                      <div className="space-y-4 bg-slate-950/30 p-4 border border-slate-850 border-slate-800 rounded-xl flex flex-col justify-between">
                        <div className="space-y-3">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Import Method Mode</label>
                          <div className="grid grid-cols-1 gap-2">
                            <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                              sf1ImportAction === 'append'
                                ? 'border-indigo-650 bg-indigo-500/5'
                                : 'border-slate-800 bg-slate-950/30 hover:bg-slate-900/40'
                            }`}>
                              <input
                                type="radio"
                                name="sf1ImportAction"
                                checked={sf1ImportAction === 'append'}
                                onChange={() => setSf1ImportAction('append')}
                                className="mt-0.5 accent-indigo-500 cursor-pointer"
                              />
                              <div>
                                <span className="text-xs font-bold text-slate-200 block">Merge & Update Profiles (Recommended)</span>
                                <span className="text-[10px] text-slate-500 block mt-0.5 leading-normal">
                                  Enrolls new students and merges background profiles (LRN, address, parents, religion) into existing records.
                                </span>
                              </div>
                            </label>

                            <label className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                              sf1ImportAction === 'replace'
                                ? 'border-rose-600 bg-rose-500/5'
                                : 'border-slate-800 bg-slate-950/30 hover:bg-slate-900/40'
                            }`}>
                              <input
                                type="radio"
                                name="sf1ImportAction"
                                checked={sf1ImportAction === 'replace'}
                                onChange={() => setSf1ImportAction('replace')}
                                className="mt-0.5 accent-rose-500 cursor-pointer"
                              />
                              <div>
                                <span className="text-xs font-bold text-slate-200 block">Overwrite / Replace Class Roster</span>
                                <span className="text-[10px] text-slate-500 block mt-0.5 leading-normal">
                                  Replaces the entire student list with the imported SF1 records. Warning: This clears all existing student registry data!
                                </span>
                              </div>
                            </label>
                          </div>
                        </div>

                        <div className="flex gap-2 justify-end pt-3 border-t border-slate-800/80">
                          <button
                            type="button"
                            onClick={() => { setSf1File(null); setSf1ParsedStudents(null); setSf1ParseError(null); }}
                            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            disabled={!sf1ParsedStudents}
                            onClick={handleConfirmSF1Import}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                              sf1ParsedStudents
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md'
                                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Check size={14} />
                            <span>Apply SF1 Import ({sf1ParsedStudents?.length || 0} parsed)</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Previews of parsed SF1 students */}
                    {sf1ParsedStudents && sf1ParsedStudents.length > 0 && (
                      <div className="space-y-2 border-t border-slate-800/80 pt-4">
                        <span className="text-[10px] uppercase font-bold text-slate-400 font-mono block">Preview parsed roster list (showing first 5)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                          {sf1ParsedStudents.slice(0, 5).map((s, idx) => (
                            <div key={idx} className="bg-slate-950/50 border border-slate-800 p-3 rounded-xl flex flex-col gap-1 text-xs">
                              <span className="font-extrabold text-white truncate">{s.name}</span>
                              <span className="text-[10px] text-indigo-400 font-mono truncate">LRN: {s.lrn || 'N/A'}</span>
                              <span className="text-[10px] text-slate-500 font-bold">{s.gender || 'Male'} • {s.birthdate || 'No B-date'}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* SECTION 2: METRICS SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-extrabold text-slate-400 font-mono">Total Official Learners</span>
            <span className="block text-2xl font-black text-white">{metrics.total}</span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-xl border border-slate-700/50">
            <Users size={18} className="text-indigo-400" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-extrabold text-slate-400 font-mono">Enrolled Males / Females</span>
            <span className="block text-xl font-black text-white">
              <span className="text-sky-400">{metrics.males} M</span>
              <span className="text-slate-500 mx-1.5">•</span>
              <span className="text-rose-400">{metrics.females} F</span>
            </span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-xl border border-slate-700/50 flex gap-0.5">
            <span className="text-xs font-black text-sky-400 font-mono">M</span>
            <span className="text-xs font-black text-rose-400 font-mono">F</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-extrabold text-slate-400 font-mono">4Ps Beneficiaries</span>
            <span className="block text-2xl font-black text-amber-500">{metrics.cct}</span>
          </div>
          <div className="bg-amber-950/20 p-2 rounded-xl border border-amber-900/30">
            <HeartHandshake size={18} className="text-amber-500" />
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between shadow-lg">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-extrabold text-slate-400 font-mono">LIS Status Transfers / LFAs</span>
            <span className="block text-sm font-black text-slate-300">
              <span className="text-emerald-400 font-mono">+{metrics.ti} T/I</span>
              <span className="text-slate-500 mx-1">•</span>
              <span className="text-rose-400 font-mono">-{metrics.to} T/O</span>
              <span className="text-slate-500 mx-1">•</span>
              <span className="text-amber-400 font-mono">{metrics.dropped} B/O</span>
            </span>
          </div>
          <div className="bg-slate-800/60 p-2 rounded-xl border border-slate-700/50">
            <AlertOctagon size={18} className="text-amber-500" />
          </div>
        </div>
      </div>

      {/* SECTION 3: COMPLIANCE CHECKER BANNER */}
      {validationSummary.length > 0 && (
        <div className="bg-rose-950/20 border border-rose-900/50 rounded-2xl p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-lg">
          <div className="flex items-start gap-3">
            <div className="bg-rose-500/10 text-rose-400 p-2 rounded-xl border border-rose-500/20 mt-0.5 md:mt-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-white">
                DepEd Learner Information System (LIS) Verification Warnings
              </h4>
              <p className="text-xs text-rose-350 text-rose-400 font-medium mt-0.5 leading-relaxed">
                Found <strong>{validationSummary.length} student records</strong> with missing or anomalous fields (e.g. invalid 12-digit LRNs, mother's maiden name issues, incomplete address metrics).
              </p>
            </div>
          </div>

          <button
            onClick={() => setValidationErrorsOnly(!validationErrorsOnly)}
            className={`px-4 py-2 rounded-xl text-xs font-bold tracking-tight transition-all border shrink-0 ${
              validationErrorsOnly 
                ? 'bg-rose-600 text-white border-rose-700' 
                : 'bg-slate-850 hover:bg-slate-800 text-slate-200 border-slate-700 hover:text-white'
            }`}
          >
            {validationErrorsOnly ? 'Show Full Register' : 'Filter Validation Issues'}
          </button>
        </div>
      )}

      {/* SECTION 4: CONTROLS & FILTER BAR */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-slate-900/40 p-3.5 border border-slate-800 rounded-2xl">
        <div className="relative w-full md:w-80">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-500" />
          <input
            type="text"
            placeholder="Search by Name, LRN, Barangay, Religion..."
            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-xl pl-9 pr-4 py-2 text-xs font-bold text-white placeholder-slate-500"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-2 p-1 text-slate-500 hover:text-white rounded-lg"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
          {[
            { id: 'all', label: 'All Students' },
            { id: 'enrolled', label: 'Enrolled' },
            { id: 'unenrolled', label: 'Unenrolled' },
            { id: 'male', label: 'Males (M)' },
            { id: 'female', label: 'Females (F)' },
            { id: 'cct', label: '4Ps (CCT)' },
            { id: 'ti', label: 'T/I (Transferred In)' },
            { id: 'to', label: 'T/O (Transferred Out)' },
            { id: 'dropped', label: 'Dropped / Absent' }
          ].map(p => (
            <button
              key={p.id}
              onClick={() => {
                setActiveFilter(p.id as any);
                setValidationErrorsOnly(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-[10px] uppercase tracking-wider font-extrabold transition-all border ${
                activeFilter === p.id && !validationErrorsOnly
                  ? 'bg-indigo-600 text-white border-indigo-700'
                  : 'bg-slate-950 hover:bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* BULK SELECTION ACTIONS BAR */}
      <AnimatePresence>
        {selectedStudentIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-indigo-950/45 border border-indigo-850 border-indigo-800 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl"
          >
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600/15 text-indigo-400 p-2 rounded-xl">
                <Users size={16} />
              </div>
              <div>
                <span className="text-xs font-extrabold text-white block">
                  {selectedStudentIds.length} Learner{selectedStudentIds.length > 1 ? 's' : ''} Selected
                </span>
                <span className="text-[10px] text-indigo-300 font-semibold block mt-0.5">
                  Select bulk actions to execute across all marked student records.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setTransferTargetClassId('');
                  setIsTransferModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-[0.98] cursor-pointer"
                title="Transfer selected learners to another classroom"
              >
                <ArrowLeftRight size={13} />
                <span>Relocate / Transfer</span>
              </button>
              <button
                onClick={() => handleBulkSetEnrollment(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-[0.98] cursor-pointer"
                title="Mark selected students as Enrolled"
              >
                <Check size={13} />
                <span>Mark Enrolled</span>
              </button>
              <button
                onClick={() => handleBulkSetEnrollment(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all active:scale-[0.98] cursor-pointer border border-slate-700"
                title="Mark selected students as Unenrolled"
              >
                <X size={13} />
                <span>Mark Unenrolled</span>
              </button>
              <button
                onClick={() => {
                  setBulkDeleteActive(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-rose-950/40 text-slate-300 hover:text-rose-400 border border-slate-700 hover:border-rose-900/30 rounded-xl text-xs font-bold transition-all active:scale-[0.98] cursor-pointer"
                title="Remove selected students from active class registry"
              >
                <Trash2 size={13} />
                <span>Remove From Section</span>
              </button>
              <button
                onClick={() => setSelectedStudentIds([])}
                className="px-3 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-700"
              >
                Clear Selection
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* SECTION 5: MASTER SF1 REGISTER LIST TABLE */}
      <div className="bg-slate-900 border border-slate-700 rounded-lg overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-separate border-spacing-0 table-auto text-xs">
            <thead>
              <tr className="bg-slate-200 text-[10px] font-bold text-slate-600 uppercase tracking-wider font-mono">
                <th className="sticky top-0 left-0 z-40 bg-slate-200 py-3 px-3 text-center w-12 border-r border-b border-slate-300">
                  <input
                    type="checkbox"
                    checked={filteredStudents.length > 0 && selectedStudentIds.length === filteredStudents.length}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStudentIds(filteredStudents.map(s => s.id));
                      } else {
                        setSelectedStudentIds([]);
                      }
                    }}
                    className="accent-indigo-500 rounded cursor-pointer w-3 h-3"
                  />
                </th>
                <th className="sticky top-0 left-[48px] z-40 bg-slate-200 py-3 px-3 text-center w-16 border-r border-b border-slate-300">No.</th>
                <th className="sticky top-0 left-[112px] z-40 bg-slate-200 py-3 px-3 w-32 border-r border-b border-slate-300">LRN</th>
                <th className="sticky top-0 left-[240px] z-40 bg-slate-200 py-3 px-3 w-72 border-r border-b border-slate-300">Full Name (Last, First, Middle)</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 text-center w-24 border-r border-b border-slate-300">Action</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 text-center w-28 border-r border-b border-slate-300">Class Enrollment</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 text-center border-r border-b border-slate-300">Sex</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 text-center border-r border-b border-slate-300">Birthdate</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 text-center border-r border-b border-slate-300">Age</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 border-r border-b border-slate-300">Religion & Culture</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 border-r border-b border-slate-300">House Address</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 border-r border-b border-slate-300">Parents / Guardian</th>
                <th className="sticky top-0 z-20 bg-slate-200 py-3 px-3 border-b border-slate-300">Remarks / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredStudents.length > 0 ? (
                // Track numbers for males and females separately as standard SF1 registers
                (() => {
                  let maleIndex = 1;
                  let femaleIndex = 1;
                  
                  return filteredStudents.map((student) => {
                    const isMale = (student.gender || 'Male') === 'Male';
                    const listIndex = isMale ? maleIndex++ : femaleIndex++;
                    const age = calculateAgeAsOfStartDate(student.birthdate, selectedClassroom?.schoolYear, syStartDate);
                    const warnings = getValidationWarnings(student);
 
                    return (
                      <tr 
                        key={student.id} 
                        className={`group hover:bg-slate-800 transition-colors text-xs font-semibold ${
                          selectedStudentIds.includes(student.id) ? 'bg-indigo-950/40 text-indigo-100 font-bold' : ''
                        } ${
                          warnings.length > 0 ? 'bg-rose-950/10' : ''
                        }`}
                      >
                        <td className={`sticky left-0 z-10 py-3 px-4 text-center border-r border-slate-800 transition-colors ${
                          selectedStudentIds.includes(student.id) ? 'bg-indigo-950' : 'bg-slate-900 group-hover:bg-slate-800'
                        }`}>
                          <input
                            type="checkbox"
                            checked={selectedStudentIds.includes(student.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedStudentIds(prev => [...prev, student.id]);
                              } else {
                                setSelectedStudentIds(prev => prev.filter(id => id !== student.id));
                              }
                            }}
                            className="accent-indigo-500 rounded cursor-pointer w-4 h-4"
                          />
                        </td>
                        <td className={`sticky left-[48px] z-10 py-3 px-4 text-center font-mono font-bold border-r border-slate-800 transition-colors ${
                          selectedStudentIds.includes(student.id) ? 'bg-indigo-950' : 'bg-slate-900 group-hover:bg-slate-800 text-slate-400'
                        }`}>
                          {isMale ? `M-${listIndex}` : `F-${listIndex}`}
                        </td>
                        <td className={`sticky left-[112px] z-10 py-3 px-4 font-mono font-bold border-r border-slate-800 transition-colors ${
                          selectedStudentIds.includes(student.id) ? 'bg-indigo-950 text-white' : 'bg-slate-900 group-hover:bg-slate-800 text-white'
                        }`}>
                          {student.lrn ? (
                            <span className="tracking-tight">{student.lrn}</span>
                          ) : (
                            <span className="text-rose-500 font-extrabold italic">Missing</span>
                          )}
                        </td>
                        <td className={`sticky left-[240px] z-10 py-3 px-4 border-r border-slate-800 transition-colors ${
                          selectedStudentIds.includes(student.id) ? 'bg-indigo-950' : 'bg-slate-900 group-hover:bg-slate-800'
                        }`}>
                          <div className="space-y-0.5">
                            <span className="text-slate-100 font-black tracking-tight text-sm">
                              {student.lastName ? (
                                `${student.lastName}, ${student.firstName} ${student.middleName || ''} ${student.extensionName || ''}`
                              ) : (
                                student.name
                              )}
                            </span>
                            {warnings.length > 0 && (
                              <div className="flex items-center gap-1 text-[10px] font-bold text-rose-400">
                                <AlertCircle size={10} />
                                <span className="truncate max-w-[180px]">{warnings[0]}</span>
                                {warnings.length > 1 && (
                                  <span className="bg-rose-500/10 text-rose-400 text-[8px] font-black px-1.5 py-0.2 rounded">
                                    +{warnings.length - 1} More
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center border-r border-slate-800">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(student)}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-all text-slate-300 border border-slate-750 cursor-pointer"
                              title="Edit LIS Information"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedStudentIds([student.id]);
                                setTransferTargetClassId('');
                                setIsTransferModalOpen(true);
                              }}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-all text-indigo-400 border border-slate-750 cursor-pointer"
                              title="Transfer or Move Student"
                            >
                              <ArrowLeftRight size={12} />
                            </button>
                            <button
                              onClick={() => {
                                setStudentToDelete(student);
                              }}
                              className="p-1.5 bg-slate-800 hover:bg-rose-600 hover:text-white hover:border-rose-500 rounded-lg transition-all text-rose-400 border border-slate-750 cursor-pointer"
                              title="Remove Student"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-center border-r border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleStudentEnrollment(student.id)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer border ${
                              student.isEnrolled !== false
                                ? 'bg-emerald-950/50 text-emerald-400 border-emerald-900/50 hover:bg-emerald-900/50'
                                : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                            }`}
                            title="Click to toggle enrollment in this class"
                          >
                            {student.isEnrolled !== false ? 'Enrolled' : 'Unenrolled'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-center border-r border-slate-800">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                            isMale ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          }`}>
                            {isMale ? 'M' : 'F'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-bold text-slate-350 border-r border-slate-800">
                          {student.birthdate || <span className="text-slate-600">-</span>}
                        </td>
                        <td className="py-3 px-4 text-center font-mono font-black text-white border-r border-slate-800">
                          {age !== null ? age : <span className="text-slate-600">-</span>}
                        </td>
                        <td className="py-3 px-4 text-slate-300 border-r border-slate-800">
                          <div className="space-y-0.5">
                            <p className="text-[11px]"><span className="text-slate-500 text-[9px] uppercase font-mono mr-1">Tongue:</span>{student.motherTongue || <span className="text-slate-600">N/A</span>}</p>
                            <p className="text-[11px]"><span className="text-slate-500 text-[9px] uppercase font-mono mr-1">Religion:</span>{student.religion || <span className="text-slate-600">N/A</span>}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-slate-300 max-w-[180px] truncate border-r border-slate-800" title={`${student.houseAddress || ''} ${student.barangay || ''} ${student.municipality || ''} ${student.province || ''}`}>
                          {student.houseAddress ? (
                            <div className="space-y-0.5 text-[11px]">
                              <p className="truncate font-bold text-slate-200">{student.houseAddress}</p>
                              <p className="text-[10px] text-slate-400 truncate">{student.barangay}, {student.municipality}</p>
                            </div>
                          ) : (
                            <span className="text-slate-600 italic">No Address Info</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-slate-300 border-r border-slate-800">
                          <div className="space-y-0.5 text-[11px]">
                            {student.motherMaidenName ? (
                              <p className="truncate"><span className="text-slate-500 text-[9px] uppercase font-mono mr-1">Mother:</span>{student.motherMaidenName}</p>
                            ) : student.fatherName ? (
                              <p className="truncate"><span className="text-slate-500 text-[9px] uppercase font-mono mr-1">Father:</span>{student.fatherName}</p>
                            ) : student.guardianName ? (
                              <p className="truncate"><span className="text-slate-500 text-[9px] uppercase font-mono mr-1">Guard:</span>{student.guardianName}</p>
                            ) : (
                              <span className="text-rose-500 italic">No Contact Details</span>
                            )}
                            {student.contactNumber && (
                              <p className="text-[10px] text-slate-400 font-mono">{student.contactNumber}</p>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {student.remarksType && student.remarksType !== 'none' ? (
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase ${
                              student.remarksType === 'transferred_in' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                              student.remarksType === 'transferred_out' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                              'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}>
                              {student.remarksType === 'transferred_in' ? 'T/I (In)' :
                               student.remarksType === 'transferred_out' ? 'T/O (Out)' :
                               'Dropped'}
                            </span>
                          ) : student.cctBeneficiary ? (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-500/10 text-amber-400 border border-amber-500/20">
                              4Ps Beneficiary
                            </span>
                          ) : (
                            <span className="text-slate-500 font-mono">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  });
                })()
              ) : (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-500 font-medium font-sans">
                    No student records found matching active filter metrics.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL A: BULK SPLITTER CONFIRMATION */}
      <AnimatePresence>
        {isBulkSplitterOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6"
            >
              <div className="flex items-center gap-3 text-amber-400">
                <div className="bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/20">
                  <Split size={20} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white leading-tight">Run Bulk Name Splitter</h3>
                  <p className="text-xs text-slate-400 mt-1 font-semibold">Pre-fill LIS name registers instantly</p>
                </div>
              </div>

              <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                <p>
                  This parsing utility reads each learner's full name (e.g. <strong>"Dela Cruz, Juan Pedro Jr."</strong> or <strong>"Juan Dela Cruz"</strong>) and splits it into dedicated DepEd fields:
                </p>
                <ul className="list-disc pl-5 space-y-1 text-slate-400 font-medium">
                  <li><strong>Last Name:</strong> Dela Cruz</li>
                  <li><strong>First Name:</strong> Juan Pedro</li>
                  <li><strong>Extension Name:</strong> Jr. (Auto-extracted)</li>
                  <li><strong>Middle Name:</strong> Parsed if provided</li>
                </ul>
                <p className="text-[11px] text-amber-500 font-bold bg-amber-500/5 p-2 rounded-lg border border-amber-500/15">
                  Note: This will ONLY fill in blank split name fields. Any existing manually entered names will remain intact.
                </p>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setIsBulkSplitterOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={runBulkSplitter}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Run Parser Splitting
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL B: STUDENT INDIVIDUAL LIS DATA ENTRY FORM */}
      <AnimatePresence>
        {isEditModalOpen && editingStudent && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-5xl h-[85vh] rounded-2xl p-6 shadow-2xl flex flex-col justify-between text-white overflow-hidden"
            >
              <div className="space-y-4 flex-1 flex flex-col min-h-0">
                {/* Form Header */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-3">
                    <div className="bg-indigo-600/15 text-indigo-400 p-2.5 rounded-xl border border-indigo-500/20">
                      <User size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white leading-tight">Edit Learner Registry SF1</h3>
                      <p className="text-xs text-slate-400 mt-1 font-semibold">Student ID: {editingStudent.id}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setIsEditModalOpen(false)}
                    className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* TAB NAVIGATION BAR */}
                <div className="flex flex-wrap gap-1 bg-slate-950 p-1.5 rounded-xl border border-slate-850 border-slate-800/60 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('personal')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'personal'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <User size={14} />
                    <span>1. Personal Info</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('cultural')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'cultural'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <Sparkles size={14} />
                    <span>2. Cultural Background</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('address')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'address'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <Building size={14} />
                    <span>3. House Address</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('parents')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'parents'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <HeartHandshake size={14} />
                    <span>4. Parents & Guardians</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('remarks')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'remarks'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <AlertOctagon size={14} />
                    <span>5. Indicators & Remarks</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveFormTab('qrcode')}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeFormTab === 'qrcode'
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                    }`}
                  >
                    <QrCode size={14} />
                    <span>6. Attendance QR Code</span>
                  </button>
                </div>

                {/* FORM CONTENT */}
                <div className="flex-1 overflow-y-auto pr-1 space-y-6">
                  
                  {/* TAB 1: PERSONAL INFO */}
                  {activeFormTab === 'personal' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <User size={13} />
                        <span>1. Learner Personal Information</span>
                      </h4>

                      <div className="flex flex-col md:flex-row gap-6 items-start">
                        {/* Photo Capture/Upload (2x2 inches is 192px by 192px -> w-48 h-48) */}
                        <div className="flex-shrink-0 flex flex-col items-center">
                          <div className="w-full text-left">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono block mb-1">
                              Capture Photo (2" x 2")
                            </label>
                          </div>
                          <div 
                            className="w-48 h-48 bg-slate-950 border-2 border-dashed border-slate-800 rounded-xl flex items-center justify-center overflow-hidden relative group transition-all hover:border-indigo-500/50"
                          >
                            {formData.avatar ? (
                              <img src={formData.avatar} alt="Student" className="w-full h-full object-cover" />
                            ) : (
                              <div className="flex flex-col items-center gap-2 text-slate-500 p-4">
                                <Camera size={26} className="text-slate-600" />
                                <span className="text-[10px] uppercase font-bold text-center leading-tight">No Photo<br/>(2x2 Inches)</span>
                              </div>
                            )}
                          </div>
                          <div className="mt-2.5 flex items-center justify-center gap-2 w-full">
                            <button
                              type="button"
                              onClick={() => startCamera()}
                              className="flex-1 flex justify-center py-2 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-all text-slate-400 border border-slate-750 cursor-pointer text-xs font-bold gap-1 items-center"
                              title="Take Photo with Webcam"
                            >
                              <Camera size={14} />
                              <span>Camera</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => photoInputRef.current?.click()}
                              className="flex-1 flex justify-center py-2 bg-slate-800 hover:bg-slate-700 hover:text-white rounded-lg transition-all text-slate-400 border border-slate-750 cursor-pointer text-xs font-bold gap-1 items-center"
                              title="Upload Photo File"
                            >
                              <Upload size={14} />
                              <span>Upload</span>
                            </button>
                          </div>
                          <input 
                            type="file" 
                            accept="image/*" 
                            ref={photoInputRef}
                            className="hidden"
                            onChange={handlePhotoUpload}
                          />
                        </div>

                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">
                              Learner Reference Number (LRN)
                            </label>
                            <input
                              type="text"
                              placeholder="12-digit DepEd LRN"
                              maxLength={12}
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                              value={formData.lrn || ''}
                              onChange={e => setFormData(prev => ({ ...prev, lrn: e.target.value.replace(/\D/g, '') }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Sex (Gender)</label>
                            <select
                              className="w-full bg-slate-950 border border-slate-800 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white cursor-pointer"
                              value={formData.gender || 'Male'}
                              onChange={e => setFormData(prev => ({ ...prev, gender: e.target.value as any }))}
                            >
                              <option value="Male">Male (M)</option>
                              <option value="Female">Female (F)</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Last Name</label>
                            <input
                              type="text"
                              placeholder="e.g. Dela Cruz"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                              value={formData.lastName || ''}
                              onChange={e => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">First Name</label>
                            <input
                              type="text"
                              placeholder="e.g. Juan Pedro"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                              value={formData.firstName || ''}
                              onChange={e => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Middle Name</label>
                            <input
                              type="text"
                              placeholder="Write N/A or blank if none"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                              value={formData.middleName || ''}
                              onChange={e => setFormData(prev => ({ ...prev, middleName: e.target.value }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Extension</label>
                            <input
                              type="text"
                              placeholder="e.g. Jr., III"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                              value={formData.extensionName || ''}
                              onChange={e => setFormData(prev => ({ ...prev, extensionName: e.target.value }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono flex items-center gap-1">
                              <Calendar size={11} className="text-slate-500" />
                              <span>Birthdate (MM/DD/YYYY)</span>
                            </label>
                            <input
                              type="text"
                              placeholder="e.g. 08/24/2012"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                              value={formData.birthdate || ''}
                              onChange={e => setFormData(prev => ({ ...prev, birthdate: e.target.value }))}
                            />
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] uppercase font-bold text-slate-500 font-mono block">Calculated Age</span>
                            <div className="bg-slate-950 border border-slate-850 p-2 text-sm font-black text-white rounded-lg h-9 flex items-center px-3 font-mono">
                              {calculateAgeAsOfStartDate(formData.birthdate, selectedClassroom?.schoolYear, syStartDate) ?? 'No Birthdate Given'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: CULTURAL BACKGROUND */}
                  {activeFormTab === 'cultural' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <Sparkles size={13} />
                        <span>2. Cultural & Socio-Economic Background</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Mother Tongue</label>
                          <input
                            type="text"
                            placeholder="e.g. Tagalog, Ilokano"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.motherTongue || ''}
                            onChange={e => setFormData(prev => ({ ...prev, motherTongue: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Ethnic Group</label>
                          <input
                            type="text"
                            placeholder="Indigenous community if IP"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.ethnicGroup || ''}
                            onChange={e => setFormData(prev => ({ ...prev, ethnicGroup: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Religion</label>
                          <input
                            type="text"
                            placeholder="e.g. Roman Catholic"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.religion || ''}
                            onChange={e => setFormData(prev => ({ ...prev, religion: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: HOUSE ADDRESS */}
                  {activeFormTab === 'address' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <Building size={13} />
                        <span>3. Complete House Address</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">House # / Street / Sitio / Purok</label>
                          <input
                            type="text"
                            placeholder="e.g. Purok 5"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.houseAddress || ''}
                            onChange={e => setFormData(prev => ({ ...prev, houseAddress: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Barangay</label>
                          <input
                            type="text"
                            placeholder="e.g. San Jose"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.barangay || ''}
                            onChange={e => setFormData(prev => ({ ...prev, barangay: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">City / Municipality</label>
                          <input
                            type="text"
                            placeholder="e.g. Baguio City"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.municipality || ''}
                            onChange={e => setFormData(prev => ({ ...prev, municipality: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Province</label>
                          <input
                            type="text"
                            placeholder="e.g. Benguet"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.province || ''}
                            onChange={e => setFormData(prev => ({ ...prev, province: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 4: PARENTS & GUARDIANS */}
                  {activeFormTab === 'parents' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <HeartHandshake size={13} />
                        <span>4. Parents & Guardians Information</span>
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Father's Full Name</label>
                          <input
                            type="text"
                            placeholder="Last, First, Middle"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.fatherName || ''}
                            onChange={e => setFormData(prev => ({ ...prev, fatherName: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono flex items-center gap-1">
                            <span>Mother's Full Maiden Name</span>
                            <span className="text-red-400" title="DO NOT use husband's surname">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Last (Maiden), First, Middle"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.motherMaidenName || ''}
                            onChange={e => setFormData(prev => ({ ...prev, motherMaidenName: e.target.value }))}
                          />
                          <p className="text-[9px] text-slate-400 leading-none mt-1 italic">
                            * Must be her birth surname, NOT the husband's.
                          </p>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Guardian's Full Name</label>
                          <input
                            type="text"
                            placeholder="Only if not living with parents"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.guardianName || ''}
                            onChange={e => setFormData(prev => ({ ...prev, guardianName: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Guardian Relationship</label>
                          <input
                            type="text"
                            placeholder="e.g. Grandmother"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                            value={formData.guardianRelationship || ''}
                            onChange={e => setFormData(prev => ({ ...prev, guardianRelationship: e.target.value }))}
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Parent / Guardian Contact Number</label>
                          <input
                            type="text"
                            placeholder="e.g. 0917XXXXXXX"
                            className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                            value={formData.contactNumber || ''}
                            onChange={e => setFormData(prev => ({ ...prev, contactNumber: e.target.value }))}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 5: REMARKS & INDICATORS */}
                  {activeFormTab === 'remarks' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <AlertOctagon size={13} />
                        <span>5. LIS System Indicators & Remarks</span>
                      </h4>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-slate-950 border border-slate-850 p-4 rounded-xl flex items-center justify-between">
                          <div className="space-y-0.5">
                            <p className="text-xs font-bold text-slate-250">4Ps (CCT) Beneficiary</p>
                            <p className="text-[10px] text-slate-500">Is the family enrolled in the Pantawid program?</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setFormData(prev => ({ ...prev, cctBeneficiary: !prev.cctBeneficiary }))}
                            className={`w-12 h-6 rounded-full relative transition-all cursor-pointer ${
                              formData.cctBeneficiary ? 'bg-indigo-600' : 'bg-slate-800'
                            }`}
                          >
                            <span className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${
                              formData.cctBeneficiary ? 'left-7' : 'left-1'
                            }`} />
                          </button>
                        </div>

                        {formData.cctBeneficiary && (
                          <div className="space-y-1 animate-in fade-in duration-150">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">
                              4Ps Household ID
                            </label>
                            <input
                              type="text"
                              placeholder="Household ID number"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                              value={formData.cctHouseholdId || ''}
                              onChange={e => setFormData(prev => ({ ...prev, cctHouseholdId: e.target.value }))}
                            />
                          </div>
                        )}
                      </div>

                      <div className="space-y-4 p-4 bg-slate-950/40 border border-slate-800 rounded-xl">
                        <div className="space-y-1">
                          <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">
                            School Attendance Remarks Column
                          </label>
                          <select
                            className="w-full bg-slate-950 border border-slate-800 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white cursor-pointer"
                            value={formData.remarksType || 'none'}
                            onChange={e => setFormData(prev => ({ ...prev, remarksType: e.target.value as any }))}
                          >
                            <option value="none">No Special Status (Regular Attendance)</option>
                            <option value="transferred_in">Transferred In (T/I)</option>
                            <option value="transferred_out">Transferred Out (T/O)</option>
                            <option value="dropped_out">Dropped Out (LFA / Reason)</option>
                          </select>
                        </div>

                        {formData.remarksType === 'transferred_in' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-150">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Origin School Name</label>
                              <input
                                type="text"
                                placeholder="School Name"
                                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                                value={formData.remarksOriginSchool || ''}
                                onChange={e => setFormData(prev => ({ ...prev, remarksOriginSchool: e.target.value }))}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">First Attendance Date</label>
                              <input
                                type="text"
                                placeholder="MM/DD/YYYY"
                                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                                value={formData.remarksDate || ''}
                                onChange={e => setFormData(prev => ({ ...prev, remarksDate: e.target.value }))}
                              />
                            </div>
                          </div>
                        )}

                        {formData.remarksType === 'transferred_out' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-in fade-in duration-150">
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Destination School Name</label>
                              <input
                                type="text"
                                placeholder="School Name"
                                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                                value={formData.remarksDestinationSchool || ''}
                                onChange={e => setFormData(prev => ({ ...prev, remarksDestinationSchool: e.target.value }))}
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Last Attendance Date</label>
                              <input
                                type="text"
                                placeholder="MM/DD/YYYY"
                                className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white font-mono"
                                value={formData.remarksDate || ''}
                                onChange={e => setFormData(prev => ({ ...prev, remarksDate: e.target.value }))}
                              />
                            </div>
                          </div>
                        )}

                        {formData.remarksType === 'dropped_out' && (
                          <div className="space-y-1 animate-in fade-in duration-150">
                            <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Dropping Reason / LFA Status</label>
                            <input
                              type="text"
                              placeholder="e.g. Learner Frequently Absent (LFA)"
                              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-lg px-3 py-2 text-xs font-bold text-white"
                              value={formData.remarksLfaReason || ''}
                              onChange={e => setFormData(prev => ({ ...prev, remarksLfaReason: e.target.value }))}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 6: ATTENDANCE QR CODE */}
                  {activeFormTab === 'qrcode' && (
                    <div className="space-y-6 animate-in fade-in duration-200">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-400 border-b border-indigo-500/10 pb-1 flex items-center gap-1.5">
                        <QrCode size={13} />
                        <span>6. Learner Attendance QR Code Card</span>
                      </h4>

                      {/* Design selector */}
                      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between bg-slate-950/40 p-3 rounded-xl border border-slate-800">
                        <div>
                          <span className="text-[10px] font-mono font-black text-indigo-400 uppercase tracking-wider block">ID Card Design Layout</span>
                          <span className="text-[9px] text-slate-500 font-semibold block">Select standard vertical ID badge or compact square attendance pass</span>
                        </div>
                        <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800 shrink-0">
                          <button
                            type="button"
                            onClick={() => setCardLayout('portrait')}
                            className={`px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              cardLayout === 'portrait'
                                ? 'bg-indigo-600 text-white shadow'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Portrait ID Card (2"x3.5")
                          </button>
                          <button
                            type="button"
                            onClick={() => setCardLayout('square')}
                            className={`px-3 py-1.5 rounded-md text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                              cardLayout === 'square'
                                ? 'bg-indigo-600 text-white shadow'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            Square Pass (2"x2")
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                        {/* Information & Customization column */}
                        <div className="md:col-span-2 space-y-4 text-slate-300 text-xs">
                          {/* Print Customizer Panel */}
                          <div className="space-y-3 bg-slate-950/50 border border-slate-800 p-4 rounded-xl">
                            <h5 className="font-bold text-white flex items-center gap-1.5 text-xs border-b border-slate-800 pb-2">
                              <Building size={14} className="text-indigo-400" />
                              <span>Card Customization Details</span>
                            </h5>
                            <div className="space-y-2">
                              <div>
                                <label className="text-[9px] uppercase font-bold text-slate-500 font-mono block mb-1">
                                  School Name
                                </label>
                                <input 
                                  type="text"
                                  value={schoolName}
                                  onChange={e => {
                                    setSchoolName(e.target.value);
                                    localStorage.setItem('print_school_name', e.target.value);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-bold focus:border-indigo-500 outline-none"
                                  placeholder="e.g. La Medalla High School"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] uppercase font-bold text-slate-500 font-mono block mb-1">
                                  School ID
                                </label>
                                <input 
                                  type="text"
                                  value={schoolIdVal}
                                  onChange={e => {
                                    setSchoolIdVal(e.target.value);
                                    localStorage.setItem('print_school_id', e.target.value);
                                  }}
                                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-xs text-white font-mono font-bold focus:border-indigo-500 outline-none"
                                  placeholder="e.g. 301540"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-950/50 border border-slate-800 p-4 rounded-xl space-y-3">
                            <h5 className="font-bold text-white flex items-center gap-1.5 text-xs">
                              <Info size={14} className="text-indigo-400" />
                              <span>Attendance QR Pass Guide</span>
                            </h5>
                            <p className="leading-relaxed">
                              {cardLayout === 'portrait' ? (
                                <span>This system-generated vertical ID Card is pre-formatted for standard <strong>2" x 3.5" portrait layout</strong>. It includes school details, student photo, LRN, and a centered <strong>1.5" x 1.5" QR code</strong>.</span>
                              ) : (
                                <span>This system-generated QR code card is formatted for standard <strong>2" x 2" Attendance Tracking</strong> and <strong>School-Wide Check-In use</strong>.</span>
                              )}
                            </p>
                            <ul className="list-disc pl-4 space-y-1.5 text-slate-400">
                              <li>Student Unique ID No: <span className="font-mono text-white font-bold">{formData.id || editingStudent?.id}</span></li>
                              <li>Supports rapid scan-to-register check-ins in the Core Workspace.</li>
                              <li>Prints as a highly professional physical card with the student's photo and LRN.</li>
                            </ul>
                          </div>

                          <div className="flex flex-col gap-2">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                onClick={handleDownloadQRCode}
                                className="w-full bg-slate-800 hover:bg-slate-700 active:scale-98 transition-all text-slate-200 border border-slate-700 font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-[10px] uppercase tracking-wider"
                                title="Download as vector graphic for perfect scaling"
                              >
                                <Download size={12} className="text-indigo-400" />
                                <span>Get SVG</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadQRCodePNG}
                                className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-98 transition-all text-white font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-950/20 text-[10px] uppercase tracking-wider"
                                title="Download as standard PNG image"
                              >
                                <Download size={12} />
                                <span>Get PNG</span>
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const printWindow = window.open('', '_blank');
                                if (!printWindow) return;

                                if (cardLayout === 'portrait') {
                                  printWindow.document.write(`
                                    <html>
                                      <head>
                                        <title>Print Student Portrait ID Card - ${formData.lastName}</title>
                                        <style>
                                          body {
                                            margin: 0;
                                            padding: 20px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                            font-family: system-ui, -apple-system, sans-serif;
                                            background-color: #ffffff;
                                          }
                                          .print-badge-portrait {
                                            width: 2.0in;
                                            height: 3.5in;
                                            border: 1.5px solid #000000;
                                            border-radius: 8px;
                                            padding: 0.1in;
                                            box-sizing: border-box;
                                            display: flex;
                                            flex-direction: column;
                                            justify-content: space-between;
                                            align-items: center;
                                            position: relative;
                                            background-color: #ffffff;
                                            text-align: center;
                                            overflow: hidden;
                                          }
                                          .badge-header-stripe {
                                            position: absolute;
                                            top: 0;
                                            left: 0;
                                            right: 0;
                                            height: 6px;
                                            background-color: #4f46e5;
                                          }
                                          .dept-title {
                                            font-size: 7px;
                                            font-weight: 800;
                                            text-transform: uppercase;
                                            color: #4338ca;
                                            margin: 0;
                                            letter-spacing: 0.05em;
                                            line-height: 1.1;
                                          }
                                          .school-name-title {
                                            font-size: 8px;
                                            font-weight: 900;
                                            text-transform: uppercase;
                                            color: #0f172a;
                                            margin: 2px 0 1px 0;
                                            line-height: 1.1;
                                            display: -webkit-box;
                                            -webkit-line-clamp: 2;
                                            -webkit-box-orient: vertical;
                                            overflow: hidden;
                                          }
                                          .school-id-title {
                                            font-size: 7px;
                                            font-weight: bold;
                                            color: #64748b;
                                            margin: 0 0 4px 0;
                                          }
                                          .photo-container {
                                            width: 0.8in;
                                            height: 0.8in;
                                            border: 1px solid #cbd5e1;
                                            border-radius: 4px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                            overflow: hidden;
                                            background-color: #f8fafc;
                                            margin-bottom: 2px;
                                          }
                                          .photo-container img {
                                            width: 100%;
                                            height: 100%;
                                            object-fit: cover;
                                          }
                                          .no-photo-txt {
                                            font-size: 7px;
                                            font-weight: bold;
                                            color: #94a3b8;
                                            text-align: center;
                                            text-transform: uppercase;
                                          }
                                          .student-details {
                                            margin: 2px 0;
                                            width: 100%;
                                          }
                                          .student-name {
                                            font-size: 9px;
                                            font-weight: 900;
                                            color: #0f172a;
                                            margin: 0;
                                            text-transform: uppercase;
                                            white-space: nowrap;
                                            overflow: hidden;
                                            text-overflow: ellipsis;
                                            line-height: 1.1;
                                          }
                                          .student-id {
                                            font-size: 7px;
                                            font-family: monospace;
                                            color: #64748b;
                                            margin: 1px 0;
                                          }
                                          .student-lrn {
                                            font-size: 8px;
                                            font-weight: bold;
                                            color: #4f46e5;
                                            margin: 0;
                                          }
                                          .qr-container {
                                            width: 1.5in;
                                            height: 1.5in;
                                            background-color: #ffffff;
                                            padding: 4px;
                                            border: 1px solid #cbd5e1;
                                            border-radius: 6px;
                                            box-sizing: border-box;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                          }
                                          .qr-container svg {
                                            width: 100% !important;
                                            height: 100% !important;
                                          }
                                          @media print {
                                            body { padding: 0; margin: 0; display: flex; align-items: center; justify-content: center; height: 100vh; }
                                            .print-badge-portrait { border-color: #000000; box-shadow: none; }
                                          }
                                        </style>
                                      </head>
                                      <body>
                                        <div class="print-badge-portrait">
                                          <div class="badge-header-stripe"></div>
                                          <div style="margin-top: 6px; width: 100%;">
                                            <h5 class="dept-title">DEPARTMENT OF EDUCATION</h5>
                                            <h4 class="school-name-title">${schoolName}</h4>
                                            <p class="school-id-title">SCHOOL ID: ${schoolIdVal}</p>
                                          </div>
                                          <div class="photo-container">
                                            ${formData.avatar ? `<img src="${formData.avatar}" />` : `<div class="no-photo-txt">Student Photo</div>`}
                                          </div>
                                          <div class="student-details">
                                            <h4 class="student-name">${formData.lastName || 'LASTNAME'}, ${formData.firstName || 'FIRSTNAME'} ${formData.middleName ? formData.middleName[0] + '.' : ''}</h4>
                                            <p class="student-id">ID: ${editingStudent?.id || 'N/A'}</p>
                                            <p class="student-lrn">LRN: ${formData.lrn || 'N/A'}</p>
                                          </div>
                                          <div class="qr-container">
                                            ${document.getElementById(`student-qr-${editingStudent?.id}`)?.outerHTML || ''}
                                          </div>
                                        </div>
                                        <script>
                                          window.onload = function() {
                                            window.print();
                                            setTimeout(function() { window.close(); }, 500);
                                          }
                                        </script>
                                      </body>
                                    </html>
                                  `);
                                } else {
                                  printWindow.document.write(`
                                    <html>
                                      <head>
                                        <title>Print Student QR Code Pass - ${formData.lastName}</title>
                                        <style>
                                          body {
                                            margin: 0;
                                            padding: 20px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                            font-family: system-ui, -apple-system, sans-serif;
                                            background-color: #ffffff;
                                          }
                                          .print-badge {
                                            width: 312px;
                                            height: 312px;
                                            border: 2px solid #cbd5e1;
                                            border-radius: 16px;
                                            padding: 18px;
                                            box-sizing: border-box;
                                            display: flex;
                                            flex-direction: column;
                                            justify-content: space-between;
                                            align-items: center;
                                            position: relative;
                                            background-color: #ffffff;
                                          }
                                          .badge-header-stripe {
                                            position: absolute;
                                            top: 0;
                                            left: 0;
                                            right: 0;
                                            height: 8px;
                                            background-color: #4f46e5;
                                          }
                                          .badge-title-header {
                                            text-align: center;
                                            margin-bottom: 8px;
                                          }
                                          .dept-title {
                                            font-size: 9px;
                                            font-weight: 900;
                                            text-transform: uppercase;
                                            letter-spacing: 0.05em;
                                            color: #4338ca;
                                            margin: 0;
                                          }
                                          .pass-subtitle {
                                            font-size: 8px;
                                            font-weight: 700;
                                            color: #64748b;
                                            margin: 2px 0 0 0;
                                          }
                                          .badge-middle {
                                            display: flex;
                                            width: 100%;
                                            justify-content: space-between;
                                            align-items: center;
                                            border-top: 1px solid #e2e8f0;
                                            border-bottom: 1px solid #e2e8f0;
                                            padding: 8px 0;
                                            gap: 12px;
                                          }
                                          .photo-container {
                                            width: 96px;
                                            height: 96px;
                                            border: 1px solid #e2e8f0;
                                            border-radius: 8px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                            overflow: hidden;
                                            background-color: #f8fafc;
                                          }
                                          .photo-container img {
                                            width: 100%;
                                            height: 100%;
                                            object-fit: cover;
                                          }
                                          .no-photo-txt {
                                            font-size: 8px;
                                            font-weight: bold;
                                            color: #94a3b8;
                                            text-align: center;
                                            text-transform: uppercase;
                                          }
                                          .qr-container {
                                            background-color: #ffffff;
                                            padding: 6px;
                                            border: 1px solid #e2e8f0;
                                            border-radius: 12px;
                                            display: flex;
                                            align-items: center;
                                            justify-content: center;
                                          }
                                          .badge-footer {
                                            width: 100%;
                                            text-align: center;
                                            margin-top: 6px;
                                          }
                                          .student-name {
                                            font-size: 13px;
                                            font-weight: 900;
                                            color: #0f172a;
                                            margin: 0;
                                            text-transform: uppercase;
                                            white-space: nowrap;
                                            overflow: hidden;
                                            text-overflow: ellipsis;
                                          }
                                          .student-lrn {
                                            font-size: 10px;
                                            font-weight: bold;
                                            color: #4f46e5;
                                            margin: 2px 0 0 0;
                                          }
                                          .class-badge {
                                            margin-top: 4px;
                                            padding: 4px 8px;
                                            background-color: #f8fafc;
                                            border: 1px solid #f1f5f9;
                                            border-radius: 6px;
                                            font-size: 9px;
                                            font-weight: 800;
                                            color: #475569;
                                            display: flex;
                                            justify-content: center;
                                            gap: 8px;
                                          }
                                          @media print {
                                            body { padding: 0; }
                                            .print-badge { box-shadow: none; border-color: #94a3b8; }
                                          }
                                        </style>
                                      </head>
                                      <body>
                                        <div class="print-badge">
                                          <div class="badge-header-stripe"></div>
                                          <div class="badge-title-header">
                                            <h3 class="dept-title">DEPARTMENT OF EDUCATION</h3>
                                            <p class="pass-subtitle">OFFICIAL ATTENDANCE PASS (2" x 2")</p>
                                          </div>
                                          <div class="badge-middle">
                                            <div class="photo-container">
                                              ${formData.avatar ? `<img src="${formData.avatar}" />` : `<div class="no-photo-txt">2x2 Photo</div>`}
                                            </div>
                                            <div class="qr-container">
                                              ${document.getElementById(`student-qr-${editingStudent?.id}`)?.outerHTML || ''}
                                            </div>
                                          </div>
                                          <div class="badge-footer">
                                            <h4 class="student-name">${formData.lastName}, ${formData.firstName}</h4>
                                            <p class="student-lrn">LRN: ${formData.lrn || 'N/A'}</p>
                                            <div class="class-badge">
                                              <span>Class: \${selectedClassroom?.name || 'N/A'}</span>
                                              <span>•</span>
                                              <span>\${selectedClassroom?.schoolYear || 'SY N/A'}</span>
                                            </div>
                                          </div>
                                        </div>
                                        <script>
                                          window.onload = function() {
                                            window.print();
                                            setTimeout(function() { window.close(); }, 500);
                                          }
                                        </script>
                                      </body>
                                    </html>
                                  `);
                                }
                                printWindow.document.close();
                              }}
                              className="w-full bg-indigo-600 hover:bg-indigo-500 active:scale-98 transition-all text-white font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-950/20 text-xs"
                            >
                              <Printer size={14} />
                              <span>Print / PDF</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleExportSingleStudentToWord}
                              className="w-full bg-slate-800 hover:bg-slate-700 active:scale-98 transition-all text-slate-200 border border-slate-700 font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                              title="Export single student ID card to MS Word (.doc)"
                            >
                              <FileText size={14} className="text-indigo-400" />
                              <span>Export Word</span>
                            </button>
                          </div>
                        </div>

                        {/* Interactive Badge Preview column */}
                        <div className="md:col-span-3 flex flex-col items-center justify-center bg-slate-950/40 border border-slate-800/80 p-6 rounded-2xl relative min-h-[440px]">
                          {cardLayout === 'portrait' ? (
                            /* Printable Badge Card Container - Portrait (2 inches x 3.5 inches) */
                            <div 
                              id={`attendance-badge-${editingStudent?.id}`}
                              className="bg-white text-slate-900 border-2 border-slate-900 rounded-lg p-2.5 shadow-2xl flex flex-col items-center justify-between font-sans relative overflow-hidden shrink-0"
                              style={{ width: '2.0in', height: '3.5in' }}
                            >
                              {/* Decorative header stripe */}
                              <div className="absolute top-0 inset-x-0 h-1 bg-indigo-600" />
                              
                              {/* Header details */}
                              <div className="w-full text-center mt-1">
                                <h5 className="text-[7px] font-extrabold uppercase tracking-widest text-indigo-700 leading-none">
                                  DEPARTMENT OF EDUCATION
                                </h5>
                                <h4 className="text-[9px] font-black text-slate-900 uppercase tracking-tight leading-tight mt-1 truncate max-h-[22px]" title={schoolName}>
                                  {schoolName}
                                </h4>
                                <p className="text-[7px] font-bold text-slate-500 leading-none mt-0.5 font-mono">
                                  SCHOOL ID: {schoolIdVal}
                                </p>
                              </div>

                              {/* Photo frame */}
                              <div className="w-[0.8in] h-[0.8in] bg-slate-50 border border-slate-200 rounded flex items-center justify-center overflow-hidden shrink-0">
                                {formData.avatar ? (
                                  <img src={formData.avatar} alt="Photo" className="w-full h-full object-cover" />
                                ) : (
                                  <div className="flex flex-col items-center text-slate-400 p-1 text-center">
                                    <User size={16} className="text-slate-300" />
                                    <span className="text-[6px] font-bold uppercase leading-none text-slate-400 mt-0.5">Photo</span>
                                  </div>
                                )}
                              </div>

                              {/* Student details */}
                              <div className="w-full text-center">
                                <h4 className="text-[10px] font-black text-slate-900 leading-tight uppercase truncate">
                                  {formData.lastName || 'LASTNAME'}, {formData.firstName || 'FIRSTNAME'} {formData.middleName ? formData.middleName[0] + '.' : ''}
                                </h4>
                                <p className="text-[7px] text-slate-500 font-mono leading-none mt-0.5">
                                  ID: {editingStudent?.id || 'N/A'}
                                </p>
                                <p className="text-[8px] font-bold text-indigo-600 leading-none mt-1">
                                  LRN: {formData.lrn || 'N/A'}
                                </p>
                              </div>

                              {/* QR code (1.5" x 1.5") */}
                              <div 
                                className="bg-white p-1 border border-slate-200 rounded flex items-center justify-center shrink-0"
                                style={{ width: '1.5in', height: '1.5in' }}
                              >
                                <QRCodeSVG
                                  id={`student-qr-${editingStudent?.id}`}
                                  value={editingStudent?.id || ''}
                                  size={130}
                                  level="H"
                                  includeMargin={true}
                                  className="w-full h-full"
                                />
                              </div>
                            </div>
                          ) : (
                            /* Printable Badge Card Container - Square 2x2 */
                            <div 
                              id={`attendance-badge-${editingStudent?.id}`}
                              className="w-80 bg-white text-slate-900 border-2 border-slate-300 rounded-2xl p-5 shadow-2xl flex flex-col items-center justify-between font-sans relative overflow-hidden"
                              style={{ aspectRatio: "1/1" }}
                            >
                              {/* Decorative badge header */}
                              <div className="absolute top-0 inset-x-0 h-2 bg-indigo-600" />
                              
                              {/* Header details */}
                              <div className="w-full text-center mb-2">
                                <h3 className="text-[10px] font-black uppercase tracking-wider text-indigo-700 leading-tight">
                                  DEPARTMENT OF EDUCATION
                                </h3>
                                <p className="text-[9px] font-bold text-slate-500 leading-none">
                                  OFFICIAL ATTENDANCE PASS
                                </p>
                              </div>

                              {/* Middle layout: Photo + QR Code */}
                              <div className="flex w-full items-center justify-between gap-4 py-2 border-y border-slate-150">
                                {/* Left: 2x2 Photo if available, else placeholder */}
                                <div className="w-24 h-24 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0">
                                  {formData.avatar ? (
                                    <img src={formData.avatar} alt="Photo" className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="flex flex-col items-center text-slate-400 p-2 text-center">
                                      <User size={24} className="mb-1 text-slate-300" />
                                      <span className="text-[7px] font-bold uppercase leading-none text-slate-400">2x2 Photo</span>
                                    </div>
                                  )}
                                </div>

                                {/* Right: QR Code */}
                                <div className="bg-white p-1.5 border border-slate-200 rounded-xl flex items-center justify-center flex-shrink-0">
                                  <QRCodeSVG
                                    id={`student-qr-${editingStudent?.id}`}
                                    value={editingStudent?.id || ''}
                                    size={96}
                                    level="H"
                                    includeMargin={true}
                                  />
                                </div>
                              </div>

                              {/* Bottom: Student Name and Class Info */}
                              <div className="w-full text-center mt-2">
                                <h4 className="text-xs font-black text-slate-900 leading-tight uppercase truncate">
                                  {formData.lastName || 'LASTNAME'}, {formData.firstName || 'FIRSTNAME'} {formData.middleName ? formData.middleName[0] + '.' : ''}
                                </h4>
                                <p className="text-[9px] font-bold text-indigo-600 leading-none mt-0.5 font-mono">
                                  LRN: <span>{formData.lrn || 'N/A'}</span>
                                </p>
                                <div className="flex items-center justify-center gap-2 mt-1.5 text-[8px] font-extrabold text-slate-500 bg-slate-50 py-1 px-2 rounded-md border border-slate-100">
                                  <span className="truncate">Class: {selectedClassroom?.name || 'N/A'}</span>
                                  <span className="text-slate-300">|</span>
                                  <span className="shrink-0">{selectedClassroom?.schoolYear || 'SY N/A'}</span>
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="text-[10px] text-slate-400 mt-4 font-mono text-center">
                            {cardLayout === 'portrait' ? (
                              <span>Portrait Layout Dimensions: 2.0in x 3.5in<br />QR Code size: 1.5in x 1.5in centered at bottom</span>
                            ) : (
                              <span>Square Layout Dimensions: 3.3in x 3.3in<br />Includes 1in x 1in Photo Frame and 1in x 1in QR code</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>

              {/* Form Actions Footer */}
              <div className="border-t border-slate-800 pt-4 mt-4 flex gap-2 justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Close & Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveStudent}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-indigo-900/20"
                >
                  <Save size={14} />
                  <span>Save Official LIS Record</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL CL: TRANSFER / RELOCATE STUDENTS MODAL */}
      <AnimatePresence>
        {isTransferModalOpen && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6 text-white"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="bg-indigo-600/15 text-indigo-400 p-2.5 rounded-xl border border-indigo-500/20">
                    <ArrowLeftRight size={20} />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white leading-tight">Transfer / Relocate Learners</h3>
                    <p className="text-xs text-slate-400 mt-1 font-semibold">
                      Relocate {selectedStudentIds.length} selected student{selectedStudentIds.length > 1 ? 's' : ''} to another section
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setIsTransferModalOpen(false);
                    setTransferTargetClassId('');
                  }}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* MODAL BODY */}
              <div className="space-y-4 text-xs">
                {/* 1. SOURCE CLASS INFO */}
                <div className="bg-slate-950/40 p-3 rounded-xl border border-slate-800 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block">Source Class</span>
                    <span className="text-slate-200 font-extrabold">{selectedClassroom?.name || 'Active Class'}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block">Selected Count</span>
                    <span className="text-indigo-400 font-black">{selectedStudentIds.length} Student{selectedStudentIds.length > 1 ? 's' : ''}</span>
                  </div>
                </div>

                {/* 2. TARGET CLASS SELECTION */}
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">
                    Select Target Destination Section
                  </label>
                  {classrooms.filter(c => c.id !== selectedClassroom?.id).length === 0 ? (
                    <div className="p-4 bg-amber-950/20 border border-amber-900/35 rounded-xl text-amber-400 leading-normal">
                      <p className="font-bold">No other active classrooms found.</p>
                      <p className="text-[11px] text-amber-500 mt-1">Please create another classroom section in the dashboard gradebook before trying to transfer students.</p>
                    </div>
                  ) : (
                    <select
                      className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 outline-none rounded-xl px-3 py-2.5 text-xs font-bold text-white cursor-pointer font-sans"
                      value={transferTargetClassId}
                      onChange={e => setTransferTargetClassId(e.target.value)}
                    >
                      <option value="" disabled>-- Choose destination classroom --</option>
                      {classrooms
                        .filter(c => c.id !== selectedClassroom?.id)
                        .map(c => (
                          <option key={c.id} value={c.id}>
                            Grade {c.gradeLevel || '?' } - {c.section || c.name} {c.subject ? `[${c.subject}]` : ''} ({c.students?.length || 0} enrolled)
                          </option>
                        ))}
                    </select>
                  )}
                </div>

                {/* 3. TRANSFER SETTINGS */}
                <div className="grid grid-cols-1 gap-4">
                  {/* Options */}
                  <div className="space-y-1.5 flex flex-col justify-end">
                    <label className="text-[10px] uppercase font-bold text-slate-400 font-mono">Academic Records</label>
                    <label className="flex items-center gap-2.5 p-2 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:bg-slate-900/60 transition-all select-none">
                      <input
                        type="checkbox"
                        checked={transferIncludeAcademicRecords}
                        onChange={e => setTransferIncludeAcademicRecords(e.target.checked)}
                        className="accent-indigo-500 rounded cursor-pointer w-4 h-4"
                      />
                      <div className="leading-tight">
                        <span className="text-[11px] font-bold text-slate-200 block">Transfer Grades & Attendance</span>
                        <span className="text-[9px] text-slate-500 font-semibold block mt-0.5">Keep test scores/attendance files intact</span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* 4. SUMMARY BRIEFING */}
                {transferTargetClassId && (
                  <div className="bg-slate-950/20 p-3 rounded-xl border border-slate-850 border-slate-800 leading-normal text-slate-400">
                    <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block mb-1">Impact Summary</span>
                    <p>
                      This will <strong className="text-indigo-400">move</strong> {selectedStudentIds.length} student(s) from <strong className="text-white">{selectedClassroom?.name}</strong> into <strong className="text-white">{classrooms.find(c => c.id === transferTargetClassId)?.name}</strong>. Their profiles will be permanently removed from this class section.
                    </p>
                  </div>
                )}
              </div>

              {/* FOOTER */}
              <div className="flex gap-2 justify-end pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsTransferModalOpen(false);
                    setTransferTargetClassId('');
                  }}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!transferTargetClassId}
                  onClick={handleExecuteTransfer}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    transferTargetClassId
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-750'
                  }`}
                >
                  <Check size={14} />
                  <span>Confirm Transfer</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: SINGLE STUDENT DELETE CONFIRMATION */}
      <AnimatePresence>
        {studentToDelete && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6 text-white"
            >
              <div className="flex items-center gap-3.5">
                <div className="bg-rose-500/15 text-rose-400 p-3 rounded-xl border border-rose-500/20">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white leading-tight">Remove Student</h3>
                  <p className="text-xs text-slate-400 mt-1 font-semibold">
                    This action will remove the student from this section
                  </p>
                </div>
              </div>

              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block">Learner Full Name</span>
                  <span className="text-sm font-black text-rose-400">{studentToDelete.name}</span>
                </div>
                {studentToDelete.lrn && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block">LRN (Reference Number)</span>
                    <span className="text-xs font-mono font-bold text-slate-300">{studentToDelete.lrn}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-900/60 leading-relaxed text-[11px] text-slate-400">
                  Deleting this student will remove their profile from <span className="text-white font-bold">{selectedClassroom?.name}</span>. Their attendance logs and academic scores inside this section will also be disassociated.
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setStudentToDelete(null)}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-700 active:scale-[0.98]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedClassroom) {
                      const updated = classrooms.map(c => 
                        c.id === selectedClassroom.id
                          ? { ...c, students: c.students.filter(s => s.id !== studentToDelete.id) }
                          : c
                      );
                      onUpdateClassrooms(updated);
                      const refreshed = updated.find(c => c.id === selectedClassroom.id) || null;
                      onSelectClassroom(refreshed);
                    }
                    setStudentToDelete(null);
                  }}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-[0.98] cursor-pointer shadow-lg shadow-rose-950/20"
                >
                  <Trash2 size={13} />
                  <span>Remove Student</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL: BULK STUDENTS DELETE CONFIRMATION */}
      <AnimatePresence>
        {bulkDeleteActive && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6 text-white"
            >
              <div className="flex items-center gap-3.5">
                <div className="bg-rose-500/15 text-rose-400 p-3 rounded-xl border border-rose-500/20">
                  <AlertTriangle size={24} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white leading-tight">Bulk Remove Students</h3>
                  <p className="text-xs text-slate-400 mt-1 font-semibold">
                    Remove multiple selected learners at once
                  </p>
                </div>
              </div>

              <div className="bg-slate-950/40 p-4 rounded-xl border border-slate-800 space-y-3">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-mono text-slate-500 font-bold block">Selected Count</span>
                  <span className="text-sm font-black text-rose-400">{selectedStudentIds.length} Students Selected</span>
                </div>
                <div className="pt-2 border-t border-slate-900/60 leading-relaxed text-[11px] text-slate-400">
                  Are you absolutely sure you want to remove these {selectedStudentIds.length} student(s) from <span className="text-white font-bold">{selectedClassroom?.name}</span>? Their profiles, attendance logs, and academic records will be permanently removed from this section.
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setBulkDeleteActive(false)}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer border border-slate-700 active:scale-[0.98]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedClassroom) {
                      const updatedStudents = selectedClassroom.students.filter(s => !selectedStudentIds.includes(s.id));
                      const updatedClassrooms = classrooms.map(c => {
                        if (c.id === selectedClassroom.id) {
                          return { ...c, students: updatedStudents };
                        }
                        return c;
                      });
                      onUpdateClassrooms(updatedClassrooms);
                      const refreshed = updatedClassrooms.find(c => c.id === selectedClassroom.id) || null;
                      onSelectClassroom(refreshed);
                      setSelectedStudentIds([]);
                    }
                    setBulkDeleteActive(false);
                  }}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-[0.98] cursor-pointer shadow-lg shadow-rose-950/20"
                >
                  <Trash2 size={13} />
                  <span>Remove {selectedStudentIds.length} Student(s)</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL C: LANDSCAPE PRINT PREVIEW */}
      <AnimatePresence>
        {showPrintPreview && selectedClassroom && (
          <div className="fixed inset-0 bg-slate-950/95 z-50 overflow-y-auto p-4 md:p-8 flex flex-col justify-between">
            
            {/* Print Header toolbar */}
            <div className="no-print bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl flex items-center justify-between gap-4 max-w-7xl mx-auto w-full mb-6">
              <div className="flex items-center gap-3">
                <div className="bg-indigo-600 text-white p-2.5 rounded-xl">
                  <Printer size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white leading-tight">SF1 DepEd Landscape Register</h3>
                  <p className="text-xs text-slate-400 mt-1">Configured for landscape paper printing.</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white rounded-xl text-xs font-black transition-all cursor-pointer"
                >
                  <Printer size={14} />
                  <span>PRINT DOCUMENT</span>
                </button>
                <button
                  onClick={() => setShowPrintPreview(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <X size={14} />
                  <span>CLOSE PREVIEW</span>
                </button>
              </div>
            </div>

            {/* PRINT STAGE: SF1 SHEET */}
            <div className="bg-white text-slate-950 p-8 rounded-2xl max-w-7xl mx-auto w-full border border-slate-200 overflow-x-auto print-section-sf1 shadow-inner">
              
              {/* Document Title Header */}
              <div className="text-center space-y-1 mb-6">
                <h2 className="text-sm font-extrabold uppercase tracking-wide">School Form 1 (SF1) School Register</h2>
                <p className="text-[10px] text-slate-600 font-semibold italic">
                  (This replaces Form 1, Master List & Family Background and Profile)
                </p>
              </div>

              {/* Grid Metadata */}
              <div className="grid grid-cols-4 gap-4 text-xs font-bold border border-slate-900 p-3 mb-6 bg-slate-50/50">
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">School ID</p>
                  <p className="text-sm font-black text-slate-900">{selectedClassroom.schoolId || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">School Year</p>
                  <p className="text-sm font-black text-slate-900">{selectedClassroom.schoolYear || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Grade Level & Section</p>
                  <p className="text-sm font-black text-slate-900">
                    Grade {selectedClassroom.gradeLevel || 'N/A'} - {selectedClassroom.section || 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-500 uppercase">Track / Strand</p>
                  <p className="text-sm font-black text-slate-900">{selectedClassroom.trackStrand || 'Not Applicable (JHS)'}</p>
                </div>
              </div>

              {/* Landscape Table */}
              <table className="w-full text-[10px] border-collapse border border-slate-900">
                <thead>
                  <tr className="bg-slate-100 text-slate-900 font-bold border-b border-slate-900 text-[9px] uppercase tracking-wider">
                    <th className="border border-slate-900 p-1.5 text-center w-8">No.</th>
                    <th className="border border-slate-900 p-1.5 w-24">LRN</th>
                    <th className="border border-slate-900 p-1.5">Learner's Full Name</th>
                    <th className="border border-slate-900 p-1.5 text-center w-8">Sex</th>
                    <th className="border border-slate-900 p-1.5 text-center w-16">Birthdate</th>
                    <th className="border border-slate-900 p-1.5 text-center w-8">Age</th>
                    <th className="border border-slate-900 p-1.5">Mother Tongue</th>
                    <th className="border border-slate-900 p-1.5">Religion</th>
                    <th className="border border-slate-900 p-1.5">Complete Address</th>
                    <th className="border border-slate-900 p-1.5">Father's Name</th>
                    <th className="border border-slate-900 p-1.5">Mother's Maiden Surname</th>
                    <th className="border border-slate-900 p-1.5">Remarks Column</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    let mNo = 1;
                    let fNo = 1;
                    return sf1SortedStudents.map((student) => {
                      const isMale = (student.gender || 'Male') === 'Male';
                      const rowNo = isMale ? mNo++ : fNo++;
                      const age = calculateAgeAsOfStartDate(student.birthdate, selectedClassroom.schoolYear, syStartDate);
                      
                      let remarks = "";
                      if (student.remarksType === 'transferred_in') {
                        remarks = `T/I: From ${student.remarksOriginSchool || 'N/A'} - ${student.remarksDate || 'N/A'}`;
                      } else if (student.remarksType === 'transferred_out') {
                        remarks = `T/O: To ${student.remarksDestinationSchool || 'N/A'} - ${student.remarksDate || 'N/A'}`;
                      } else if (student.remarksType === 'dropped_out') {
                        remarks = `Dropped: ${student.remarksLfaReason || 'N/A'}`;
                      } else if (student.cctBeneficiary) {
                        remarks = `4Ps Member`;
                      }

                      return (
                        <tr key={student.id} className="border-b border-slate-900">
                          <td className="border border-slate-900 p-1 text-center font-bold text-slate-500">
                            {isMale ? `M-${rowNo}` : `F-${rowNo}`}
                          </td>
                          <td className="border border-slate-900 p-1 font-mono font-bold">{student.lrn || '-'}</td>
                          <td className="border border-slate-900 p-1 font-extrabold text-slate-900 uppercase">
                            {student.lastName ? (
                              `${student.lastName}, ${student.firstName} ${student.middleName || ''} ${student.extensionName || ''}`
                            ) : (
                              student.name
                            )}
                          </td>
                          <td className="border border-slate-900 p-1 text-center font-bold">{isMale ? 'M' : 'F'}</td>
                          <td className="border border-slate-900 p-1 text-center font-mono">{student.birthdate || '-'}</td>
                          <td className="border border-slate-900 p-1 text-center font-mono font-bold">{age !== null ? age : '-'}</td>
                          <td className="border border-slate-900 p-1">{student.motherTongue || '-'}</td>
                          <td className="border border-slate-900 p-1">{student.religion || '-'}</td>
                          <td className="border border-slate-900 p-1 truncate max-w-[120px]">
                            {student.houseAddress ? `${student.houseAddress}, ${student.barangay}, ${student.municipality}` : '-'}
                          </td>
                          <td className="border border-slate-900 p-1">{student.fatherName || '-'}</td>
                          <td className="border border-slate-900 p-1">{student.motherMaidenName || '-'}</td>
                          <td className="border border-slate-900 p-1 font-bold text-[9px] text-slate-700 italic">
                            {remarks || '-'}
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>

              {/* Signatures rows */}
              <div className="mt-12 flex items-center justify-between text-xs font-bold px-4">
                <div className="space-y-12 text-center w-64">
                  <p>Prepared & Verified by:</p>
                  <div className="border-t border-slate-950 pt-1">
                    <p className="uppercase font-black text-slate-900">Class Adviser</p>
                    <p className="text-[10px] text-slate-500 font-normal mt-0.5">(Signature Over Printed Name)</p>
                  </div>
                </div>

                <div className="space-y-12 text-center w-64">
                  <p>Certified Correct & Submitted by:</p>
                  <div className="border-t border-slate-950 pt-1">
                    <p className="uppercase font-black text-slate-900">School Head / Principal</p>
                    <p className="text-[10px] text-slate-500 font-normal mt-0.5">(Signature Over Printed Name)</p>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}
      </AnimatePresence>

      {/* CAMERA CAPTURE MODAL */}
      <AnimatePresence>
        {isCameraOpen && (
          <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden max-w-sm w-full"
            >
              <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/50">
                <div className="flex items-center gap-2 text-white font-bold">
                  <Camera size={18} className="text-indigo-400" />
                  <span>Take ID Photo (2x2)</span>
                </div>
                <button
                  onClick={stopCamera}
                  className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="p-6 space-y-6">
                <div className="relative w-full aspect-square bg-slate-950 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                  {cameraError ? (
                    <div className="p-6 text-center flex flex-col items-center justify-center space-y-3">
                      <AlertTriangle className="w-10 h-10 text-amber-400" />
                      <p className="text-xs font-bold text-slate-200">{cameraError}</p>
                      <button
                        type="button"
                        onClick={startCamera}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow cursor-pointer flex items-center gap-1.5"
                      >
                        <Camera size={14} />
                        <span>Allow & Retry Camera</span>
                      </button>
                    </div>
                  ) : (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover"
                      />
                      {/* Square crop guide overlay */}
                      <div className="absolute inset-0 pointer-events-none border-4 border-indigo-500/30"></div>
                    </>
                  )}
                </div>
                
                {/* Hidden canvas for capturing the square frame */}
                <canvas ref={canvasRef} className="hidden" />

                <div className="flex gap-3">
                  <button
                    onClick={stopCamera}
                    className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={capturePhoto}
                    disabled={!!cameraError}
                    className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl font-bold transition-all shadow-md shadow-indigo-900/20 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <Camera size={18} />
                    <span>Capture</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
