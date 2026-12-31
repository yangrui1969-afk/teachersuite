export interface LessonPlan {
  id: string;
  subject: string;
  term: string;
  week: string;
  daySession: string;
  title: string;
  content: string;
  type: 'plan' | 'script' | 'storyboard';
  createdAt: number;
}

export interface Question {
  id: string; // e.g. "Q1" or "1"
  text: string;
  choicesContent?: string;
  correctResponse: string; // Correct answer option key (e.g., "A", "B", etc.)
  options: string[]; // List of options (e.g. ["A", "B", "C", "D"])
  topic?: string; // Cognitive competency or subject area (e.g. "Cellular Biology", "Photosynthesis")
  bloomCategory?: 'Remembering' | 'Understanding' | 'Applying' | 'Analyzing' | 'Evaluating' | 'Creating';
  explanation?: string; // Explanation of the correct answer
}

export interface Student {
  id: string;
  name: string;
  gender?: 'Male' | 'Female'; // Student's gender
  avatar?: string; // profile picture Base64/DataURL
  responses: Record<string, string>; // Maps Question ID -> selected option (e.g., "Q1" -> "B")
  writtenScores?: Record<string, number>; // Maps "WT1"..."WT5" -> score
  performanceScores?: Record<string, number>; // Maps "PT1"..."PT3" -> score
  summativeScores?: Record<string, number>; // Maps "Summative1", "Summative2", "TermExam" -> score
  attendanceDaily?: Record<string, 'P' | 'A' | 'T' | 'E' | 'L'>; // Maps date string "YYYY-MM-DD" -> status ('P','A','T','E','L')
  attendanceSummary?: Record<string, { present: number; absent: number; tardy: number; totalDays: number }>; // Maps month (e.g. "August") -> figures

  // School Form 1 (SF1) - DepEd LIS Fields
  lrn?: string; // 12-digit Learner Reference Number
  lastName?: string;
  firstName?: string;
  middleName?: string;
  extensionName?: string; // Jr., III, etc.
  birthdate?: string; // MM/DD/YYYY
  motherTongue?: string;
  ethnicGroup?: string;
  religion?: string;
  
  // Address & Contact Information
  houseAddress?: string; // House Number / Street / Sitio / Purok
  barangay?: string;
  municipality?: string;
  province?: string;
  
  // Parents/Guardian Names
  fatherName?: string; // Last, First, Middle
  motherMaidenName?: string; // Maiden Name (Last, First, Middle)
  guardianName?: string;
  guardianRelationship?: string;
  contactNumber?: string;
  messengerLink?: string; // Facebook Messenger username or m.me link
  
  // Remarks & Status Tracking
  cctBeneficiary?: boolean; // 4Ps member
  cctHouseholdId?: string; // 4Ps household ID
  remarksType?: 'none' | 'transferred_in' | 'transferred_out' | 'dropped_out';
  remarksOriginSchool?: string;
  remarksDestinationSchool?: string;
  remarksDate?: string; // Date of first/last attendance
  remarksLfaReason?: string; // LFA (Learner Following Academic) reason
  manualOverrides?: Record<string, boolean>; // Maps "WT1"..."TermExam" -> true if manually edited
  isEnrolled?: boolean; // Whether the student is actively enrolled in this specific class/subject (e.g. TLE 9 / TLE 10)
}

export interface FurnitureItem {
  id: string;
  type: 'desk' | 'desk_double' | 'table_round' | 'table_long' | 'teachers_desk' | 'chair' | 'whiteboard' | 'bookshelf' | 'plant' | 'door';
  x: number;
  y: number;
  rotation: number; // degrees: 0, 45, 90, 135, 180, etc.
  studentId?: string; // If a student is seated here (for 'chair' type)
  label?: string; // Optional label (e.g. "Teacher Desk", "Group 1 Table")
  width?: number; // Optional custom dimensions
  height?: number;
}

export interface SeatingLayout {
  rows?: number;
  cols?: number;
  seats?: Record<string, string>; // Maps "row-col" -> studentId (e.g. "0-0" -> "student-123")
  mode?: 'grid' | 'furniture';
  furniture?: FurnitureItem[];
}

export type SuspendedDayReason = 'holiday' | 'special_day' | 'typhoon_calamity' | 'no_classes' | 'examination_day' | 'vacant_day';

export interface ExamSchedule {
  summative1Date?: string;
  summative2Date?: string;
  termExamDate?: string;
  termExamGraduatingDate?: string;
  termExamOtherDate?: string;
  submitGradesDate?: string;
  submitGradesGraduatingDate?: string;
  submitGradesOtherDate?: string;
  summative1Done?: boolean;
  summative2Done?: boolean;
  termExamDone?: boolean;
  termExamGraduatingDone?: boolean;
  termExamOtherDone?: boolean;
  submitGradesDone?: boolean;
  submitGradesGraduatingDone?: boolean;
  submitGradesOtherDone?: boolean;
}

export type Role = 'teacher' | 'admin' | 'system_admin' | 'staff';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  photoURL?: string;
  pin?: string;
  personnelType?: 'teaching' | 'ntp';
  teachingCategory?: 'adviser' | 'co-adviser' | 'subject_teacher';
  ntpCategory?: 'office_staff' | 'administrator';
  schoolEmail?: string;
  deployedLevels?: ('Kinder' | 'Elementary' | 'JHS' | 'SHS')[];
  employeeNumber?: string;
  facultyId?: string;
  gsisBpNumber?: string;
  philhealthNumber?: string;
  pagibigNumber?: string;
  sssNumber?: string;
  landlineNumber?: string;
  cellphoneNumber?: string;
  emergencyContactPerson?: string;
  emergencyContactNumber?: string;
  advisorySection?: string;
  isLeadDesignerJHS?: boolean;
  isLeadDesignerSHS?: boolean;
}

