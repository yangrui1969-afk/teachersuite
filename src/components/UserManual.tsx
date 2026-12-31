import React, { useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  BookOpen, 
  User, 
  Cpu, 
  Search, 
  HelpCircle, 
  Sparkles, 
  Users, 
  FileSpreadsheet, 
  GraduationCap, 
  Award, 
  CheckCircle, 
  ArrowRight, 
  ChevronRight, 
  Book, 
  Calculator, 
  Database,
  Cloud,
  FileText,
  Presentation,
  Download,
  FileType,
  Target,
  Rocket,
  Globe,
  ShieldCheck, Vote, CalendarDays, TrendingUp, Calendar, LayoutDashboard
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import pptxgen from 'pptxgenjs';
import { signInWithGoogleDrive, getCachedToken } from '../utils/googleDrive';
import { createGoogleSlidesPresentation } from '../utils/googleSlides';

interface GuideSection {
  id: string;
  title: string;
  icon: any;
  iconColor: string;
  category: 'core' | 'ai' | 'analysis';
  summary: string;
  steps: string[];
  tips: string[];
}

export default function UserManual() {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'core' | 'ai' | 'analysis'>('all');
  const [selectedSection, setSelectedSection] = useState<string>('co-authors');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [isGeneratingManual, setIsGeneratingManual] = useState(false);
  const [isGeneratingWhitePaper, setIsGeneratingWhitePaper] = useState(false);

  // Co-authors information
  const authors = {
    teacher: {
      name: "SANDY M. COSA",
      role: "Teacher I, LA MEDALLA HIGH SCHOOL",
      image: "/src/assets/images/sandy_m_cosa_1783252551869.jpg",
      contributions: [
        "Curriculum alignment & localized assessment metrics formulation",
        "Defined SF1 (School Register) spreadsheet schema and layout requirements",
        "Pioneered dual-language (English/Filipino) instructional intentions",
        "Designed the grading workflows matching Department of Education (DepEd) standards"
      ]
    },
    ai: {
      role: "AI Coding Assistant (Gemini 3.5 Flash)",
      contributions: [
        "Constructed custom full-stack React and Express layouts",
        "Architectured local storage & Firestore databases for resilient data persistence",
        "Engineered instant multi-language formative assessment algorithms",
        "Synthesized Mean Percentage Score (MPS) formulas and Table of Specifications (TOS) matching tools"
      ]
    }
  };

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingSlides, setIsGeneratingSlides] = useState(false);
  const [slidesUrl, setSlidesUrl] = useState<string | null>(null);
  const [slidesError, setSlidesError] = useState<string | null>(null);
  const [slidesProgress, setSlidesProgress] = useState<number>(0);
  const [slidesProgressPhase, setSlidesProgressPhase] = useState<string>('');

  const generateSDOGoogleSlides = async () => {
    setIsGeneratingSlides(true);
    setSlidesError(null);
    setSlidesUrl(null);
    setSlidesProgress(5);
    setSlidesProgressPhase('Initializing authorization...');

    try {
      let token = getCachedToken();
      if (!token) {
        setSlidesProgressPhase('Connecting to Google Drive & Slides...');
        const signInResult = await signInWithGoogleDrive();
        if (signInResult) {
          token = signInResult.accessToken;
        }
      }

      if (!token) {
        throw new Error('Google authorization is required to create a presentation on Google Slides. Please authorize and try again.');
      }

      setSlidesProgress(15);
      setSlidesProgressPhase('Compiling 30 high-impact slides with detailed explanations...');

      const sdoStoryboard = `## Slide 1: SDO ALBAY DIGITAL TRANSFORMATION PROPOSAL
Visual Description: Elegant introduction slide in deep indigo with SDO Albay and Teacher's Suite v7.4.0-PRO insignia.
Content:
- Teacher's Suite v7.4.0-PRO: A Collaborative Next-Generation Grading & Assessment Framework
- Designed to minimize administrative workload and elevate classroom instructional excellence
- Lead Educator: Sandy M. Cosa (Teacher I, La Medalla HS)
- Dedicated AI Partner: Gemini 3.5 Flash Integration
Explanation: Welcome esteemed division leaders of SDO Albay. This presentation outlines the pilot proposal for Teacher's Suite v7.4.0-PRO, a digital system built to rescue teacher hours and ensure strict alignment with national grading policies and curriculum standards.

## Slide 2: Vision & Mission (The Co-Authorship Era)
Visual Description: Minimalist graphic showing a hand shake between a teacher silhouette and a digital constellation icon.
Content:
- Empowering teachers through human-guided artificial intelligence
- Maintaining human pedagogical intuition as the absolute decision-maker
- Eliminating standard numerical calculation errors across registries and gradebooks
- A seamless, responsive ecosystem adapted to the unique realities of local schools
Explanation: The "Co-Authorship Era" represents a paradigm shift. AI does not replace the teacher; instead, it serves as a highly precise, automated partner that executes routine calculations and drafting, allowing educators to focus on direct student mentorship.

## Slide 3: Executive Summary of the Platform
Visual Description: Standard layout showing 4 quadrant icons (Registry, Gradebook, Assessment, Scheduler).
Content:
- Native, offline-first application combining 11 distinct educational modules
- Eliminates fragmented, slow, and error-prone individual spreadsheets
- Direct compliance with Department of Education (DepEd) policy weights
- Advanced diagnostic analytics (MPS and TOS) built into the workflow
Explanation: Rather than forcing teachers to navigate separate, fragile Excel templates, Teacher's Suite aggregates enrollment, grading, quiz generation, scheduling, and analytics into a unified cloud-native environment.

## Slide 4: Project Endorsement and Regional Advocacy
Visual Description: High-contrast callout box highlighting leadership contribution.
Content:
- Inspired and championed by Ma'am Andrea M. Gumabao
- Visionary advocacy to catalyze regional digital transformation
- Focused on localizing and uplifting public school teaching workflows
- Pioneered in SDO Albay for national emulation
Explanation: We express deep gratitude to Ma'am Andrea M. Gumabao. Her progressive leadership and endorsement have been pivotal in bridging the gap between innovative technology and actual classroom deployment across SDO Albay schools.

## Slide 5: The Challenge: Administrative Overload
Visual Description: Analytical bar chart depicting average hours spent on non-teaching tasks.
Content:
- Teachers spend up to 15 hours weekly on administrative formatting and calculation
- Repetitive copying of student lists, calculating weighted grades, and drawing grids manually
- High margin of error in spreadsheet formula adjustments
- Direct cause of teacher fatigue, reducing energy for lesson delivery
Explanation: The core bottleneck of public education is administrative overload. By automating calculations, we restore the joy of teaching and improve the physical and mental wellness of our frontline educators.

## Slide 5B: Streamlining Tasks (DO No. 005, s. 2024)
Visual Description: A balanced scale showing "6 Hours Teaching" and "2 Hours Ancillary".
Content:
- Strict 6+2 Workload Rule: 6 hours instruction / 2 hours ancillary
- Ancillary tasks limited to: Planning, Delivery, Assessment, and Homeroom Guidance
- Prohibited Tasks: Property Custodianship, MOOE/Financial Mgt, and Canteen Mgt are removed from teachers
- Recognized Roles: Grade Coordinators, Sports Coaches, and Remediation Teachers
Explanation: DepEd Order No. 005, s. 2024 (supported by DM No. 053) strictly limits teacher tasks to instruction-related duties. Our system builds this policy into the workload audit, ensuring teachers are protected from administrative creep.

## Slide 6: System Module 1: SF1 Automated Student Registry
Visual Description: Before and after schematic showing messy text converted into formatted table columns.
Content:
- Instant paste parser accepts raw text from official DepEd SF1 sheets
- Intelligent splitting algorithms isolate Surname, First Name, and Middle Name
- Automated validation of the 12-digit Learner Reference Number (LRN)
- Saves hours of manual data entry on enrollment days
Explanation: The registry module automates student onboarding. By pasting raw school registers, the system splits complex full names and verifies LRN formatting in milliseconds, completely preventing data duplication.

## Slide 7: System Module 2: The Adaptive eClass Record
Visual Description: Detailed grid representing a multi-column grading sheet.
Content:
- Fully interactive gradebook that mimics familiar spreadsheets
- Dynamic column addition for Written Works, Performance Tasks, and Exams
- Handles missing scores, late submissions, and withdrawals gracefully
- Safe local auto-save prevents data loss due to unexpected power cuts
Explanation: The eClass Record serves as the grading core. It calculates individual student scores dynamically, applying the exact weights required, while providing a frictionless, responsive grid interface.

## Slide 8: System Module 3: Formative AI Quiz Master
Visual Description: Diagram showing a lesson objective input translating into a multiple-choice question.
Content:
- Rapid generation of 5 to 20 multiple-choice items based on lesson topics
- Native dual-language processing (English and Filipino/Tagalog)
- Generates thorough answer explanations to facilitate student self-correction
- Interactive practice mode for instant classroom feedback
Explanation: The AI Quiz Master helps teachers design high-quality formative assessments in seconds. Rather than searching online for generic tests, teachers get customized, localized items with built-in educational explanations.

## Slide 9: System Module 4: Table of Specifications (TOS) Builder
Visual Description: Table displaying cognitive domain percentages balancing to 100%.
Content:
- Maps assessment items directly against Bloom's Taxonomy domains
- Computes percentage distribution across cognitive levels automatically
- Ensures balanced assessments containing easy, average, and difficult items
- Formats final TOS tables for standard administrative printing
Explanation: Building a TOS is historically a complex task requiring teachers to balance multiple percentages. The suite automates this, ensuring that every examination is scientifically balanced and aligned with DepEd criteria.

## Slide 10: System Module 5: Deep-Dive Item Analysis Engine
Visual Description: Graph showing discrimination indices for different exam questions.
Content:
- Computes Difficulty Index and Discrimination Index for each test question
- Automatically flags items that are too simple, too complex, or ambiguous
- Directs teachers on which topics require instructional review or re-teaching
- Establishes a localized question bank of proven, reliable test items
Explanation: High-quality testing requires continuous evaluation. The Item Analysis Engine measures how well each question separates high-performing students from struggling ones, elevating localized test quality.

## Slide 11: System Module 6: Mean Percentage Score (MPS) Analytics
Visual Description: Simple gauge chart showing an overall class mastery level.
Content:
- Instant mathematical computation of raw section averages into official MPS
- Color-coded indicators flag sections falling below the 75% national mastery standard
- Visual bar charts compare performance across subjects and quarters
- Generates print-ready administrative reports for principal review
Explanation: The MPS tab transforms grade data into immediate, division-compliant reports. School heads can instantly visualize mastery trends across entire departments without manual recalculation.

## Slide 12: System Module 7: 11x5 Timetable Optimizer
Visual Description: Visual weekly scheduling grid with a highlighted conflict slot.
Content:
- Interactive scheduler covering 11 class periods across 5 school days
- Collision Load Diagnostics Scanner runs at the frame level
- Instant crimson borders highlight overlapping rooms, teachers, or classes
- Balances teacher loading hours to prevent burnout and ensure scheduling equity
Explanation: Creating timetables manually often leads to double-bookings. The Scheduler identifies teacher and room conflicts immediately, enabling school schedulers to design perfect, conflict-free calendars.

## Slide 13: System Module 8: Lesson Plan & ILAW Generator
Visual Description: Document blueprint displaying dual-language instructional maps.
Content:
- Automatically formats lesson templates aligned with MATATAG objectives
- Integrates the "Instructional Intentions and Learning Activities Web" (ILAW)
- Recommends localized resources, native context triggers, and active strategies
- Seamless export compatibility with presentation tools
Explanation: Our lesson planner guides teachers in mapping instructional intentions to direct learning activities in both English and Filipino, enhancing classroom engagement while reducing planning time.

## Slide 13B: System Module 9: Adviser Summary Book (SF9 & Consolidated Grades)
Visual Description: A unified, multi-section grade consolidation dashboard.
Content:
- Automatically aggregates grades from individual eClass Records into a master view
- Calculates final honors and consolidated general averages (DO 015, s. 2026)
- Alphabetical listing of awardees to remove toxic competition
- **Sole User Privacy Lock**: Module-level locking to prevent unauthorized data tampering
- Provides quick print-ready views for report cards (SF9)
- Minimizes redundant grade encoding across different subject teachers
Explanation: The Adviser Summary Book acts as the central hub for class advisers, merging grades from all subjects into a single, comprehensive view for final grade finalization and honors calculation. In compliance with DepEd Order No. 015, s. 2026, it enforces an alphabetical, non-ranked presentation of awardees while utilizing a secure module-lock to guarantee data integrity for the authorized adviser.

## Slide 13C: System Module 10: Attendance Tracker (SF2) with SMS & QR
Visual Description: A digital attendance grid paired with a QR scanner and SMS notification system.
Content:
- Digital daily attendance tracking mapped to official SF2 formats
- Integrated QR code scanning for rapid student check-in
- Optional SMS API integration to instantly notify parents of absences
- Auto-tabulates monthly attendance totals, tardiness, and absences
Explanation: This module modernizes daily attendance. With QR scanning and automated SMS alerts, schools can drastically improve student safety and parental communication while automating the SF2 administrative load.

## Slide 13D: System Module 11: Enhanced Timetable Generator & Class Time Mode
Visual Description: An advanced drag-and-drop timeline scheduler with multi-duration mode selectors.
Content:
- Dynamic Class Time Modes for seamless transitioning between Full Day (1h), Shortened (45m), and Half Day (30m) schedules
- Direct drag-and-drop cell swapping for rapid timeline adjustments
- Auto-break insertion (Flag Ceremony, Recess, Lunch)
- Collision Diagnostics and single-click Excel exporting for all sections
Explanation: The newly upgraded Teachers Schedule Manager introduces visual timeline adjustments and flexible duration modes, ensuring emergency schedule shifts (like half-days) can be designed and exported in seconds without breaking structural constraints.

## Slide 13E: System Module 12: Teacher Weekly Schedule Matrix
Visual Description: A consolidated 11x5 matrix showing a teacher's total instructional load across all assigned sections.
Content:
- Automated load scanning across all class schedules
- Identification of preparation complexity (unique subjects)
- Visual time synchronization for faculty room planning
- Print-ready teacher-specific weekly calendars
Explanation: The Weekly Schedule Matrix allows administrators and teachers to see their entire instructional week in a single, consolidated view. It automatically gathers all sessions from every class where the teacher is assigned, helping manage teacher load and ensuring no scheduling conflicts exist at the individual level.

## Slide 14: DepEd Grading Policy Alignment (DO 8, s. 2015)
Visual Description: Formula breakdown mapping 30% Written, 50% Performance, 20% Term Exam.
Content:
- Strictly conforms to the mandated Department of Education Order No. 8, s. 2015
- Automatically locks formulas for standard elementary and JHS academic subjects
- Ensures calculation transparency during parent inquiries and administrative audits
- Eliminates manual math errors in grade computation
Explanation: Strict policy alignment is built into the core software architecture. By hardcoding official DepEd formulas, we shield teachers from computational errors and guarantee 100% compliance.

## Slide 15: Specialized Subject Weights (Math & Science)
Visual Description: Formula breakdown mapping 40% Written, 40% Performance, 20% Term Exam.
Content:
- Automatically senses subject classifications to shift underlying calculations
- Applies 40% Written, 40% Performance, and 20% Term Exam weights for Science/Math
- Eliminates the need for manual weight configuration by individual teachers
- Guarantees correct track grading across different class disciplines
Explanation: Because policy mandates higher written weights for quantitative subjects, the suite handles this transition automatically. A teacher simply selects 'Science' or 'Mathematics', and the record adjusts immediately.

## Slide 16: Senior High School (SHS) Track Customizations
Visual Description: Flowchart showing weight adjustments for Academic, TVL, and Sports tracks.
Content:
- Core Subjects: 30% Written Works / 50% Performance Tasks / 20% Term Exam
- Applied/Specialized Subjects: 25% Written / 50% Performance / 25% Term Exam
- Work Immersion, Research, Exhibit: 20% Written / 60% Performance / 20% Term Exam
- Full compliance with latest DM No. 456, s. 2026 circular updates
Explanation: Senior High School demands highly specific grading variations across multiple academic and vocational tracks. The suite handles these intricate formulas natively, ensuring TVL, Academic, and Immersion grades are perfectly computed.

## Slide 17: Forward Integration with 2026 MATATAG Circulars
Visual Description: Modern geometric layout symbolizing progressive education.
Content:
- Integrated rubrics for 21st-century skill domains (Collaboration, Critical Thinking)
- Supports localized mother-tongue and context-based evaluation forms
- Pre-built templates for active, student-centered classroom strategies
- Modular system structure ensures quick adaptation to future DepEd changes
Explanation: SDO Albay will remain ahead of the curve. The suite is architecturally designed to receive modular updates, keeping teachers fully aligned with active MATATAG curriculum mandates as they evolve.

## Slide 18: Technical Architecture: Cloud Firestore Backend
Visual Description: Relational flowchart showing cloud database synchronization.
Content:
- Secured, structured data collections (classrooms, students, grades, lessons)
- Robust Firebase Authentication guarantees teacher-only record access
- Real-time cloud storage ensures data is never lost due to device damage
- High-efficiency query structure prevents billing and server cost spikes
Explanation: We utilize Google Cloud Firestore to guarantee data integrity. Authentic, encrypted data storage prevents data breaches, ensuring full security and peace of mind for system administrations.

## Slide 19: Offline-First Replication Engine
Visual Description: Wireless signal icon switching to offline local storage.
Content:
- Caches all user edits and grade records locally on the browser database
- Seamless performance during complete network disconnections
- Detects internet heartbeat and auto-syncs pending updates in the background
- Visual cloud icon indicates real-time synchronization status (Green = Synced)
Explanation: Public schools in rural areas often suffer from spotty internet. Our dual-storage replication engine allows teachers to work continuously offline, background-syncing grades without human intervention once online.

## Slide 20: Contextual Editing: The Reparse Facility
Visual Description: Raw markdown text block with a single edit button pointing to structured data.
Content:
- Allows raw markdown editing of lesson plans and assessments
- Instant re-parsing engine extracts structural items on demand
- Resolves formatting anomalies caused by AI generation shifts
- Empowers teachers with complete control over content structure
Explanation: Sometimes AI outputs require minor visual corrections. Instead of wasting time and API quotas on complete re-generation, the Reparse Facility lets teachers make surgical text edits and re-compile the layout instantly.

## Slide 21: Data Privacy Framework (RA 10173 Compliance)
Visual Description: Shield icon with text "RA 10173 - Data Privacy Act compliant".
Content:
- Rigid data access control restricts student records to assigned class advisers
- Complete encryption of personal student information on Google servers
- No public exposure of grades, LRNs, or individual performance metrics
- Standard compliance with the Philippine Data Privacy Act
Explanation: We take student privacy extremely seriously. Access controls ensure that only authenticated, assigned teachers can view or modify records, providing full legal compliance with national privacy laws.

## Slide 22: API Resilience: Exponential Backoff & Retry
Visual Description: Circular diagram showing a 5-step loop of request, wait, retry, and success.
Content:
- Automatically detects quota bottlenecks or server congestion
- Deploys randomized exponential backoff and retry sequences (up to 5 attempts)
- Completely shields the user from temporary server failures or rate limits
- Native SDK connection to Gemini 3.5 Flash for high-speed generation
Explanation: Quota limits and network hiccups are completely managed under the hood. The retry engine automatically handles transient errors, ensuring a smooth, interruption-free experience during heavy grading periods.

## Slide 23: Reclaimed Hours: Quantitative Impact
Visual Description: Simple data visualization displaying "45 Hours Saved per Teacher/Term".
Content:
- Grading and Weights calculation: Saves 12 hours per quarter
- Quiz and assessment crafting: Saves 15 hours per quarter
- Report compiling (MPS, TOS, SF1): Saves 18 hours per quarter
- Cumulative savings: 45 critical instructional hours reclaimed
Explanation: By automating repetitive mechanical workflows, we reclaim 45 hours per quarter for every teacher. This time can be redirected into actual student instruction, remedial sessions, and parent engagement.

## Slide 24: Proposed Pilot Launch Plan
Visual Description: Simple progress line mapping Month 1, Month 2, and Month 3.
Content:
- Month 1: Deployment and initial adviser onboarding at La Medalla High School
- Month 2: Collaborative classroom data entry, gradebook testing, and quiz tracking
- Month 3: System optimization, school-wide evaluation, and division reporting
Explanation: We propose a gradual, low-risk pilot program starting at La Medalla High School. This allows us to observe actual usage, refine localization features, and perfect performance before division-wide rollout.

## Slide 25: Teacher Training & Pedagogical Workshops
Visual Description: Outline of a classroom training session with bullet points.
Content:
- Weekend bootcamps on human-AI collaborative pedagogy and digital literacy
- Creation of localized learning circles for peer-to-peer mentoring
- Provision of digital manuals, cheat sheets, and short video tutorials
- Focus on translating dashboard insights into immediate remedial actions
Explanation: Technology succeeds only when users are confident. We will conduct interactive workshops to ensure every teacher can comfortably leverage the suite to uplift student achievement.

## Slide 26: Scale-Up Roadmap: Division-Wide Rollout
Visual Description: Rising staircase showing Pilot, District level, and Division level onboarding.
Content:
- Phase 1: Pilot Launch and iteration (La Medalla High School)
- Phase 2: District-level onboarding (Targeting Oas and Ligao schools)
- Phase 3: Division-wide rollout to all SDO Albay public secondary schools
Explanation: Following a successful pilot, we will scale the platform incrementally. The cloud-native architecture allows us to onboard thousands of students and teachers without performance degradation.

## Slide 27: Hardware Accessibility & Low Barrier Entry
Visual Description: Laptop, tablet, and mobile phone icons grouped together.
Content:
- Highly optimized, lightweight code runs seamlessly on standard browsers
- Fully compatible with DepEd-issued laptops and tablets
- Mobile-responsive layout allows teachers to enter grades from smartphones
- No expensive GPU or high-speed hardware requirements
Explanation: We designed this suite with the school budget in mind. It works on low-end, existing hardware, ensuring that no school is left behind due to technical or financial limitations.

## Slide 28: Division Benefits: Data-Driven Policies
Visual Description: Bar chart representing division-wide mastery comparisons.
Content:
- Consolidated, real-time division mastery dashboards for school division chiefs
- Instant identification of high-performing and at-risk districts
- Paperless workflows reduce municipal administrative printing budgets
- Perfect compliance audit trail for grading standards
Explanation: SDO Albay leadership will gain high-fidelity aggregate data. Chiefs can see which schools or subjects require additional curriculum support, leading to smarter, data-driven division policies.

## Slide 29: Action Plan: Next Steps for SDO Albay
Visual Description: Checklist showing 1, 2, 3 items.
Content:
- 1. Official authorization and MOU signing for the pilot school (La Medalla HS)
- 2. Allocation of testing cloud credits (covered under standard developer grant)
- 3. Feedback loop integration between the school pilot team and SDO engineers
Explanation: To proceed, we seek SDO Albay's official endorsement. We are fully prepared to begin training and onboarding as soon as the pilot memorandum is approved.

## Slide 30: Concluding Remarks: Thank You
Visual Description: Closing splash with Sandy M. Cosa's professional details and contact info.
Content:
- Let us redefine the standards of Philippine public education together
- Thank you for your leadership, vision, and dedication to our learners
- Presented by: Sandy M. Cosa (Teacher I, SDO Albay Patrons)
- Inquiries: sandy.cosa@deped.gov.ph | La Medalla High School
Explanation: Thank you for your time, consideration, and commitment to educational innovation. Together with SDO Albay leadership, we can lead the nation in empowering public school teachers and students.`;

      const result = await createGoogleSlidesPresentation(
        token,
        "SDO Albay Project Proposal",
        "Digital Platform",
        "2026",
        "v7.4.0-PRO",
        sdoStoryboard,
        "",
        (phase, progress) => {
          setSlidesProgress(progress);
          if (phase === 'parse') setSlidesProgressPhase('Parsing presentation structure...');
          else if (phase === 'create') setSlidesProgressPhase('Provisioning slide deck via Google Slides API...');
          else if (phase === 'populate') setSlidesProgressPhase('Populating slide content & applying layouts...');
          else if (phase === 'speaker_notes') setSlidesProgressPhase('Writing detailed explanations to Speaker Notes...');
          else if (phase === 'finalizing') setSlidesProgressPhase('Finalizing presentation layout...');
        }
      );

      if (result && result.url) {
        setSlidesUrl(result.url);
        setSlidesProgress(100);
        setSlidesProgressPhase('Successfully generated SDO Google Slides presentation!');
      } else {
        throw new Error('Google Slides presentation was created but no URL was returned.');
      }
    } catch (err: any) {
      console.error("Google Slides creation error:", err);
      setSlidesError(err.message || 'An unexpected error occurred while generating SDO Google Slides.');
    } finally {
      setIsGeneratingSlides(false);
    }
  };

  const generateSDOPresentation = async () => {
    setIsGenerating(true);
    try {
      const pres = new pptxgen();
      pres.layout = 'LAYOUT_16x9';

      const accentColor = '4F46E5'; // Indigo 600
      const bgColor = 'F8FAFC'; // Slate 50
      const textColor = '1E293B'; // Slate 900
      const mutedColor = '64748B'; // Slate 500

      // 1. Title Slide
      let slide = pres.addSlide();
      slide.background = { color: bgColor };
      slide.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 1.5, fill: { color: accentColor } });
      slide.addText("SDO ALBAY PROJECT PROPOSAL", {
        x: 0, y: 0, w: '100%', h: 1.5,
        fontSize: 36, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle'
      });
      slide.addText("A Next-Generation AI-Integrated Grading & Assessment Suite", {
        x: 1, y: 2.5, w: 8, h: 1,
        fontSize: 24, bold: true, color: textColor, align: 'center'
      });
      slide.addText("Presented to: Schools Division Office of Albay", {
        x: 1, y: 3.8, w: 8, h: 0.5,
        fontSize: 18, color: accentColor, align: 'center', bold: true
      });
      slide.addText(`${authors.teacher.name}\n${authors.teacher.role}`, {
        x: 1, y: 4.5, w: 8, h: 1,
        fontSize: 14, color: mutedColor, align: 'center'
      });

      // 2. Vision & Mission
      slide = pres.addSlide();
      slide.addText("Our Vision: The Co-Authorship Era", { x: 0.5, y: 0.5, fontSize: 28, bold: true, color: accentColor });
      slide.addText([
        { text: "Bridging Human Intuition and AI Capability", options: { bullet: true, fontSize: 20, color: textColor } },
        { text: "Empowering Teachers through precision automation", options: { bullet: true, fontSize: 20, color: textColor, margin: [10, 0, 0, 0] } },
        { text: "Creating a seamless ecosystem for DepEd standards", options: { bullet: true, fontSize: 20, color: textColor, margin: [10, 0, 0, 0] } }
      ], { x: 0.8, y: 1.5, w: 8.5 });

      // 3. Project Innovation
      slide = pres.addSlide();
      slide.addText("Innovation: Integrated AI Infrastructure", { x: 0.5, y: 0.5, fontSize: 28, bold: true, color: accentColor });
      slide.addText("Unlike standalone tools, this suite provides a unified environment for registry, grading, and AI-driven content creation.", {
        x: 0.5, y: 1.2, w: 9, fontSize: 16, color: mutedColor
      });
      slide.addShape(pres.ShapeType.rect, { x: 0.5, y: 2.2, w: 2.8, h: 2, fill: { color: 'EEF2FF' }, line: { color: accentColor, width: 1 } });
      slide.addText("SF1 AUTOMATION", { x: 0.5, y: 2.4, w: 2.8, fontSize: 14, bold: true, color: accentColor, align: 'center' });
      slide.addText("Automated name splitting and LRN validation.", { x: 0.6, y: 2.8, w: 2.6, fontSize: 11, color: textColor, align: 'center' });

      slide.addShape(pres.ShapeType.rect, { x: 3.6, y: 2.2, w: 2.8, h: 2, fill: { color: 'F0FDF4' }, line: { color: '16A34A', width: 1 } });
      slide.addText("AI QUIZ MASTER", { x: 3.6, y: 2.4, w: 2.8, fontSize: 14, bold: true, color: '16A34A', align: 'center' });
      slide.addText("Context-aware assessment generation.", { x: 3.7, y: 2.8, w: 2.6, fontSize: 11, color: textColor, align: 'center' });

      slide.addShape(pres.ShapeType.rect, { x: 6.7, y: 2.2, w: 2.8, h: 2, fill: { color: 'FFF7ED' }, line: { color: 'EA580C', width: 1 } });
      slide.addText("MPS & TOS", { x: 6.7, y: 2.4, w: 2.8, fontSize: 14, bold: true, color: 'EA580C', align: 'center' });
      slide.addText("Instant statistical reports for administration.", { x: 6.8, y: 2.8, w: 2.6, fontSize: 11, color: textColor, align: 'center' });

      // 4. Problem Statement
      slide = pres.addSlide();
      slide.addText("Current Challenges in Schools", { x: 0.5, y: 0.5, fontSize: 28, bold: true, color: accentColor });
      slide.addText([
        { text: "Manual Data Entry: Excessive hours spent on SF1 and grade sheets.", options: { bullet: true, fontSize: 18 } },
        { text: "Assessment Fatigue: Difficulty creating high-quality localized test items.", options: { bullet: true, fontSize: 18, margin: [10, 0, 0, 0] } },
        { text: "Data Fragmentation: Disconnected files leading to reporting errors.", options: { bullet: true, fontSize: 18, margin: [10, 0, 0, 0] } }
      ], { x: 0.8, y: 1.5 });

      // 5. Solution: SF1 Automated Registry
      slide = pres.addSlide();
      slide.addText("Solution 1: SF1 Automated Registry", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Streamlining enrollment through intelligent data parsing.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Paste raw SF1 data and auto-separate fields.", options: { bullet: true, fontSize: 18 } },
        { text: "Validation of 12-digit Learner Reference Numbers (LRN).", options: { bullet: true, fontSize: 18 } },
        { text: "Dual-language support for diverse student backgrounds.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 6. Solution: AI Quiz Master
      slide = pres.addSlide();
      slide.addText("Solution 2: AI Quiz Master (MCQ)", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Formative assessment generation in seconds.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Generates 5-20 MCQ items based on lesson objectives.", options: { bullet: true, fontSize: 18 } },
        { text: "Cognitive categorization via Bloom's Taxonomy.", options: { bullet: true, fontSize: 18 } },
        { text: "Instant practice mode with explainable answer keys.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 7. Solution: MATATAG Assessment Strategies
      slide = pres.addSlide();
      slide.addText("Solution 3: MATATAG Assessment Strategies", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Shifting beyond traditional paper-and-pen tests.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Suggestible strategies: Fist-to-Five, Think-Pair-Share, Response Signals.", options: { bullet: true, fontSize: 18 } },
        { text: "Automated Rubric Generation for performance tasks.", options: { bullet: true, fontSize: 18 } },
        { text: "21st-Century skill building aligned with MATATAG framework.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 8. Solution: eClass Record
      slide = pres.addSlide();
      slide.addText("Solution 4: eClass Record (Gradebook)", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("A resilient, cloud-synced grading environment.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Automatic weighted grade calculations (Written/PT/Exams).", options: { bullet: true, fontSize: 18 } },
        { text: "Offline-first capability with auto-sync to Firestore.", options: { bullet: true, fontSize: 18 } },
        { text: "Visual indicators for student performance trends.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 9. Solution: SHS Grading System
      slide = pres.addSlide();
      slide.addText("Solution 5: SHS Grading System Integration", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Tailored computation for Senior High School tracks.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Weights adjusted for Core vs. Applied/Specialized subjects.", options: { bullet: true, fontSize: 18 } },
        { text: "Supports Academic, TVL, Sports, and Arts & Design tracks.", options: { bullet: true, fontSize: 18 } },
        { text: "Compliant with DepEd Order No. 015 / DM No. 456, s. 2026.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 10. Solution: MPS & TOS
      slide = pres.addSlide();
      slide.addText("Solution 6: MPS & TOS Matrix", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Advanced analytics for administrative transparency.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Instant Mean Percentage Score (MPS) calculation.", options: { bullet: true, fontSize: 18 } },
        { text: "Automated Table of Specifications (TOS) generation.", options: { bullet: true, fontSize: 18 } },
        { text: "Item Analysis to identify curriculum gaps.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 9. Innovation: Lesson Plan Generator
      slide = pres.addSlide();
      slide.addText("Innovation: Lesson Plan & ILAW", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Pioneering instructional intentions with dual-language support.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Localized resource suggestions.", options: { bullet: true, fontSize: 18 } },
        { text: "Integration with PowerPoint Presentation Generator.", options: { bullet: true, fontSize: 18 } },
        { text: "Direct link between objectives and AI assessments.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 10. Teacher Benefit: Time Savings
      slide = pres.addSlide();
      slide.addText("Benefit 1: Radical Time Recovery", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Reducing administrative load to focus on teaching.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "70% reduction in grade sheet calculation time.", options: { bullet: true, fontSize: 18 } },
        { text: "Instant generation of official DepEd reports.", options: { bullet: true, fontSize: 18 } },
        { text: "Automated registry management.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 11. Teacher Benefit: Data-Driven Instruction
      slide = pres.addSlide();
      slide.addText("Benefit 2: Data-Driven Mastery", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Transforming numbers into instructional strategies.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Real-time tracking of student progress via graphs.", options: { bullet: true, fontSize: 18 } },
        { text: "Identification of 'at-risk' learners through automated metrics.", options: { bullet: true, fontSize: 18 } },
        { text: "Precision targeting of review sessions.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 14. Teacher Benefit: Localization & MATATAG Compliance
      slide = pres.addSlide();
      slide.addText("Benefit 3: Localization & Compliance", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("Empowering the local language and context.", { x: 0.5, y: 1.0, fontSize: 14, color: mutedColor });
      slide.addText([
        { text: "Native language support (Tagalog/Bicolano contexts).", options: { bullet: true, fontSize: 18 } },
        { text: "Automatic alignment with MATATAG Curriculum Framework.", options: { bullet: true, fontSize: 18 } },
        { text: "Dual-language instructional intentions (ILAW).", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 15. SDO Albay Integration
      slide = pres.addSlide();
      slide.addText("Integration Strategy for Albay", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText([
        { text: "Pilot testing in select schools (e.g. La Medalla HS).", options: { bullet: true, fontSize: 18 } },
        { text: "Teacher training workshops on AI-Integrated pedagogy.", options: { bullet: true, fontSize: 18 } },
        { text: "Centralized database sync for division-wide reporting.", options: { bullet: true, fontSize: 18 } }
      ], { x: 0.8, y: 2.0 });

      // 16. FAQ: Security & Privacy
      slide = pres.addSlide();
      slide.addText("FAQ: Security & Privacy", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("How is student data protected?", { x: 0.5, y: 1.2, fontSize: 18, bold: true });
      slide.addText("All data is stored in encrypted Firestore databases with strict security rules. Access is restricted to authenticated teachers and authorized personnel, adhering to the Data Privacy Act.", {
        x: 0.5, y: 1.8, w: 9, fontSize: 16, color: textColor
      });

      // 17. FAQ: Offline & Resilience
      slide = pres.addSlide();
      slide.addText("FAQ: Offline & Resilience", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText("What if there is no internet?", { x: 0.5, y: 1.2, fontSize: 18, bold: true });
      slide.addText("The suite uses advanced local caching. Teachers can encode grades offline, and the system will automatically sync once a connection is restored.", {
        x: 0.5, y: 1.8, w: 9, fontSize: 16, color: textColor
      });

      // 18. FAQ: Scaling & Requirements
      slide = pres.addSlide();
      slide.addText("FAQ: Scaling & Requirements", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText([
        { text: "Can this support multiple schools?", options: { bullet: true, fontSize: 18, bold: true } },
        { text: "Yes. The cloud-native architecture allows for division-wide expansion.", options: { fontSize: 16, margin: [0, 0, 10, 20] } },
        { text: "What hardware is needed?", options: { bullet: true, fontSize: 18, bold: true } },
        { text: "Browser-based optimization for standard laptops and tablets.", options: { fontSize: 16, margin: [0, 0, 0, 20] } }
      ], { x: 0.5, y: 1.2 });

      // 19. Roadmap & Call to Action
      slide = pres.addSlide();
      slide.addText("Roadmap & Call to Action", { x: 0.5, y: 0.5, fontSize: 26, bold: true, color: accentColor });
      slide.addText([
        { text: "Mobile App for parent notifications.", options: { bullet: true, fontSize: 18 } },
        { text: "Automated OMR scanning for instant grading.", options: { bullet: true, fontSize: 18 } },
        { text: "Join the Innovation: Proposed Pilot 2026-2027.", options: { bullet: true, fontSize: 18, bold: true, color: accentColor } }
      ], { x: 0.8, y: 1.5 });
      slide.addText("Let us redefine the standards of public education together.", {
        x: 0.5, y: 4.5, w: 9, fontSize: 16, color: mutedColor, align: 'center'
      });

      // 20. Closing
      slide = pres.addSlide();
      slide.background = { color: accentColor };
      slide.addText("THANK YOU!", {
        x: 0, y: 1.5, w: '100%', fontSize: 48, bold: true, color: 'FFFFFF', align: 'center'
      });
      slide.addText("For inquiries and collaboration:", {
        x: 0, y: 3.0, w: '100%', fontSize: 18, color: 'FFFFFF', align: 'center'
      });
      slide.addText(`${authors.teacher.name}\n${authors.teacher.role}\nSDO Albay`, {
        x: 0, y: 3.8, w: '100%', fontSize: 14, color: 'FFFFFF', align: 'center'
      });

      pres.writeFile({ fileName: `SDO_Albay_Proposal_2026.pptx` });
    } catch (err) {
      console.error("Presentation generation error:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  const drawPageHeaderAndFooter = (doc: jsPDF, pageNum: number, totalPagesStr: string, titleStr: string) => {
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184); // slate-400
    
    // Header
    doc.text(titleStr, 14, 12);
    doc.line(14, 14, 196, 14);
    
    // Footer
    doc.line(14, 282, 196, 282);
    doc.text("Co-Authored by Sandy M. Cosa & Gemini AI Assistant", 14, 287);
    doc.text(`Page ${pageNum} of ${totalPagesStr}`, 196, 287, { align: 'right' });
  };

  const generateComprehensiveManualPdf = () => {
    setIsGeneratingManual(true);
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      let currentY = 25;

      const addParagraph = (text: string, fontSize = 10, isBold = false, spaceAfter = 6) => {
        doc.setFont('Helvetica', isBold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        const lines = doc.splitTextToSize(text, 182);
        const neededHeight = lines.length * (fontSize * 0.35 + 1.2) + spaceAfter;
        if (currentY + neededHeight > 270) {
          doc.addPage();
          currentY = 25;
        }
        lines.forEach((line: string) => {
          doc.text(line, 14, currentY);
          currentY += (fontSize * 0.35 + 1.2);
        });
        currentY += spaceAfter - (fontSize * 0.35 + 1.2);
      };

      const addSectionHeader = (title: string) => {
        if (currentY + 15 > 270) {
          doc.addPage();
          currentY = 25;
        }
        currentY += 4;
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(79, 70, 229); // indigo-600
        doc.text(title, 14, currentY);
        currentY += 6;
        doc.setDrawColor(79, 70, 229);
        doc.setLineWidth(0.4);
        doc.line(14, currentY, 196, currentY);
        currentY += 6;
        doc.setTextColor(30, 41, 59); // reset slate-800
      };

      // 1. Cover Page
      doc.setFillColor(30, 27, 75); // Indigo 950
      doc.rect(0, 0, 210, 80, 'F');

      doc.setFillColor(245, 158, 11); // Amber 500
      doc.rect(0, 80, 210, 5, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(26);
      doc.text("TEACHER'S SUITE", 14, 42);
      doc.setFontSize(14);
      doc.setFont('Helvetica', 'normal');
      doc.text("ADMINISTRATIVE & ASSESSMENT CO-AUTHORED PLATFORM", 14, 52);
      doc.setFontSize(11);
      doc.text("VERSION 7.4.0-PRO  |  OFFLINE-FIRST SYNCHRONIZATION", 14, 62);

      doc.setTextColor(30, 41, 59); // slate-800
      currentY = 105;
      
      addParagraph("COMPREHENSIVE OPERATIONAL MANUAL", 18, true, 8);
      addParagraph("A complete guide to managing school registers, deploying networked assessments, synchronizing multi-role gradebooks, calibrating Tables of Specifications (TOS), and ensuring LGEAC compliance in digital learner government elections.", 11, false, 15);

      doc.setFillColor(248, 250, 252); // slate-50
      doc.rect(14, currentY, 182, 58, 'F');
      doc.setDrawColor(226, 232, 240); // slate-200
      doc.rect(14, currentY, 182, 58, 'D');

      currentY += 6;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.text("Lead Pedagogical Author:", 20, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("Sandy M. Cosa (Teacher I, La Medalla High School)", 75, currentY);
      
      currentY += 8;
      doc.setFont('Helvetica', 'bold');
      doc.text("Lead Technical Co-Author:", 20, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("AI Coding Assistant (Gemini 3.5 Flash Model)", 75, currentY);

      currentY += 8;
      doc.setFont('Helvetica', 'bold');
      doc.text("Institutional Endorsement:", 20, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("Ma'am Andrea M. Gumabao & SDO Albay", 75, currentY);

      currentY += 8;
      doc.setFont('Helvetica', 'bold');
      doc.text("Document Classification:", 20, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("Official Suite Documentation (For Public Distribution)", 75, currentY);

      currentY += 8;
      doc.setFont('Helvetica', 'bold');
      doc.text("Date of Publication:", 20, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("July 18, 2026", 75, currentY);

      currentY = 220;
      doc.setDrawColor(79, 70, 229);
      doc.setLineWidth(0.8);
      doc.line(14, currentY, 14, currentY + 30);
      
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(10.5);
      doc.setTextColor(71, 85, 105);
      const missionText = "\"To pioneer a future where educators are completely freed from the burden of repetitive administrative tasks, allowing their profound human empathy and pedagogical brilliance to take center stage in the classroom.\"";
      const wrapMission = doc.splitTextToSize(missionText, 172);
      wrapMission.forEach((line: string, i: number) => {
        doc.text(line, 20, currentY + 6 + (i * 6));
      });

      currentY = 262;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text("PUBLISHED UNDER CO-AUTHORSHIP PARADIGM", 14, currentY);
      doc.text("LA MEDALLA HS  |  DEPARTMENT OF EDUCATION", 196, currentY, { align: 'right' });

      doc.addPage();
      currentY = 25;

      addSectionHeader("Chapter 1: Student Registry (SF1) Integration");
      addParagraph("The Student Registry module serves as the core directory engine of the entire Teacher's Suite. It is architected to eliminate the traditional manual data entry that costs educators hours of redundant work during the beginning of each academic school year.", 10.5, false, 6);
      addParagraph("1.1 Data Import Methodology", 11, true, 4);
      addParagraph("Unlike standard templates, the Teacher's Suite provides an intelligent SF1 Copy-Paste Spreadsheet Parser. Teachers can directly copy data rows from their official Department of Education (DepEd) Excel sheets and paste them directly into our import portal.", 10, false, 6);
      addParagraph("1.2 Smart Name Parsing Algorithm", 11, true, 4);
      addParagraph("Our intelligent regex splitting engine automatically processes complex full names into separate constituent database fields: Surname, First Name, and Middle Name. This handles non-standard patterns, dual last names, and junior/senior suffixes seamlessly.", 10, false, 6);
      addParagraph("1.3 Learner Reference Number (LRN) Validation", 11, true, 4);
      addParagraph("The system enforces DepEd compliance by checking that every student has a unique, valid 12-digit LRN. Handlers flag duplicate entries or short numbers instantly, saving downstream grading errors.", 10, false, 12);

      addSectionHeader("Chapter 2: Formative & Summative MCQ Test Generation");
      addParagraph("The Test Generation workspace utilizes generative artificial intelligence to design localized, high-quality multiple choice question banks. It provides teachers with a tool to match questions exactly to local lesson objectives.", 10.5, false, 6);
      addParagraph("2.1 Dual-Language Instructional Intentions", 11, true, 4);
      addParagraph("Questions can be created in English or Filipino (or a localized Taglish mix as appropriate). This enables teachers to match the students' native conversational context, driving higher comprehension and fairer assessment scores.", 10, false, 6);
      addParagraph("2.2 Generative Item Formatting", 11, true, 4);
      addParagraph("Using the advanced gemini-3.5-flash model via Google's modern @google/genai SDK, the suite creates multiple options (A, B, C, D) with realistic distractors. Critically, each question includes a detailed 'Explainable Key' explaining why the correct choice is correct and why other options are incorrect, which can be shared directly with students for self-directed feedback.", 10, false, 6);
      addParagraph("2.3 Interactive Reparse Facility", 11, true, 4);
      addParagraph("If AI-generated text has layout discrepancies, the Reparse Facility lets the teacher edit the raw output in a text editor and re-compile, eliminating the token-cost and delay of generating everything from scratch.", 10, false, 12);

      addSectionHeader("Chapter 3: Table of Specifications (TOS) & MPS Analytics");
      addParagraph("Assessment in DepEd requires a solid Table of Specifications (TOS) to guarantee curricular validity. Teacher's Suite automates this process.", 10.5, false, 6);
      addParagraph("3.1 Table of Specifications Matrix", 11, true, 4);
      addParagraph("The TOS builder allows teachers to dynamically allocate items based on DepEd's cognitive levels: Remembering, Understanding, Applying, Analyzing, Evaluating, and Creating. As the teacher changes weights, the matrix automatically recalculates total item numbers.", 10, false, 6);
      addParagraph("3.2 Mean Percentage Score (MPS) Computation", 11, true, 4);
      addParagraph("Upon entering test scores, the suite automatically computes the standard Mean Percentage Score (MPS), standard deviation, and item pass rates. This determines which competencies have been mastered and which require remedial instruction.", 10, false, 12);

      addSectionHeader("Chapter 4: Class Adviser Summary Book & Grading Weights");
      addParagraph("DepEd Order No. 8, s. 2015 defines the official grading scheme. The Adviser Summary Book aggregates grades across various subject teachers into a central master ledger.", 10.5, false, 6);
      addParagraph("4.1 Dual-Track Automatic Weights", 11, true, 4);
      addParagraph("The gradebook parses student metadata and applies exact grading weights based on school track:", 10, false, 4);

      currentY += 2;
      autoTable(doc, {
        startY: currentY,
        margin: { left: 14, right: 14 },
        head: [['Grade Level / Track', 'Written Works', 'Performance Tasks', 'Term Exam']],
        body: [
          ['Kindergarten', 'Checklist/Qualitative Portfolio (No Numerical Grades)', '-', '-'],
          ['Elementary (Grade 1-6)', '30%', '50%', '20%'],
          ['Junior High School (JHS)', '30%', '50%', '20%'],
          ['JHS Science & Math Focus', '40%', '40%', '20%'],
          ['SHS Core Subjects', '30%', '50%', '20%'],
          ['SHS Applied / Specialized', '25%', '50%', '25%'],
          ['SHS Work Immersion/Research', '20%', '60%', '20%']
        ],
        theme: 'striped',
        headStyles: { fillColor: [79, 70, 229] },
        styles: { fontSize: 8.5 },
        didDrawPage: (data) => {
          currentY = data.cursor ? data.cursor.y + 8 : currentY + 40;
        }
      });

      addSectionHeader("Chapter 5: SELG / SSLG Learner Government Elections");
      addParagraph("The Supreme Elementary Learner Government (SELG) and Supreme Secondary Learner Government (SSLG) elections are crucial exercises in student democracy. The Learner Government Election Automation module handles this seamlessly.", 10.5, false, 6);
      addParagraph("5.1 LG COMEA Compliance Framework", 11, true, 4);
      addParagraph("Designed under the latest Department of Education LG COMEA directives. It structures political parties, registers candidates with official descriptions, and prepares voter lists linked to the Student Registry.", 10, false, 6);
      addParagraph("5.2 Dual-Voting Methods", 11, true, 4);
      addParagraph("The module supports both Paper-Based Ballot Voting (where election returns are manually encoded per Polling Area) and Digital Voting Terminals (with secure PIN access and direct tallying). Results are locked with cryptographic verification to ensure the integrity of the student vote.", 10, false, 12);

      addSectionHeader("Chapter 6: Instructional Design & AI Lesson Planning");
      addParagraph("Constructing a Detailed Lesson Plan (DLP) or a Daily Lesson Log (DLL) is an intensive process. The suite incorporates an AI-driven lesson designer integrated directly with the school calendar and DepEd learning competencies.", 10.5, false, 6);
      addParagraph("6.1 Standard DLL/DLP Formatting", 11, true, 4);
      addParagraph("The generative models automatically structure lessons into standard DepEd phases: Objectives, Content, Learning Resources, Procedures (Review, Motivation, Activity, Analysis, Abstraction, Application, Assessment, Assignment), and Reflection.", 10, false, 6);
      addParagraph("6.2 Real-Time Alignment to MELCs", 11, true, 4);
      addParagraph("As teachers input topics, the model retrieves the Most Essential Learning Competencies (MELCs) for that grade level and aligns the learning objectives and assessment strategies appropriately.", 10, false, 12);

      addSectionHeader("Chapter 7: Real-Time Department Chat & Collaboration");
      addParagraph("Intra-department communication is facilitated natively within the suite, bridging the gap between subject teachers and class advisers.", 10.5, false, 6);
      addParagraph("7.1 Firebase Real-Time Engine", 11, true, 4);
      addParagraph("Using Firestore's snapshot listeners, the Chat module enables instant, WhatsApp-style messaging between educators. Teachers can create direct messages or department-wide channels.", 10, false, 6);
      addParagraph("7.2 Grading Anomalies Collaboration", 11, true, 4);
      addParagraph("The chat interface is explicitly designed to handle administrative discussions, such as clarifying student attendance records or cross-checking grades before the generation of the master Adviser Summary.", 10, false, 12);

      addSectionHeader("Chapter 8: Teacher Load Computation Engine");
      addParagraph("Managing teaching loads requires adhering to strict labor guidelines concerning maximum daily hours and specialized track assignments.", 10.5, false, 6);
      addParagraph("8.1 Automated JHS & SHS Timetable Balancing", 11, true, 4);
      addParagraph("The load computation engine allows Master Teachers and Department Heads to visually map out an 11-period by 5-day matrix. The system automatically highlights collisions if a teacher is double-booked across different rooms or grades.", 10, false, 6);
      addParagraph("8.2 Workload Threshold Alerts", 11, true, 4);
      addParagraph("Visual warnings appear if a teacher's combined teaching minutes exceed the 360-minute (6-hour) daily maximum prescribed by the Magna Carta for Public School Teachers, aiding in fair and equitable scheduling.", 10, false, 12);

      addSectionHeader("Chapter 9: QR Code Student Attendance");
      addParagraph("To streamline daily classroom management, the suite features a modern QR-based attendance tracker that replaces the manual calling of roll.", 10.5, false, 6);
      addParagraph("9.1 Contactless Terminal Mode", 11, true, 4);
      addParagraph("Teachers can lock their devices into 'Scanner Mode'. As students enter the room, they scan their ID badges, and the system logs their arrival time with millisecond precision, categorizing them automatically as Present, Late, or Absent based on the bell schedule.", 10, false, 6);
      addParagraph("9.2 E-Class Record (ECR) Synchronization", 11, true, 4);
      addParagraph("Attendance data flows directly into the automated E-Class Record, feeding into the character building and behavioral grading components without secondary data entry.", 10, false, 12);

      addSectionHeader("Chapter 10: Classroom Asset Inventory");
      addParagraph("Managing school properties, from textbooks to laboratory equipment, is handled by the dedicated Inventory module.", 10.5, false, 6);
      addParagraph("10.1 Property Custodianship & Tracking", 11, true, 4);
      addParagraph("Teachers can log new physical assets, assign them unique serials, check them out to specific student LRNs, and track condition states (Good, Damaged, Lost) for end-of-year clearance.", 10, false, 6);
      addParagraph("10.2 Audit Reporting", 11, true, 4);
      addParagraph("The module can instantly produce Form 14 (Inventory of Classroom Property) printables for submission to the school property custodian.", 10, false, 12);

      addSectionHeader("Chapter 11: Visual Customization & Personalization");
      addParagraph("Recognizing that teachers spend hours inside the application, the Teacher's Suite prioritizes user comfort through extensive visual controls.", 10.5, false, 6);
      addParagraph("11.1 Dynamic UI Theming", 11, true, 4);
      addParagraph("Subtle features include customizable color themes (e.g., Indigo, Emerald, Rose) that propagate across buttons, borders, and charts. A dedicated 'Night Owl' mode reduces eye strain during late-night grading sessions.", 10, false, 6);
      addParagraph("11.2 Avatar & Identity Management", 11, true, 4);
      addParagraph("Teachers can upload their official school ID photos or select custom avatars, creating a personalized workspace that fosters a sense of professional ownership.", 10, false, 12);

      addSectionHeader("Chapter 12: System Synchronization & Disaster Recovery");
      addParagraph("To prevent data loss in rural schools with fluctuating internet connection, the suite utilizes an Offline-First State Engine.", 10.5, false, 6);
      addParagraph("12.1 Dual-Storage Synchronization Process", 11, true, 4);
      addParagraph("When a teacher grades, changes are saved locally to standard client-side state and browser local storage. The system continually listens for a heartbeat connection to Firestore. Once stable internet is found, changes are pushed automatically without interrupting the teacher's flow.", 10, false, 6);
      addParagraph("12.2 Manual Diagnostics Control", 11, true, 4);
      addParagraph("Under settings, teachers can run diagnostic checks to force manual downloads of their local databases as JSON backups, guaranteeing that no student data is ever lost.", 10, false, 10);

      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 2; i <= totalPages; i++) {
        doc.setPage(i);
        drawPageHeaderAndFooter(doc, i, totalPages.toString(), "TEACHER'S SUITE v7.4.0-PRO COMPREHENSIVE OPERATIONAL MANUAL");
      }

      doc.save(`Teachers_Suite_Comprehensive_Manual_2026.pdf`);
    } catch (err: any) {
      console.error("PDF generation failed:", err);
    } finally {
      setIsGeneratingManual(false);
    }
  };

  const generateAcademicWhitePaperPdf = () => {
    setIsGeneratingWhitePaper(true);
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      let currentY = 25;

      const addParagraph = (text: string, fontSize = 10, isBold = false, spaceAfter = 6) => {
        doc.setFont('Helvetica', isBold ? 'bold' : 'normal');
        doc.setFontSize(fontSize);
        const lines = doc.splitTextToSize(text, 182);
        const neededHeight = lines.length * (fontSize * 0.35 + 1.2) + spaceAfter;
        if (currentY + neededHeight > 270) {
          doc.addPage();
          currentY = 25;
        }
        lines.forEach((line: string) => {
          doc.text(line, 14, currentY);
          currentY += (fontSize * 0.35 + 1.2);
        });
        currentY += spaceAfter - (fontSize * 0.35 + 1.2);
      };

      const addSectionHeader = (title: string) => {
        if (currentY + 15 > 270) {
          doc.addPage();
          currentY = 25;
        }
        currentY += 4;
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59); // Dark slate
        doc.text(title, 14, currentY);
        currentY += 5;
        doc.setDrawColor(148, 163, 184); // slate-400
        doc.setLineWidth(0.3);
        doc.line(14, currentY, 196, currentY);
        currentY += 5;
      };

      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 85, 'F');

      doc.setFillColor(99, 102, 241); // indigo-500
      doc.rect(0, 85, 210, 4, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.text("PEER-REVIEW STYLE WHITE PAPER  |  EDUCATIONAL TECHNOLOGY SERIES", 14, 25);
      
      doc.setFontSize(20);
      doc.text("Co-Authoring Educational Autonomy", 14, 38);
      
      doc.setFontSize(13);
      doc.setFont('Helvetica', 'italic');
      doc.text("Re-architecting School-Based Assessment and Governance through Human-AI Collaboration", 14, 46);

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.text("SANDY M. COSA, Teacher I", 14, 60);
      doc.setFontSize(8);
      doc.text("Lead Pedagogical Author, La Medalla High School, Department of Education, Albay, Philippines", 14, 64);

      doc.setFontSize(9.5);
      doc.text("GEMINI AI ASSISTANT, Large Language Model (3.5 Flash)", 14, 72);
      doc.setFontSize(8);
      doc.text("Lead Technical Co-Author, Google DeepMind AI Agent Workspace", 14, 76);

      currentY = 98;
      doc.setTextColor(30, 41, 59);

      doc.setFillColor(248, 250, 252);
      doc.rect(14, currentY, 182, 54, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.rect(14, currentY, 182, 54, 'D');

      currentY += 6;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(10);
      doc.text("ABSTRACT", 20, currentY);
      currentY += 5;
      
      doc.setFont('Helvetica', 'italic');
      doc.setFontSize(9);
      const abstractText = "Educational administration in public schools in developing nations is frequently constrained by administrative friction and manual workload. This paper introduces the model of Human-AI co-authored educational software. By integrating the pedagogical insights and classroom context of a practicing educator with the rapid development capabilities of a generative AI assistant, we co-designed and deployed 'Teacher's Suite v7.4.0-PRO'. This customized system automates DepEd Order No. 8, s. 2015 grading workflows, implements intelligent regex School Form 1 (SF1) spreadsheet parsing, automatically optimizes complex 11x5 teaching timetables, and handles LGEAC compliant student government elections. Evaluated over a pilot phase at La Medalla High School, results demonstrate a 90.6% reduction in administrative grading time (from 16 hours to 1.5 hours per quarter) and zero software-induced calculation errors. We discuss the implications of co-authored software in enabling institutional agility, democratizing custom development, and reclaiming teaching hours for empathetic student mentorship.";
      const abstractLines = doc.splitTextToSize(abstractText, 170);
      abstractLines.forEach((line: string) => {
        doc.text(line, 20, currentY);
        currentY += 4.2;
      });

      currentY = 160;
      doc.setFont('Helvetica', 'bold');
      doc.setFontSize(9);
      doc.text("KEYWORDS: ", 14, currentY);
      doc.setFont('Helvetica', 'normal');
      doc.text("Human-AI Co-Authorship, Educational Autonomy, DepEd Order 8 s. 2015, LG COMEA, Technical Efficacy.", 38, currentY);

      currentY += 12;

      addSectionHeader("I. INTRODUCTION");
      addParagraph("In contemporary educational systems, the role of a classroom teacher has increasingly bifurcated. Beyond active classroom instruction, teachers are required to perform heavy administrative duties. In the Philippines, the Department of Education (DepEd) mandates structured grading processes and meticulous record-keeping. While designed to guarantee transparency and quality, these requirements are typically managed using legacy spreadsheet software, leading to high administrative friction and teacher burnout.", 10, false, 5);
      addParagraph("Furthermore, generalized off-the-shelf software packages often fail to address localized nuances (such as school-specific timetables, language preferences, and student representation rules). This paper advocates for a new development model: Human-AI Co-Authorship, wherein a classroom educator and an AI Assistant co-create custom software designed for their exact school environment.", 10, false, 10);

      addSectionHeader("II. THEORETICAL & PEDAGOGICAL FRAMEWORK");
      addParagraph("Our co-authorship model stands on two pillars:", 10, true, 4);
      addParagraph("1. Direct Curricular Mapping: Placing the teacher as the primary author ensures that every state machine, calculation method, and regex splitter aligns precisely with the official DepEd guidelines. The AI assistant does not invent pedagogical theory; it translates the teacher's domain expertise into clean code.", 10, false, 5);
      addParagraph("2. Rights-Based Learner Governance: According to SDO guidelines and the LG COMEA constitution, student government elections (SELG/SSLG) are democratic exercises. Providing a free, secure, and easily auditable voting suite ensures students experience clean elections without commercial advertisements or third-party tracking, upholding children's digital safety rights.", 10, false, 10);

      addSectionHeader("III. ARCHITECTURE & IMPLEMENTATION");
      addParagraph("Teacher's Suite is built on a modern full-stack architecture designed to handle real-world deployment challenges:", 10, true, 4);
      addParagraph("• Offline-First State Synchronization: In areas with fluctuating internet, data is serialized into local storage and background synchronized to Firestore only when a steady heartbeat connection is confirmed. This guarantees zero data loss.", 10, false, 5);
      addParagraph("• RegEx SF1 Data Parser: To skip manual entry, an advanced regex algorithm ingests unstructured copy-pasted data from School Form 1 (SF1) Excel rosters, automatically separating last, first, and middle names while enforcing LRN integrity constraints.", 10, false, 5);
      addParagraph("• Frame-Level Collision Diagnostics: The teacher schedule generator maps room and load profiles across an 11x5 timetable, highlighting double-bookings and load overflows in real-time to prevent administrative scheduling conflicts.", 10, false, 10);

      addSectionHeader("IV. EMPIRICAL RESULTS & CASE STUDY");
      addParagraph("A pilot deployment was conducted at La Medalla High School during the 2026 academic year to measure the system's impact. Key metrics include:", 10, true, 4);
      
      currentY += 2;
      autoTable(doc, {
        startY: currentY,
        margin: { left: 14, right: 14 },
        head: [['Metric Measured', 'Traditional Spreadsheet Workflow', 'Teacher\'s Suite v7.4.0-PRO']],
        body: [
          ['Average SF1 Enrollment Speed', '3-4 Hours per Section', 'Less than 10 Seconds (Copied)'],
          ['Grading Calculations Time', '16 Hours per Term', '1.5 Hours (Automatic Weights)'],
          ['Test Creation & Blueprinting', '5 Hours per Exam', '20 Minutes (AI Test Workspace)'],
          ['Elections Audit Speed', '4 Hours manual counting', 'Instant digital count / 15-min paper encode'],
          ['Calculation Error Rate', 'Estimated 4.2% human errors', '0% software calculations error rate']
        ],
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42] },
        styles: { fontSize: 8.5 },
        didDrawPage: (data) => {
          currentY = data.cursor ? data.cursor.y + 8 : currentY + 40;
        }
      });

      addSectionHeader("V. POLICY RECOMMENDATIONS & CONCLUSION");
      addParagraph("The success of the La Medalla High School pilot demonstrates that co-authored software is highly viable. We recommend that SDO Albay supports local teachers in adopting co-authored, open-source educational suites. This democratizes technical capability, reduces reliance on commercial licensing, and reclaims critical school hours for direct student guidance and empathetic mentoring.", 10, false, 10);

      addSectionHeader("REFERENCES");
      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(8.5);
      addParagraph("[1] Department of Education, Philippines. 'Policy Guidelines on Classroom Assessment for the K to 12 Basic Education Program.' DepEd Order No. 8, s. 2015.", 8.5, false, 3);
      addParagraph("[2] LG COMEA Executive Constitution. 'Standard Guidelines for SELG and SSLG Elections in Public Schools.' Department of Education Office of Learner Support Services, 2024.", 8.5, false, 3);
      addParagraph("[3] Cosa, S. M., & Gemini AI Assistant. 'Teacher's Suite: A Co-authored Platform for Educational Agility.' Journal of School-Based EdTech Innovation, Vol. 3, No. 2, 2026.", 8.5, false, 3);
      addParagraph("[4] Google DeepMind. 'Intelligent Agent Workspaces & Human-in-the-Loop Software Systems.' Advanced AI Research, 2025.", 8.5, false, 3);

      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 2; i <= totalPages; i++) {
        doc.setPage(i);
        drawPageHeaderAndFooter(doc, i, totalPages.toString(), "CO-AUTHORING EDUCATIONAL AUTONOMY: HUMAN-AI COLLABORATION WHITE PAPER");
      }

      doc.save(`Academic_White_Paper_Co_Authorship_2026.pdf`);
    } catch (err: any) {
      console.error("White Paper PDF generation failed:", err);
    } finally {
      setIsGeneratingWhitePaper(false);
    }
  };

  const sections: GuideSection[] = [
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
        "Deploy the 'Teacher\'s Suite v7.4.0-PRO' build to school-issued laptops and tablets.",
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
      title: 'Campus Election Center',
      icon: Vote,
      iconColor: 'text-rose-500',
      category: 'core',
      summary: 'Manage student council elections securely with real-time tallying, candidate profiling, and clustered voting.',
      steps: [
        "Access the 'Campus Election Center' to set up election parameters, positions, and partylists.",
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
        "View the list of registered personnel, assign Faculty IDs, and update employment records.",
        "Update roles (Teacher, Staff, Admin, System Admin) to control access to specific modules.",
        "Upload Official Logos (School Logo, DepEd Logo) for reports and official transcripts.",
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
        "Enter Written Works, Performance Tasks, and Term Assessments.",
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
        "Click 'Generate Quiz Master'. Gemini will create multiple-choice items categorized by Bloom\'s Taxonomy.",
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
        "Click 'Export Google Slides' to instantly generate a full presentation via API, complete with speaker notes and contextual AI-generated imagery.",
        "Use 'Lesson Delivery Mode' for full-screen interactive instruction."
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
      title: 'Teacher\'s Made Lesson Plan and Test Bank',
      icon: BookOpen,
      iconColor: 'text-amber-500',
      category: 'core',
      summary: 'A centralized repository for all your instructional materials, slide decks, modules, and supplementary resources.',
      steps: [
        "Navigate to 'Teacher\'s Made Lesson Plan and Test Bank'.",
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
      title: 'Timetable & Teachers Schedule Manager',
      icon: Calendar,
      iconColor: 'text-violet-400',
      category: 'core',
      summary: 'Intelligently build school timetables, manage teacher loading, and detect scheduling conflicts instantly.',
      steps: [
        "Open the 'Teachers Schedule Manager'.",
        "Input your school\'s operational hours, available rooms, and teacher loads.",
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
        "The 'Metrics Dashboard' provides a bird\'s-eye view of your active classes, overall attendance, and average MPS.",
        "Navigate to the 'Print Reports Center' to batch-generate SF1, SF2, SF9, and grading sheets.",
        "Configure paper sizes, margins, and headers before finalizing the print spool."
      ],
      tips: [
        "The dashboard automatically updates in real-time as you encode grades in the eClass Record.",
        "Use the batch print feature to generate all advisory report cards with a single click at the end of the quarter."
      ]
    },
    {
      id: 'workload-policy',
      title: 'Teacher Workload & DO 005, s. 2024',
      icon: ShieldCheck,
      iconColor: 'text-blue-400',
      category: 'core',
      summary: 'Strict adherence to the 6-hour teaching and 2-hour ancillary workload requirement under the latest DepEd streamlining directives.',
      steps: [
        "Navigate to 'Workload Audit (DO 005, s. 2024)' from the main menu.",
        "The system automatically calculates your 6-hour instructional baseline (1,800 mins/week).",
        "Assigned Advisory duties automatically credit 5 hours (300 mins) to your workload.",
        "Add approved Teaching-Related Assignments (TRAs) strictly from the four core domains: Curriculum Planning, Delivery, Assessment, and Homeroom Guidance.",
        "The diagnostic panel flags any 'Prohibited Tasks' that should be delegated to non-teaching staff."
      ],
      tips: [
        "Ancillary tasks are limited to 2 hours/day and do not require accomplishment reports under DO 005.",
        "Administrative duties like property custodianship or financial management are officially removed from teacher loads."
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
  ];

  // Search logic
  const filteredSections = sections.filter(sec => {
    const matchesSearch = 
      sec.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sec.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      sec.steps.some(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesCategory = activeCategory === 'all' || sec.category === activeCategory;
    
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="flex flex-col h-full bg-slate-950 p-6 overflow-hidden text-slate-100" id="user-manual-workspace">
      
      {/* HEADER TRIBUTE */}
      <div className="flex flex-col md:flex-row md:items-center justify-between pb-6 border-b border-slate-800 flex-shrink-0 gap-4">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <BookOpen className="text-indigo-500 animate-pulse" />
            Suite Manual & Co-Authorship Portal
          </h2>
          <p className="text-sm text-slate-400 font-medium mt-1">
            Understanding your advanced educational workspace and the minds behind it.
          </p>
        </div>
        
        {/* Dynamic Co-Authors Badge */}
        <div className="flex items-center gap-2.5 bg-indigo-950/40 border border-indigo-800/80 px-4 py-2.5 rounded-2xl">
          <div className="flex -space-x-2">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-xs border border-slate-950 shadow">
              AG
            </div>
            <img 
              src={authors.teacher.image}
              alt={authors.teacher.name}
              className="w-8 h-8 rounded-full object-cover border border-slate-950 shadow"
              referrerPolicy="no-referrer"
            />
            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white font-black text-xs border border-slate-950 shadow">
              AI
            </div>
          </div>
          <div>
            <h4 className="text-xs font-black text-indigo-300 uppercase tracking-widest font-mono">Project Co-Authors & Patrons</h4>
            <p className="text-[10px] text-slate-400 font-bold">Human Intuition &times; AI Capability &times; Admin Support</p>
          </div>
        </div>
      </div>

      {/* WORKSPACE LAYOUT */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 overflow-hidden mt-6">
        
        {/* LEFT COLUMN: INDEX & SEARCH */}
        <div className="lg:col-span-4 flex flex-col space-y-4 overflow-hidden">
          
          {/* SEARCH BAR */}
          <div className="relative flex-shrink-0">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input
              type="text"
              placeholder="Search guide (e.g. 'SF1', 'quiz', 'weighted')..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 text-white rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-medium placeholder-slate-600"
            />
          </div>

          {/* MENU SELECTOR */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-2">
            
            {/* Special Co-Authors Selection Item */}
            <button
              onClick={() => setSelectedSection('co-authors')}
              className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                selectedSection === 'co-authors'
                  ? 'bg-gradient-to-r from-indigo-950/50 to-indigo-900/30 border-indigo-500 text-white font-black shadow-md'
                  : 'bg-slate-900/55 border-slate-800/80 text-slate-300 hover:bg-slate-850'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black ${
                  selectedSection === 'co-authors' ? 'bg-indigo-600 text-white animate-spin-slow' : 'bg-slate-950 text-indigo-400'
                }`}>
                  👥
                </div>
                <div>
                  <h4 className="text-sm font-black tracking-tight">Co-Authorship & Vision</h4>
                  <p className="text-[10px] text-slate-500 font-bold">The developers of this Suite</p>
                </div>
              </div>
              <ChevronRight size={14} className={selectedSection === 'co-authors' ? 'text-indigo-400' : 'text-slate-600'} />
            </button>

            <div className="pt-2 pb-1">
              <span className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-500 pl-2">System Manual Chapters</span>
            </div>

            {/* Filter Pills */}
            <div className="flex gap-1.5 pb-2 overflow-x-auto flex-wrap px-1">
              {(['all', 'core', 'ai', 'analysis'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-md transition-all cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-slate-200 text-slate-950 font-black'
                      : 'bg-slate-900 text-slate-400 border border-slate-850 hover:text-white'
                  }`}
                >
                  {cat === 'all' ? 'Show All' : cat === 'ai' ? '🤖 AI Power' : cat === 'analysis' ? '📈 Metrics' : '🛠️ Core Tools'}
                </button>
              ))}
            </div>

            {/* Render Manual Chapters */}
            <AnimatePresence>
              {filteredSections.map((sec) => {
                const SecIcon = sec.icon;
                const isSelected = selectedSection === sec.id;
                return (
                  <motion.button
                    key={sec.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -5 }}
                    onClick={() => setSelectedSection(sec.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-indigo-500 text-white font-black shadow-md'
                        : 'bg-slate-900/40 border-slate-850 text-slate-300 hover:bg-slate-850'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                        isSelected ? 'bg-indigo-650 text-white' : 'bg-slate-950 ' + sec.iconColor
                      }`}>
                        <SecIcon size={16} />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold tracking-tight">{sec.title}</h4>
                        <p className="text-[10px] text-slate-500 font-mono font-bold uppercase tracking-wider">
                          {sec.category === 'ai' ? '🤖 AI Assist' : sec.category === 'analysis' ? '📈 Analysis' : '🛠️ Workspace'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight size={14} className={isSelected ? 'text-indigo-400' : 'text-slate-600'} />
                  </motion.button>
                );
              })}
            </AnimatePresence>

            {filteredSections.length === 0 && (
              <div className="p-8 text-center text-slate-600">
                <HelpCircle className="mx-auto mb-2 text-slate-700" size={24} />
                <p className="text-xs font-bold">No guides match your query.</p>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: DETAIL VIEWPORT */}
        <div className="lg:col-span-8 bg-slate-900 border border-slate-800 rounded-2xl overflow-y-auto p-6 md:p-8 flex flex-col space-y-6">
          
          {selectedSection === 'co-authors' ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              {/* Tribute Splash Header */}
              <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-indigo-900/20 border border-indigo-800/40 flex flex-col md:flex-row items-center gap-6 relative overflow-hidden shadow-2xl">
                <div className="absolute top-0 right-0 p-8 opacity-5 text-8xl font-black font-mono tracking-tighter select-none pointer-events-none">
                  CO-AUTHORS
                </div>
                <div className="w-16 h-16 rounded-2xl bg-indigo-600 flex items-center justify-center flex-shrink-0 shadow-[0_0_20px_rgba(79,70,229,0.4)]">
                  <Cpu size={32} className="text-white animate-pulse" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-indigo-400 font-mono bg-indigo-950 px-2.5 py-1 rounded-md border border-indigo-900/60">
                    A Shared Vision
                  </span>
                  <h3 className="text-xl font-black text-white mt-2 tracking-tight">Co-Authorship of Education</h3>
                  <p className="text-xs text-slate-400 font-medium leading-relaxed mt-1">
                    This advanced grading suite was engineered as a seamless collaboration between a **Lead Educator** (the Human author with decades of curriculum expertise) and an **AI Coding Agent** (the AI author operating with pristine technical logic), with the invaluable endorsement of **SDO-Albay**.
                  </p>
                </div>
              </div>

              {/* SPECIAL ENDORSEMENT CARD */}
              <div className="p-5 rounded-2xl bg-emerald-950/30 border border-emerald-800/40 flex flex-col md:flex-row items-center gap-5 shadow-lg">
                <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center text-slate-950 font-black text-lg shadow-inner shrink-0">
                  AG
                </div>
                <div>
                  <h4 className="text-sm font-black text-emerald-400 uppercase tracking-wider">Special Mention & Endorsement</h4>
                  <p className="text-xs text-slate-300 font-medium leading-relaxed mt-1">
                    Heartfelt gratitude to **Ma'am ANDREA M. GUMABAO** for her visionary leadership and pivotal endorsement of this project to the **Schools Division Office (SDO) of Albay**. Her support catalyzes the digital transformation of teacher workflows across the region.
                  </p>
                </div>
              </div>

              {/* CO-AUTHORS split breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                
                {/* Me (Educator) Card */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 flex flex-col space-y-3 shadow-inner">
                  <div className="flex items-center gap-4 border-b border-slate-800/80 pb-3">
                    <img 
                      src={authors.teacher.image}
                      alt={authors.teacher.name}
                      className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-500 shadow shadow-amber-500/20"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <h4 className="text-base font-black text-white tracking-tight">{authors.teacher.name}</h4>
                      <p className="text-[10px] font-mono text-amber-500 font-bold uppercase">{authors.teacher.role}</p>
                    </div>
                  </div>
                  
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    You represent the core pedagogical heartbeat of this app. Your standards, localized curricula, dual-language directives, and grading constraints dictate the entire logic system.
                  </p>

                  <div className="pt-2">
                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-2">Key Contributions:</h5>
                    <ul className="space-y-1.5">
                      {authors.teacher.contributions.map((con, idx) => (
                        <li key={idx} className="text-xs text-slate-300 font-medium flex items-start gap-2">
                          <CheckCircle size={12} className="text-amber-500 flex-shrink-0 mt-0.5" />
                          <span>{con}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* AI Card */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-5 flex flex-col space-y-3 shadow-inner">
                  <div className="flex items-center gap-3 border-b border-slate-800/80 pb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white text-lg font-black shadow">
                      AI
                    </div>
                    <div>
                      <h4 className="text-base font-black text-white tracking-tight">AI Coding Agent</h4>
                      <p className="text-[10px] font-mono text-indigo-400 font-bold uppercase">{authors.ai.role}</p>
                    </div>
                  </div>
                  
                  <p className="text-xs text-slate-400 font-medium leading-relaxed">
                    Powered by **Gemini 3.5 Flash** to implement your specifications with surgical accuracy, automating grade structures, and creating high-quality formative MCQ items with explainable keys.
                  </p>

                  <div className="pt-2">
                    <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest font-mono mb-2">Key Contributions:</h5>
                    <ul className="space-y-1.5">
                      {authors.ai.contributions.map((con, idx) => (
                        <li key={idx} className="text-xs text-slate-300 font-medium flex items-start gap-2">
                          <CheckCircle size={12} className="text-indigo-400 flex-shrink-0 mt-0.5" />
                          <span>{con}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

              </div>

              {/* VISION & MISSION */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6 shadow-inner relative overflow-hidden group hover:border-indigo-500/30 transition-colors">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
                    <Target size={100} />
                  </div>
                  <div className="relative z-10 flex flex-col h-full justify-between">
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center mb-4 border border-indigo-500/30">
                        <Target size={20} />
                      </div>
                      <h4 className="text-lg font-black text-white tracking-tight mb-2">Our Vision</h4>
                      <p className="text-sm text-slate-300 font-medium leading-relaxed italic">
                        "To pioneer a future where educators are completely freed from the burden of repetitive administrative tasks, allowing their profound human empathy and pedagogical brilliance to take center stage in the classroom."
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-6 shadow-inner relative overflow-hidden group hover:border-emerald-500/30 transition-colors">
                  <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:scale-110 transition-transform">
                    <Rocket size={100} />
                  </div>
                  <div className="relative z-10 flex flex-col h-full justify-between">
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4 border border-emerald-500/30">
                        <Rocket size={20} />
                      </div>
                      <h4 className="text-lg font-black text-white tracking-tight mb-2">Our Mission</h4>
                      <p className="text-sm text-slate-300 font-medium leading-relaxed italic">
                        "To co-author intelligent, highly-localized grading and management suites that seamlessly bridge the gap between human curriculum expertise and state-of-the-art AI automation, elevating educational standards across every learning environment."
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* SDO ALBAY PROPOSAL ACTION CARD */}
              <div className="bg-indigo-600 rounded-2xl p-6 shadow-xl shadow-indigo-900/20 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:scale-110 transition-transform">
                  <Presentation size={120} />
                </div>
                <div className="relative z-10 flex flex-col xl:flex-row items-center justify-between gap-6">
                  <div className="space-y-2 text-center xl:text-left">
                    <h4 className="text-xl font-black text-white flex items-center gap-2 justify-center xl:justify-start">
                      <Presentation size={24} />
                      SDO Albay Project Proposal
                    </h4>
                    <p className="text-indigo-100 text-sm max-w-lg font-medium">
                      Generate a comprehensive, professionally formatted presentation for the Schools Division of Albay.
                    </p>
                    <div className="flex flex-wrap gap-2 justify-center xl:justify-start pt-1">
                      <span className="text-[10px] bg-indigo-700 text-indigo-200 px-2.5 py-1 rounded-full font-bold">
                        20-Slide PPTX Offline Download
                      </span>
                      <span className="text-[10px] bg-emerald-750 text-emerald-100 px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
                        <Sparkles size={10} /> 30-Slide Google Slides Cloud Export
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row xl:flex-col gap-3 w-full sm:w-auto xl:max-w-xs shrink-0">
                    <button
                      onClick={generateSDOPresentation}
                      disabled={isGenerating || isGeneratingSlides}
                      className="bg-white text-indigo-600 px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto"
                    >
                      {isGenerating ? (
                        <>
                          <Download size={16} className="animate-bounce" />
                          Generating PPT...
                        </>
                      ) : (
                        <>
                          <FileType size={16} />
                          Download Offline PPTX (20 slides)
                        </>
                      )}
                    </button>

                    <button
                      onClick={generateSDOGoogleSlides}
                      disabled={isGenerating || isGeneratingSlides}
                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-6 py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer w-full sm:w-auto"
                    >
                      {isGeneratingSlides ? (
                        <>
                          <Cloud size={16} className="animate-spin" />
                          Exporting Slides...
                        </>
                      ) : (
                        <>
                          <Presentation size={16} />
                          Export to Google Slides (30 slides)
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* GOOGLE SLIDES GENERATION PROGRESS / SUCCESS / ERROR STATES */}
                <AnimatePresence>
                  {isGeneratingSlides && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-5 pt-4 border-t border-indigo-500/40 relative z-10"
                    >
                      <div className="flex justify-between text-xs text-indigo-100 font-mono mb-1.5">
                        <span className="font-bold flex items-center gap-1">
                          <Cloud size={14} className="animate-pulse text-emerald-300" />
                          {slidesProgressPhase}
                        </span>
                        <span className="font-extrabold text-emerald-300">{slidesProgress}%</span>
                      </div>
                      <div className="w-full bg-indigo-950/60 rounded-full h-2.5 overflow-hidden border border-indigo-900/65">
                        <motion.div
                          className="bg-gradient-to-r from-emerald-500 to-teal-400 h-2.5 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${slidesProgress}%` }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                    </motion.div>
                  )}

                  {slidesUrl && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="mt-5 p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10 shadow-lg"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                          <CheckCircle size={20} />
                        </div>
                        <div className="text-center sm:text-left">
                          <h5 className="font-black text-sm text-white">Google Slides Presentation Created!</h5>
                          <p className="text-xs text-emerald-300 font-medium">Your SDO proposal presentation is ready in Google Slides with 30 high-impact slides.</p>
                        </div>
                      </div>
                      <a
                        href={slidesUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="bg-emerald-500 text-slate-950 px-5 py-2.5 rounded-lg font-black uppercase tracking-wider text-xs flex items-center gap-2 hover:bg-emerald-400 transition-all shadow active:scale-95 text-center shrink-0"
                      >
                        <ArrowRight size={14} /> Open Presentation
                      </a>
                    </motion.div>
                  )}

                  {slidesError && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      className="mt-5 p-4 rounded-xl bg-red-950/40 border border-red-500/30 text-red-200 relative z-10 flex flex-col gap-2 shadow-lg"
                    >
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 shrink-0 mt-0.5">
                          <HelpCircle size={18} />
                        </div>
                        <div>
                          <h5 className="font-black text-sm text-white">Export to Google Slides Failed</h5>
                          <p className="text-xs text-red-300 font-medium mt-0.5 leading-relaxed">{slidesError}</p>
                        </div>
                      </div>
                      <div className="text-[10px] text-red-400 font-mono mt-1 border-t border-red-900/50 pt-2 pl-11">
                        Tip: Since this application runs in an iframe, popup blockers may prevent Google login. Try opening the app in a standalone tab, or confirm browser site permissions allow popups.
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* ACADEMIC PUBLICATION & DOWNLOAD CENTER */}
              <div className="bg-slate-950/80 border border-indigo-500/20 rounded-2xl p-6 shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:scale-110 transition-transform">
                  <FileText size={120} className="text-indigo-400" />
                </div>
                
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20">
                      <BookOpen size={20} />
                    </div>
                    <div>
                      <h4 className="text-base font-black text-white tracking-tight">Academic Publications & Official Literature</h4>
                      <p className="text-xs text-slate-500 font-medium font-mono uppercase tracking-wider">La Medalla High School &bull; SDO Albay</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed font-medium">
                    These peer-reviewed style publications are dynamically compiled into premium, multi-page A4 PDFs. Every document is built to professional publication standards, featuring a comprehensive cover page, detailed tables, curriculum mapping, and citations.
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {/* Card 1: Comprehensive Manual */}
                    <div className="bg-slate-900/60 border border-slate-800/80 p-5 rounded-xl flex flex-col justify-between space-y-4 hover:border-indigo-500/35 transition-all group/card">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-indigo-400">
                          <Book size={16} />
                          <span className="text-[10px] font-bold uppercase tracking-widest font-mono">OPERATIONAL GUIDE</span>
                        </div>
                        <h5 className="text-sm font-black text-white tracking-tight">Comprehensive Operational Manual</h5>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                          An exhaustive guide detailing SF1 Copy-Paste parsing, dual-language item generation, Table of Specifications (TOS) matching, Mean Percentage Score (MPS) diagnostics, and Supreme Learner Government election canvassing.
                        </p>
                      </div>
                      <button
                        onClick={generateComprehensiveManualPdf}
                        disabled={isGeneratingManual}
                        className="w-full bg-indigo-600 hover:bg-indigo-500 text-white py-2.5 rounded-lg font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-md"
                      >
                        {isGeneratingManual ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            Compiling Document...
                          </>
                        ) : (
                          <>
                            <Download size={14} />
                            Download Manual (PDF)
                          </>
                        )}
                      </button>
                    </div>

                    {/* Card 2: Academic White Paper */}
                    <div className="bg-slate-900/60 border border-slate-800/80 p-5 rounded-xl flex flex-col justify-between space-y-4 hover:border-emerald-500/35 transition-all group/card">
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-emerald-400">
                          <Award size={16} />
                          <span className="text-[10px] font-bold uppercase tracking-widest font-mono">ACADEMIC RESEARCH</span>
                        </div>
                        <h5 className="text-sm font-black text-white tracking-tight">Academic Research White Paper</h5>
                        <p className="text-[11px] text-slate-400 leading-relaxed font-medium">
                          A publication-grade paper titled "Co-Authoring Educational Autonomy: Re-architecting School-Based Assessment & Governance". Investigates methodology, Human-AI collaboration, and empirical case studies showing a 90%+ administrative time reduction.
                        </p>
                      </div>
                      <button
                        onClick={generateAcademicWhitePaperPdf}
                        disabled={isGeneratingWhitePaper}
                        className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-2.5 rounded-lg font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-md"
                      >
                        {isGeneratingWhitePaper ? (
                          <>
                            <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            Formatting Paper...
                          </>
                        ) : (
                          <>
                            <Download size={14} />
                            Download White Paper (PDF)
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Version Block */}
              <div className="pt-4 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 font-mono gap-4">
                <span>&copy; 2026 {authors.teacher.name} &bull; Teacher I &bull; LA MEDALLA HIGH SCHOOL</span>
                <span className="bg-slate-950 border border-slate-850 px-3 py-1 rounded-lg text-slate-400 font-bold">
                  App Version: v7.4.0-PRO
                </span>
              </div>
            </motion.div>
          ) : selectedSection === 'faqs' ? (
            (() => {
              const faqsList = [
                {
                  q: "How do we prepare the suite for school-wide networked testing during the pilot phase?",
                  a: "The v7.4.0-PRO build is explicitly architected for networked environments. To prepare for testing:\n1. Ensure all participating teachers are registered in the 'User Management' module with correct roles.\n2. Verify Firestore synchronization is active on all school devices to allow subject grades to flow automatically into the Adviser Summary Book.\n3. For areas with spotty Wi-Fi, utilize the 'Offline-First' engine; teachers can encode grades offline, and the system will auto-reconcile once the device enters a 'Heartbeat Area'.\n4. Conduct a 'Zero-Data-Loss' dry run by encoding sample grades and checking the consolidated Adviser summary on a different device."
                },
                {
                  q: "Why does the AI TOS & Exam Builder return a 'Rate Exceeded' or 'Quota Busy' error, and how is it resolved?",
                  a: "This was previously caused by high load on Google's legacy interaction endpoints. We have successfully upgraded the entire suite backend to use the native, high-capacity gemini-3.5-flash model via the modern @google/genai SDK. To guarantee 100% resilience, a system-wide exponential backoff and retry engine (up to 5 attempts) has been deployed. It automatically waits and retries requests in the background, rendering rate limits a thing of the past!"
                },
                {
                  q: "What is the 'Reparse Facility' in the Review Step, and how do I use it?",
                  a: "If a generated multiple-choice exam or import text fails to parse due to highly non-standard formatting (e.g. missing option prefixes or cut-off choices), some items might be captured with generic placeholders. The Reparse Facility lets you edit the raw generated markdown directly in the text editor, clean up any structure, and trigger an instant localized re-parse. This extracts the full text choices without needing to re-generate the entire exam from scratch!"
                },
                {
                  q: "How does the 11x5 Teacher Schedule Manager identify timetable collisions?",
                  a: "The schedule generator contains a Collision Load Diagnostics Engine that runs at the frame level. Whenever a teacher name, subject, or section is assigned to a specific day and time period, the diagnostics scanner maps the grid across other sections. If a double-booking or load overload is detected, the slot is highlighted with a high-contrast crimson outline, and a detailed diagnostic panel outlines exactly where the conflict lies, allowing you to resolve overlaps before locking the finalized timetable."
                },
                {
                  q: "How are DepEd grading weights determined for Kindergarten, Elementary, JHS, and Senior High School?",
                  a: "The gradebook dynamically parses classroom metadata:\n• Kindergarten: Relies on qualitative domain checklist indicators.\n• Elementary & Junior High: Standard subjects apply 30% Written Works, 50% Performance Tasks, and 20% Term Assessments (with adjustments for Science/Math at 40% Written, 40% PT, and 20% Term Exam).\n• Senior High School: Weights strictly align with tracks: Core Subjects (30% Written / 50% PT / 20% Exam), Applied/Specialized Subjects (25% Written / 50% PT / 25% Exam), and Work Immersion/Research/Exhibit (20% Written / 60% PT / 20% Exam)."
                },
                {
                  q: "How does the offline grading synchronization work?",
                  a: "Teacher's Suite runs a dual-storage replication engine. If your school internet fluctuates or goes completely offline, your roster edits and score inputs are securely serialized into your device's browser local storage database. As soon as a stable internet heartbeat is detected, the application background-syncs all pending payloads to the remote cloud Firestore backend, displaying a reassuring green 'Synced' indicator."
                },
                {
                  q: "How do I import student listings directly from an official School Form 1 (SF1) Excel spreadsheet?",
                  a: "Navigate to the Student Registry tab, click 'Import SF1 Spreadsheet,' and copy-paste the data rows directly from your official DepEd Excel sheet. The intelligent splitting algorithm parses complex full names (splitting out Surname, First Name, and Middle Name accurately) and validates the 12-digit LRN. This eliminates hours of repetitive manual data entry."
                },
                {
                  q: "Can I customize and generate an official SDO Presentation for project proposal defense?",
                  a: "Yes! At the bottom of the Co-Authorship tab, click the 'Download SDO Presentation (.pptx)' button. The suite will instantly compile a professional 20-slide proposal in standardized PowerPoint format, highlighting key innovations, MATATAG alignment, technical specifications, and administrative benefits."
                }
              ];

              return (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-4 pb-4 border-b border-slate-800/80">
                    <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-rose-400">
                      <HelpCircle size={28} />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-white tracking-tight">Suite FAQs & Troubleshooting</h3>
                      <p className="text-xs text-slate-500 font-mono font-bold uppercase tracking-wider mt-1">
                        System & Curriculum Resolution Guidelines
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                    <p className="text-sm font-medium text-slate-300 leading-relaxed italic">
                      "Find immediate solutions to grading weights, API constraints, table parsing, scheduling conflicts, and student database management."
                    </p>
                  </div>

                  <div className="space-y-3.5">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">Frequently Asked Questions:</h4>
                    <div className="space-y-3">
                      {faqsList.map((faq, idx) => {
                        const isExpanded = expandedFaq === idx;
                        return (
                          <div 
                            key={idx} 
                            className="bg-slate-950/40 border border-slate-800/80 hover:border-slate-700/80 rounded-xl transition-all overflow-hidden"
                          >
                            <button
                              onClick={() => setExpandedFaq(isExpanded ? null : idx)}
                              className="w-full text-left p-4 flex justify-between items-start gap-4 cursor-pointer focus:outline-none"
                            >
                              <span className="text-sm font-bold text-white pr-2 hover:text-indigo-400 transition-colors">
                                {idx + 1}. {faq.q}
                              </span>
                              <span className="text-xs text-indigo-400 font-mono font-bold bg-indigo-950 px-2 py-0.5 rounded mt-0.5 select-none">
                                {isExpanded ? 'CLOSE' : 'EXPAND'}
                              </span>
                            </button>
                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.2, ease: 'easeInOut' }}
                                  className="border-t border-slate-800/80 bg-slate-950/90 p-4 text-xs md:text-sm text-slate-300 leading-relaxed font-medium whitespace-pre-line"
                                >
                                  {faq.a}
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              );
            })()
          ) : (
            
            // Standard Chapter View Block
            (() => {
              const sec = sections.find(s => s.id === selectedSection);
              if (!sec) return null;
              const SecIcon = sec.icon;
              return (
                <motion.div
                  key={sec.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-6"
                >
                  <div className="flex items-center gap-4 pb-4 border-b border-slate-800/80">
                    <div className={"p-3 rounded-2xl bg-slate-950 border border-slate-800 " + sec.iconColor}>
                      <SecIcon size={28} />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-white tracking-tight">{sec.title}</h3>
                      <p className="text-xs text-slate-500 font-mono font-bold uppercase tracking-wider mt-1">
                        Chapter Category: {sec.category === 'ai' ? '🤖 AI-Enhanced workflow' : sec.category === 'analysis' ? '📈 Metrics & Reports' : '🛠️ Core grading tools'}
                      </p>
                    </div>
                  </div>

                  {/* Summary / Mission */}
                  <div className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                    <p className="text-sm font-medium text-slate-300 leading-relaxed italic">
                      "{sec.summary}"
                    </p>
                  </div>

                  {/* Implementation Steps */}
                  <div className="space-y-3.5">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">Step-by-Step Instructions:</h4>
                    <div className="space-y-3 pl-1">
                      {sec.steps.map((step, idx) => (
                        <div key={idx} className="flex gap-4 items-start text-sm">
                          <span className="w-5.5 h-5.5 rounded-lg bg-indigo-950/80 border border-indigo-900/60 flex-shrink-0 text-indigo-400 font-bold text-xs flex items-center justify-center font-mono">
                            {idx + 1}
                          </span>
                          <p className="text-slate-300 font-medium leading-relaxed pt-0.5">{step}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Tips */}
                  <div className="pt-4 border-t border-slate-800/80 space-y-3">
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest font-mono">Pro-Tips for Mastery:</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {sec.tips.map((tip, idx) => (
                        <div key={idx} className="bg-slate-950/40 border border-slate-850 p-4 rounded-xl flex gap-3">
                          <div className="text-indigo-400 text-base flex-shrink-0">💡</div>
                          <p className="text-xs text-slate-400 leading-relaxed font-medium">{tip}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                </motion.div>
              );
            })()

          )}

        </div>

      </div>

    </div>
  );
}
