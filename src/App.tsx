import { useState, useMemo, useCallback, useEffect, useRef, CSSProperties, ChangeEvent, lazy, Suspense } from 'react';
import SplashScreen from './components/SplashScreen';
import TerminalEntry from './components/TerminalEntry';
import { safeStorage } from './utils/storage';
import { Classroom, Test, Question, Student, UserProfile, SchoolYearConfig } from './types';

// Robust lazy loading with automatic retries and fallback page reload for stale/failed assets
const lazyWithRetry = (componentImport: () => Promise<any>) => {
  return lazy(async () => {
    try {
      return await componentImport();
    } catch (error) {
      console.error("Dynamic import failed, retrying in 1.5s...", error);
      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        return await componentImport();
      } catch (retryError) {
        console.error("Dynamic import retry failed:", retryError);
        if (typeof window !== 'undefined' && window.location) {
          console.warn("Forcing page reload to clear cache and load new assets...");
          window.location.reload();
        }
        throw retryError;
      }
    }
  });
};

const ElectionModule = lazyWithRetry(() => import('./components/ElectionModule'));
import { performItemAnalysis } from './utils/psychometrics';
import StatsOverview from './components/StatsOverview';
import { ItemMapChart, ScoreDistributionChart } from './components/Charts';
import ImportExportZone from './components/ImportExportZone';
import ItemAnalysisTable from './components/ItemAnalysisTable';
import ItemDetailPanel from './components/ItemDetailPanel';
import PageHeader from './components/PageHeader';
import TermTimeWidget from './components/TermTimeWidget';
import LoginScreen from './components/LoginScreen';
import { AIExamConfig } from './components/AITestGenerator/types';