export interface SchoolYearConfig {
  id: string; // e.g. "SY 2026-2027"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  term1Start?: string;
  term1End?: string;
  term2Start?: string;
  term2End?: string;
  term3Start?: string;
  term3End?: string;
  isDefault?: boolean;
}

export interface ChatMessage {
  id: string;
  text: string;
  senderUid: string;
  senderName: string;
  senderRole: Role;
  createdAt: any; // Firestore timestamp
}

export interface Classroom {
  id: string;
  teacherId?: string;
  teacherName?: string;
  name: string;
  gradeLevel?: string;
  section?: string;
  subject?: string;
  subjectDescription?: string;
  students: Student[];
  levelType?: 'K-10' | 'SHS';
  shsTrack?: 'Academic' | 'TVL' | 'Tech-Pro' | 'Sports' | 'Arts & Design';
  shsSubjectType?: 'Core' | 'Applied/Specialized' | 'Work Immersion/Research';
  schoolYear?: string; // e.g. "SY 2024-2025" or "SY 2026-2027"
  schoolId?: string; // unique 6-digit identifier of the school
  trackStrand?: string; // for Senior High School only if applicable
  lockedTests?: Record<string, boolean>; // Maps Test ID -> locked status (true/false)
  writtenMaxScores?: Record<string, number>; // Maps "WT1"..."WT5" -> max score (e.g. 20)
  writtenDatesGiven?: Record<string, string>; // Maps "WT1"..."WT5" -> date string (e.g. "2026-06-15")
  performanceMaxScores?: Record<string, number>; // Maps "PT1"..."PT3" -> max score (e.g. 30)
  performanceDatesConducted?: Record<string, string>; // Maps "PT1"..."PT3" -> date string (e.g. "2026-06-15")
  summativeMaxScores?: Record<string, number>; // Maps "Summative1", "Summative2", "TermExam" -> max score (e.g. 50)
  attendanceBeginningDate?: string; // e.g., "2025-08-04"
  attendanceClosingDate?: string; // e.g., "2026-05-29"
  term1StartDate?: string; // e.g., "2025-08-04"
  term1EndDate?: string; // e.g., "2025-10-31"
  term2StartDate?: string; // e.g., "2025-11-03"
  term2EndDate?: string; // e.g., "2026-01-30"
  term3StartDate?: string; // e.g., "2026-02-02"
  term3EndDate?: string; // e.g., "2026-05-29"
  attendanceTermMonths?: {
    term1?: string[]; // e.g., ["August", "September", "October"]
    term2?: string[]; // e.g., ["November", "December", "January"]
    term3?: string[]; // e.g., ["February", "March", "April", "May"]
  };
  seatingLayout?: SeatingLayout;
  attendance?: Record<string, Record<string, 'present' | 'absent' | 'tardy' | 'excused'>>;
  suspendedDays?: Record<string, SuspendedDayReason>; // Maps date string "YYYY-MM-DD" -> reason
  classDays?: number[]; // [1, 2, 3, 4, 5] for Mon-Fri, 0=Sun, 6=Sat
  vacantDays?: number[]; // [0-6] for days of the week marked as vacant (non-logging)
  examSchedules?: {
    term1?: ExamSchedule;
    term2?: ExamSchedule;
    term3?: ExamSchedule;
  };
  isGradeSheetReady?: boolean;
}

export interface Test {
  id: string;
  title: string;
  subject: string;
  questions: Question[];
  schoolYear?: string; // e.g. "SY 2024-2025" or "SY 2026-2027"
  gradingPeriod?: string; // e.g. "Term 1", "Term 2", "Term 3"
  isLocked?: boolean;
  testCategory?: 'graded' | 'non-graded';
  linkedGradesheetColumn?: string;
  createdAt?: number;
}

export interface ItemMetric {
  questionId: string;
  questionText: string;
  correctResponse: string;
  options: string[];
  topic: string; // standard topic string
  
  difficultyIndex: number; // p-value: ratio of correct answers (0.0 to 1.0)
  difficultyLabel: 'Difficult' | 'Moderate' | 'Easy';
  difficultyColor: string; // Tailwind color class for badges
  
  discriminationIndex: number; // D-value: High group % correct - Low group % correct (-1.0 to 1.0)
  discriminationLabel: 'Excellent' | 'Good' | 'Marginal' | 'Poor';
  discriminationColor: string; // Tailwind color class for badges
  
  pointBiserial: number; // Correlation between item correctness and overall score
  
  // Distractor analysis counters
  distractorCounts: Record<string, number>; // Total counts per option
  distractorHighCounts: Record<string, number>; // Upper group counts per option
  distractorLowCounts: Record<string, number>; // Lower group counts per option
  
  // Diagnostic warnings and suggestions
  recommendations: string[];
  flagged: boolean; // True if item has negative discrimination, extremely high difficulty, or ineffective options
}

export interface TestStatistics {
  studentCount: number;
  itemCount: number;
  meanScore: number;
  medianScore: number;
  maxScore: number;
  minScore: number;
  variance: number;
  standardDeviation: number;
  reliabilityIndex: number; // Kuder-Richardson 20 (KR-20)
  reliabilityLabel: string; // Qualitative interpretation
  reliabilityColor: string; 
  studentScores: {
    studentId: string;
    studentName: string;
    score: number;
    pctScore: number;
    correctResponsesCount: number;
    rank: number;
  }[];
}

