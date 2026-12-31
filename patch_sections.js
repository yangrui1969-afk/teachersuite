const fs = require('fs');

const file = 'src/components/UserManual.tsx';
let content = fs.readFileSync(file, 'utf8');

const newSections = `  const sections: GuideSection[] = [
    {
      id: 'networked-testing',
      title: 'Networked School-Based Testing & Deployment',
      icon: Globe,
      iconColor: 'text-sky-400',
      category: 'core',
      summary: 'Professional-grade deployment guidelines for school-wide testing, multi-user synchronization, and centralized cloud oversight.',
      steps: [
        "Initialize Cloud Firestore sync via the Settings panel to enable real-time collaborative grading.",
        "Set up the 'User Management' module to authorize subject teachers, class advisers, and department heads.",
        "Deploy the 'Teacher\\'s Suite v7.2.0-PRO' build to school-issued laptops and tablets.",
        "Monitor the 'Cloud Sync' heartbeat indicator (Green icon) to verify data persistence across the school network.",
        "Utilize the 'Adviser Summary Book' to aggregate grades from multiple networked subject teachers into a unified master view."
      ],
      tips: [
        "Run a 'Connectivity Check' in the Attendance module to verify local network latency before starting high-stakes grading.",
        "Administrative roles can oversee entire department-level mastery reports and MPS analytics in real-time."
      ]
    },
    {
      id: 'sf1-registry',
      title: 'Student Registry (SF1) & Enrollment',
      icon: Users,
      iconColor: 'text-amber-400',
      category: 'core',
      summary: 'Effortlessly manage student profiles, split full names into standard systems, and import official School Form 1 (SF1) lists.',
      steps: [
        "Navigate to the 'Student Registry (SF1)' tab from the sidebar.",
        "To enter manually, click 'Add Student' and key in LRN (Learner Reference Number), Name, Gender, and optional Guardian details.",
        "To import from official SF1 templates, click on 'Import SF1 Spreadsheet'.",
        "Paste the raw rows or upload the compatible Excel/CSV structure.",
        "The parser automatically separates last names, first names, and middle names while mapping LRN numbers."
      ],
      tips: [
        "Always ensure each student has a unique 12-digit Learner Reference Number (LRN).",
        "You can tag students with native/dual-language support for customized reporting names."
      ]
    },
    {
      id: 'class-builder',
      title: 'Class Builder (Roster & MCQ)',
      icon: Users,
      iconColor: 'text-sky-400',
      category: 'core',
      summary: 'Construct your academic classrooms, link them to the Student Registry, and manage Multi-Choice Questionnaire (MCQ) datasets.',
      steps: [
        "Navigate to the 'Class Builder' module to set up your sections for the school year.",
        "Assign grade levels, subjects, and schedules to your classrooms.",
        "Link students directly from the centralized SF1 Student Registry to populate your rosters instantly.",
        "Manage MCQ datasets and map them to your classes for rapid assessment deployment."
      ],
      tips: [
        "Use the bulk assignment feature to quickly map multiple students to a newly created classroom.",
        "MCQ datasets linked here will automatically sync with the Test Creator and AI Quiz Master."
      ]
    },
    {
      id: 'election-center',
      title: 'SSLG Election Center',
      icon: Vote,
      iconColor: 'text-rose-500',
      category: 'core',
      summary: 'Manage student council elections securely with real-time tallying, candidate profiling, and clustered voting.',
      steps: [
        "Access the 'SSLG Election Center' to set up election parameters, positions, and partylists.",
        "Register candidates and upload their platforms and headshots.",
        "Open the polls! Students can vote securely from authorized voting terminals.",
        "Monitor the 'Live Results' dashboard for real-time, tamper-proof ballot counting."
      ],
      tips: [
        "Use the 'Mock Data' feature to simulate a dry-run election before the actual voting day.",
        "Voting areas are automatically clustered by Grade Level and Section to streamline the queuing process."
      ]
    },
    {
      id: 'user-management',
      title: 'School Infrastructure & Personnel Management',
      icon: Users,
      iconColor: 'text-indigo-400',
      category: 'core',
      summary: 'Manage user access roles and interconnected device permissions for DepEd personnel.',
      steps: [
        "Navigate to the 'User Management' tab (Admin/Staff only).",
        "View the list of registered personnel in your school registry.",
        "Update roles (Teacher, Staff, Admin, System Admin) to control access to specific modules.",
        "Authorized personnel can log in from any school laptop and see synchronized school data.",
        "Manage device authorizations for a secure multi-device environment."
      ],
      tips: [
        "Changes to personnel roles take effect immediately across all authorized devices.",
        "Only the Superuser or System Admin can change roles of other personnel."
      ]
    },
    {
      id: 'attendance-tracker',
      title: 'Attendance Checker & School-Wide QR',
      icon: CalendarDays,
      iconColor: 'text-rose-400',
      category: 'core',
      summary: 'Track daily attendance natively and use QR codes for automated, touchless school-wide check-ins.',
      steps: [
        "For manual checking, open 'Attendance Checker' and mark students as Present, Absent, or Tardy.",
        "For automated tracking, navigate to 'School-Wide QR Attendance' and activate the scanner.",
        "Students present their unique IDs to the camera for instant logging with timestamp.",
        "Generate comprehensive monthly attendance reports (SF2) ready for printing."
      ],
      tips: [
        "Connect a USB barcode/QR scanner for extremely fast morning rush hours.",
        "Attendance data automatically flags chronic absenteeism in the Adviser Summary Book."
      ]
    },
    {
      id: 'ecr-gradebook',
      title: 'eClass Record (GradeBook & Cloud Sync)',
      icon: Book,
      iconColor: 'text-emerald-500',
      category: 'core',
      summary: 'A robust digital gradebook featuring weighted grades, automatic score calculations, and real-time cloud synchronization.',
      steps: [
        "Open 'eClass Record (GradeBook)' workspace.",
        "Your enrolled students are immediately displayed in row-by-row matrices.",
        "The system intelligently detects your Classroom grade level and subject to apply the correct DepEd weights.",
        "Enter Written Works, Performance Tasks, and Quarterly Assessments.",
        "Cloud synchronization is automatic. Look for the 'Cloud' icon to verify your data is safe."
      ],
      tips: [
        "Elementary (Grades 1-6) and JHS (Grades 7-10) use standard 20/25/40-weight structures.",
        "Senior High School (SHS) tracks (Core/Applied/Specialized) are fully integrated for Academic and TVL strands."
      ]
    },
    {
      id: 'adviser-summary',
      title: 'Adviser Summary Book',
      icon: Award,
      iconColor: 'text-amber-400',
      category: 'analysis',
      summary: 'Centralized dashboard for Class Advisers to view consolidated grades, attendance, and honors across all subjects.',
      steps: [
        "Open the 'Adviser Summary Book' to view your advisory class.",
        "Grades from other subject teachers (if synced via cloud) automatically populate the summary matrix.",
        "Review quarterly final grades, behavioral marks, and total attendance.",
        "The system automatically ranks students for honors based on DepEd guidelines."
      ],
      tips: [
        "Use the 'Print SF9' feature to generate beautifully formatted report cards instantly.",
        "Lock the quarter once grades are finalized to prevent accidental modifications."
      ]
    },
    {
      id: 'test-gen',
      title: 'Test Creator & AI TOS Builder',
      icon: FileText,
      iconColor: 'text-amber-400',
      category: 'ai',
      summary: 'Author custom exams, import datasets, and use AI to build aligned Tables of Specifications (TOS).',
      steps: [
        "Open the 'Test Creator' to manually author exam items or import from a spreadsheet.",
        "Navigate to 'AI TOS & Exam Builder' to let AI generate items based on specific learning competencies.",
        "The AI maps each question to the appropriate cognitive domain (Remembering, Understanding, Applying, etc.).",
        "Finalize the exam format and export it for printing or online deployment."
      ],
      tips: [
        "You can specify the exact percentage distribution for cognitive domains, and the AI will balance the test accordingly.",
        "Items generated by AI can be manually edited and refined before finalization."
      ]
    },
    {
      id: 'ai-quiz',
      title: 'AI Quiz Master (5, 10, 15, 20 Items)',
      icon: GraduationCap,
      iconColor: 'text-teal-400',
      category: 'ai',
      summary: 'Generate quick, context-aware formative multiple-choice assessments from lesson plans or objectives.',
      steps: [
        "Open the 'AI Quiz Master' tab.",
        "Select your active classroom context so the subject and grade levels are automatically loaded.",
        "Paste your lesson objectives (such as ILAW Intentions or specific competencies).",
        "Choose your target quiz length: 5, 10, 15, or 20 items.",
        "Click 'Generate Quiz Master'. Gemini will create multiple-choice items categorized by Bloom\\'s Taxonomy.",
        "Try 'Practice Mode' for student-facing interactive testing with instant explanations."
      ],
      tips: [
        "Pasting your own custom Answer Key reference will force the AI to align correct letters and cognitive taxonomies exactly to your rules.",
        "Use 'Practice Mode' on an interactive screen with students for immediate diagnostic review."
      ]
    },
    {
      id: 'lesson-plan',
      title: 'Lesson Plan & ILAW Generator',
      icon: Sparkles,
      iconColor: 'text-indigo-400',
      category: 'ai',
      summary: 'Pioneer lesson plans structured with dual-language support, instructional intentions, and localized resources.',
      steps: [
        "Go to the 'Lesson Plan Generator'.",
        "Enter target Grade Level, Subject, Duration, and a brief description of the topic.",
        "Specify any additional instructional focus or standard requirements.",
        "Generate! The AI creates a detailed lesson sequence outlining Hook, ILAW Intentions, Main Worksheets, and Assessment questions.",
        "Export the objectives directly, ready to be pasted straight into the AI Quiz Master."
      ],
      tips: [
        "The generated objectives explicitly state learning intentions ('In this lesson, we are...'). Use these to maintain high clarity."
      ]
    },
    {
      id: 'mps-tos',
      title: 'MPS Report Cards & TOS Matrices',
      icon: Award,
      iconColor: 'text-fuchsia-400',
      category: 'analysis',
      summary: 'Generate standardized Mean Percentage Score (MPS) analyses, item matrices, and Table of Specifications (TOS) summaries.',
      steps: [
        "In 'TOS & Key Matrix', specify cognitive categories matching your exam questions.",
        "Link student answers from the Class Builder to analyze item difficulties.",
        "In 'MPS Report Card', select your target class and test to calculate average score, item analysis, standard deviation, and passing rates.",
        "These report cards format beautifully, ready for system administrators."
      ],
      tips: [
        "An MPS score above 75% indicates standard curriculum mastery. Red indicators highlight items requiring review."
      ]
    },
    {
      id: 'compare-analysis',
      title: 'Pre/Post-Test Analysis Engine',
      icon: TrendingUp,
      iconColor: 'text-teal-400',
      category: 'analysis',
      summary: 'Compare diagnostic pre-tests with summative post-tests to calculate learning gains and instructional effectiveness.',
      steps: [
        "Open the 'Pre/Post-Test Analysis' module.",
        "Select the Pre-Test dataset and the corresponding Post-Test dataset for a specific class.",
        "The engine calculates absolute gain, normalized gain, and effect size for each student.",
        "Visualize the data via comparative histograms and scatter plots."
      ],
      tips: [
        "Use normalized gain scores to accurately measure improvement regardless of the initial pre-test baseline.",
        "Export the comparative analysis for your RPMS portfolio to demonstrate instructional impact."
      ]
    },
    {
      id: 'inventory-materials',
      title: 'Teacher\\'s Materials Inventory',
      icon: BookOpen,
      iconColor: 'text-amber-500',
      category: 'core',
      summary: 'A centralized repository for all your instructional materials, slide decks, modules, and supplementary resources.',
      steps: [
        "Navigate to 'Teacher\\'s Materials Inventory'.",
        "Upload or link your teaching assets (PDFs, presentations, links, documents).",
        "Tag materials by Subject, Grade Level, and Topic for rapid retrieval.",
        "Track usage frequency and share high-performing assets with co-teachers."
      ],
      tips: [
        "Use the inventory to build a sustainable digital library that carries over year after year.",
        "Attach generated AI Lesson Plans directly to your inventory for a complete curriculum package."
      ]
    },
    {
      id: 'schedule-generator',
      title: 'Timetable & Schedule Generator',
      icon: Calendar,
      iconColor: 'text-violet-400',
      category: 'core',
      summary: 'Intelligently build school timetables, manage teacher loading, and detect scheduling conflicts instantly.',
      steps: [
        "Open the 'Schedule Generator'.",
        "Input your school\\'s operational hours, available rooms, and teacher loads.",
        "Drag and drop subjects into the visual grid. The system will auto-snap to valid time slots.",
        "The Conflict Detector highlights any overlapping rooms or double-booked teachers in crimson."
      ],
      tips: [
        "Use 'Class Time Modes' to rapidly switch between Full Day, Half Day, or Shortened Period schedules during emergencies.",
        "Export the finalized timetable directly to Excel for printing and distribution."
      ]
    },
    {
      id: 'metrics-dashboard',
      title: 'Metrics Dashboard & Print Center',
      icon: LayoutDashboard,
      iconColor: 'text-indigo-400',
      category: 'analysis',
      summary: 'Visualize your entire teaching workload, class performance aggregates, and access the master Print Reports Center.',
      steps: [
        "The 'Metrics Dashboard' provides a bird\\'s-eye view of your active classes, overall attendance, and average MPS.",
        "Navigate to the 'Print Reports Center' to batch-generate SF1, SF2, SF9, and grading sheets.",
        "Configure paper sizes, margins, and headers before finalizing the print spool."
      ],
      tips: [
        "The dashboard automatically updates in real-time as you encode grades in the eClass Record.",
        "Use the batch print feature to generate all advisory report cards with a single click at the end of the quarter."
      ]
    },
    {
      id: 'faqs',
      title: 'Frequently Asked Questions (FAQs)',
      icon: HelpCircle,
      iconColor: 'text-rose-400',
      category: 'core',
      summary: 'Comprehensive troubleshooting, grading rules, rate limit solutions, and administrative deployment guidelines.',
      steps: [
        "Select the Frequently Asked Questions tab anytime you encounter operational warnings.",
        "Under each item, you will find direct educational policies, technical workarounds, and database sync details.",
        "Use the search bar at the top left to instantly filter FAQs by typing terms like 'rate', 'grade', 'collision', or 'LRN'."
      ],
      tips: [
        "These guidelines are aligned with DepEd Order No. 8, s. 2015 and the latest s. 2026 circulars.",
        "Check this section regularly as the co-authors frequently release structural upgrades to the suite."
      ]
    }
  ];`;

const startIndex = content.indexOf('  const sections: GuideSection[] = [');
const endIndex = content.indexOf('  ];\n\n  // Search logic');

if (startIndex !== -1 && endIndex !== -1) {
  content = content.substring(0, startIndex) + newSections + content.substring(endIndex + 4);
  fs.writeFileSync(file, content, 'utf8');
  console.log('Successfully updated sections array.');
} else {
  console.log('Could not find sections array boundaries.', startIndex, endIndex);
}