const ClassBuilder = lazyWithRetry(() => import('./components/ClassBuilder'));
const ClassTestMatchingModal = lazyWithRetry(() => import('./components/ClassTestMatchingModal'));
const ECRGradeBook = lazyWithRetry(() => import('./components/ECRGradeBook'));
const AdviserSummaryGradeBook = lazyWithRetry(() => import('./components/AdviserSummaryGradeBook'));
const TestCreator = lazyWithRetry(() => import('./components/TestCreator'));
const UserManagement = lazyWithRetry(() => import('./components/UserManagement'));
const MPSReportGenerator = lazyWithRetry(() => import('./components/MPSReportGenerator'));
const TOSBuilder = lazyWithRetry(() => import('./components/TOSBuilder'));
const PrintReportsTab = lazyWithRetry(() => import('./components/PrintReportsTab'));
const PrePostComparison = lazyWithRetry(() => import('./components/PrePostComparison'));
const AttendanceTracker = lazyWithRetry(() => import('./components/AttendanceTracker'));
const LessonPlanGenerator = lazyWithRetry(() => import('./components/LessonPlanGenerator'));
const AITestGenerator = lazyWithRetry(() => import('./components/AITestGenerator'));
const AIQuizMaster = lazyWithRetry(() => import('./components/AIQuizMaster'));
const UserManual = lazyWithRetry(() => import('./components/UserManual'));
const Inventory = lazyWithRetry(() => import('./components/Inventory'));
const SchoolChat = lazyWithRetry(() => import('./components/SchoolChat'));
const StudentRegistry = lazyWithRetry(() => import('./components/StudentRegistry'));
import ScheduleMaker from './components/ScheduleMaker';
import LocalDatabaseVault from './components/LocalDatabaseVault';
const LoadComputationMatrix = lazyWithRetry(() => import('./components/LoadComputationMatrix'));
const QrAttendanceModule = lazyWithRetry(() => import('./components/QrAttendanceModule'));
const IDLARModule = lazyWithRetry(() => import('./components/IDLARModule'));
import { 
  initDriveAuth, 
  signInWithGoogleDrive, 
  signOutFromGoogle, 
  listBackupsInDrive, 
  downloadBackupFromDrive, 
  uploadBackupToDrive,
  uploadRawFileToDrive,
  DriveBackupFile
} from './utils/googleDrive';
import { User as FirebaseUser } from 'firebase/auth';
import { useAuth } from './contexts/AuthContext';
import { useCloudSync } from './hooks/useCloudSync';
import { db, doc, onSnapshot, setDoc, STORAGE_CONFIG, getStorageMode, setStorageMode, subscribeToStorageMode, collection, query, orderBy } from './lib/firebase';
import { 
  BarChart3, 
  GraduationCap, 
  Sparkles, 
  AlertOctagon, 
  LayoutDashboard, 
  Users, 
  FileText, 
  Percent, 
  ClipboardList, 
  Info,
  Layers,
  Award,
  FileSpreadsheet,
  Printer,
  Calendar,
  CalendarDays,
  Trash2,
  Sliders,
  Settings,
  Database,
  Upload,
  Download,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertCircle,
  Cloud,
  CloudUpload,
  CloudDownload,
  LogOut,
  Globe,
  TrendingUp,
  ArrowRight,
  Lock,
  Unlock,
  GripVertical,
  ShieldCheck,
  BookOpen,
  Book,
  HelpCircle,
  MessageSquare,
  ShieldAlert,
  Activity,
  QrCode,
  Vote,
  Camera,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { 
  isAutoCameraEnabled, 
  setAutoCameraEnabled, 
  getCameraPermissionStatus, 
  testAndRequestCameraPermission 
} from './utils/cameraPermissions';

const themeColorsMap = {
  slate: {
    bgBody: "#090f1e",
    bgPanel: "#0f172a",
    bgBorder: "#1e293b",
    bgCard: "#0f172a",
    bgCardHeader: "#1e293b",
    bgInput: "#090f1e",
    accent: "#6366f1",
    accentHover: "#4f46e5",
    textPrimary: "#ffffff",
    textSecondary: "#cbd5e1",
    textMuted: "#94a3b8",
    bgHover: "rgba(99, 102, 241, 0.08)",
    bgActive: "rgba(99, 102, 241, 0.15)",
    bgBadgeIndigo: "#1e1b4b",
    textBadgeIndigo: "#a5b4fc",
    bgBorderBadgeIndigo: "#312e81"
  },
  obsidian: {
    bgBody: "#000000",
    bgPanel: "#08080c",
    bgBorder: "#1e1e2d",
    bgCard: "#0a0a0f",
    bgCardHeader: "#151522",
    bgInput: "#000000",
    accent: "#f59e0b",
    accentHover: "#d97706",
    textPrimary: "#ffffff",
    textSecondary: "#e2e8f0",
    textMuted: "#a1a1aa",
    bgHover: "rgba(245, 158, 11, 0.08)",
    bgActive: "rgba(245, 158, 11, 0.15)",
    bgBadgeIndigo: "#78350f",
    textBadgeIndigo: "#fde047",
    bgBorderBadgeIndigo: "#92400e"
  },
  midnight: {
    bgBody: "#030310",
    bgPanel: "#08091f",
    bgBorder: "#1a1c3a",
    bgCard: "#090a24",
    bgCardHeader: "#121440",
    bgInput: "#030310",
    accent: "#38bdf8",
    accentHover: "#0ea5e9",
    textPrimary: "#ffffff",
    textSecondary: "#cbd5e1",
    textMuted: "#94a3b8",
    bgHover: "rgba(56, 189, 248, 0.08)",
    bgActive: "rgba(56, 189, 248, 0.15)",
    bgBadgeIndigo: "#1e1b4b",
    textBadgeIndigo: "#93c5fd",
    bgBorderBadgeIndigo: "#2563eb"
  },
  forest: {
    bgBody: "#010806",
    bgPanel: "#041510",
    bgBorder: "#0c3022",
    bgCard: "#061f17",
    bgCardHeader: "#0e382b",
    bgInput: "#010806",
    accent: "#10b981",
    accentHover: "#059669",
    textPrimary: "#ffffff",
    textSecondary: "#e2e8f0",
    textMuted: "#a1a1aa",
    bgHover: "rgba(16, 185, 129, 0.08)",
    bgActive: "rgba(16, 185, 129, 0.15)",
    bgBadgeIndigo: "#022c22",
    textBadgeIndigo: "#6ee7b7",
    bgBorderBadgeIndigo: "#0f766e"
  },
  crimson: {
    bgBody: "#080104",
    bgPanel: "#140209",
    bgBorder: "#300619",
    bgCard: "#19030f",
    bgCardHeader: "#2b061a",
    bgInput: "#080104",
    accent: "#f43f5e",
    accentHover: "#e11d48",
    textPrimary: "#ffffff",
    textSecondary: "#f1f5f9",
    textMuted: "#e2e8f0",
    bgHover: "rgba(244, 63, 94, 0.08)",
    bgActive: "rgba(244, 63, 94, 0.15)",
    bgBadgeIndigo: "#4c0519",
    textBadgeIndigo: "#fda4af",
    bgBorderBadgeIndigo: "#881337"
  },
  light: {
    bgBody: "#f4f6f9",
    bgPanel: "#ffffff",
    bgBorder: "#cbd5e1",
    bgCard: "#ffffff",
    bgCardHeader: "#e2e8f0",
    bgInput: "#ffffff",
    accent: "#4f46e5",
    accentHover: "#4338ca",
    textPrimary: "#0f172a",
    textSecondary: "#334155",
    textMuted: "#64748b",
    bgHover: "rgba(79, 70, 229, 0.05)",
    bgActive: "rgba(79, 70, 229, 0.1)",
    bgBadgeIndigo: "#e0e7ff",
    textBadgeIndigo: "#4338ca",
    bgBorderBadgeIndigo: "#c7d2fe"
  },
  'simple-box': {
    bgBody: "#f8fafc",
    bgPanel: "#ffffff",
    bgBorder: "#cbd5e1",
    bgCard: "#ffffff",
    bgCardHeader: "#f1f5f9",
    bgInput: "#f8fafc",
    accent: "#334155",
    accentHover: "#0f172a",
    textPrimary: "#0f172a",
    textSecondary: "#475569",
    textMuted: "#64748b",
    bgHover: "rgba(15, 23, 42, 0.05)",
    bgActive: "rgba(15, 23, 42, 0.1)",
    bgBadgeIndigo: "#f1f5f9",
    textBadgeIndigo: "#0f172a",
    bgBorderBadgeIndigo: "#cbd5e1"
  },
  monochrome: {
    bgBody: "#000000",
    bgPanel: "#000000",
    bgBorder: "#ffffff",
    bgCard: "#000000",
    bgCardHeader: "#1a1a1a",
    bgInput: "#000000",
    accent: "#ffffff",
    accentHover: "#e5e5e5",
    textPrimary: "#ffffff",
    textSecondary: "#f5f5f5",
    textMuted: "#a3a3a3",
    bgHover: "rgba(255, 255, 255, 0.1)",
    bgActive: "rgba(255, 255, 255, 0.2)",
    bgBadgeIndigo: "#ffffff",
    textBadgeIndigo: "#000000",
    bgBorderBadgeIndigo: "#ffffff"
  }
};

const ALL_WORKSPACE_TABS = [
  { id: 'classes', label: 'Class Builder (Roster & MCQ)', icon: Users, color: 'text-sky-400' },
  { id: 'sf1', label: 'Student Registry (SF1)', icon: FileSpreadsheet, color: 'text-amber-500' },
  { id: 'election', label: 'Campus Election Center', icon: Vote, color: 'text-rose-500' },
  { id: 'ecr', label: 'eClass Record (GradeBook)', icon: Book, color: 'text-emerald-500' },
  { id: 'adviser-summary', label: 'Adviser Summary Book', icon: Award, color: 'text-amber-400' },
  { id: 'dashboard', label: 'Metrics Dashboard', icon: LayoutDashboard, color: 'text-indigo-400' },
  { id: 'attendance', label: 'Attendance Checker', icon: CalendarDays, color: 'text-rose-400' },
  { id: 'qr-attendance', label: 'School-Wide QR Attendance', icon: QrCode, color: 'text-indigo-400 font-bold' },
  { id: 'tests', label: 'Test Creator', icon: FileText, color: 'text-amber-400' },
  { id: 'tos', label: 'TOS & Key Matrix', icon: FileSpreadsheet, color: 'text-emerald-400' },
  { id: 'mps', label: 'MPS Report Card', icon: Award, color: 'text-fuchsia-400' },
  { id: 'compare', label: 'Pre/Post-Test Analysis', icon: TrendingUp, color: 'text-teal-400' },
  { id: 'lesson', label: 'Lesson Plan Generator', icon: Sparkles, color: 'text-indigo-400' },
  { id: 'test-gen', label: 'AI TOS & Exam Builder', icon: Layers, color: 'text-emerald-400' },
  { id: 'quiz-gen', label: 'AI Quiz Master', icon: GraduationCap, color: 'text-teal-400' },
  { id: 'inventory', label: "Teacher's Made Lesson Plan and Test Bank", icon: BookOpen, color: 'text-amber-500' },
  { id: 'schedule', label: 'Teachers Schedule Manager', icon: Calendar, color: 'text-violet-400' },
  { id: 'idlar', label: 'IDLAR Generator (Accomplishment)', icon: ClipboardList, color: 'text-emerald-400' },
  { id: 'load-computation', label: 'Workload Audit (DO 005)', icon: Activity, color: 'text-violet-400', adminOnly: true },
  { id: 'print', label: 'Print Reports Center', icon: Printer, color: 'text-indigo-400' },
  { id: 'chat', label: 'School Community Chat', icon: MessageSquare, color: 'text-sky-400' },
  { id: 'user-mgmt', label: 'Personnel and School Profile', icon: ShieldCheck, color: 'text-amber-500', adminOnly: true },
  { id: 'manual', label: 'Suite Manual & Authors', icon: HelpCircle, color: 'text-indigo-400' },
];

const DEFAULT_WORKSPACE_CATEGORIES: Record<string, string[]> = {
  "GENERAL TASK": ["dashboard", "chat", "manual"],
  "TEACHERS TASK": [
    "ecr", 
    "attendance", 
    "tests", 
    "tos", 
    "mps", 
    "compare", 
    "lesson", 
    "test-gen", 
    "quiz-gen", 
    "inventory",
    "idlar"
  ],
  "SCHOOL ADMINISTRATIVE TASK": [
    "classes", 
    "sf1",
    "election", 
    "qr-attendance",
    "adviser-summary", 
    "schedule", 
    "load-computation", 
    "print"
  ],
  "SYSTEM ADMINISTRATIVE TASK": ["user-mgmt"]
};

export default function App() {
  const { user, profile, loading: authLoadingState, signOut, isAdmin, isStaff, isCustomProfile, exitCustomProfile, loginAsCustomProfile } = useAuth();
  const [isSplashVisible, setIsSplashVisible] = useState(true);
  const [isTerminalVisible, setIsTerminalVisible] = useState(false);
  const [storageMode, setStorageModeState] = useState<'firebase' | 'local'>(() => getStorageMode());
  const [teachers, setTeachers] = useState<UserProfile[]>([]);

  // Load teachers/personnel list
  useEffect(() => {
    const q = query(collection(db, 'users'), orderBy('email'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userList = snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          ...data,
          uid: data.uid || doc.id
        };
      }) as UserProfile[];
      setTeachers(userList);
    }, (error) => {
      console.warn('Error listening to users in App:', error);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const handleStorageModeChanged = () => {
      setStorageModeState(getStorageMode());
    };
    window.addEventListener('storage_mode_changed', handleStorageModeChanged);
    const unsubscribe = subscribeToStorageMode((mode) => {
      setStorageModeState(mode);
    });
    return () => {
      window.removeEventListener('storage_mode_changed', handleStorageModeChanged);
      unsubscribe();
    };
  }, []);
  // 1. STATE & PERSISTENCE
  const [classes, setClasses] = useState<Classroom[]>(() => {
    const stored = safeStorage.getItem("tm_classes");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error("Failed to parse tm_classes", e);
      }
    }
    return [];
  });

  const [tests, setTests] = useState<Test[]>(() => {
    const stored = safeStorage.getItem("tm_tests");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error("Failed to parse tm_tests", e);
      }
    }
    return [];
  });

  const [lessonPlans, setLessonPlans] = useState<any[]>(() => {
    const stored = safeStorage.getItem("tm_lesson_plans");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error("Failed to parse tm_lesson_plans", e);
      }
    }
    return [];
  });

  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(() => {
    return classes[0]?.id || "class-tle-7";
  });

  const [selectedSchoolYear, setSelectedSchoolYear] = useState<string>("ALL");
  const [showManageYears, setShowManageYears] = useState(false);
  const [newYearInput, setNewYearInput] = useState("");
  const [newYearStartDate, setNewYearStartDate] = useState("");
  const [newYearEndDate, setNewYearEndDate] = useState("");
  const [manageError, setManageError] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ year: string; details: string } | null>(null);

  const [schoolYears, setSchoolYears] = useState<string[]>(() => {
    const stored = safeStorage.getItem("tm_school_years");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      } catch (e) {
        console.error("Failed to parse school years", e);
      }
    }
    return ["SY 2026-2027", "SY 2025-2026", "SY 2024-2025", "SY 2023-2024"];
  });

  const [schoolYearConfigs, setSchoolYearConfigs] = useState<SchoolYearConfig[]>(() => {
    const stored = safeStorage.getItem("tm_school_year_configs");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        console.error("Failed to parse school year configs", e);
      }
    }
    return [
      { id: "SY 2026-2027", startDate: "2026-06-15", endDate: "2027-04-30" },
      { id: "SY 2025-2026", startDate: "2025-06-15", endDate: "2026-04-30" },
      { id: "SY 2024-2025", startDate: "2024-06-15", endDate: "2025-04-30" },
      { id: "SY 2023-2024", startDate: "2023-06-15", endDate: "2024-04-30" },
    ];
  });

  // Keep schoolYears strings in sync with schoolYearConfigs IDs
  useEffect(() => {
    const configIds = schoolYearConfigs.map(c => c.id);
    // Only update if they actually differ to prevent loops
    if (JSON.stringify(schoolYears) !== JSON.stringify(configIds)) {
      setSchoolYears(configIds);
    }
  }, [schoolYearConfigs, schoolYears]);

  const [selectedTestId, setSelectedTestId] = useState<string | null>(() => {
    return tests[0]?.id || "test-t1-s1";
  });

  // Schedule Data for Assignments & Advisory Access
  const [scheduleData, setScheduleData] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'settings', 'schedule'), (snap) => {
      if (snap.exists()) {
        setScheduleData(snap.data());
      }
    });
    return () => unsubscribe();
  }, []);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'classes' | 'tests' | 'mps' | 'tos' | 'compare' | 'print' | 'attendance' | 'qr-attendance' | 'lesson' | 'test-gen' | 'quiz-gen' | 'inventory' | 'ecr' | 'sf1' | 'manual' | 'adviser-summary' | 'user-mgmt' | 'chat' | 'schedule' | 'load-computation' | 'election' | 'idlar'>('classes');
  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [aiGeneratorInitialConfig, setAiGeneratorInitialConfig] = useState<Partial<AIExamConfig> | null>(null);

  // Readability & Theme Settings states
  const [themeScheme, setThemeScheme] = useState<'slate' | 'obsidian' | 'midnight' | 'forest' | 'crimson' | 'light' | 'monochrome' | 'simple-box'>(() => {
    return (safeStorage.getItem("tm_theme_scheme") as any) || 'slate';
  });
  const [fontScale, setFontScale] = useState<string>(() => {
    return safeStorage.getItem("tm_font_scale") || '1.1';
  });

  // Camera & Scanner Access states
  const [autoCameraAllowed, setAutoCameraAllowed] = useState<boolean>(() => isAutoCameraEnabled());
  const [cameraPermissionState, setCameraPermissionState] = useState<'granted' | 'denied' | 'prompt' | 'unsupported'>('prompt');
  const [cameraTestMessage, setCameraTestMessage] = useState<string | null>(null);

  useEffect(() => {
    getCameraPermissionStatus().then(status => {
      setCameraPermissionState(status);
    });
  }, []);

  const handleTestCamera = async () => {
    setCameraTestMessage("Requesting camera authorization...");
    const res = await testAndRequestCameraPermission();
    setCameraPermissionState(res.permissionState);
    if (res.success) {
      setCameraTestMessage(`Camera authorized! (${res.deviceCount} device${res.deviceCount > 1 ? 's' : ''} ready)`);
      setAutoCameraAllowed(true);
      setAutoCameraEnabled(true);
    } else {
      setCameraTestMessage(res.errorMessage || "Camera permission not granted.");
    }
    setTimeout(() => setCameraTestMessage(null), 5000);
  };

  // Cloud Sync Integration
  const syncData = useMemo(() => ({
    classes,
    tests,
    schoolYears,
    schoolYearConfigs,
    preferences: { themeScheme, fontScale }
  }), [classes, tests, schoolYears, schoolYearConfigs, themeScheme, fontScale]);

  const handleCloudDataLoaded = useCallback((cloudData: any) => {
    if (cloudData.classes) setClasses(cloudData.classes);
    if (cloudData.tests) setTests(cloudData.tests);
    if (cloudData.schoolYears) setSchoolYears(cloudData.schoolYears);
    if (cloudData.schoolYearConfigs) setSchoolYearConfigs(cloudData.schoolYearConfigs);
    if (cloudData.preferences) {
      if (cloudData.preferences.themeScheme) setThemeScheme(cloudData.preferences.themeScheme);
      if (cloudData.preferences.fontScale) setFontScale(cloudData.preferences.fontScale);
    }
  }, []);

  useCloudSync(syncData, handleCloudDataLoaded);
  
  // Listen to Global School Profile for Calendar Configs
  useEffect(() => {
    if (!user) return;
    const profileRef = doc(db, 'settings', 'school_profile');
    const unsubscribe = onSnapshot(profileRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.schoolYearConfigs && Array.isArray(data.schoolYearConfigs)) {
          // Only update if they differ to prevent unnecessary cycles
          setSchoolYearConfigs(prev => {
            if (JSON.stringify(prev) !== JSON.stringify(data.schoolYearConfigs)) {
              return data.schoolYearConfigs;
            }
            return prev;
          });
        }
      }
    }, (err) => {
      console.warn("Global profile calendar sync inactive:", err);
    });
    return () => unsubscribe();
  }, [user]);

  // Core Workspaces layout customization states
  const [workspaceLocked, setWorkspaceLocked] = useState<boolean>(() => {
    const stored = safeStorage.getItem("tm_workspace_locked");
    return stored === null ? true : stored === "true";
  });

  const [workspaceLayout, setWorkspaceLayout] = useState<Record<string, string[]>>(() => {
    const categories = ["GENERAL TASK", "TEACHERS TASK", "SCHOOL ADMINISTRATIVE TASK", "SYSTEM ADMINISTRATIVE TASK"];
    const stored = safeStorage.getItem("tm_workspace_layout");
    
    const getDefault = () => {
      return JSON.parse(JSON.stringify(DEFAULT_WORKSPACE_CATEGORIES));
    };

    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          // Check if all four categories exist and are arrays
          const hasAllCategories = categories.every(cat => cat in parsed && Array.isArray(parsed[cat]));
          if (hasAllCategories) {
            // Check if there are tabs in the layout
            const allTabsInLayout = new Set(Object.values(parsed).flat().filter(id => typeof id === 'string') as string[]);
            
            // If the layout is completely empty, reset to default
            if (allTabsInLayout.size === 0) {
              return getDefault();
            }

            // Find any tabs that are in ALL_WORKSPACE_TABS but missing from the current layout
            const missingTabs = ALL_WORKSPACE_TABS.filter(t => !allTabsInLayout.has(t.id));
            if (missingTabs.length > 0) {
              // Add missing tabs to their correct default category
              missingTabs.forEach(tab => {
                let targetCat = "GENERAL TASK";
                for (const cat of categories) {
                  if (DEFAULT_WORKSPACE_CATEGORIES[cat]?.includes(tab.id)) {
                    targetCat = cat;
                    break;
                  }
                }
                if (!parsed[targetCat]) {
                  parsed[targetCat] = [];
                }
                parsed[targetCat].push(tab.id);
              });
            }

            // Clean up any invalid IDs from layout
            const validIds = new Set(ALL_WORKSPACE_TABS.map(t => t.id));
            categories.forEach(cat => {
              parsed[cat] = parsed[cat].filter((id: any) => typeof id === 'string' && validIds.has(id));
            });

            return parsed;
          }
        }
      } catch (e) {
        console.error("Error parsing workspace layout", e);
      }
    }
    return getDefault();
  });

  const [draggedOverCategory, setDraggedOverCategory] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, tabId: string) => {
    e.dataTransfer.setData("text/plain", tabId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDragEnter = (e: React.DragEvent, category: string) => {
    e.preventDefault();
    setDraggedOverCategory(category);
  };

  const handleDragLeave = () => {
    setDraggedOverCategory(null);
  };

  const handleDrop = (e: React.DragEvent, targetCategory: string) => {
    e.preventDefault();
    setDraggedOverCategory(null);
    const tabId = e.dataTransfer.getData("text/plain");
    if (!tabId) return;

    setWorkspaceLayout((prev) => {
      const nextLayout: Record<string, string[]> = {};
      for (const cat in prev) {
        nextLayout[cat] = prev[cat].filter((id) => id !== tabId);
      }
      
      if (nextLayout[targetCategory]) {
        nextLayout[targetCategory] = [...nextLayout[targetCategory], tabId];
      } else {
        nextLayout[targetCategory] = [tabId];
      }

      safeStorage.setItem("tm_workspace_layout", JSON.stringify(nextLayout));
      return nextLayout;
    });
  };

  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showMatchingStatus, setShowMatchingStatus] = useState(false);
  const [matchSubject, setMatchSubject] = useState(true);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);
  const [showBackupModal, setShowBackupModal] = useState<boolean>(false);
  const [showLocalVaultModal, setShowLocalVaultModal] = useState<boolean>(false);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [parsedBackup, setParsedBackup] = useState<any>(null);
  const [backupSuccessMessage, setBackupSuccessMessage] = useState<string | null>(null);

  // 2. ACTIVE OBJECT CALCULATIONS
  const selectedClassroom = useMemo(() => {
    return classes.find(c => c.id === selectedClassroomId) || classes[0] || null;
  }, [classes, selectedClassroomId]);

  const selectedTest = useMemo(() => {
    return tests.find(t => t.id === selectedTestId) || tests[0] || null;
  }, [tests, selectedTestId]);

  // Google Drive Integration states
  const [driveUser, setDriveUser] = useState<FirebaseUser | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveLoading, setDriveLoading] = useState<boolean>(false);
  const [driveBackupFile, setDriveBackupFile] = useState<DriveBackupFile | null>(null);
  
  const [isDesignModeFullView, setIsDesignModeFullView] = useState<boolean>(false);
  const [isBrowserFullscreen, setIsBrowserFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const active = Boolean(document.fullscreenElement);
      setIsBrowserFullscreen(active);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const isMaximized = isDesignModeFullView || isBrowserFullscreen;

  const toggleMaximizeFullScreen = useCallback(async () => {
    const nextState = !isMaximized;
    setIsDesignModeFullView(nextState);
    try {
      if (nextState) {
        if (!document.fullscreenElement && document.documentElement?.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } else {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      }
    } catch {
      // Fallback silently to expanded workspace mode if browser/iframe blocks native Fullscreen API
    }
  }, [isMaximized]);

  // Auto-trigger full view for specific modules
  useEffect(() => {
    if (activeTab === 'ecr') {
      setIsDesignModeFullView(true);
    }
  }, [activeTab]);

  // Authentication State
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const stored = safeStorage.getItem("tm_require_pin");
    return stored === null ? true : stored === "true";
  });

  // Firestore Sync Effect
  useEffect(() => {
    if (!user && !profile) {
      setIsLocked(true);
    }
  }, [user, profile]);

  // Keyboard navigation for Core Workspaces sidebar menu
  const visibleWorkspaceTabs = useMemo(
    () => ALL_WORKSPACE_TABS.filter(tab => !tab.adminOnly || isAdmin),
    [isAdmin]
  );
  const navButtonRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusSidebarTabAtIndex = useCallback((index: number) => {
    const count = visibleWorkspaceTabs.length;
    if (count === 0) return;
    const normalized = ((index % count) + count) % count;
    const btn = navButtonRefs.current[normalized];
    if (btn) {
      btn.focus();
      btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [visibleWorkspaceTabs.length]);

  useEffect(() => {
    const handleGlobalSidebarShortcut = (e: KeyboardEvent) => {
      if (isLocked) return;
      // Alt+M focuses the active item in the main sidebar menu
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        if (isDesignModeFullView) {
          setIsDesignModeFullView(false);
        }
        const activeIdx = Math.max(0, visibleWorkspaceTabs.findIndex(t => t.id === activeTab));
        requestAnimationFrame(() => focusSidebarTabAtIndex(activeIdx));
        return;
      }

      // Alt+ArrowDown / Alt+ArrowUp switches workspaces directly
      if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        const count = visibleWorkspaceTabs.length;
        if (count === 0) return;
        const currentIdx = Math.max(0, visibleWorkspaceTabs.findIndex(t => t.id === activeTab));
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIdx = ((currentIdx + delta) % count + count) % count;
        const nextTab = visibleWorkspaceTabs[nextIdx];
        if (nextTab) {
          setActiveTab(nextTab.id as any);
          requestAnimationFrame(() => focusSidebarTabAtIndex(nextIdx));
        }
      }
    };

    window.addEventListener('keydown', handleGlobalSidebarShortcut);
    return () => window.removeEventListener('keydown', handleGlobalSidebarShortcut);
  }, [isLocked, isDesignModeFullView, visibleWorkspaceTabs, activeTab, focusSidebarTabAtIndex]);

  const handleSidebarKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const count = visibleWorkspaceTabs.length;
    if (count === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusSidebarTabAtIndex(idx + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusSidebarTabAtIndex(idx - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusSidebarTabAtIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusSidebarTabAtIndex(count - 1);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /^[a-z0-9]$/i.test(e.key)) {
      const char = e.key.toLowerCase();
      for (let offset = 1; offset <= count; offset++) {
        const candidateIdx = (idx + offset) % count;
        if (visibleWorkspaceTabs[candidateIdx].label.toLowerCase().startsWith(char)) {
          e.preventDefault();
          focusSidebarTabAtIndex(candidateIdx);
          break;
        }
      }
    }
  };

  const [appPin, setAppPin] = useState<string>(() => {
    return safeStorage.getItem("tm_app_pin") || "1234";
  });
  const [requirePin, setRequirePin] = useState<boolean>(() => {
    const stored = safeStorage.getItem("tm_require_pin");
    return stored === null ? true : stored === "true";
  });

  // Real-time Firestore Terminal Settings Sync
  useEffect(() => {
    // Sync terminal settings regardless of profile for login screen access
    const unsubscribe = onSnapshot(doc(db, 'settings', 'terminal'), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.pin !== undefined) {
          setAppPin(String(data.pin));
          safeStorage.setItem("tm_app_pin", String(data.pin));
        }
        if (data.requirePin !== undefined) {
          setRequirePin(data.requirePin);
          safeStorage.setItem("tm_require_pin", String(data.requirePin));
          if (data.requirePin === false) {
            setIsLocked(false);
          }
        }
      }
    }, (err) => {
      console.warn("Could not read terminal settings, falling back to local:", err);
    });
    
    return () => unsubscribe();
  }, []);

  const loadDriveBackupInfo = async (token: string) => {
    try {
      const list = await listBackupsInDrive(token);
      if (list && list.length > 0) {
        setDriveBackupFile(list[0]);
      } else {
        setDriveBackupFile(null);
      }
    } catch (err: any) {
      console.error("Failed to query Google Drive backup info:", err);
    }
  };

  useEffect(() => {
    const unsubscribe = initDriveAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
        loadDriveBackupInfo(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
        setDriveBackupFile(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleDriveSignIn = async () => {
    setDriveLoading(true);
    setBackupError(null);
    try {
      const result = await signInWithGoogleDrive();
      if (result) {
        setDriveUser(result.user);
        setDriveToken(result.accessToken);
        setBackupSuccessMessage(`Successfully connected to Google Drive for ${result.user.email}!`);
        await loadDriveBackupInfo(result.accessToken);
        setTimeout(() => setBackupSuccessMessage(null), 3000);
      }
    } catch (err: any) {
      console.error("Sign-in popup error:", err);
      const isPopupBlocked = err && (
        err.code === "auth/popup-blocked" ||
        (err.message && (
          err.message.includes("popup-blocked") ||
          err.message.includes("popup_blocked") ||
          err.message.includes("cancelled-by-user") ||
          err.message.includes("popup closed") ||
          err.message.includes("popup-closed")
        ))
      );
      if (isPopupBlocked) {
        setBackupError("Sign-in popup-blocked: The Google sign-in window was blocked by your browser because the app is running in an iframe preview. Please allow popups or open the app in a standalone new tab to authorize safely.");
      } else {
        setBackupError(err.message || "Sign-In to Google Drive failed. Please try again.");
      }
    } finally {
      setDriveLoading(false);
    }
  };

  const handleUploadToDrive = async () => {
    if (!driveToken) return;
    setDriveLoading(true);
    setBackupError(null);
    setBackupSuccessMessage(null);
    try {
      const backupData = {
        appName: "TeachersSuite",
        version: "4.0.0",
        exportedAt: new Date().toISOString(),
        classes: classes,
        tests: tests,
        schoolYears: schoolYears,
        preferences: {
          themeScheme: themeScheme,
          fontScale: fontScale
        },
        printSettings: {
          schoolName: safeStorage.getItem("print_school_name") || "",
          schoolId: safeStorage.getItem("print_school_id") || "",
          schoolAddress: safeStorage.getItem("print_school_address") || "",
          teacherName: safeStorage.getItem("print_teacher_name") || "",
          schoolHead: safeStorage.getItem("print_school_head") || "",
          schoolLogo: safeStorage.getItem("print_school_logo") || ""
        }
      };

      const result = await uploadBackupToDrive(driveToken, backupData);
      setDriveBackupFile(result);
      setBackupSuccessMessage("Successfully backed up all assessments to Google Drive cloud!");
      setTimeout(() => setBackupSuccessMessage(null), 3500);
    } catch (err: any) {
      setBackupError(err.message || "Failed to upload database to Google Drive.");
    } finally {
      setDriveLoading(false);
    }
  };

  const handleDownloadFromDrive = async () => {
    if (!driveToken || !driveBackupFile) return;
    setDriveLoading(true);
    setBackupError(null);
    setBackupSuccessMessage(null);
    try {
      const data = await downloadBackupFromDrive(driveToken, driveBackupFile.id);
      
      let recoveredClasses = data.classes || data.tm_classes;
      let recoveredTests = data.tests || data.tm_tests;
      let recoveredYears = data.schoolYears || data.tm_school_years;

      const validClasses = Array.isArray(recoveredClasses) ? recoveredClasses : null;
      const validTests = Array.isArray(recoveredTests) ? recoveredTests : null;
      const validYears = Array.isArray(recoveredYears) ? recoveredYears : null;

      if (!validClasses && !validTests && !validYears) {
        setBackupError("Invalid format: The Google Drive backup does not contain valid Classroom, Test, or School Year records.");
        setParsedBackup(null);
        return;
      }

      setParsedBackup({
        original: data,
        classes: validClasses,
        tests: validTests,
        schoolYears: validYears,
        preferences: data.preferences || null,
        printSettings: data.printSettings || null,
        exportedAt: data.exportedAt || null,
        version: data.version || null
      });

      setBackupSuccessMessage("Google Drive backup parsed. Review details and click Confirm & Restore.");
      setTimeout(() => setBackupSuccessMessage(null), 3000);
    } catch (err: any) {
      setBackupError(err.message || "Failed to download backup from Google Drive.");
    } finally {
      setDriveLoading(false);
    }
  };

  const handleDriveSignOut = async () => {
    setDriveLoading(true);
    try {
      await signOutFromGoogle();
      setBackupSuccessMessage("Successfully logged out from Google account.");
      setTimeout(() => setBackupSuccessMessage(null), 3050);
    } catch (err: any) {
      setBackupError("Sign-Out failed.");
    } finally {
      setDriveLoading(false);
    }
  };

  const [isUploadingZipToDrive, setIsUploadingZipToDrive] = useState<boolean>(false);
  const [isUploadingHtmlToDrive, setIsUploadingHtmlToDrive] = useState<boolean>(false);

  const handleUploadZipToDrive = async () => {
    if (!driveToken) return;
    setIsUploadingZipToDrive(true);
    setBackupError(null);
    setBackupSuccessMessage(null);
    try {
      const response = await fetch('/teachers_suite_offline_installer.zip');
      if (!response.ok) {
        throw new Error("Local offline zip installer build not found or could not be loaded.");
      }
      const blob = await response.blob();
      await uploadRawFileToDrive(
        driveToken, 
        "teachers_suite_offline_installer.zip", 
        "application/zip", 
        blob
      );
      setBackupSuccessMessage("Successfully uploaded cross-platform desktop ZIP installer to your Google Drive!");
      setTimeout(() => setBackupSuccessMessage(null), 3500);
    } catch (err: any) {
      setBackupError(err.message || "Failed to upload zip package to Google Drive.");
    } finally {
      setIsUploadingZipToDrive(false);
    }
  };

  const handleUploadHtmlToDrive = async () => {
    if (!driveToken) return;
    setIsUploadingHtmlToDrive(true);
    setBackupError(null);
    setBackupSuccessMessage(null);
    try {
      const response = await fetch('/standalone_offline_app.html');
      if (!response.ok) {
        throw new Error("Local standalone HTML template not found or could not be loaded.");
      }
      const blob = await response.blob();
      await uploadRawFileToDrive(
        driveToken, 
        "testmetrics_offline_app.html", 
        "text/html", 
        blob
      );
      setBackupSuccessMessage("Successfully uploaded standalone offline HTML app copy to your Google Drive!");
      setTimeout(() => setBackupSuccessMessage(null), 3500);
    } catch (err: any) {
      setBackupError(err.message || "Failed to upload standalone HTML copy to Google Drive.");
    } finally {
      setIsUploadingHtmlToDrive(false);
    }
  };

  // Global backup export function
  const handleExportBackup = () => {
    try {
      const backupData = {
        appName: "TeachersSuite",
        version: "4.0.0",
        exportedAt: new Date().toISOString(),
        classes: classes,
        tests: tests,
        schoolYears: schoolYears,
        preferences: {
          themeScheme: themeScheme,
          fontScale: fontScale
        },
        printSettings: {
          schoolName: safeStorage.getItem("print_school_name") || "",
          schoolId: safeStorage.getItem("print_school_id") || "",
          schoolAddress: safeStorage.getItem("print_school_address") || "",
          teacherName: safeStorage.getItem("print_teacher_name") || "",
          schoolHead: safeStorage.getItem("print_school_head") || "",
          schoolLogo: safeStorage.getItem("print_school_logo") || ""
        }
      };

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `teachers_suite_backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      setBackupSuccessMessage("Database backup exported successfully!");
      setTimeout(() => setBackupSuccessMessage(null), 3000);
    } catch (err) {
      setBackupError("Failed to export database backup.");
    }
  };

  // Read uploaded JSON file
  const handleFileRead = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setBackupError(null);
    setBackupSuccessMessage(null);
    const reader = new FileReader();

    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        // Resilient checking: check if classrooms, tests, or schoolYears arrays exist
        let recoveredClasses = parsed.classes || parsed.tm_classes;
        let recoveredTests = parsed.tests || parsed.tm_tests;
        let recoveredYears = parsed.schoolYears || parsed.tm_school_years;

        // Try direct arrays if the user loaded standard array dumps raw
        if (!recoveredClasses && Array.isArray(parsed) && parsed.length > 0) {
          if (parsed[0] && 'students' in parsed[0] && 'id' in parsed[0]) {
            recoveredClasses = parsed;
          } else if (parsed[0] && 'questions' in parsed[0] && 'id' in parsed[0]) {
            recoveredTests = parsed;
          }
        }

        const validClasses = Array.isArray(recoveredClasses) ? recoveredClasses : null;
        const validTests = Array.isArray(recoveredTests) ? recoveredTests : null;
        const validYears = Array.isArray(recoveredYears) ? recoveredYears : null;

        if (!validClasses && !validTests && !validYears) {
          setBackupError("Invalid format: The selected file does not appear to contain valid Classroom, Test, or School Year records.");
          setParsedBackup(null);
          return;
        }

        setParsedBackup({
          original: parsed,
          classes: validClasses,
          tests: validTests,
          schoolYears: validYears,
          preferences: parsed.preferences || null,
          printSettings: parsed.printSettings || null,
          exportedAt: parsed.exportedAt || null,
          version: parsed.version || null
        });

      } catch (err) {
        setBackupError("Failed to parse JSON file. Please ensure it is a valid backup file.");
        setParsedBackup(null);
      }
    };

    reader.readAsText(file);
  };

  // Perform full restore
  const handleConfirmRestore = () => {
    if (!parsedBackup) return;

    try {
      if (parsedBackup.schoolYears && parsedBackup.schoolYears.length > 0) {
        setSchoolYears(parsedBackup.schoolYears);
      }
      if (parsedBackup.classes && parsedBackup.classes.length > 0) {
        setClasses(parsedBackup.classes);
        setSelectedClassroomId(parsedBackup.classes[0].id);
      }
      if (parsedBackup.tests && parsedBackup.tests.length > 0) {
        setTests(parsedBackup.tests);
        setSelectedTestId(parsedBackup.tests[0].id);
      }

      // Restore preferences if available
      if (parsedBackup.preferences) {
        if (parsedBackup.preferences.themeScheme) {
          setThemeScheme(parsedBackup.preferences.themeScheme);
        }
        if (parsedBackup.preferences.fontScale) {
          setFontScale(parsedBackup.preferences.fontScale);
        }
      }

      // Restore print settings immediately
      if (parsedBackup.printSettings) {
        const ps = parsedBackup.printSettings;
        if (ps.schoolName) safeStorage.setItem("print_school_name", ps.schoolName);
        if (ps.schoolId) safeStorage.setItem("print_school_id", ps.schoolId);
        if (ps.schoolAddress) safeStorage.setItem("print_school_address", ps.schoolAddress);
        if (ps.teacherName) safeStorage.setItem("print_teacher_name", ps.teacherName);
        if (ps.schoolHead) safeStorage.setItem("print_school_head", ps.schoolHead);
        if (ps.schoolLogo) {
          safeStorage.setItem("print_school_logo", ps.schoolLogo);
        } else {
          safeStorage.removeItem("print_school_logo");
        }
      }

      setBackupSuccessMessage("Assessment database has been successfully restored!");
      setParsedBackup(null);

      // Clean up after 3 seconds
      setTimeout(() => {
        setBackupSuccessMessage(null);
      }, 3500);

    } catch (err) {
      setBackupError("An unexpected error occurred during database restoration.");
    }
  };

  // Add a new custom school/reportorial year
  const handleAddSchoolYear = () => {
    setManageError(null);
    setDeleteConfirmation(null);
    const trimmed = newYearInput.trim();
    if (!trimmed) return;

    // Auto capitalize to keep things highly uniform
    const normalized = trimmed.toUpperCase().replace(/\s+/g, ' ');

    if (schoolYears.includes(normalized)) {
      setManageError("This Reportorial Year already exists.");
      return;
    }

    if (normalized.length < 4) {
      setManageError("The year format specified is too short.");
      return;
    }

    if (!newYearStartDate) {
      setManageError("Please provide a Start Date.");
      return;
    }

    setSchoolYears(prev => [...prev, normalized]);
    setSchoolYearConfigs(prev => [
      ...prev,
      {
        id: normalized,
        startDate: newYearStartDate,
        endDate: newYearEndDate || ""
      }
    ]);
    setNewYearInput("");
    setNewYearStartDate("");
    setNewYearEndDate("");
  };

  // Delete an existing school/reportorial year safely
  const handleDeleteSchoolYear = (yearToDelete: string) => {
    setManageError(null);
    setDeleteConfirmation(null);

    if (schoolYears.length <= 1) {
      setManageError("At least one Reportorial Year must be maintained.");
      return;
    }

    const classesUsing = classes.filter(c => c.schoolYear === yearToDelete).map(c => c.name);
    const testsUsing = tests.filter(t => t.schoolYear === yearToDelete).map(t => t.title);

    if (classesUsing.length > 0 || testsUsing.length > 0) {
      const details = [...classesUsing, ...testsUsing].join(", ");
      setDeleteConfirmation({
        year: yearToDelete,
        details: `Warning: This year is currently used by: ${details}.`
      });
      return;
    }

    executeDeleteSchoolYear(yearToDelete);
  };

  const executeDeleteSchoolYear = (yearToDel: string) => {
    setSchoolYears(prev => prev.filter(y => y !== yearToDel));
    setSchoolYearConfigs(prev => prev.filter(c => c.id !== yearToDel));
    if (selectedSchoolYear === yearToDel) {
      setSelectedSchoolYear("ALL");
    }
    setDeleteConfirmation(null);
    setManageError(null);
  };

  // Dynamically calculate and sort unique school years across custom years and data objects
  const availableSchoolYears = useMemo(() => {
    const yearsSet = new Set<string>(schoolYears);
    tests.forEach(t => {
      if (t.schoolYear) {
        yearsSet.add(t.schoolYear);
      }
    });
    classes.forEach(c => {
      if (c.schoolYear) {
        yearsSet.add(c.schoolYear);
      }
    });
    return Array.from(yearsSet).sort().reverse();
  }, [schoolYears, tests, classes]);

  // Filtered list of classrooms conforming to current Reportorial Year
  const filteredClassrooms = useMemo(() => {
    if (selectedSchoolYear === "ALL") {
      return classes;
    }
    return classes.filter(c => c.schoolYear === selectedSchoolYear);
  }, [classes, selectedSchoolYear]);

  // Filtered list of tests conforming to the currently active Reportorial Year parameter
  const filteredTests = useMemo(() => {
    let list = tests;
    if (selectedSchoolYear !== "ALL") {
      list = list.filter(t => t.schoolYear === selectedSchoolYear);
    }
    
    if (matchSubject && selectedClassroom?.subject) {
      list = list.filter(t => (t.subject || '').toLowerCase() === (selectedClassroom.subject || '').toLowerCase());
    }
    
    return list;
  }, [tests, selectedSchoolYear, matchSubject, selectedClassroom]);

  // When available filtered tests change and the current selectedTestId is not inside them, auto-select the first one
  useEffect(() => {
    if (filteredTests.length > 0) {
      const match = filteredTests.find(t => t.id === selectedTestId);
      if (!match) {
        setSelectedTestId(filteredTests[0].id);
      }
    }
  }, [filteredTests, selectedTestId]);

  // Auto-align Reportorial School Year if the selected classroom or test has a school year parameter that is currently filtered out
  useEffect(() => {
    if (selectedClassroomId && selectedSchoolYear !== "ALL") {
      const targetC = classes.find(c => c.id === selectedClassroomId);
      if (targetC && targetC.schoolYear && targetC.schoolYear !== selectedSchoolYear) {
        setSelectedSchoolYear("ALL");
      }
    }
  }, [selectedClassroomId, classes, selectedSchoolYear]);

  useEffect(() => {
    if (selectedTestId && selectedSchoolYear !== "ALL") {
      const targetT = tests.find(t => t.id === selectedTestId);
      if (targetT && targetT.schoolYear && targetT.schoolYear !== selectedSchoolYear) {
        setSelectedSchoolYear("ALL");
      }
    }
  }, [selectedTestId, tests, selectedSchoolYear]);

  // When available filtered classrooms change and the current selectedClassroomId is not inside them, auto-select the first one
  useEffect(() => {
    if (filteredClassrooms.length > 0) {
      const match = filteredClassrooms.find(c => c.id === selectedClassroomId);
      if (!match) {
        setSelectedClassroomId(filteredClassrooms[0].id);
      }
    }
  }, [filteredClassrooms, selectedClassroomId]);

  // Auto-save key application state to local storage (consolidated and debounced)
  useEffect(() => {
    const handler = setTimeout(() => {
      safeStorage.setItem("tm_classes", JSON.stringify(classes));
      safeStorage.setItem("tm_lesson_plans", JSON.stringify(lessonPlans));
      safeStorage.setItem("tm_tests", JSON.stringify(tests));
      safeStorage.setItem("tm_school_years", JSON.stringify(schoolYears));
      safeStorage.setItem("tm_school_year_configs", JSON.stringify(schoolYearConfigs));
      safeStorage.setItem("tm_theme_scheme", themeScheme);
      safeStorage.setItem("tm_font_scale", fontScale.toString());
    }, 1000);
    return () => clearTimeout(handler);
  }, [classes, lessonPlans, tests, schoolYears, schoolYearConfigs, themeScheme, fontScale]);

  // If questions change, safeguard selected question ID
  useEffect(() => {
    if (selectedTest && selectedTest.questions.length > 0) {
      const ids = selectedTest.questions.map(q => q.id);
      if (!selectedQuestionId || !ids.includes(selectedQuestionId)) {
        setSelectedQuestionId(selectedTest.questions[0].id);
      }
    } else {
      setSelectedQuestionId(null);
    }
  }, [selectedTest, selectedQuestionId]);

  // 3. SEAMLESS PSYCHOMETRIC ENGINE PIPELINE
  const questions = useMemo(() => {
    return selectedTest ? selectedTest.questions : [];
  }, [selectedTest]);

  const students = useMemo(() => {
    return selectedClassroom ? selectedClassroom.students : [];
  }, [selectedClassroom]);

  const { metrics, statistics } = useMemo(() => {
    return performItemAnalysis(questions, students);
  }, [questions, students]);

  const selectedItem = useMemo(() => {
    if (metrics.length === 0) return null;
    const found = metrics.find((m) => m.questionId === selectedQuestionId);
    return found || metrics[0];
  }, [metrics, selectedQuestionId]);

  // 4. ACTION HANDLERS
  const updateClassroomsList = (newClasses: Classroom[]) => {
    setClasses(newClasses);
  };

  const updateTestsList = (newTests: Test[]) => {
    setTests(newTests);
  };

  const handleSaveLessonPlan = (plan: any) => {
    setLessonPlans(prev => {
      const existing = prev.findIndex(p => p.id === plan.id);
      if (existing >= 0) {
        const next = [...prev];
        next[existing] = plan;
        return next;
      }
      return [...prev, plan];
    });
  };

  const handleDeleteLessonPlan = (id: string) => {
    setLessonPlans(prev => prev.filter(p => p.id !== id));
  };

  const handleDeleteTest = (id: string) => {
    setTests(prev => {
      const updated = prev.filter(t => t.id !== id);
      if (selectedTestId === id) {
        setSelectedTestId(updated.length > 0 ? updated[0].id : null);
      }
      return updated;
    });
  };

  const handleSaveTestFromAI = (
    testData: { 
      id?: string, 
      title: string, 
      subject: string, 
      gradingPeriod: string, 
      questions: any[],
      testCategory?: 'graded' | 'non-graded',
      linkedGradesheetColumn?: string,
      schoolYear?: string
    }, 
    targetTab: 'tests' | 'tos' | 'inventory' | 'none' = 'tests'
  ) => {
    // Ensure questions is a valid array to prevent crashes in TestCreator/TOSBuilder
    const validQuestions = Array.isArray(testData.questions) ? testData.questions : [];
    
    const existingId = testData.id || selectedTestId;
    const testExists = existingId ? tests.some(t => t.id === existingId) : false;

    if (existingId && testExists) {
      // Update existing test
      const updatedTests = tests.map(t => {
        if (t.id === existingId) {
          return {
            ...t,
            title: testData.title,
            subject: testData.subject || t.subject,
            gradingPeriod: testData.gradingPeriod || t.gradingPeriod,
            questions: validQuestions,
            testCategory: testData.testCategory !== undefined ? testData.testCategory : t.testCategory,
            linkedGradesheetColumn: testData.linkedGradesheetColumn !== undefined ? testData.linkedGradesheetColumn : t.linkedGradesheetColumn,
            schoolYear: testData.schoolYear !== undefined ? testData.schoolYear : t.schoolYear,
            createdAt: t.createdAt || Date.now() // Preserve existing or set if missing
          };
        }
        return t;
      });
      setTests(updatedTests);
      setSelectedTestId(existingId);
    } else {
      // Create new test
      const now = Date.now();
      const newTest: Test = {
        id: `ai-test-${now}`,
        title: testData.title,
        subject: testData.subject || "Generated Content",
        schoolYear: testData.schoolYear !== undefined ? testData.schoolYear : (selectedSchoolYear === "ALL" ? "" : selectedSchoolYear),
        gradingPeriod: testData.gradingPeriod,
        questions: validQuestions,
        testCategory: testData.testCategory || 'graded',
        linkedGradesheetColumn: testData.linkedGradesheetColumn,
        createdAt: now
      };
      const updatedTests = [...tests, newTest];
      setTests(updatedTests);
      setSelectedTestId(newTest.id);
    }
    if (targetTab !== 'none') {
      setActiveTab(targetTab);
    }
  };

  // Import custom student files
  const handleDataParsed = (newQuestions: Question[], newStudents: Student[]) => {
    const now = Date.now();
    const freshClassId = `imported-class-${now}`;
    const freshTestId = `imported-test-${now}`;

    const newClassroom: Classroom = {
      id: freshClassId,
      name: `Imported Class Roster (${newStudents.length} Students)`,
      gradeLevel: "10",
      students: newStudents
    };

    const newTest: Test = {
      id: freshTestId,
      title: `Imported Test Sheet (${newQuestions.length} Items)`,
      subject: "Cognitive Domain",
      questions: newQuestions,
      createdAt: now
    };

    setClasses(prev => [newClassroom, ...prev]);
    setTests(prev => [newTest, ...prev]);

    setSelectedClassroomId(freshClassId);
    setSelectedTestId(freshTestId);

    if (newQuestions.length > 0) {
      setSelectedQuestionId(newQuestions[0].id);
    }

    setActiveTab('dashboard');
  };

  const handleBulkDeleteTests = (ids: string[]) => {
    setTests(prev => {
      const updated = prev.filter(t => !ids.includes(t.id));
      if (selectedTestId && ids.includes(selectedTestId)) {
        const remaining = updated;
        setSelectedTestId(remaining.length > 0 ? remaining[0].id : null);
      }
      return updated;
    });
  };

  const handleBulkDeleteLessons = (ids: string[]) => {
    setLessonPlans(prev => prev.filter(lp => !ids.includes(lp.id)));
  };

  const handleDownloadCSV = () => {
    if (metrics.length === 0) return;
    
    let csvContent = 'Item ID,Topic / Competency,Correct Key,Difficulty Index (p),Difficulty Level,Discrimination Index (D),Discrimination Quality,Point-Biserial r,Flagged,Advisory Recommendation\n';
    
    metrics.forEach((item) => {
      const cleanAdvisory = item.recommendations[0].replace(/"/g, '""');
      csvContent += `${item.questionId},"${item.topic}",${item.correctResponse},${item.difficultyIndex.toFixed(3)},${item.difficultyLabel},${item.discriminationIndex.toFixed(3)},${item.discriminationLabel},${item.pointBiserial.toFixed(3)},${item.flagged ? 'YES' : 'NO'},"${cleanAdvisory}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `TeachersSuite_Item_Analysis_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Flagged item count
  const flaggedItemsCount = useMemo(() => {
    return metrics.filter(m => m.flagged).length;
  }, [metrics]);

  const activeColorValues = themeColorsMap[themeScheme] || themeColorsMap.slate;

  // Helper to render the database backup and restore dialog
  const renderBackupModal = () => {
    const totalStudents = classes.reduce((sum, c) => sum + (c.students?.length || 0), 0);

    return (
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div 
          style={{
            backgroundColor: 'var(--bg-panel)',
            borderColor: 'var(--bg-border)',
            color: 'var(--text-primary)',
          }}
          className="border border-slate-800 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col transition-all duration-300 animate-fade-in"
        >
          {/* Modal Header */}
          <div className="p-6 border-b border-slate-850 border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-650 bg-indigo-600 text-white p-2.5 rounded-xl">
                <Database size={22} />
              </div>
              <div>
                <h3 className="text-lg font-black tracking-tight text-white leading-tight">
                  Global Database Backup & Recovery
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Manage persistent local storage records and backup files.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowBackupModal(false);
                setParsedBackup(null);
                setBackupError(null);
              }}
              className="text-slate-400 hover:text-white p-1.5 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              <XCircle size={20} />
            </button>
          </div>

          <div className="p-6 space-y-6 flex-1">
            {/* Success Toast / Notification Banner inside Modal */}
            {backupSuccessMessage && (
              <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-bold rounded-xl">
                <CheckCircle size={18} />
                <span>{backupSuccessMessage}</span>
              </div>
            )}

            {/* Error Toast / Notification Banner inside Modal */}
            {backupError && (
              <div className="flex items-start gap-3 p-4 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm font-bold rounded-xl font-sans">
                <AlertOctagon size={18} className="shrink-0 mt-0.5" />
                <div className="space-y-2 flex-1">
                  <span>{backupError}</span>
                  {backupError.includes("popup-blocked") && (
                    <div className="pt-1 flex items-center gap-2">
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white rounded-lg text-xs font-bold transition-all shadow-xs"
                      >
                        Open in Standalone Tab ↗
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Current Database Profile Grid */}
            <div className="space-y-2">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
                1. System Database Inventory
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-950/60 p-4 border border-slate-800 rounded-xl text-center">
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block font-mono">School Years</span>
                  <span className="text-lg font-black text-white">{schoolYears.length}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block font-mono">Classrooms</span>
                  <span className="text-lg font-black text-white">{classes.length}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block font-mono">Tests & TOS</span>
                  <span className="text-lg font-black text-white">{tests.length}</span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block font-mono">Students</span>
                  <span className="text-lg font-black text-white">{totalStudents}</span>
                </div>
              </div>
            </div>

            {/* Security & Access Section */}
            <div className="space-y-3 p-5 border border-slate-800 rounded-2xl bg-slate-950/20">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  <span>Security & Access Control</span>
                </h4>
                <div className="flex items-center gap-2">
                  <label className="text-[10px] font-bold text-slate-500 uppercase">Require PIN:</label>
                  <button 
                    onClick={async () => {
                      const newVal = !requirePin;
                      setRequirePin(newVal);
                      safeStorage.setItem("tm_require_pin", String(newVal));
                      if (isAdmin) {
                        try {
                          await setDoc(doc(db, 'settings', 'terminal'), { requirePin: newVal }, { merge: true });
                        } catch (err) {
                          console.error("Failed to sync requirePin to firestore:", err);
                        }
                      }
                    }}
                    className={`w-10 h-5 rounded-full transition-all relative ${requirePin ? 'bg-indigo-600' : 'bg-slate-800'}`}
                  >
                    <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${requirePin ? 'left-6' : 'left-1'}`} />
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="flex-1 space-y-1">
                  <p className="text-xs text-slate-200 font-bold">Access PIN Code</p>
                  <p className="text-[10px] text-slate-500 leading-relaxed">Set a 4-digit numeric code to protect your student records and exam data from unauthorized access on this device.</p>
                </div>
                <div className="flex items-center gap-2">
                  <input 
                    type="password"
                    maxLength={4}
                    placeholder="****"
                    value={appPin}
                    onChange={async (e) => {
                      const val = e.target.value.replace(/[^0-9]/g, '');
                      if (val.length <= 4) {
                        setAppPin(val);
                        safeStorage.setItem("tm_app_pin", val);
                        if (val.length === 4 && isAdmin) {
                          try {
                            await setDoc(doc(db, 'settings', 'terminal'), { pin: val }, { merge: true });
                          } catch (err) {
                            console.error("Failed to sync pin to firestore:", err);
                          }
                        }
                      }
                    }}
                    className="w-24 h-10 bg-slate-950 border border-slate-800 rounded-xl text-center text-white font-mono text-lg tracking-widest focus:ring-2 focus:ring-indigo-500/30 outline-none"
                  />
                  <div className="bg-slate-900 p-2 rounded-lg text-slate-500" title="4-digit numeric PIN only">
                    <Lock size={16} />
                  </div>
                </div>
              </div>
            </div>

            {/* Save / Export Section */}
            <div className="space-y-3 p-4 bg-indigo-950/20 border border-indigo-900/30 rounded-xl flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1 text-left w-full">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Download size={16} className="text-indigo-400" />
                  <span>Download System Backup</span>
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Export all classrooms, student rosters, exam sheets, corrections, and school years inside a standalone .JSON file.
                </p>
              </div>
              <button
                onClick={handleExportBackup}
                className="w-full md:w-auto px-5 py-3 bg-indigo-650 hover:bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0"
              >
                <Download size={14} />
                <span>Save Database Backup</span>
              </button>
            </div>

            {/* Google Drive Cloud Synchronization Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Cloud size={14} className="text-indigo-400" />
                <span>2. Google Drive Cloud Synchronization</span>
              </h4>

              {!driveUser ? (
                <div className="p-5 border border-slate-800 rounded-xl bg-slate-950/40 text-center space-y-4">
                  <div className="max-w-md mx-auto space-y-1">
                    <p className="text-sm font-bold text-slate-200">Connect Google Account</p>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Store your assessment matrices securely on your personal Google Drive account.
                      Never lose your classrooms, student roster configurations, or exam results.
                    </p>
                  </div>

                  {/* High Quality GSI Button matching specifications */}
                  <div className="flex justify-center">
                    <button 
                      onClick={handleDriveSignIn}
                      disabled={driveLoading}
                      className="gsi-material-button group relative overflow-hidden transition-all duration-300 font-sans cursor-pointer bg-slate-900 border border-slate-700 hover:bg-slate-800 rounded-xl px-4 py-2.5 text-sm font-bold text-slate-200 active:scale-[0.98]"
                    >
                      <div className="gsi-material-button-state"></div>
                      <div className="gsi-material-button-content-wrapper flex items-center justify-center gap-3">
                        <div className="gsi-material-button-icon shrink-0">
                          <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-5 h-5 block">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                            <path fill="none" d="M0 0h48v48H0z"></path>
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents">Sign in with Google</span>
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 border border-slate-800 rounded-xl bg-slate-950/20 space-y-4">
                  {/* Connected Profile Identity */}
                  <div className="flex items-center justify-between gap-3 border-b border-slate-800/60 pb-3">
                    <div className="flex items-center gap-2.5">
                      {driveUser.photoURL ? (
                        <img 
                          src={driveUser.photoURL} 
                          alt={driveUser.displayName || "Google User"} 
                          className="w-10 h-10 rounded-full border border-slate-700"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center font-black text-white text-sm">
                          {driveUser.email?.[0].toUpperCase() || "G"}
                        </div>
                      )}
                      <div className="text-left">
                        <p className="text-sm font-black text-white leading-tight">
                          {driveUser.displayName || "Google Classroom Account"}
                        </p>
                        <p className="text-xs text-slate-400 font-mono">
                          {driveUser.email}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleDriveSignOut}
                      className="text-slate-400 hover:text-rose-400 p-2 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                      title="Disconnect Google Account"
                    >
                      <LogOut size={16} />
                    </button>
                  </div>

                  {/* Actions Area */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Upload Cloud Button */}
                    <button
                      onClick={handleUploadToDrive}
                      disabled={driveLoading}
                      className="px-4 py-3 bg-indigo-650 hover:bg-indigo-600 disabled:bg-slate-850 disabled:text-slate-500 font-bold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2.5 transition-all text-white"
                    >
                      <CloudUpload size={16} className={driveLoading ? "animate-pulse" : ""} />
                      <span>{driveLoading ? "Syncing..." : "Back up to Drive"}</span>
                    </button>

                    {/* Restore Cloud Button */}
                    <button
                      onClick={handleDownloadFromDrive}
                      disabled={driveLoading || !driveBackupFile}
                      className="px-4 py-3 bg-slate-900 border border-slate-800 hover:bg-slate-850 disabled:bg-slate-950 disabled:border-slate-905 disabled:text-slate-600 font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer flex items-center justify-center gap-2.5 transition-all text-slate-200"
                    >
                      <CloudDownload size={16} className={driveLoading ? "animate-pulse" : ""} />
                      <span>Scan & Restore</span>
                    </button>
                  </div>

                  {/* Server Backup Metadata Label */}
                  <div className="p-3 bg-slate-950/70 border border-slate-800 rounded-lg text-xs leading-relaxed flex items-center justify-between text-slate-400 font-mono">
                    <span>Google Drive Cloud File status:</span>
                    {driveBackupFile ? (
                      <span className="text-emerald-400 font-black flex items-center gap-1">
                        <CheckCircle size={12} />
                        Found (Saved {new Date(driveBackupFile.modifiedTime).toLocaleString()})
                      </span>
                    ) : (
                      <span className="text-amber-400 font-black">
                        No backup found in Google Drive
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Offline App installer & standalone HTML package */}
            <div className="space-y-4 border border-slate-800/60 p-5 rounded-2xl bg-indigo-950/5">
              <div className="space-y-1 text-left">
                <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Globe size={14} className="text-indigo-400" />
                  <span>3. Standalone Portability & Deployable Installers</span>
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed font-sans">
                  Port this application as a locally hosted standalone app to run on **Windows 11** and **Linux Mint** with completely offline operation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Option 1: ZIP Archive Bundle */}
                <div className="p-4 border border-slate-800 bg-slate-950/40 rounded-xl space-y-4 flex flex-col justify-between text-left">
                  <div className="space-y-2">
                    <div>
                      <span className="px-2 py-0.5 bg-indigo-950 text-indigo-400 border border-indigo-900 rounded-md text-[9px] uppercase font-bold font-mono tracking-wider">
                        Windows 11 / Linux Mint Package
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-white uppercase tracking-wide">
                      Cross-Platform Desktop Zip Package
                    </h5>
                    <p className="text-[11px] text-slate-400 leading-normal font-sans font-semibold">
                      Includes single-click startup scripts (<code className="text-indigo-400 text-[10px]">.bat</code> and <code className="text-indigo-400 text-[10px]">.sh</code>) to automatically run a local server and load the dashboard on your machine.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2">
                    {/* Native Link Download */}
                    <a
                      href="/teachers_suite_offline_installer.zip"
                      download="teachers_suite_offline_installer.zip"
                      className="w-full text-center px-4 py-2.5 bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98] decoration-none hover:no-underline"
                    >
                      <Download size={14} />
                      <span>Download ZIP Installer</span>
                    </a>

                    {/* Save Package to Google Drive */}
                    {driveUser ? (
                      <button
                        onClick={handleUploadZipToDrive}
                        disabled={isUploadingZipToDrive}
                        className="w-full px-4 py-2.5 bg-indigo-650 hover:bg-indigo-600 disabled:bg-slate-850 disabled:text-slate-500 font-bold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all text-white active:scale-[0.98]"
                      >
                        <CloudUpload size={14} className={isUploadingZipToDrive ? "animate-pulse" : ""} />
                        <span>{isUploadingZipToDrive ? "Uploading ZIP..." : "Save ZIP to Google Drive"}</span>
                      </button>
                    ) : (
                      <div className="text-center text-[10px] text-slate-500 font-semibold italic bg-slate-950/20 p-2 rounded-lg border border-dashed border-slate-850 font-sans">
                        Connect Google Account above to export installers to Drive.
                      </div>
                    )}
                  </div>
                </div>

                {/* Option 2: Standalone Single HTML File */}
                <div className="p-4 border border-slate-800 bg-slate-950/40 rounded-xl space-y-4 flex flex-col justify-between text-left">
                  <div className="space-y-2">
                    <div>
                      <span className="px-2 py-0.5 bg-emerald-950 text-emerald-400 border border-emerald-900 rounded-md text-[9px] uppercase font-bold font-mono tracking-wider">
                        Single-File Bundle (Zero Setup)
                      </span>
                    </div>
                    <h5 className="text-xs font-bold text-white uppercase tracking-wide">
                      Standalone Webapp HTML File
                    </h5>
                    <p className="text-[11px] text-slate-400 leading-normal font-sans font-semibold">
                      A completely self-contained single-file template with inlined styles and scripts. Run instantly by double-clicking without a server or helper tools.
                    </p>
                  </div>

                  <div className="space-y-2 pt-2">
                    {/* Native Link Download */}
                    <a
                      href="/standalone_offline_app.html"
                      download="testmetrics_offline_app.html"
                      className="w-full text-center px-4 py-2.5 bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-200 font-bold text-xs uppercase tracking-wider rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all active:scale-[0.98] decoration-none hover:no-underline"
                    >
                      <Download size={14} />
                      <span>Download HTML App</span>
                    </a>

                    {/* Save Single HTML to Google Drive */}
                    {driveUser ? (
                      <button
                        onClick={handleUploadHtmlToDrive}
                        disabled={isUploadingHtmlToDrive}
                        className="w-full px-4 py-2.5 bg-emerald-650 hover:bg-emerald-600 disabled:bg-slate-850 disabled:text-slate-500 font-bold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer flex items-center justify-center gap-2 transition-all text-white active:scale-[0.98]"
                      >
                        <CloudUpload size={14} className={isUploadingHtmlToDrive ? "animate-pulse" : ""} />
                        <span>{isUploadingHtmlToDrive ? "Uploading HTML..." : "Save HTML to Google Drive"}</span>
                      </button>
                    ) : (
                      <div className="text-center text-[10px] text-slate-500 font-semibold italic bg-slate-950/20 p-2 rounded-lg border border-dashed border-slate-850 font-sans">
                        Connect Google Account above to export installers to Drive.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Restore / Import Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
                4. Restore & Overwrite Database
              </h4>
              
              {!parsedBackup ? (
                <div className="relative border-2 border-dashed border-slate-800 hover:border-indigo-500/50 rounded-xl p-8 bg-slate-950/20 text-center transition-all cursor-pointer">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileRead}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="space-y-2 pointer-events-none">
                    <div className="flex justify-center text-slate-400 mb-1">
                      <Upload size={28} className="text-indigo-400 animate-pulse" />
                    </div>
                    <div className="text-sm font-bold text-slate-200">
                      Drag & Drop backup file or <span className="text-indigo-400 font-extrabold underline decoration-indigo-400/40">Browse files</span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-semibold font-mono">
                      Accepts only standard .JSON backups exported from Teacher's Suite v7.4.0-PRO
                    </p>
                  </div>
                </div>
              ) : (
                <div className="border-2 border-amber-500/35 bg-amber-950/20 p-5 rounded-xl space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="bg-amber-950 border border-amber-900/60 text-amber-400 p-2 rounded-lg shrink-0 mt-0.5 animate-pulse">
                      <AlertOctagon size={18} />
                    </div>
                    <div className="space-y-1">
                      <h5 className="text-sm font-black text-amber-400 uppercase tracking-wide leading-tight">
                        Awaiting Restoration Approval
                      </h5>
                      <p className="text-xs text-slate-300 leading-relaxed font-semibold">
                        A valid backup file has been parsed. Restoring it will overwrite your local persistent database collections.
                      </p>
                    </div>
                  </div>

                  {/* Backup metadata summary */}
                  <div className="bg-slate-950/70 p-4 border border-slate-800 rounded-lg text-xs space-y-2.5 font-mono">
                    <div className="flex flex-col sm:flex-row justify-between gap-1">
                      <span className="text-slate-500 font-bold">EXPORTED TIMESTAMP:</span>
                      <span className="text-white font-black">
                        {parsedBackup.exportedAt ? new Date(parsedBackup.exportedAt).toLocaleString() : "Unknown"}
                      </span>
                    </div>
                    <div className="border-t border-slate-800/60 my-2" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4">
                      <div className="flex justify-between items-center sm:border-r sm:border-slate-800/40 sm:pr-4">
                        <span className="text-slate-500 font-bold">CLASSROOMS:</span>
                        <span className="text-emerald-400 font-black">{parsedBackup.classes ? parsedBackup.classes.length : 0} classes</span>
                      </div>
                      <div className="flex justify-between items-center sm:pl-1">
                        <span className="text-slate-500 font-bold">TEST LAYOUTS:</span>
                        <span className="text-emerald-400 font-black">{parsedBackup.tests ? parsedBackup.tests.length : 0} tests</span>
                      </div>
                      <div className="flex justify-between items-center sm:border-r sm:border-slate-800/40 sm:pr-4">
                        <span className="text-slate-500 font-bold">SCHOOL YEARS:</span>
                        <span className="text-emerald-400 font-black">{parsedBackup.schoolYears ? parsedBackup.schoolYears.length : 0} items</span>
                      </div>
                      <div className="flex justify-between items-center sm:pl-1">
                        <span className="text-slate-500 font-bold">PRINT SETUP:</span>
                        <span className="text-emerald-400 font-black">{parsedBackup.printSettings ? "Included" : "N/A"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 pt-1.5">
                    <button
                      onClick={handleConfirmRestore}
                      className="flex-1 px-4 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <CheckCircle size={14} />
                      <span>Confirm & Restore Database</span>
                    </button>
                    <button
                      onClick={() => {
                        setParsedBackup(null);
                        setBackupError(null);
                      }}
                      className="px-4 py-3 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Trash2 size={14} />
                      <span>Cancel</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <div className="p-4 bg-slate-950 border-t border-slate-850 border-slate-800 flex justify-end">
            <button
              onClick={() => {
                setShowBackupModal(false);
                setParsedBackup(null);
                setBackupError(null);
              }}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer font-sans"
            >
              Close Workspace
            </button>
          </div>
        </div>
      </div>
    );
  };

  const appStyles = {
    "--font-scale": fontScale,
    "--bg-body": activeColorValues.bgBody,
    "--bg-panel": activeColorValues.bgPanel,
    "--bg-border": activeColorValues.bgBorder,
    "--bg-card": activeColorValues.bgCard,
    "--bg-card-header": activeColorValues.bgCardHeader,
    "--bg-input": activeColorValues.bgInput,
    "--color-accent": activeColorValues.accent,
    "--color-accent-hover": activeColorValues.accentHover,
    "--text-primary": activeColorValues.textPrimary,
    "--text-secondary": activeColorValues.textSecondary,
    "--text-muted": activeColorValues.textMuted,
    "--bg-hover": activeColorValues.bgHover,
    "--bg-active": activeColorValues.bgActive,
    "--bg-badge-indigo": activeColorValues.bgBadgeIndigo,
    "--text-badge-indigo": activeColorValues.textBadgeIndigo,
    "--bg-border-badge-indigo": activeColorValues.bgBorderBadgeIndigo,
    backgroundColor: "var(--bg-body)",
    color: "var(--text-primary)",
    transition: "background-color 0.25s ease, color 0.25s ease"
  } as CSSProperties;

  if (authLoadingState) {
    return (
      <div className="fixed inset-0 bg-slate-950 flex items-center justify-center z-[200]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
          <span className="text-slate-500 font-black uppercase tracking-widest text-xs">Synchronizing Identity...</span>
        </div>
      </div>
    );
  }

  if (isLocked) {
    return (
      <LoginScreen 
        storedPin={appPin} 
        onUnlock={() => setIsLocked(false)} 
        loginAsCustomProfile={loginAsCustomProfile}
        mode="admin"
      />
    );
  }

  return (
      <div 
        style={appStyles}
        className={`min-h-screen flex flex-col lg:flex-row font-sans selection:bg-indigo-600 selection:text-white transition-all duration-300 ${themeScheme === 'light' || themeScheme === 'simple-box' ? 'theme-light-mode' : ''} ${themeScheme === 'monochrome' ? 'theme-monochrome-mode' : ''} ${themeScheme === 'simple-box' ? 'theme-simple-box-mode' : ''}`}
      >
        {/* Floating Exit Full Screen Button */}
        {isMaximized && (
          <div className="fixed top-4 right-4 z-[200] no-print animate-fade-in">
            <button
              type="button"
              onClick={toggleMaximizeFullScreen}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl shadow-2xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer border border-indigo-400/40"
              title="Exit Full Screen View (Restore Sidebar)"
            >
              <Minimize2 size={16} />
              <span>Exit Full Screen</span>
            </button>
          </div>
        )}
        
        {/* 1. LEFT SIDEBAR */}
      {!isDesignModeFullView && (
      <aside 
        style={{
          backgroundColor: '#000000',
          borderColor: '#262626',
          transition: 'background-color 0.25s ease, border-color 0.25s ease'
        }}
        className="no-print w-full lg:w-85 border-b lg:border-b-0 lg:border-r bg-black flex flex-col shrink-0 lg:sticky lg:top-0 lg:h-screen lg:max-h-screen lg:overflow-hidden"
      >
        
        {/* Branding Title */}
        <div className="p-6 border-b border-neutral-800 bg-black flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 text-white p-3 rounded-2xl shadow-lg flex items-center justify-center">
              <GraduationCap size={28} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-lg font-black tracking-tight text-white font-sans">
                  Teacher's Suite
                </h1>
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-indigo-950 border border-indigo-900 text-indigo-400 font-mono">
                  v7.4.0-PRO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-semibold">
                Item Analysis & Performance Workspace
              </p>
            </div>
          </div>
        </div>

        {/* User Identity Section */}
        {user && (
          <div className="p-4 border-b border-neutral-800 bg-black shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 overflow-hidden">
                <div className="w-10 h-10 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center font-black text-indigo-400 shrink-0">
                  {user.email?.[0].toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-black text-white truncate leading-none">
                      {user.displayName || user.email?.split('@')[0]}
                    </p>
                    <span className={`text-[8px] font-black px-1.5 py-0.5 rounded uppercase tracking-tighter ${
                      isAdmin ? 'bg-amber-500/20 text-amber-500 border border-amber-500/30' : 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                    }`}>
                      {profile?.role || 'Teacher'}
                    </span>
                  </div>
                  <p className="text-[9px] text-slate-500 font-mono truncate mt-1">
                    {user.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {isCustomProfile && (
                  <button
                    onClick={exitCustomProfile}
                    className="p-2 text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-all cursor-pointer"
                    title="Exit Terminal Mode (Return to Admin)"
                  >
                    <ShieldCheck size={16} />
                  </button>
                )}
                <button
                  onClick={signOut}
                  className="p-2 text-slate-500 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Global Selectors Panel - Frozen View inside the Sidebar */}
        <div className="p-5 border-b border-neutral-800 space-y-4 bg-black shrink-0 lg:max-h-[48vh] lg:overflow-y-auto custom-theme-scrollbar">
          <h2 className="text-xs uppercase font-extrabold tracking-widest text-slate-400 font-mono">
            Analysis Parameters
          </h2>

          {/* Reportorial / School Year Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                <Calendar size={16} className="text-amber-500" />
                <span>Reportorial Year:</span>
              </label>
              <button
                onClick={() => setShowManageYears(!showManageYears)}
                className="text-[11px] font-bold text-amber-500 hover:text-amber-400 hover:underline cursor-pointer transition-colors"
                title="Manage Reportorial Years List"
              >
                {showManageYears ? "Close" : "Manage"}
              </button>
            </div>

            <select
              className="text-sm lg:text-base font-bold w-full px-4 py-3 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl outline-none text-slate-200 cursor-pointer transition-colors focus:ring-2 focus:ring-amber-500/30"
              value={selectedSchoolYear}
              onChange={e => setSelectedSchoolYear(e.target.value)}
              id="select-dashboard-school-year"
            >
              <option value="ALL">All School Years</option>
              {availableSchoolYears.map(sy => (
                <option key={sy} value={sy}>{sy}</option>
              ))}
            </select>

            {/* Expander to Add & Delete Years */}
            {showManageYears && (
              <div className="p-3 bg-slate-950 border border-slate-800/80 rounded-xl space-y-3 mt-2 animate-fade-in text-xs">
                <div className="font-extrabold text-slate-400 font-mono text-[10px] uppercase">
                  Add / Delete Reportorial Years
                </div>

                {/* Insertion Field */}
                <div className="space-y-2">
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="e.g. SY 2026-2027"
                      className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-slate-200 outline-none text-xs focus:border-amber-500"
                      value={newYearInput}
                      onChange={e => {
                        setNewYearInput(e.target.value);
                        if (manageError) setManageError(null);
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSchoolYear();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleAddSchoolYear}
                      className="bg-amber-600 hover:bg-amber-500 text-slate-950 hover:text-white font-bold px-3 py-1.5 rounded-lg text-xs transition-colors cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-500 px-1">Start Date</label>
                      <input
                        type="date"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 outline-none text-[10px] focus:border-amber-500"
                        value={newYearStartDate}
                        onChange={e => setNewYearStartDate(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[9px] uppercase font-bold text-slate-500 px-1">End Date</label>
                      <input
                        type="date"
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 outline-none text-[10px] focus:border-amber-500"
                        value={newYearEndDate}
                        onChange={e => setNewYearEndDate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* Inline Error Display */}
                {manageError && (
                  <div className="text-[11px] font-semibold text-rose-400 bg-rose-950/40 p-2 rounded-lg border border-rose-900/30">
                    {manageError}
                  </div>
                )}

                {/* Inline Confirmation Display */}
                {deleteConfirmation && (
                  <div className="p-2.5 bg-amber-950/45 border border-amber-900/40 rounded-lg text-[11px] text-amber-200 space-y-2">
                    <p className="font-semibold leading-relaxed text-red-300">{deleteConfirmation.details}</p>
                    <p className="font-bold">Are you absolutely sure you want to delete {deleteConfirmation.year}?</p>
                    <div className="flex gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => executeDeleteSchoolYear(deleteConfirmation.year)}
                        className="bg-rose-600 hover:bg-rose-500 text-white font-bold px-2.5 py-1 rounded transition-colors cursor-pointer"
                      >
                        Yes, Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmation(null)}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-305 font-bold px-2.5 py-1 rounded transition-colors cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-1 text-[10px] text-slate-500 italic flex items-center gap-1.5 px-1">
                  <Info size={10} className="text-indigo-400" />
                  <span>Full calendar & term dates can be managed in <strong>Global School Profile</strong>.</span>
                </div>

                {/* Managed list & actions */}
                <div className="space-y-1 max-h-[140px] overflow-y-auto pr-1 custom-theme-scrollbar">
                  {schoolYears.map(sy => (
                    <div key={sy} className="flex items-center justify-between bg-slate-900/60 p-1.5 rounded-lg border border-slate-800/45 text-[11px] font-mono">
                      <span className="text-slate-300 font-bold">{sy}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSchoolYear(sy)}
                        className="text-slate-500 hover:text-rose-400 p-0.5 transition-colors cursor-pointer"
                        title={`Remove ${sy}`}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                  {schoolYears.length === 0 && (
                    <div className="text-[10px] text-slate-500 text-center py-2">
                      No custom school years configured.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          
          {/* Target Class Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                <Users size={16} className="text-indigo-400" />
                <span>Target Class:</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMatchingStatus(true)}
                  className="text-[10px] font-black bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-lg border border-emerald-500/20 hover:bg-emerald-500/20 transition-all flex items-center gap-1"
                  title="Check Test Matching Consistency"
                >
                  <ShieldCheck size={12} />
                  <span>CHECK</span>
                </button>
                <button
                  type="button"
                  id="btn-manage-target-class"
                  onClick={() => setActiveTab('classes')}
                  className="text-[11px] font-bold text-indigo-400 hover:text-indigo-300 hover:underline cursor-pointer transition-colors"
                  title="Navigate to Class Builder & WW/PT Encoder Workspace"
                >
                  Manage
                </button>
              </div>
            </div>
            <select
              className="text-sm lg:text-base font-bold w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl outline-none text-slate-200 cursor-pointer transition-colors focus:ring-2 focus:ring-indigo-500/30"
              value={selectedClassroomId}
              onChange={e => setSelectedClassroomId(e.target.value)}
            >
              {filteredClassrooms.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.schoolYear ? `(${c.schoolYear})` : ''}
                </option>
              ))}
              {filteredClassrooms.length === 0 && (
                <option value="">No classrooms for selected SY</option>
              )}
            </select>
          </div>

          {/* Exam / Test Selection */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                <FileText size={16} className="text-teal-400" />
                <span>Examination Test:</span>
              </label>
              <div className="flex items-center gap-2">
                {selectedClassroom?.subject && (
                  <button
                    type="button"
                    onClick={() => setMatchSubject(!matchSubject)}
                    className={`text-[9px] font-black px-1.5 py-0.5 rounded transition-all border ${
                      matchSubject 
                        ? 'bg-emerald-500 text-white border-emerald-600 shadow-xs' 
                        : 'bg-slate-800 text-slate-400 border-slate-700'
                    }`}
                    title={matchSubject ? "Filtering by class subject" : "Showing all subjects"}
                  >
                    {matchSubject ? 'MATCHED' : 'ALL'}
                  </button>
                )}
                <button
                  type="button"
                  id="btn-manage-examination-test"
                  onClick={() => setActiveTab('tests')}
                  className="text-[11px] font-bold text-teal-400 hover:text-teal-300 hover:underline cursor-pointer transition-colors"
                  title="Navigate to Test Creator Workspace"
                >
                  Manage
                </button>
              </div>
            </div>
            <select
              className="text-sm lg:text-base font-bold w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 hover:border-slate-700 rounded-xl outline-none text-slate-200 cursor-pointer transition-colors focus:ring-2 focus:ring-indigo-500/30 truncate"
              value={selectedTestId}
              onChange={e => setSelectedTestId(e.target.value)}
            >
              {filteredTests.map(t => (
                <option key={t.id} value={t.id}>
                  {t.title} {t.schoolYear ? `(${t.schoolYear})` : ''}
                </option>
              ))}
              {filteredTests.length === 0 && (
                <option value="">
                  {matchSubject ? `No ${selectedClassroom?.subject} tests found` : 'No tests for selected SY'}
                </option>
              )}
            </select>
          </div>
        </div>

        {/* Scrollable Lower Sidebar: Core Workspaces & Footer */}
        <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-theme-scrollbar flex flex-col">
        {/* Navigation Tabs List - Comfortable & Large Fonts */}
        <nav className="py-6 space-y-1" aria-label="Core Workspaces Navigation">
          {/* Header */}
          <div className="px-6 mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[11px] uppercase font-extrabold tracking-wider text-slate-400 font-mono">
              Core Workspaces
            </h2>
            <span
              className="text-[9px] font-mono font-bold text-slate-500 bg-slate-900/80 border border-slate-800 px-1.5 py-0.5 rounded"
              title="Press Alt+M to jump to menu, ↑/↓ arrows to browse, Enter to open, or Alt+↑/↓ to switch directly"
            >
              Alt+M • ↑↓
            </span>
          </div>

          {/* Tabs */}
          {visibleWorkspaceTabs.map((tab, idx) => {
            const IconComponent = tab.icon;
            const isSelected = activeTab === tab.id;
            const isAiTos = tab.id === 'test-gen';

            return (
              <button
                key={tab.id}
                ref={el => { navButtonRefs.current[idx] = el; }}
                type="button"
                aria-current={isSelected ? 'page' : undefined}
                onClick={() => setActiveTab(tab.id as any)}
                onKeyDown={e => handleSidebarKeyDown(e, idx)}
                className={`w-full flex items-center gap-3.5 px-6 py-3.5 transition-all font-bold text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-inset focus-visible:bg-slate-800/70 ${
                  isSelected 
                    ? 'bg-slate-800/40 text-white border-l-4 border-l-indigo-500 shadow-md' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/10'
                }`}
              >
                <IconComponent size={18} className={isSelected ? 'text-indigo-400 shrink-0' : `${tab.color} shrink-0`} />
                {isAiTos ? (
                  <span className="truncate text-[13px] bg-violet-600 text-white px-2 py-0.5 rounded font-black inline-block tracking-wide shadow-sm">
                    {tab.label}
                  </span>
                ) : (
                  <span className="truncate text-[13px]">{tab.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer Action items: Diagnostics, Reset button */}
        <div 
          style={{
            borderColor: '#262626',
            backgroundColor: '#000000',
            transition: 'background-color 0.25s ease, border-color 0.25s ease'
          }}
          className="p-5 border-t bg-black mt-auto space-y-4"
        >
          
          {/* Settings Menu Button */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            style={{
              borderColor: 'var(--color-accent)'
            }}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-dashed bg-slate-950/45 text-xs font-bold text-slate-200 hover:text-white transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Settings size={15} className="text-amber-400 animate-spin-slow" />
              <span>Readability & Theme Settings</span>
            </div>
            <span className="text-[10px] uppercase font-bold text-amber-500 font-mono">
              {showSettings ? "Hide" : "Configure"}
            </span>
          </button>

          {/* Settings Expandable Menu */}
          {showSettings && (
            <div 
              style={{
                backgroundColor: 'var(--bg-input)',
                borderColor: 'var(--bg-border)',
                transition: 'background-color 0.25s ease, border-color 0.25s ease'
              }}
              className="p-4 border rounded-xl space-y-4 text-xs shadow-inner"
            >
              
              {/* Theme Schemes Selection */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-305 block text-[10px] uppercase tracking-wider font-mono">
                  Active Color Theme:
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'slate', name: 'Original Cobalt', dot: 'bg-indigo-500' },
                    { id: 'obsidian', name: 'Onyx Amber', dot: 'bg-amber-500' },
                    { id: 'midnight', name: 'Sky Indigo', dot: 'bg-sky-400' },
                    { id: 'forest', name: 'Forest Mint', dot: 'bg-emerald-500' },
                    { id: 'crimson', name: 'Sunset Crimson', dot: 'bg-rose-500' },
                    { id: 'light', name: 'Elegant Light', dot: 'bg-amber-100 border border-amber-300' },
                    { id: 'simple-box', name: 'Simple Box & Line', dot: 'bg-slate-300 border border-slate-500' },
                    { id: 'monochrome', name: 'Monochrome B&W', dot: 'bg-white border border-slate-400' }
                  ].map(themeOpt => {
                    const isSelected = themeScheme === themeOpt.id;
                    const isLightTheme = themeScheme === 'light' || themeScheme === 'simple-box';
                    const isMonochrome = themeScheme === 'monochrome';
                    return (
                      <button
                        key={themeOpt.id}
                        type="button"
                        onClick={() => setThemeScheme(themeOpt.id as any)}
                        className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-[10px] font-bold text-left transition-all cursor-pointer truncate ${
                          isSelected
                            ? isLightTheme
                              ? 'border-indigo-600 bg-indigo-600/15 text-indigo-700 font-extrabold'
                              : isMonochrome
                                ? 'border-white bg-white/20 text-white font-extrabold shadow-[0_0_8px_rgba(255,255,255,0.4)]'
                                : 'border-amber-500 bg-amber-500/20 text-white font-extrabold'
                            : isLightTheme
                              ? 'border-slate-200 bg-slate-50/50 text-slate-600 hover:text-slate-800 hover:border-slate-350 hover:bg-slate-100/50'
                              : isMonochrome
                                ? 'border-neutral-800 bg-neutral-900/60 text-neutral-400 hover:text-white hover:border-neutral-500'
                                : 'border-slate-800 bg-slate-900/40 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${themeOpt.dot}`} />
                        <span className="truncate">{themeOpt.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Font Scalability Selection */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-300 text-[10px] uppercase tracking-wider font-mono">
                    Text Scale Meter:
                  </label>
                  <span className="text-amber-400 font-mono font-bold text-[10px]">
                    {Math.round(parseFloat(fontScale) * 100)}%
                  </span>
                </div>
                
                <input
                  type="range"
                  min="0.90"
                  max="1.35"
                  step="0.05"
                  className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  value={fontScale}
                  onChange={e => setFontScale(e.target.value)}
                />
                
                <div className="flex items-center justify-between text-[8px] text-slate-500 font-bold font-mono">
                  <span>90% (Compact)</span>
                  <span>135% (Accessible)</span>
                </div>
              </div>

              {/* Camera & Scanner Access Center */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-300 text-[10px] uppercase tracking-wider font-mono flex items-center gap-1.5">
                    <Camera size={12} className="text-indigo-400" />
                    <span>Camera & Scanner Access:</span>
                  </label>
                  <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded ${
                    cameraPermissionState === 'granted' 
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800' 
                      : cameraPermissionState === 'denied'
                        ? 'bg-rose-950/80 text-rose-400 border border-rose-800'
                        : 'bg-amber-950/80 text-amber-400 border border-amber-800'
                  }`}>
                    {cameraPermissionState === 'granted' ? 'Allowed' : cameraPermissionState === 'denied' ? 'Blocked' : 'Auto-Ready'}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/70">
                  <div className="space-y-0.5 pr-2">
                    <p className="text-[11px] font-bold text-slate-200">Automatically Allow Camera</p>
                    <p className="text-[9px] text-slate-400 leading-tight">Auto-engages camera stream for QR attendance & ID photos without repeated prompts</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoCameraAllowed}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setAutoCameraAllowed(checked);
                      setAutoCameraEnabled(checked);
                    }}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-0 cursor-pointer accent-indigo-600 shrink-0"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleTestCamera}
                  className="w-full py-1.5 px-3 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 hover:text-white rounded-lg text-[10px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <Camera size={11} />
                  <span>Test & Authorize Camera Now</span>
                </button>

                {cameraTestMessage && (
                  <p className="text-[10px] p-1.5 rounded bg-slate-950 text-indigo-300 font-mono text-center animate-fade-in border border-indigo-900/40">
                    {cameraTestMessage}
                  </p>
                )}
              </div>
            </div>
          )}
          
          {/* Balance / Status Diagnostics */}
          <div>
            {flaggedItemsCount > 0 ? (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-950 text-xs font-bold text-rose-450 text-rose-400 animate-pulse">
                <AlertOctagon size={16} />
                <span>{flaggedItemsCount} item{flaggedItemsCount > 1 ? 's' : ''} require revision</span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-950 text-xs font-bold text-emerald-400">
                <Sparkles size={16} />
                <span>Diagnostic Items Balanced</span>
              </div>
            )}
          </div>

          {/* Local Database Vault & Storage Center */}
          <button
            onClick={() => setShowLocalVaultModal(true)}
            className="w-full flex items-center justify-center gap-2 text-center text-xs font-bold uppercase tracking-wider py-3.5 rounded-xl border border-emerald-500/40 bg-emerald-950/20 hover:bg-emerald-950/40 text-emerald-300 hover:text-emerald-200 transition-all cursor-pointer shadow-sm"
            title="Open local database vault and storage center"
          >
            <Database size={15} className="text-emerald-400" />
            <span>Local Database Vault</span>
          </button>

          {/* Database Backup & Restore Facility */}
          <button
            onClick={() => {
              setShowBackupModal(true);
              setBackupError(null);
              setParsedBackup(null);
            }}
            style={{
              borderColor: 'var(--color-accent)'
            }}
            className="w-full flex items-center justify-center gap-2 text-center text-xs font-bold uppercase tracking-wider py-3.5 rounded-xl border border-indigo-900 bg-indigo-950/20 hover:bg-indigo-950/40 text-slate-200 hover:text-white transition-all cursor-pointer shadow-sm"
          >
            <Database size={15} className="text-indigo-400" />
            <span>Backup / Restore Center</span>
          </button>

          {/* Full Screen View Toggle Button */}
          <button
            type="button"
            onClick={toggleMaximizeFullScreen}
            className="w-full flex items-center justify-center gap-2 text-center text-xs font-bold uppercase tracking-wider py-3.5 rounded-xl border border-indigo-500/40 bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 hover:text-white transition-all cursor-pointer shadow-sm"
            title="Maximize app to full screen view (hides sidebar)"
          >
            <Maximize2 size={15} className="text-indigo-400" />
            <span>Maximize Full Screen</span>
          </button>

          {/* Manual Lock Terminal Button */}
          {requirePin && (
            <button
              onClick={() => setIsLocked(true)}
              className="w-full flex items-center justify-center gap-2 text-center text-[10px] font-black uppercase tracking-widest py-2.5 rounded-xl border border-slate-800 bg-slate-900/40 hover:bg-slate-800/60 text-slate-400 hover:text-white transition-all cursor-pointer shadow-sm"
              title="Lock access to the terminal immediately"
            >
              <Lock size={12} className="text-slate-500" />
              <span>Lock Terminal Access</span>
            </button>
          )}

          {showResetConfirm ? (
            <div className="space-y-3 p-4 rounded-xl border border-rose-900 bg-rose-950/20 text-left">
              <p className="text-[10px] font-black uppercase text-rose-400 tracking-wider">Are you absolutely sure?</p>
              <p className="text-[10px] text-slate-400 leading-normal font-medium">
                This will restore default MATATAG, CSS, Illustrator, and AP Isyu classrooms. All custom modifications will be overwritten.
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  className="flex-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-bold uppercase transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    safeStorage.removeItem("tm_classes");
                    safeStorage.removeItem("tm_tests");
                    // Clear all election database keys
                    localStorage.removeItem('tm_election_config');
                    localStorage.removeItem('tm_election_positions');
                    localStorage.removeItem('tm_election_candidates');
                    localStorage.removeItem('tm_election_voter_records');
                    localStorage.removeItem('tm_election_votes');
                    localStorage.removeItem('tm_election_parties');
                    localStorage.removeItem('tm_election_parsed_students');
                    localStorage.removeItem('tm_election_manual_returns');
                    localStorage.removeItem('tm_election_slate_draft');
                    localStorage.removeItem('tm_election_backup_before_mock');

                    setClasses([]);
                    setTests([]);
                    setSelectedClassroomId("");
                    setSelectedTestId(null);
                    setSelectedQuestionId(null);
                    setShowResetConfirm(false);
                    window.location.reload();
                  }}
                  className="flex-1 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded text-[10px] font-bold uppercase transition-colors"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowResetConfirm(true)}
              className="w-full text-center text-xs font-bold uppercase tracking-wider py-3.5 rounded-xl border border-rose-900 bg-rose-950/20 hover:bg-rose-950/40 text-rose-400 transition-all cursor-pointer"
            >
              Reset All Databases
            </button>
          )}

          {/* Copyright Stamp */}
          <div className="pt-3 text-center text-[10px] text-slate-500 font-bold font-mono leading-relaxed border-t border-slate-800/40">
            &copy; 2026 SANDY M. COSA &bull; Teacher I<br />
            LA MEDALLA HIGH SCHOOL
          </div>
        </div>
        </div>
      </aside>
      )}

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 min-w-0 lg:h-screen lg:max-h-screen overflow-y-auto custom-theme-scrollbar">
        <Suspense fallback={
          <div className="flex flex-col items-center justify-center p-12 text-slate-400 font-mono text-sm space-y-4 h-96">
            <div className="w-8 h-8 border-2 border-indigo-500/20 border-t-indigo-505 border-t-indigo-500 rounded-full animate-spin" />
            <span className="animate-pulse">Loading Workspace Module...</span>
          </div>
        }>
          <main className={`${isDesignModeFullView ? 'w-full' : 'max-w-7xl'} mx-auto p-4 lg:p-5 space-y-5 ${activeTab === 'print' ? 'print-mode-main' : ''}`}>
          
        {/* Safe Storage Mode Banner */}
        {storageMode === 'local' && (
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-600/10 to-amber-500/10 border border-amber-500/30 rounded-2xl p-5 space-y-4 shadow-lg shadow-amber-500/5 animate-fade-in no-print">
            <div className="flex flex-col md:flex-row items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="bg-amber-500/20 text-amber-500 p-2.5 rounded-xl border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5">
                  <ShieldAlert size={20} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-sm font-extrabold text-white flex items-center flex-wrap gap-2">
                    <span>Secure Local Database Mode Active</span>
                    <span className="bg-amber-500 text-slate-950 text-[9px] font-black uppercase px-2 py-0.5 rounded-full tracking-wider">
                      Offline Fallback
                    </span>
                  </h4>
                  <p className="text-xs text-slate-300 leading-relaxed font-medium">
                    The Firestore cloud database has reached its daily free tier write/read quota limits. To keep you running smoothly, all operations, student modifications, classrooms, and grades are <strong className="text-amber-400">safely saved locally on this device</strong> and will function perfectly. Cloud synchronization will resume automatically when limits reset tomorrow.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setStorageMode('firebase');
                  window.location.reload();
                }}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer whitespace-nowrap shadow-sm hover:shadow-amber-500/20 self-start md:self-center"
              >
                Retry Cloud Sync
              </button>
            </div>
            
            <div className="pt-3 border-t border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] font-medium text-slate-400 font-sans">
              <p>
                Detailed quota information can be found under the <strong>Spark plan</strong> column in the <strong>Enterprise edition</strong> section of the{' '}
                <a 
                  href="https://firebase.google.com/pricing#cloud-firestore" 
                  target="_blank" 
                  rel="noreferrer" 
                  className="text-amber-400 hover:underline inline-flex items-center gap-1 font-bold"
                >
                  Firebase Pricing Guide
                </a>.
              </p>
              <a
                href="https://console.firebase.google.com/project/khaki-canopy-bfbwx/firestore/databases/ai-studio-itemanalysistool-cb609f66-a3e4-4fa0-ae22-be3e1685ae48/data?openUpgradeDialog=true"
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold rounded-lg border border-slate-700 hover:border-slate-600 transition-all text-center shrink-0"
              >
                Go to Firebase Console & Upgrade ↗
              </a>
            </div>
          </div>
        )}

        {/* Unified Active Term & Time Widget */}
        <TermTimeWidget 
          schoolYearConfigs={schoolYearConfigs} 
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />
        
        {/* Target Evaluation Context Badge */}
        {(() => {
          const stats: { label: string; value: string | number }[] = [];
          let title = 'Workspace';
          let description = '';

          switch (activeTab) {
            case 'dashboard':
              title = `Evaluation Target: ${selectedClassroom?.name || 'No class'} evaluated on ${selectedTest?.title || 'No test'}`;
              description = selectedClassroom?.subject && selectedTest?.subject && selectedClassroom.subject.toLowerCase() !== selectedTest.subject.toLowerCase() 
                ? `Warning: Class subject (${selectedClassroom.subject}) does not match test subject (${selectedTest.subject}).`
                : 'Calculations refresh instantly. Customize rosters in Class Builder & WW/PT Encoder; test scoring in TOS/Test Creator keys.';
              stats.push({ label: 'Class Size', value: statistics.studentCount });
              stats.push({ label: 'Test Length', value: `${statistics.itemCount} items` });
              break;
            case 'classes':
              title = 'Class Builder';
              description = 'Manage rosters and student records.';
              stats.push({ label: 'Total Classes', value: classes.length });
              break;
            case 'sf1':
              title = 'Student Registry (SF1)';
              description = 'View and manage student registry.';
              break;
            case 'ecr':
              title = 'eClass Record (GradeBook)';
              description = 'Manage grades and assessment records.';
              break;
            case 'tests':
              title = 'Test Creator';
              description = 'Define test structures, question items, and scoring keys.';
              stats.push({ label: 'Total Tests', value: tests.length });
              break;
            case 'tos':
              title = 'TOS & Key Matrix';
              description = 'Table of Specifications and Key Matrix.';
              break;
            case 'mps':
              title = 'MPS Report Card';
              description = 'Generate Mean Percentage Score reports.';
              break;
            case 'compare':
              title = 'Pre/Post-Test Analysis';
              description = 'Compare student performance across tests.';
              break;
            case 'attendance':
              title = 'Attendance Tracker';
              description = 'Manage daily attendance and monthly summaries.';
              break;
            case 'lesson':
              title = 'Lesson Plan Generator';
              description = 'Create ILAW-formatted lesson plans.';
              break;
            case 'test-gen':
              title = 'AI TOS & Exam Builder';
              description = 'Generate professional TOS and test items assisted by AI.';
              break;
            case 'quiz-gen':
              title = 'AI Quiz Master';
              description = 'Create quizzes assisted by AI.';
              break;
            case 'inventory':
              title = "Teacher's Made Lesson Plan and Test Bank";
              description = 'Manage teaching resources, tests, and lesson plans.';
              stats.push({ label: 'Total Materials', value: tests.length + lessonPlans.length });
              break;
            case 'print':
              title = 'Print Reports Center';
              description = 'Print and export various reports.';
              break;
            case 'manual':
              title = 'Suite Manual & Authors';
              description = 'Get help and information about the suite.';
              break;
            case 'user-mgmt':
              title = 'School Infrastructure & Personnel';
              description = 'Manage user access roles and interconnected device permissions.';
              break;
            case 'chat':
              title = 'Global School Chat';
              description = 'Real-time communication for school personnel and administrators.';
              break;
            case 'idlar':
              title = 'IDLAR Generator (Accomplishment)';
              description = 'Create and print Individual Daily Log and Accomplishment Reports with MOV attachments.';
              break;
            default:
              title = (activeTab as string).charAt(0).toUpperCase() + (activeTab as string).slice(1);
              break;
          }

          return (
            <PageHeader
              title={title}
              description={description}
              stats={stats.length > 0 ? stats : undefined}
              isFullScreen={isMaximized}
              onToggleFullScreen={toggleMaximizeFullScreen}
            />
          );
        })()}

        {/* 1. VIEW TAB: METRICS DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <StatsOverview stats={statistics} />

            {/* AI Workspace Quick Access */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <button 
                onClick={() => setActiveTab('lesson')}
                className="group relative overflow-hidden bg-slate-900/90 p-6 rounded-2xl border border-indigo-500/20 hover:border-indigo-500/50 shadow-xl transition-all text-left"
              >
                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Sparkles size={80} className="text-indigo-500" />
                </div>
                <div className="relative z-10">
                  <div className="bg-indigo-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-4 border border-indigo-500/30">
                    <Sparkles size={24} className="text-indigo-400" />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">AI Lesson Plan Generator</h3>
                  <p className="text-sm text-slate-400 mt-1 font-medium">Create ILAW-formatted lesson plans instantly with Gemini AI.</p>
                  <div className="mt-4 flex items-center gap-2 text-xs font-black text-indigo-400 uppercase tracking-widest">
                    Open Workspace <ArrowRight size={14} />
                  </div>
                </div>
              </button>

              <button 
                onClick={() => setActiveTab('test-gen')}
                className="group relative overflow-hidden bg-slate-900/90 p-6 rounded-2xl border border-emerald-500/20 hover:border-emerald-500/50 shadow-xl transition-all text-left"
              >
                <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
                  <Layers size={80} className="text-emerald-500" />
                </div>
                <div className="relative z-10">
                  <div className="bg-emerald-500/20 w-12 h-12 rounded-xl flex items-center justify-center mb-4 border border-emerald-500/30">
                    <Layers size={24} className="text-emerald-400" />
                  </div>
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">AI TOS & Exam Builder</h3>
                  <p className="text-sm text-slate-400 mt-1 font-medium">Generate professional TOS and test items assisted by AI.</p>
                  <div className="mt-4 flex items-center gap-2 text-xs font-black text-emerald-400 uppercase tracking-widest">
                    Open Workspace <ArrowRight size={14} />
                  </div>
                </div>
              </button>
            </div>

            {/* Interactive Plots */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4.5">
              <ItemMapChart
                metrics={metrics}
                selectedId={selectedItem?.questionId || null}
                onSelectId={setSelectedQuestionId}
              />
              <ScoreDistributionChart
                stats={statistics}
              />
            </div>

            {/* Configurator CSV uploader */}
            <ImportExportZone
              onDataParsed={handleDataParsed}
              currentStudentsCount={students.length}
              currentQuestionsCount={questions.length}
            />

            {/* Main Items analysis list and details */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4.5 items-start">
              <div className="lg:col-span-2">
                <ItemAnalysisTable
                  metrics={metrics}
                  selectedId={selectedItem?.questionId || null}
                  onSelectId={setSelectedQuestionId}
                  onDownloadCSV={handleDownloadCSV}
                />
              </div>

              <div className="lg:col-span-1 lg:sticky lg:top-[85px]">
                <ItemDetailPanel
                  item={selectedItem}
                  totalStudents={students.length}
                />
              </div>
            </div>
          </div>
        )}

        {/* 2. VIEW TAB: CLASS BUILDER */}
        {activeTab === 'classes' && (
          <ClassBuilder
            classrooms={classes}
            selectedClassroom={selectedClassroom}
            selectedTestQuestions={questions}
            onSelectClassroom={(c) => c && setSelectedClassroomId(c.id)}
            onUpdateClassrooms={updateClassroomsList}
            schoolYears={availableSchoolYears}
            selectedTest={selectedTest}
            tests={tests}
            scheduleData={scheduleData}
          />
        )}

        {/* VIEW TAB: STUDENT REGISTRY SF1 */}
        {activeTab === 'sf1' && (
          <StudentRegistry
            classrooms={classes}
            selectedClassroom={selectedClassroom}
            onSelectClassroom={(c) => c && setSelectedClassroomId(c.id)}
            onUpdateClassrooms={updateClassroomsList}
            schoolYears={availableSchoolYears}
            schoolYearConfigs={schoolYearConfigs}
          />
        )}

        {/* VIEW TAB: ECR GRADEBOOK */}
        {activeTab === 'ecr' && (
          <ECRGradeBook
            classrooms={classes}
            selectedClassroom={selectedClassroom}
            selectedTestQuestions={questions}
            onSelectClassroom={(c) => c && setSelectedClassroomId(c.id)}
            onUpdateClassrooms={updateClassroomsList}
            schoolYears={availableSchoolYears}
            selectedTest={selectedTest}
            tests={tests}
            isFullView={isDesignModeFullView}
            onToggleFullView={() => setIsDesignModeFullView(!isDesignModeFullView)}
            scheduleData={scheduleData}
          />
        )}

        {/* VIEW TAB: ADVISER SUMMARY GRADE BOOK */}
        {activeTab === 'adviser-summary' && (
          <AdviserSummaryGradeBook
            classrooms={classes}
            onUpdateClassrooms={updateClassroomsList}
            isFullView={isDesignModeFullView}
            onToggleFullView={() => setIsDesignModeFullView(!isDesignModeFullView)}
          />
        )}

        {/* 3. VIEW TAB: TEST CREATOR */}
        {activeTab === 'tests' && (
          <TestCreator
            tests={tests}
            selectedTest={selectedTest}
            onSelectTest={(t) => setSelectedTestId(t.id)}
            onUpdateTests={updateTestsList}
            schoolYears={availableSchoolYears}
            defaultSubject={selectedClassroom?.subject}
            classes={classes}
            selectedClassroomId={selectedClassroomId}
            setSelectedClassroomId={setSelectedClassroomId}
            onSwitchTab={setActiveTab}
          />
        )}

        {/* 4. VIEW TAB: TOS BUILDER & KEY TO CORRECTION */}
        {activeTab === 'tos' && (
          <TOSBuilder
            tests={tests}
            selectedTest={selectedTest}
            onSelectTest={(t) => setSelectedTestId(t.id)}
            onUpdateTests={updateTestsList}
            onSwitchToAIGen={(config) => {
              setAiGeneratorInitialConfig(config);
              setActiveTab('test-gen');
            }}
          />
        )}

        {/* 5. VIEW TAB: MPS REPORT GENERATOR */}
        {activeTab === 'mps' && selectedClassroom && selectedTest && (
          <MPSReportGenerator
            classroom={selectedClassroom}
            test={selectedTest}
            statistics={statistics}
            metrics={metrics}
          />
        )}

        {/* 5.5 VIEW TAB: PRE/POST TEST COMPARISON */}
        {activeTab === 'compare' && (
          <PrePostComparison
            classrooms={classes}
            tests={tests}
            selectedClassroom={selectedClassroom}
            onSelectClassroom={(c) => c && setSelectedClassroomId(c.id)}
          />
        )}

        {/* 5.7 VIEW TAB: ATTENDANCE TRACKER */}
        {activeTab === 'attendance' && (
          <AttendanceTracker
            classrooms={classes}
            selectedClassroom={selectedClassroom}
            onUpdateClassrooms={setClasses}
            onSelectClassroom={(c) => setSelectedClassroomId(c ? c.id : '')}
          />
        )}

        {/* VIEW TAB: SSLG ELECTION MODULE */}
        {activeTab === 'election' && (
          <Suspense fallback={<div className="text-slate-400 p-10 text-center">Loading Election Module...</div>}>
            <ElectionModule
              classrooms={classes}
              teachers={teachers}
            />
          </Suspense>
        )}

        {/* VIEW TAB: SCHOOL-WIDE QR ATTENDANCE */}
        {activeTab === 'qr-attendance' && (
          <QrAttendanceModule
            classrooms={classes}
            selectedClassroom={selectedClassroom}
            onUpdateClassrooms={setClasses}
            onSelectClassroom={(c) => setSelectedClassroomId(c ? c.id : '')}
          />
        )}

        {/* 6. VIEW TAB: LESSON PLAN GENERATOR */}
        {activeTab === 'lesson' && (
          <LessonPlanGenerator 
            onSaveLessonPlan={handleSaveLessonPlan} 
            onNavigateToInventory={() => setActiveTab('inventory')}
            schoolYearConfigs={schoolYearConfigs}
          />
        )}

        {/* VIEW TAB: USER MANAGEMENT */}
        {activeTab === 'user-mgmt' && (
          <UserManagement 
            schoolYearConfigs={schoolYearConfigs} 
            onUpdateSchoolYearConfigs={setSchoolYearConfigs}
          />
        )}

        {/* VIEW TAB: SCHOOL CHAT */}
        {activeTab === 'chat' && (
          <SchoolChat />
        )}

        {/* 7. VIEW TAB: AI TOS & EXAM BUILDER */}
        {activeTab === 'test-gen' && (
          <AITestGenerator 
            onSaveToTestCreator={handleSaveTestFromAI} 
            onNavigateToInventory={() => setActiveTab('inventory')}
            defaultSubject={selectedClassroom?.subject || selectedTest?.subject || "Biology"} 
            tests={tests}
            selectedTest={selectedTest}
            onSelectTestId={setSelectedTestId}
            initialConfig={aiGeneratorInitialConfig || undefined}
            schoolYears={availableSchoolYears}
            selectedSchoolYear={selectedSchoolYear}
            classrooms={classes}
          />
        )}

        {/* VIEW TAB: AI QUIZ MASTER */}
        {activeTab === 'quiz-gen' && (
          <AIQuizMaster 
            classrooms={classes}
            tests={tests}
            onSaveToTestCreator={handleSaveTestFromAI}
            onNavigateToInventory={() => setActiveTab('inventory')}
            defaultSubject={selectedClassroom?.subject || selectedTest?.subject || "General Science"}
          />
        )}

        {/* 8. VIEW TAB: TEACHER'S MATERIALS INVENTORY */}
        {activeTab === 'inventory' && (
          <Inventory 
            tests={tests} 
            lessonPlans={lessonPlans}
            onOpenTest={(id) => {
              setSelectedTestId(id);
              setActiveTab('tests'); // Open in Test Creator for editing/review
            }}
            onDeleteLesson={handleDeleteLessonPlan}
            onDeleteTest={handleDeleteTest}
            onBulkDeleteTests={handleBulkDeleteTests}
            onBulkDeleteLessons={handleBulkDeleteLessons}
            defaultSubject={selectedClassroom?.subject}
          />
        )}

        {/* 9. VIEW TAB: PRINT REPORTS CENTER */}
        {activeTab === 'print' && selectedClassroom && selectedTest && (
          <PrintReportsTab
            classroom={selectedClassroom}
            test={selectedTest}
            statistics={statistics}
            metrics={metrics}
          />
        )}

        {/* VIEW TAB: SUITE MANUAL & CO-AUTHORS */}
        {activeTab === 'schedule' && (
          <Suspense fallback={<div className="text-slate-400 p-10 text-center">Loading Schedule Maker...</div>}>
            <ScheduleMaker />
          </Suspense>
        )}

        {activeTab === 'load-computation' && (
          <Suspense fallback={<div className="text-slate-400 p-10 text-center">Loading Load Computation...</div>}>
            <LoadComputationMatrix teachers={teachers} />
          </Suspense>
        )}

        {activeTab === 'idlar' && (
          <Suspense fallback={<div className="text-slate-400 p-10 text-center">Loading IDLAR Generator...</div>}>
            <IDLARModule
              defaultTeacherName={profile?.displayName || undefined}
              schoolYears={schoolYears}
            />
          </Suspense>
        )}

        {activeTab === 'manual' && (
          <UserManual />
        )}
      </main>

      {/* Render Global Backup Modal if active */}
      {showBackupModal && renderBackupModal()}

      <LocalDatabaseVault
        isOpen={showLocalVaultModal}
        onClose={() => setShowLocalVaultModal(false)}
        onDataRestored={() => window.location.reload()}
      />

      <ClassTestMatchingModal 
        isOpen={showMatchingStatus}
        onClose={() => setShowMatchingStatus(false)}
        classroom={selectedClassroom}
        tests={tests}
      />

      {/* PIN Access Terminal automatically on top */}
      <TerminalEntry onSubmit={(val) => {
        console.log("Terminal PIN/Command submitted:", val);
      }} />
        </Suspense>
    </div>
    </div>
  );
}
