import { useState, useMemo, useEffect } from 'react';
import { safeStorage } from '../utils/storage';
import { Classroom, Test, TestStatistics, ItemMetric } from '../types';
import { 
  Printer, 
  Settings, 
  FileText, 
  Eye, 
  MapPin, 
  User, 
  Calendar, 
  BookOpen, 
  Building2, 
  Award,
  BookMarked,
  Sparkles,
  RefreshCw,
  Check,
  Info,
  ExternalLink,
  FileDown,
  Download,
  Sun,
  Moon,
  Scan
} from 'lucide-react';
import { compressImage } from '../utils/imageCompression';

interface PrintReportsTabProps {
  classroom: Classroom;
  test: Test;
  statistics: TestStatistics;
  metrics: ItemMetric[];
}

export default function PrintReportsTab({
  classroom,
  test,
  statistics,
  metrics,
}: PrintReportsTabProps) {
  // 1. EDITABLE HEADER AND FOOTER STATE (Prefilled with smart defaults)
  const [schoolName, setSchoolName] = useState(() => {
    return safeStorage.getItem("print_school_name") || "Republic Central High School";
  });
  const [schoolId, setSchoolId] = useState(() => {
    return safeStorage.getItem("print_school_id") || "301540";
  });
  const [schoolAddress, setSchoolAddress] = useState(() => {
    return safeStorage.getItem("print_school_address") || "Magsaysay Ave, District II, NCR, Philippines";
  });
  const [gradeAndSection, setGradeAndSection] = useState(() => {
    return safeStorage.getItem("print_grade_section") || "";
  });
  const [summativeOrTermNo, setSummativeOrTermNo] = useState(() => {
    return safeStorage.getItem("print_summative_term") || "";
  });
  
  const [teachersName, setTeachersName] = useState(() => {
    return safeStorage.getItem("print_teacher_name") || "Ms. Maria Leonora Santos";
  });
  const [schoolHead, setSchoolHead] = useState(() => {
    return safeStorage.getItem("print_school_head") || "Dr. Juanito Del Prado, CESO VI";
  });
  
  const [printTheme, setPrintTheme] = useState<'viewing' | 'printing'>('viewing');
  
  const [reportDate, setReportDate] = useState(() => {
    const today = new Date();
    return today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  });

  const [schoolLogo, setSchoolLogo] = useState<string | null>(() => {
    return safeStorage.getItem("print_school_logo") || null;
  });

  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('saved');
  const [showToast, setShowToast] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [printError, setPrintError] = useState(false);
  const [showSandboxModal, setShowSandboxModal] = useState(false);

  // Detect sandboxed iframe
  useEffect(() => {
    try {
      setIsInIframe(window.self !== window.top);
    } catch (e) {
      setIsInIframe(true);
    }
  }, []);

  // Keep Grade & Section / Test updated if classroom or test changes, allowing dynamic parameter sync on selector updates
  useEffect(() => {
    if (classroom) {
      setGradeAndSection(classroom.name);
    }
  }, [classroom?.id]);

  useEffect(() => {
    if (test) {
      setSummativeOrTermNo(`First Summative Test in ${classroom?.subject || test.subject}`);
    }
  }, [test?.id, classroom?.id, classroom?.subject]);

  // Debounced auto-save changes to localStorage
  useEffect(() => {
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      safeStorage.setItem("print_school_name", schoolName);
      safeStorage.setItem("print_school_id", schoolId);
      safeStorage.setItem("print_school_address", schoolAddress);
      safeStorage.setItem("print_teacher_name", teachersName);
      safeStorage.setItem("print_school_head", schoolHead);
      if (schoolLogo) {
        safeStorage.setItem("print_school_logo", schoolLogo);
      } else {
        safeStorage.removeItem("print_school_logo");
      }
      if (gradeAndSection) safeStorage.setItem("print_grade_section", gradeAndSection);
      if (summativeOrTermNo) safeStorage.setItem("print_summative_term", summativeOrTermNo);
      setSaveStatus('saved');
    }, 600);

    return () => clearTimeout(timer);
  }, [schoolName, schoolId, schoolAddress, gradeAndSection, summativeOrTermNo, teachersName, schoolHead, schoolLogo]);

  const handleSaveNow = () => {
    setSaveStatus('saving');
    safeStorage.setItem("print_school_name", schoolName);
    safeStorage.setItem("print_school_id", schoolId);
    safeStorage.setItem("print_school_address", schoolAddress);
    safeStorage.setItem("print_teacher_name", teachersName);
    safeStorage.setItem("print_school_head", schoolHead);
    if (schoolLogo) {
      safeStorage.setItem("print_school_logo", schoolLogo);
    } else {
      safeStorage.removeItem("print_school_logo");
    }
    if (gradeAndSection) safeStorage.setItem("print_grade_section", gradeAndSection);
    if (summativeOrTermNo) safeStorage.setItem("print_summative_term", summativeOrTermNo);
    
    setSaveStatus('saved');
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  // Section selectors
  const [printTable, setPrintTable] = useState(true);
  const [printDifficultyOverview, setPrintDifficultyOverview] = useState(true);
  const [printMps, setPrintMps] = useState(true);
  const [printMostLeastMastered, setPrintMostLeastMastered] = useState(true);
  const [printTos, setPrintTos] = useState(true);
  const [printAnswerKey, setPrintAnswerKey] = useState(true);
  const [printAnswerSheets, setPrintAnswerSheets] = useState(false);
  const [printQuestionnaire, setPrintQuestionnaire] = useState(true);

  // Questionnaire Printing states
  const [questionnaireCopies, setQuestionnaireCopies] = useState<number>(classroom.students.length || 1);
  const [questionnaireFilterMode, setQuestionnaireFilterMode] = useState<'all' | 'odd' | 'even'>('all');
  const [questionnaireQuestionsPerPage, setQuestionnaireQuestionsPerPage] = useState<number>(8);
  const [questionnaireBackToBack, setQuestionnaireBackToBack] = useState<boolean>(true);

  // 2.5 PAGE NAVIGATOR TRACKING
  const [activePage, setActivePage] = useState<string | null>('print-page-1');

  // Print orientation separation tracking states
  const [isPrintingTosOnly, setIsPrintingTosOnly] = useState<boolean>(false);
  const [isPrintingPortraitOnly, setIsPrintingPortraitOnly] = useState<boolean>(false);

  useEffect(() => {
    const observerOptions = {
      root: null, // viewport
      rootMargin: '-20% 0px -65% 0px', // trigger when page occupies the focus zone
      threshold: 0,
    };

    const handleIntersection = (entries: IntersectionObserverEntry[]) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          setActivePage(entry.target.id);
        }
      });
    };

    const observer = new IntersectionObserver(handleIntersection, observerOptions);
    const targets = ['print-page-1', 'print-page-2', 'print-page-3', 'print-page-4', 'print-page-tos', 'print-page-key'];
    if (printAnswerSheets) {
      classroom.students.forEach((_, sIdx) => {
        targets.push(`print-page-as-${sIdx}`);
      });
    }
    if (printQuestionnaire) {
      const qTotalPages = Math.ceil(test.questions.length / questionnaireQuestionsPerPage);
      for (let pIdx = 0; pIdx < qTotalPages; pIdx++) {
        const pageNum = pIdx + 1;
        const isOdd = pageNum % 2 !== 0;
        if (questionnaireFilterMode === 'all' || 
            (questionnaireFilterMode === 'odd' && isOdd) || 
            (questionnaireFilterMode === 'even' && !isOdd)) {
          targets.push(`print-page-questionnaire-copy-0-page-${pIdx}`);
        }
      }
      if (questionnaireBackToBack && qTotalPages % 2 !== 0) {
        if (questionnaireFilterMode === 'all' || questionnaireFilterMode === 'even') {
          targets.push(`print-page-questionnaire-copy-0-page-blank`);
        }
      }
    }
    
    const timeout = setTimeout(() => {
      targets.forEach(id => {
        const el = document.getElementById(id);
        if (el) observer.observe(el);
      });
    }, 400);

    return () => {
      clearTimeout(timeout);
      targets.forEach(id => {
        const el = document.getElementById(id);
        if (el) observer.unobserve(el);
      });
    };
  }, [printTable, printDifficultyOverview, printMps, printMostLeastMastered, printAnswerSheets, printQuestionnaire, classroom.students, questionnaireQuestionsPerPage, questionnaireFilterMode, questionnaireBackToBack, test.questions.length]);

  // Print Range states
  const [printRangeMode, setPrintRangeMode] = useState<'all' | 'current' | 'custom'>('all');
  const [customPageRange, setCustomPageRange] = useState<string>('');

  // Sequential active pages mapping
  const renderedPages = useMemo(() => {
    const pages: { id: string; name: string; pageNum: number }[] = [];
    let currentNum = 1;

    if (printTable) {
      pages.push({ id: 'print-page-1', name: 'Item Analysis Table', pageNum: currentNum++ });
    }
    if (printDifficultyOverview) {
      pages.push({ id: 'print-page-2', name: 'Quality Diagnostics (Difficulty Index)', pageNum: currentNum++ });
    }
    if (printMps) {
      pages.push({ id: 'print-page-3', name: 'MPS Performance Card', pageNum: currentNum++ });
    }
    if (printMostLeastMastered) {
      pages.push({ id: 'print-page-4', name: 'Most/Least Mastered Diagnosis', pageNum: currentNum++ });
    }
    if (printTos) {
      pages.push({ id: 'print-page-tos', name: 'Table of Specification', pageNum: currentNum++ });
    }
    if (printAnswerKey) {
      pages.push({ id: 'print-page-key', name: 'Key to Correction', pageNum: currentNum++ });
    }
    if (printAnswerSheets) {
      classroom.students.forEach((student, sIdx) => {
        pages.push({
          id: `print-page-as-${sIdx}`,
          name: `Answer Sheet: ${student.name}`,
          pageNum: currentNum++
        });
      });
    }
    if (printQuestionnaire) {
      const qTotalPages = Math.ceil(test.questions.length / questionnaireQuestionsPerPage);
      for (let pIdx = 0; pIdx < qTotalPages; pIdx++) {
        const pageNum = pIdx + 1;
        const isOdd = pageNum % 2 !== 0;
        if (questionnaireFilterMode === 'all' || 
            (questionnaireFilterMode === 'odd' && isOdd) || 
            (questionnaireFilterMode === 'even' && !isOdd)) {
          pages.push({
            id: `print-page-questionnaire-copy-0-page-${pIdx}`,
            name: `Questionnaire: Page ${pageNum}`,
            pageNum: currentNum++
          });
        }
      }
      if (questionnaireBackToBack && qTotalPages % 2 !== 0) {
        if (questionnaireFilterMode === 'all' || questionnaireFilterMode === 'even') {
          pages.push({
            id: `print-page-questionnaire-copy-0-page-blank`,
            name: `Questionnaire: Blank Page (Back-to-Back Spacer)`,
            pageNum: currentNum++
          });
        }
      }
    }
    return pages;
  }, [printTable, printDifficultyOverview, printMps, printMostLeastMastered, printAnswerSheets, printQuestionnaire, classroom.students, questionnaireCopies, questionnaireFilterMode, questionnaireQuestionsPerPage, questionnaireBackToBack, test.questions.length]);

  // Page range parser
  const parsePageRange = (rangeStr: string, maxPage: number): Set<number> => {
    const pagesToPrint = new Set<number>();
    if (!rangeStr.trim()) return pagesToPrint;
    
    const parts = rangeStr.split(',');
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [startStr, endStr] = trimmed.split('-');
        const start = parseInt(startStr.trim(), 10);
        const end = parseInt(endStr.trim(), 10);
        if (!isNaN(start) && !isNaN(end)) {
          const from = Math.min(start, end);
          const to = Math.max(start, end);
          for (let i = from; i <= to; i++) {
            if (i >= 1 && i <= maxPage) {
              pagesToPrint.add(i);
            }
          }
        }
      } else {
        const pageNum = parseInt(trimmed, 10);
        if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= maxPage) {
          pagesToPrint.add(pageNum);
        }
      }
    }
    return pagesToPrint;
  };

  // CSS for hiding non-selected pages on print
  const printHideCss = useMemo(() => {
    // If printing TOS ONLY (forced landscape)
    if (isPrintingTosOnly) {
      return `
        @media print {
          /* Hide everything except TOS page */
          .print-page:not(#print-page-tos) {
            display: none !important;
          }
          #print-page-tos {
            display: block !important;
          }
          body, html, .print-area {
            background-color: #ffffff !important;
            color: #000000 !important;
          }
        }
        @page {
          size: A4 landscape;
          margin: 10mm;
        }
      `;
    }

    // If printing PORTRAIT ONLY (forced portrait)
    if (isPrintingPortraitOnly) {
      return `
        @media print {
          /* Always hide TOS page to protect portrait scale */
          #print-page-tos {
            display: none !important;
          }
          body, html, .print-area {
            background-color: #ffffff !important;
            color: #000000 !important;
          }
        }
        @page {
          size: A4 portrait;
          margin: 10mm;
        }
      `;
    }

    let css = `
      @media print {
        #print-page-tos {
          page: landscape-page;
        }
      }
      @page landscape-page {
        size: landscape;
        margin: 5mm;
      }
    `;

    if (printRangeMode === 'all') return css;
    
    if (printRangeMode === 'current') {
      if (!activePage) return css;
      return css + `
        @media print {
          .print-page:not(#${activePage}) {
            display: none !important;
          }
        }
      `;
    }
    
    if (printRangeMode === 'custom') {
      const rangePages = parsePageRange(customPageRange, renderedPages.length);
      if (rangePages.size === 0) return css;
      
      const hiddenIds = renderedPages
        .filter(p => !rangePages.has(p.pageNum))
        .map(p => p.id);
        
      if (hiddenIds.length === 0) return css;
      
      const selector = hiddenIds.map(id => `#${id}`).join(', ');
      return css + `
        @media print {
          ${selector} {
            display: none !important;
          }
        }
      `;
    }
    
    return css;
  }, [printRangeMode, activePage, customPageRange, renderedPages, isPrintingTosOnly, isPrintingPortraitOnly]);

  // Print Queue logic
  const [queuedPrint, setQueuedPrint] = useState(false);

  useEffect(() => {
    if (queuedPrint) {
      const timer = setTimeout(() => {
        handlePrint('portrait');
        setQueuedPrint(false);
      }, 500); // 500ms delay to allow DOM to render heavy Answer Sheets or Questionnaire
      return () => clearTimeout(timer);
    }
  }, [queuedPrint]);

  // Helper to re-sync defaults
  const handleResetDefaults = () => {
    setSchoolName("Republic Central High School");
    setSchoolId("301540");
    setSchoolAddress("Magsaysay Ave, District II, NCR, Philippines");
    setGradeAndSection(classroom?.name || "Grade 10 - Rizal");
    setSummativeOrTermNo(`Summative Test No. 1 (${test?.subject || "Subject"})`);
    setTeachersName("Ms. Maria Leonora Santos");
    setSchoolHead("Dr. Juanito Del Prado, CESO VI");
    setSchoolLogo(null);
    safeStorage.removeItem("print_school_logo");
    
    const today = new Date();
    setReportDate(today.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }));
  };

  // Calculations for printed materials
  const mpsVal = useMemo(() => {
    if (statistics.itemCount === 0) return 0;
    return (statistics.meanScore / statistics.itemCount) * 100;
  }, [statistics]);

  const masteryGroups = useMemo(() => {
    let highlyMastered = 0;
    let closelyApproaching = 0;
    let movingTowards = 0;
    let lowMastery = 0;
    let veryLowMastery = 0;

    statistics.studentScores.forEach(student => {
      const pct = student.pctScore;
      if (pct >= 86) highlyMastered++;
      else if (pct >= 75) closelyApproaching++;
      else if (pct >= 51) movingTowards++;
      else if (pct >= 30) lowMastery++;
      else veryLowMastery++;
    });

    const total = statistics.studentCount || 1;

    return [
      { label: "Highly Mastered (86-100%)", count: highlyMastered, pct: (highlyMastered / total) * 100 },
      { label: "Closely Approaching (75-85%)", count: closelyApproaching, pct: (closelyApproaching / total) * 100 },
      { label: "Moving Towards (51-74%)", count: movingTowards, pct: (movingTowards / total) * 100 },
      { label: "Low Mastery (30-50%)", count: lowMastery, pct: (lowMastery / total) * 100 },
      { label: "Very Low Mastery (<30%)", count: veryLowMastery, pct: (veryLowMastery / total) * 100 }
    ];
  }, [statistics]);

  const tosData = useMemo(() => {
    const topics: Record<string, {
      items: number[];
      remembering: number[];
      understanding: number[];
      applying: number[];
      analyzing: number[];
      evaluating: number[];
      creating: number[];
    }> = {};

    test.questions.forEach((q, idx) => {
      const topic = q.topic || "General";
      if (!topics[topic]) {
        topics[topic] = {
          items: [], remembering: [], understanding: [], applying: [], analyzing: [], evaluating: [], creating: []
        };
      }
      
      const qNum = idx + 1;
      topics[topic].items.push(qNum);
      
      const bloom = q.bloomCategory || "Remembering";
      switch(bloom) {
        case 'Understanding': topics[topic].understanding.push(qNum); break;
        case 'Applying': topics[topic].applying.push(qNum); break;
        case 'Analyzing': topics[topic].analyzing.push(qNum); break;
        case 'Evaluating': topics[topic].evaluating.push(qNum); break;
        case 'Creating': topics[topic].creating.push(qNum); break;
        case 'Remembering':
        default:
          topics[topic].remembering.push(qNum); break;
      }
    });
    
    return Object.entries(topics).map(([topic, data]) => ({
      topic,
      items: data.items,
      count: data.items.length,
      percentage: (data.items.length / test.questions.length) * 100,
      bloom: {
        remembering: data.remembering,
        understanding: data.understanding,
        applying: data.applying,
        analyzing: data.analyzing,
        evaluating: data.evaluating,
        creating: data.creating
      }
    }));
  }, [test.questions]);

  const topicMpsBreakdown = useMemo(() => {
    const topicMap: Record<string, { totalCorrect: number; totalPossible: number; count: number }> = {};
    
    test.questions.forEach(q => {
      const topic = q.topic || "General Concepts";
      if (!topicMap[topic]) {
        topicMap[topic] = { totalCorrect: 0, totalPossible: 0, count: 0 };
      }
      topicMap[topic].count += 1;
    });

    classroom.students.forEach(student => {
      test.questions.forEach(q => {
        const topic = q.topic || "General Concepts";
        const answer = student.responses[q.id] || "";
        const isCorrect = answer.trim().toUpperCase() === q.correctResponse.trim().toUpperCase();
        
        topicMap[topic].totalPossible += 1;
        if (isCorrect) {
          topicMap[topic].totalCorrect += 1;
        }
      });
    });

    return Object.entries(topicMap).map(([name, data]) => {
      const mps = data.totalPossible > 0 ? (data.totalCorrect / data.totalPossible) * 100 : 0;
      let evalLabel = "Low Mastery";
      if (mps >= 86) evalLabel = "Highly Mastered";
      else if (mps >= 75) evalLabel = "Closely Approaching";
      else if (mps >= 51) evalLabel = "Moving Towards";
      
      return {
        topicName: name,
        itemCount: data.count,
        mps,
        evaluation: evalLabel
      };
    }).sort((a, b) => b.mps - a.mps);
  }, [classroom, test]);

  const handlePrint = (mode?: 'portrait' | 'tos' | 'all') => {
    if (mode === 'tos') {
      setIsPrintingTosOnly(true);
      setIsPrintingPortraitOnly(false);
    } else if (mode === 'portrait') {
      setIsPrintingPortraitOnly(true);
      setIsPrintingTosOnly(false);
    } else {
      setIsPrintingTosOnly(false);
      setIsPrintingPortraitOnly(false);
    }
    
    // Give React time to apply styling classes and unmount before blocking the thread
    setTimeout(() => {
      try {
        setPrintError(false);
        window.print();
      } catch (err) {
        console.warn("Printing restricted by browser container policies:", err);
        setPrintError(true);
        setShowSandboxModal(true);
      } finally {
        // Restore normal preview styles after print dialog has opened
        setTimeout(() => {
          setIsPrintingTosOnly(false);
          setIsPrintingPortraitOnly(false);
        }, 1000);
      }
    }, 250);
  };

  const handleExportHtml = () => {
    const printWorkspace = document.getElementById('school-print-workspace');
    if (!printWorkspace) {
      alert("Print workspace element not found!");
      return;
    }
    
    const workspaceContent = printWorkspace.innerHTML;
    
    // Build a beautiful self-contained HTML wrapper using Tailwind CDN and custom styles
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Report - ${schoolName} - ${gradeAndSection}</title>
    <!-- Fonts -->
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;900&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
    <!-- Tailwind CSS CDN -->
    <script src="https://cdn.tailwindcss.com"></script>
    <script>
        tailwind.config = {
            theme: {
                extend: {
                    fontFamily: {
                        sans: ['Inter', 'sans-serif'],
                        mono: ['JetBrains Mono', 'monospace'],
                    }
                }
            }
        }
    </script>
    <script>
        // Automatically open the print/save-to-PDF dialog once page resources are fully loaded
        window.addEventListener('DOMContentLoaded', function() {
            setTimeout(function() {
                window.print();
            }, 600);
        });
    </script>
    <style>
        /* Screen view styles to make the pages look like real printed paper sheets on screen */
        body {
            background-color: #cbd5e1 !important; /* Elegant blueprint gray background */
            color: #0f172a !important;
            font-family: 'Inter', sans-serif;
            margin: 0;
            padding: 0;
        }

        .school-print-tab-root #school-print-workspace {
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            gap: 2rem !important;
            padding: 2rem 1rem !important;
        }

        .school-print-tab-root #school-print-workspace .print-page {
            background-color: #ffffff !important;
            color: #000000 !important;
            border: 1px solid #cbd5e1 !important;
            box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04) !important;
            border-radius: 0.5rem !important;
            width: 210mm !important;
            min-height: 297mm !important;
            padding: 1.2cm 1.0cm !important;
            box-sizing: border-box !important;
            margin: 0 auto !important;
            position: relative !important;
        }

        /* Landscape orientation specifically for TOS page on screen */
        .school-print-tab-root #school-print-workspace #print-page-tos {
            width: 297mm !important;
            min-height: 210mm !important;
            max-width: 100% !important;
        }

        /* Force light mode styles for all internal widgets inside .print-page when on screen */
        .school-print-tab-root .print-page div,
        .school-print-tab-root .print-page span,
        .school-print-tab-root .print-page p,
        .school-print-tab-root .print-page table,
        .school-print-tab-root .print-page tr,
        .school-print-tab-root .print-page td,
        .school-print-tab-root .print-page th,
        .school-print-tab-root .print-page h1,
        .school-print-tab-root .print-page h2,
        .school-print-tab-root .print-page h3,
        .school-print-tab-root .print-page h4,
        .school-print-tab-root .print-page h5 {
            color: #000000 !important;
        }

        .school-print-tab-root .print-page div[class*="bg-slate-950"],
        .school-print-tab-root .print-page div[class*="bg-slate-900"],
        .school-print-tab-root .print-page div[class*="bg-black/30"],
        .school-print-tab-root .print-page div[class*="bg-black/20"] {
            background-color: #f8fafc !important;
            border-color: #cbd5e1 !important;
        }

        .school-print-tab-root .print-page div[class*="bg-indigo-900/60"],
        .school-print-tab-root .print-page div[class*="bg-indigo-950/40"],
        .school-print-tab-root .print-page div[class*="bg-teal-950/40"] {
            background-color: #f1f5f9 !important;
            border-color: #cbd5e1 !important;
        }

        .school-print-tab-root .print-page span[class*="bg-indigo-500/10"] {
            background-color: #e0e7ff !important;
            color: #3730a3 !important;
            border-color: #c7d2fe !important;
        }

        .school-print-tab-root .print-page .border-white\/5,
        .school-print-tab-root .print-page .border-slate-800,
        .school-print-tab-root .print-page .border-slate-700 {
            border-color: #cbd5e1 !important;
        }

        /* OMR Bubble displays */
        .school-print-tab-root .omr-bubble {
            background-color: transparent !important;
            border: 2px solid #000000 !important;
            color: #000000 !important;
            font-weight: 850 !important;
        }

        /* Table styling for screen */
        .school-print-tab-root .print-page table {
            width: 100% !important;
            border-collapse: collapse !important;
            margin: 15px 0 !important;
            color: #000000 !important;
        }

        .school-print-tab-root .print-page table th {
            background-color: #f1f5f9 !important;
            color: #000000 !important;
            border: 1px solid #94a3b8 !important;
            font-weight: bold !important;
            text-transform: uppercase !important;
            font-size: 11px !important;
            padding: 6px 4px !important;
        }

        .school-print-tab-root .print-page table td {
            border: 1px solid #cbd5e1 !important;
            color: #000000 !important;
            background-color: transparent !important;
            padding: 5px 4px !important;
            font-size: 11px !important;
        }

        .school-print-tab-root .print-page .border-t {
            border-color: #cbd5e1 !important;
        }

        /* Direct print styles to make the paper or PDF output crisp white with black lines */
        @media print {
            body, html {
                background-color: #ffffff !important;
                color: #000000 !important;
                font-family: "Inter", -apple-system, system-ui, sans-serif !important;
                font-size: 11pt !important;
                line-height: 1.4 !important;
                margin: 0 !important;
                padding: 0 !important;
                overflow: visible !important;
                height: auto !important;
                width: 100% !important;
            }
            .school-print-tab-root {
                padding: 0 !important;
                margin: 0 !important;
            }
            .school-print-tab-root #school-print-workspace {
                display: block !important;
                padding: 0 !important;
                margin: 0 !important;
                gap: 0 !important;
                background-color: #ffffff !important;
            }
            .no-print {
                display: none !important;
            }
            .print-area {
                display: block !important;
                padding: 0 !important;
                margin: 0 !important;
                width: 100% !important;
            }
            .print-page {
                display: block !important;
                page-break-after: always !important;
                break-after: page !important;
                background-color: #ffffff !important;
                color: #000000 !important;
                padding: 0 !important;
                margin: 0 !important;
                box-sizing: border-box !important;
                min-height: auto !important;
                width: 100% !important;
                max-width: 100% !important;
                border: none !important;
                box-shadow: none !important;
                border-radius: 0 !important;
            }
            .print-page:last-child {
                page-break-after: avoid !important;
                break-after: avoid !important;
            }
            
            @page {
                size: A4 portrait;
                margin: 10mm;
            }
            @page landscape-page {
                size: A4 landscape;
                margin: 10mm;
            }
            #print-page-tos {
                page: landscape-page;
                width: 100% !important;
                max-width: 100% !important;
                min-height: auto !important;
            }

            table {
                width: 100% !important;
                border-collapse: collapse !important;
                font-size: 10pt !important;
                margin: 10px 0 !important;
                color: #000000 !important;
            }
            th {
                background-color: #f1f5f9 !important;
                color: #000000 !important;
                border: 1px solid #1e293b !important;
                font-weight: bold !important;
                text-transform: uppercase !important;
                font-size: 9.5pt !important;
                padding: 4px !important;
            }
            td {
                border: 1px solid #1e293b !important;
                color: #000000 !important;
                background-color: transparent !important;
                padding: 4px !important;
                font-size: 9.5pt !important;
            }
            .print-page,
            .print-page * {
                color: #000000 !important;
                background-color: transparent !important;
            }
            .text-indigo-400, .text-teal-400, .text-emerald-400, .text-emerald-700 {
                color: #000000 !important;
                font-weight: 700 !important;
            }
            circle {
                print-color-adjust: exact !important;
                -webkit-print-color-adjust: exact !important;
            }
            .omr-bubble {
                background-color: transparent !important;
                border: 2px solid #000000 !important;
                color: #000000 !important;
                font-weight: 850 !important;
            }
        }
    </style>
</head>
<body class="bg-slate-200 text-slate-900 font-sans min-h-screen pb-16">

    <!-- Standalone Offline Control Panel (hidden on print) -->
    <div class="no-print bg-slate-900 border-b border-slate-800 p-4 sticky top-0 z-50 shadow-xl">
        <div class="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div class="flex items-center gap-3">
                <div class="bg-indigo-600 text-white p-2.5 rounded-xl shadow-md">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                </div>
                <div>
                    <h1 class="text-sm font-extrabold text-white">Saved Report Document</h1>
                    <p class="text-[10px] text-slate-400 font-black tracking-wider uppercase font-mono">Offline Backup • Generated on: ${reportDate}</p>
                </div>
            </div>
            
            <div class="flex items-center gap-3">
                <div class="text-[10px] text-slate-400 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg hidden md:block font-semibold">
                     💡 Direct print independent of sandbox. Press <b>Ctrl + P / Cmd + P</b> to save as PDF!
                </div>
                <button onclick="window.print()" class="px-5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-lg transition-all shadow-lg hover:shadow-indigo-600/25 flex items-center gap-2">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-3a2 2 0 00-2-2H9a2 2 0 00-2 2v3a2 2 0 002 2zm0 0v-4h4v4M9 7h6"></path></svg>
                    Print Report To Paper / PDF
                </button>
            </div>
        </div>
    </div>

    <!-- Main Workspace Content -->
    <div class="p-6 md:p-8 school-print-tab-root theme-light-mode">
        <div id="school-print-workspace" class="print-area space-y-12">
            ${workspaceContent}
        </div>
    </div>

</body>
</html>`;

    // Download file
    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    const cleanSchoolInput = schoolName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const cleanClassInput = gradeAndSection.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    link.download = `item_analysis_report_${cleanSchoolInput}_${cleanClassInput}.html`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = ["Item ID", "Competency/Topic", "Correct Response (Key)", "Difficulty Index (p)", "Difficulty Classification", "Discrimination Index (D)", "Discrimination Classification", "Point-Biserial", "Action Advisory"];
    
    const csvRows = metrics.map(item => [
      item.questionId,
      `"${(item.topic || '').replace(/"/g, '""')}"`,
      item.correctResponse.toUpperCase(),
      item.difficultyIndex.toFixed(3),
      item.difficultyLabel,
      item.discriminationIndex.toFixed(3),
      item.discriminationLabel,
      item.pointBiserial?.toFixed(3) || "0.000",
      `"${(item.recommendations || []).join("; ").replace(/"/g, '""')}"`
    ]);
    
    const csvContent = [headers.join(","), ...csvRows.map(row => row.join(","))].join("\r\n");
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    
    const cleanSchoolInput = schoolName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const cleanClassInput = gradeAndSection.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    link.download = `item_analysis_data_${cleanSchoolInput}_${cleanClassInput}.csv`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Helper to render dual-logo elegant DepEd standard letterhead headers (A4 compatible)
  const renderDepedHeader = (moduleTitle: string) => {
    return (
      <div className="border-b-2 border-slate-800/40 pb-5 flex flex-col md:flex-row items-center justify-between gap-4 select-none print:flex-row print:items-center print:justify-between">
        {/* Uppermost corner: School Logo space */}
        <div className="w-[1in] h-[1in] shrink-0 border-2 border-dashed border-slate-700/80 print:border-solid rounded bg-slate-500/5 print:bg-transparent flex items-center justify-center p-1 font-mono relative ">
          {schoolLogo ? (
            <img
              src={schoolLogo}
              alt="School Logo"
              className="object-contain w-full h-full bg-white rounded-sm"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="text-center flex flex-col items-center justify-center text-[8.5px] text-indigo-400 font-bold leading-tight print:text-black">
              <span>SCHOOL</span>
              <span>LOGO</span>
              <span className="text-[6.5px] text-slate-500 print:text-slate-700 mt-0.5 font-bold">SPACE</span>
            </div>
          )}
        </div>

        {/* Center Title info block */}
        <div className="flex-1 text-center space-y-0.5 min-w-0">
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 print:text-slate-600 font-mono block">Republic of the Philippines</span>
          <span className="text-[11px] uppercase font-bold tracking-widest text-slate-400 print:text-slate-600 font-mono block">Department of Education</span>
          <h1 className="text-lg lg:text-xl font-black text-white print:text-black truncate px-2">{schoolName || 'Republic Central School'}</h1>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-xs text-slate-400 print:text-slate-600 font-semibold font-mono">
            <span>School ID: {schoolId || '______'}</span>
            {test?.schoolYear && (
              <>
                <span>•</span>
                <span>S.Y. {test.schoolYear}</span>
              </>
            )}
            {test?.gradingPeriod && (
              <>
                <span>•</span>
                <span>{test.gradingPeriod}</span>
              </>
            )}
            <span>•</span>
            <span className="truncate max-w-[250px]">{schoolAddress}</span>
          </div>
          <div className="pt-2">
            <div className="text-[10px] font-mono font-bold text-indigo-400 print:text-black bg-indigo-950/40 print:bg-slate-100 py-1 px-3 rounded-lg border border-indigo-900/30 print:border-slate-300 w-max mx-auto uppercase">
              {moduleTitle}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 text-left max-w-2xl mx-auto pt-3 text-xs font-bold border-t border-slate-800/30 mt-2 text-slate-300 print:text-black">
            <div>Class Name: <span className="text-white print:text-black font-black">{gradeAndSection}</span></div>
            <div className="text-right">Execution Name/Term: <span className="text-white print:text-black font-black">{summativeOrTermNo}</span></div>
          </div>
        </div>

        {/* Balanced spacer to center title block perfectly */}
        <div className="hidden md:block w-[1in] h-[1in] shrink-0 pointer-events-none select-none opacity-0" aria-hidden="true" />
      </div>
    );
  };

  return (
    <div className={`school-print-tab-root space-y-8 ${printTheme === 'printing' ? 'theme-light-mode' : ''}`}>
      {/* Toast Notification for Explicit Save */}
      {showToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-500 text-slate-950 font-black px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2 border border-emerald-400/20 animate-bounce">
          <Check size={18} className="stroke-[3]" />
          <span className="text-sm font-sans">Header & Footer Configuration Saved!</span>
        </div>
      )}

      {/* 1. CUSTOM PRINT CONFIGURATION BAR - Hidden in Native Print */}
      <div id="print-controls" className="no-print bg-[#0a0a0c] border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
          <div className="flex items-center gap-4">
            <div className="bg-slate-700 text-slate-200 p-4 rounded-xl shadow-lg">
              <Printer size={28} />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-black text-white leading-tight">Reports Print & Export Center</h2>
                {saveStatus === 'saving' ? (
                  <span className="text-[11px] font-mono px-3 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700 animate-pulse">
                    ● Saving...
                  </span>
                ) : (
                  <span className="text-[11px] font-mono px-3 py-1 rounded bg-slate-800 text-slate-400 border border-slate-700">
                    ✓ Saved to Browser
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-400 mt-1.5 font-medium">
                Setup custom headers/footers to produce professional, clean paper or PDF copies
              </p>
            </div>
          </div>
          
          <div className="space-y-4">
            {/* Action Groups */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={14} />
                Reset
              </button>
              <button
                type="button"
                onClick={handleSaveNow}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Check size={14} />
                Save
              </button>
              <div className="h-6 w-px bg-slate-800 mx-1"></div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 font-bold rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Download size={14} />
                Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportHtml}
                disabled={!printTable && !printDifficultyOverview && !printMps && !printMostLeastMastered && !printTos && !printAnswerKey && !printAnswerSheets}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs text-slate-300 font-bold rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown size={14} />
                Print to File (.html)
              </button>
            </div>
            
            {/* Primary Print Actions */}
            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setPrintTable(false);
                  setPrintDifficultyOverview(false);
                  setPrintMps(false);
                  setPrintMostLeastMastered(false);
                  setPrintQuestionnaire(false);
                  setPrintAnswerSheets(true);
                  setQueuedPrint(true);
                }}
                className="px-5 py-2.5 bg-slate-700 hover:bg-slate-600 text-white text-sm font-bold rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <User size={16} />
                Mail Merge Answer Sheets
              </button>
              <button
                type="button"
                onClick={() => handlePrint('portrait')}
                disabled={!printTable && !printDifficultyOverview && !printMps && !printMostLeastMastered && !printAnswerKey && !printAnswerSheets && !printQuestionnaire}
                className="px-5 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer size={16} />
                Print Portrait Reports
              </button>
              <button
                type="button"
                onClick={() => handlePrint('tos')}
                disabled={!printTos}
                className="px-5 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-bold rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
              >
                <Printer size={16} />
                Print TOS (Landscape)
              </button>
            </div>
          </div>

        </div>

        {/* Scale Optimization Guidelines Banner */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex gap-5 items-start">
          <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 shrink-0">
            <Info size={20} />
          </div>
          <div className="space-y-3 flex-1">
            <p className="font-bold text-white text-sm">
              Smart Mixed-Orientation Printing Guidelines
            </p>
            <p className="text-slate-300 text-xs leading-relaxed">
              To prevent browsers from incorrectly scaling, cropping, or sizing your document pages, we automatically isolate print orientation flow runs:
            </p>
            <div className="grid md:grid-cols-2 gap-4 text-xs font-medium text-slate-200">
              <div className="flex gap-2">
                <span className="text-slate-500 font-bold">●</span>
                <span><strong>TOS</strong> is formatted and optimized exclusively for <strong>Landscape</strong> orientation.</span>
              </div>
              <div className="flex gap-2">
                <span className="text-slate-500 font-bold">●</span>
                <span><strong>Key, Reports, & Qs</strong> are optimized for <strong>Portrait</strong> orientation.</span>
              </div>
              <div className="col-span-full text-slate-500 italic">
                Print each orientation separately to guarantee a perfect 100% paper scale.
              </div>
            </div>
          </div>
        </div>

        {/* Sandbox Print Notification Banner */}
        {(isInIframe || printError) && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row gap-5 items-start">
            <div className="p-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-400 shrink-0">
              <Info size={20} />
            </div>
            <div className="space-y-3 flex-1">
              <p className="font-bold text-white text-sm">
                Smooth PDF Saving & Printing Guide
              </p>
              <p className="text-slate-300 text-xs leading-relaxed">
                Because this application runs in an interactive sandboxed preview window, direct browser print triggers may be blocked. For a perfect 100% pixel-perfect print or **Save as PDF**, please export your report using the offline export option.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 pt-1">
                <div className="flex items-center gap-3 bg-slate-800 px-4 py-2.5 rounded-lg border border-slate-700">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-700 text-slate-200 font-bold text-xs">✓</span>
                  <span className="text-xs text-slate-200 font-semibold">Click "Export Offline HTML" below to save perfectly-scaled PDF documents.</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Configurations Fields Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          
          {/* Column A: School Information (Header) */}
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 border-b border-indigo-950 pb-2 mb-1">
              <Building2 size={16} className="text-indigo-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Header: School Info</h3>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">School Name</label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                  placeholder="e.g. Science High School"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">School ID</label>
                  <input
                    type="text"
                    value={schoolId}
                    onChange={(e) => setSchoolId(e.target.value)}
                    className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                    placeholder="e.g. 104921"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">Section/Class</label>
                  <input
                    type="text"
                    value={gradeAndSection}
                    onChange={(e) => setGradeAndSection(e.target.value)}
                    className="w-full text-sm font-bold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                    placeholder="Class Roster"
                  />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">School Address</label>
                <input
                  type="text"
                  value={schoolAddress}
                  onChange={(e) => setSchoolAddress(e.target.value)}
                  className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                  placeholder="Address, Region"
                />
              </div>
              
              {/* School Logo upload field - 1 inch by 1 inch constraint */}
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wide block">
                  School Logo (Uppermost Corner)
                </label>
                <div 
                  className={`border-2 border-dashed rounded-xl p-3 flex flex-col items-center justify-center mt-1 transition-all ${
                    schoolLogo ? 'border-indigo-500/50 bg-indigo-950/20' : 'border-slate-800 bg-slate-950/65 hover:bg-slate-950 hover:border-slate-700'
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                  }}
                  onDrop={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const files = e.dataTransfer.files;
                    if (files && files[0]) {
                      const file = files[0];
                      if (file.type.startsWith('image/')) {
                        try {
                          const compressed = await compressImage(file, 300, 300, 0.85);
                          setSchoolLogo(compressed);
                        } catch (err) {
                          console.error("Failed to compress dropped logo:", err);
                        }
                      }
                    }
                  }}
                >
                  {schoolLogo ? (
                    <div className="flex flex-col items-center space-y-2">
                      <img 
                        src={schoolLogo} 
                        alt="Logo Preview" 
                        style={{ width: '1in', height: '1in' }} 
                        className="object-contain border border-slate-800 p-1 bg-white rounded-md"
                        referrerPolicy="no-referrer"
                      />
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-emerald-400 font-mono font-bold">1" × 1" Loaded</span>
                        <button
                          type="button"
                          onClick={() => setSchoolLogo(null)}
                          className="text-[10px] font-bold text-rose-450 text-rose-400 hover:text-rose-300 underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <label className="cursor-pointer w-full text-center py-2">
                      <div className="text-slate-350 text-slate-400 text-xs font-semibold">
                        Drag school logo here, or <span className="text-indigo-400 font-bold underline">browse</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        JPG or PNG • Automatic 1" × 1" layout
                      </div>
                      <input
                        type="file"
                        accept="image/png, image/jpeg, image/jpg"
                        className="hidden"
                        onChange={async (e) => {
                          const files = e.target.files;
                          if (files && files[0]) {
                            try {
                              const compressed = await compressImage(files[0], 300, 300, 0.85);
                              setSchoolLogo(compressed);
                            } catch (err) {
                              console.error("Failed to compress browsed logo:", err);
                            }
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Column B: Exam & Term Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 border-b border-teal-950 pb-2 mb-1">
              <BookMarked size={16} className="text-teal-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Header: Exam Info</h3>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">Summative No. / Exam Term</label>
                <input
                  type="text"
                  value={summativeOrTermNo}
                  onChange={(e) => setSummativeOrTermNo(e.target.value)}
                  className="w-full text-sm font-bold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                  placeholder="e.g. Term Assessment 1"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">Report Date / Print Date</label>
                <div className="relative">
                  <Calendar size={14} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white pr-10"
                    placeholder="e.g. May 21, 2026"
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-slate-800/80 mt-1 mb-2">
                <span className="text-[10px] uppercase font-mono font-black tracking-widest text-slate-400 block mb-2">Workspace Theme (Preview)</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrintTheme('viewing')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      printTheme === 'viewing'
                        ? 'bg-indigo-955 bg-indigo-950 text-indigo-400 border-indigo-500/50 shadow-inner'
                        : 'bg-slate-950 text-slate-405 text-slate-400 border-slate-800 hover:text-slate-300'
                    }`}
                  >
                    <Moon size={13} />
                    View Theme (Dark)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintTheme('printing')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5 cursor-pointer ${
                      printTheme === 'printing'
                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/10'
                        : 'bg-slate-950 text-slate-405 text-slate-400 border-slate-800 hover:text-slate-300'
                    }`}
                  >
                    <Sun size={13} />
                    Print Theme (Light)
                  </button>
                </div>
                <p className="text-[9px] text-slate-500 mt-1.5 font-semibold leading-normal">
                  {printTheme === 'viewing' 
                    ? '👁️ Eye-Care Dark theme matches app style.' 
                    : '📄 Crisp Light Mode matches printed A4 paper.'
                  }
                </p>
              </div>

              <div className="pt-2">
                <span className="text-[10px] uppercase font-mono font-black tracking-widest text-slate-400 block mb-2">Print Layout Presets & Sections</span>
                
                {/* Preset Fast Actions */}
                <div className="flex flex-wrap gap-1.5 mb-3.5 pb-2.5 border-b border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintTable(true);
                      setPrintDifficultyOverview(true);
                      setPrintMps(true);
                      setPrintMostLeastMastered(true);
                      setPrintTos(false);
                      setPrintAnswerKey(false);
                      setPrintAnswerSheets(false);
                      setPrintQuestionnaire(false);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                      printTable && printDifficultyOverview && printMps && printMostLeastMastered && !printTos && !printAnswerKey && !printAnswerSheets && !printQuestionnaire
                        ? 'bg-indigo-600 text-white shadow-md'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-300'
                    }`}
                  >
                    Reports Only
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintTable(false);
                      setPrintDifficultyOverview(false);
                      setPrintMps(false);
                      setPrintMostLeastMastered(false);
                      setPrintTos(true);
                      setPrintAnswerKey(true);
                      setPrintAnswerSheets(true);
                      setPrintQuestionnaire(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                      !printTable && !printDifficultyOverview && !printMps && !printMostLeastMastered && printTos && printAnswerKey && printAnswerSheets && printQuestionnaire
                        ? 'bg-emerald-600 text-white shadow-md'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-300'
                    }`}
                  >
                    Documents Only
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrintTable(true);
                      setPrintDifficultyOverview(true);
                      setPrintMps(true);
                      setPrintMostLeastMastered(true);
                      setPrintTos(true);
                      setPrintAnswerKey(true);
                      setPrintAnswerSheets(true);
                      setPrintQuestionnaire(true);
                    }}
                    className={`px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                      printTable && printDifficultyOverview && printMps && printMostLeastMastered && printTos && printAnswerKey && printAnswerSheets && printQuestionnaire
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'bg-slate-950 text-slate-400 hover:text-slate-300'
                    }`}
                  >
                    Full Package
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <div className="w-full flex items-center gap-2 mt-1 mb-1">
                    <div className="h-px flex-1 bg-slate-800"></div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Analysis Reports</span>
                    <div className="h-px flex-1 bg-slate-800"></div>
                  </div>
                  <button
                    onClick={() => setPrintTable(!printTable)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printTable 
                        ? 'bg-indigo-950/40 text-indigo-400 border-indigo-900/60' 
                        : 'bg-slate-950 text-slate-500 border-slate-800'
                    }`}
                  >
                    {printTable && <Check size={12} />} Item Analyses Table
                  </button>
                  <button
                    onClick={() => setPrintDifficultyOverview(!printDifficultyOverview)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printDifficultyOverview 
                        ? 'bg-indigo-950/40 text-indigo-400 border-indigo-900/60' 
                        : 'bg-slate-950 text-slate-500 border-slate-800'
                    }`}
                  >
                    {printDifficultyOverview && <Check size={12} />} Difficulty Index Overview
                  </button>
                  <button
                    onClick={() => setPrintMps(!printMps)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printMps 
                        ? 'bg-indigo-950/40 text-indigo-400 border-indigo-900/60' 
                        : 'bg-slate-950 text-slate-500 border-slate-800'
                    }`}
                  >
                    {printMps && <Check size={12} />} Classroom MPS Card
                  </button>
                  <button
                    onClick={() => setPrintMostLeastMastered(!printMostLeastMastered)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printMostLeastMastered 
                        ? 'bg-indigo-950/40 text-indigo-400 border-indigo-900/60' 
                        : 'bg-slate-950 text-slate-500 border-slate-800'
                    }`}
                  >
                    {printMostLeastMastered && <Check size={12} />} Most/Least Mastered
                  </button>

                  <div className="w-full flex items-center gap-2 mt-2 mb-1">
                    <div className="h-px flex-1 bg-slate-800"></div>
                    <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400">Test Documents</span>
                    <div className="h-px flex-1 bg-slate-800"></div>
                  </div>
                  <button
                    onClick={() => setPrintTos(!printTos)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printTos 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 border-emerald-500/50' 
                        : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {printTos && <Check size={12} />} Table of Specification
                  </button>
                  <button
                    onClick={() => setPrintAnswerKey(!printAnswerKey)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printAnswerKey 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 border-emerald-500/50' 
                        : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {printAnswerKey && <Check size={12} />} Key to Correction
                  </button>
                  <button
                    onClick={() => setPrintQuestionnaire(!printQuestionnaire)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printQuestionnaire 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 border-emerald-500/50' 
                        : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {printQuestionnaire && <Check size={12} />} Test Questionnaire
                  </button>
                  <button
                    onClick={() => setPrintAnswerSheets(!printAnswerSheets)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg border flex items-center gap-1 cursor-pointer transition-all ${
                      printAnswerSheets 
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 border-emerald-500/50' 
                        : 'bg-slate-950 text-slate-500 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {printAnswerSheets && <Check size={12} />} Blank Answer Sheets
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Column C: Footer & Signatories Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-1.5 border-b border-amber-950 pb-2 mb-1">
              <User size={16} className="text-amber-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Footer Signatories</h3>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">Teacher / Preparer Name</label>
                <input
                  type="text"
                  value={teachersName}
                  onChange={(e) => setTeachersName(e.target.value)}
                  className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                  placeholder="Full Teacher Name"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wi">School Head / Principal Name</label>
                <input
                  type="text"
                  value={schoolHead}
                  onChange={(e) => setSchoolHead(e.target.value)}
                  className="w-full text-sm font-semibold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white"
                  placeholder="Principal or Evaluator name"
                />
              </div>
              <div className="text-[11px] text-slate-400 leading-relaxed font-semibold bg-slate-950 border border-slate-800 rounded-xl p-3 flex gap-2">
                <Sparkles size={16} className="text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                <span>
                  Tip: Form edits automatically sync. Unselected pages are cleanly omitted during print layout breaks.
                </span>
              </div>
            </div>
          </div>

        </div>

        {/* Print Page Range & Mode Selection */}
        <div className="border-t border-slate-800/80 pt-5 mt-5 space-y-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                <Printer size={15} className="text-indigo-400" />
                Print Range Settings
              </h4>
              <p className="text-[11px] text-slate-400 font-semibold">
                Control exactly which pages are printed when you click "Print Selected Reports" or trigger a browser print.
              </p>
            </div>
            
            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-1 flex">
                <button
                  type="button"
                  onClick={() => setPrintRangeMode('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    printRangeMode === 'all'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  All Enabled Pages ({renderedPages.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRangeMode('current')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    printRangeMode === 'current'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Current Page Only
                </button>
                <button
                  type="button"
                  onClick={() => setPrintRangeMode('custom')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    printRangeMode === 'custom'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-300'
                  }`}
                >
                  Custom Range
                </button>
              </div>
            </div>
          </div>

          {printRangeMode === 'current' && activePage && (
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between text-xs text-slate-300">
              <span className="font-semibold flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Target Active Page: <strong className="text-white">Page {renderedPages.find(p => p.id === activePage)?.pageNum || '?'}: {renderedPages.find(p => p.id === activePage)?.name.replace('Quality Diagnostics (Difficulty Index)', 'Quality Diagnostics').replace('Most/Least Mastered Diagnosis', 'Mastery Diagnosis') || activePage}</strong>
              </span>
              <span className="text-[10px] font-mono text-slate-500">
                Only this page will print. Others will be hidden automatically.
              </span>
            </div>
          )}

          {printRangeMode === 'custom' && (
            <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Enter Page Numbers / Ranges</label>
                  <input
                    type="text"
                    value={customPageRange}
                    onChange={(e) => setCustomPageRange(e.target.value)}
                    className="w-full text-sm font-bold bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 mt-1 outline-hidden text-white placeholder-slate-600 focus:border-indigo-500 transition-colors"
                    placeholder="e.g. 1, 3, 5-8"
                  />
                </div>
                <div className="sm:w-64 text-xs text-slate-400 leading-normal font-semibold">
                  Specify pages based on sequential page numbers (from 1 to {renderedPages.length}). Use commas for multiple pages and hyphens for ranges.
                </div>
              </div>

              {customPageRange.trim() && (
                <div className="text-xs text-slate-300 flex flex-wrap gap-2 pt-2 border-t border-slate-900/60 font-mono items-center">
                  <span className="font-sans font-bold text-slate-400 uppercase text-[10px] tracking-wider">Pages to print:</span>
                  {(() => {
                    const parsed = parsePageRange(customPageRange, renderedPages.length);
                    if (parsed.size === 0) return <span className="text-rose-400 font-sans font-bold">Invalid page range sequence!</span>;
                    return Array.from(parsed).sort((a, b) => a - b).map(num => {
                      const pageObj = renderedPages.find(p => p.pageNum === num);
                      return (
                        <span key={num} className="bg-indigo-950/60 border border-indigo-900/50 text-indigo-300 px-2.5 py-0.5 rounded text-[10px] font-black" title={pageObj?.name}>
                          P.{num} ({pageObj?.name.replace('Quality Diagnostics (Difficulty Index)', 'Quality Diagnostics').replace('Most/Least Mastered Diagnosis', 'Mastery Diagnosis').replace('Answer Sheet: ', 'AS: ').substring(0, 20)})
                        </span>
                      );
                    });
                  })()}
                </div>
              )}
            </div>
          )}
        </div>

      </div>

      {/* 1.5 TEST MATERIALS PRINTING CARD */}
      <div id="materials-controls" className="no-print bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-emerald-600 to-emerald-500 text-white p-3 rounded-xl shadow-lg">
              <FileText size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-white leading-tight">Test Materials Generation</h2>
              <p className="text-xs text-slate-400 mt-1 font-semibold">
                Generate and print test questionnaires and OMR-ready blank answer sheets for your students.
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Answer Sheets Generation Card */}
          <div className="p-5 border border-slate-800 rounded-xl bg-slate-950/50 space-y-4 relative  group hover:border-slate-700 transition-all">
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl group-hover:bg-emerald-500/10 transition-colors"></div>
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Scan size={16} className="text-emerald-400" />
                Blank Answer Sheets
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Generates {classroom.students.length} clean, structured answer sheets for easy student response and marking.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  const newVal = !printAnswerSheets;
                  setPrintAnswerSheets(newVal);
                  if (newVal) {
                    setTimeout(() => {
                      const el = document.getElementById('print-page-4');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 150);
                  }
                }}
                className={`py-2 px-3 text-xs font-bold rounded-lg border transition-all flex items-center justify-between ${
                  printAnswerSheets 
                    ? 'bg-emerald-950/40 text-emerald-400 border-emerald-900/60' 
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-300'
                }`}
              >
                <span>{printAnswerSheets ? 'Answer Sheets Displayed' : 'Preview Answer Sheets'}</span>
                {printAnswerSheets && <Check size={14} />}
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setPrintTable(false);
                  setPrintDifficultyOverview(false);
                  setPrintMps(false);
                  setPrintMostLeastMastered(false);
                  setPrintQuestionnaire(false);
                  setPrintAnswerSheets(true);
                  setQueuedPrint(true);
                }}
                className="w-full px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer size={14} />
                Print Answer Sheets Now
              </button>
            </div>
          </div>

          {/* Questionnaire Generation Card */}
          <div className="p-5 border border-slate-800 rounded-xl bg-slate-950/50 space-y-4 relative  group hover:border-slate-700 transition-all">
            <div className="absolute -right-4 -top-4 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl group-hover:bg-blue-500/10 transition-colors"></div>
            <div>
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <FileText size={16} className="text-blue-400" />
                Test Questionnaire
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">
                Generates a printable test questionnaire layout of the {test.questions.length}-item test for students.
              </p>
            </div>

            {/* Questionnaire Options */}
            <div className="border-t border-slate-800/80 pt-3 space-y-3">
              {/* Row 1: Copies & Questions per Page */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 block uppercase">No. of Copies</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={questionnaireCopies}
                      onChange={(e) => setQuestionnaireCopies(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full text-xs font-bold bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 outline-none text-white focus:border-indigo-500 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setQuestionnaireCopies(classroom.students.length || 1)}
                      className="bg-slate-900 hover:bg-slate-800 text-[10px] font-black text-slate-300 border border-slate-800 rounded-lg px-2 shrink-0 transition-colors cursor-pointer"
                      title={`Set to number of student examinees (${classroom.students.length})`}
                    >
                      Class ({classroom.students.length})
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 block uppercase">Q's Per Page</label>
                  <select
                    value={questionnaireQuestionsPerPage}
                    onChange={(e) => setQuestionnaireQuestionsPerPage(parseInt(e.target.value) || 8)}
                    className="w-full text-xs font-bold bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 outline-none text-white focus:border-indigo-500 cursor-pointer"
                  >
                    {[4, 5, 6, 7, 8, 9, 10, 12, 15, 18, 20, 25, 30].map(num => (
                      <option key={num} value={num} className="bg-slate-950 text-white font-bold">{num} Questions</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Row 2: Page filter and Back-to-Back */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 block uppercase">Page Selection</label>
                  <div className="bg-slate-950 border border-slate-800 rounded-lg p-0.5 flex">
                    <button
                      type="button"
                      onClick={() => setQuestionnaireFilterMode('all')}
                      className={`flex-1 text-center py-1 rounded text-[10px] font-black transition-all cursor-pointer ${
                        questionnaireFilterMode === 'all'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-300'
                      }`}
                    >
                      All Pages
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionnaireFilterMode('odd')}
                      className={`flex-1 text-center py-1 rounded text-[10px] font-black transition-all cursor-pointer ${
                        questionnaireFilterMode === 'odd'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-300'
                      }`}
                      title="Only prints Odd pages (e.g., Page 1, Page 3) for manual duplexing"
                    >
                      Odd Only
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuestionnaireFilterMode('even')}
                      className={`flex-1 text-center py-1 rounded text-[10px] font-black transition-all cursor-pointer ${
                        questionnaireFilterMode === 'even'
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-slate-300'
                      }`}
                      title="Only prints Even pages (e.g., Page 2, Page 4) for manual duplexing"
                    >
                      Even Only
                    </button>
                  </div>
                </div>

                <div className="pt-4 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Back-to-Back Duplex</span>
                  <button
                    type="button"
                    onClick={() => setQuestionnaireBackToBack(!questionnaireBackToBack)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                      questionnaireBackToBack ? 'bg-indigo-600' : 'bg-slate-800'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                        questionnaireBackToBack ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Status Hint */}
              <div className="bg-slate-950/40 border border-slate-800/60 rounded-xl p-2.5 text-[10px] text-slate-400 leading-normal font-sans">
                <span className="font-bold text-slate-300 flex items-center gap-1">
                  <Info size={11} className="text-blue-400 shrink-0" />
                  Estimated Print Volume:
                </span>
                <span className="font-semibold block mt-0.5">
                  Single Copy: <strong className="text-white">{Math.ceil(test.questions.length / questionnaireQuestionsPerPage)} Pages</strong>.
                  Total Print Sheets: <strong className="text-emerald-400">
                    {(() => {
                      const singlePages = Math.ceil(test.questions.length / questionnaireQuestionsPerPage);
                      let printedPagesPerCopy = singlePages;
                      
                      if (questionnaireFilterMode === 'odd') {
                        printedPagesPerCopy = Math.ceil(singlePages / 2);
                      } else if (questionnaireFilterMode === 'even') {
                        printedPagesPerCopy = Math.floor(singlePages / 2);
                      } else if (questionnaireBackToBack) {
                        const paperSheetsPerCopy = Math.ceil(singlePages / 2);
                        return `${paperSheetsPerCopy * questionnaireCopies} sheets (using duplex printing)`;
                      }

                      return `${printedPagesPerCopy * questionnaireCopies} pages total`;
                    })()}
                  </strong>.
                  {questionnaireBackToBack && Math.ceil(test.questions.length / questionnaireQuestionsPerPage) % 2 !== 0 && questionnaireFilterMode === 'all' && (
                    <span className="text-indigo-400 block mt-0.5">
                      💡 1 blank backup page will be automatically appended per copy to ensure copies don't overlap when printed double-sided!
                    </span>
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  const newVal = !printQuestionnaire;
                  setPrintQuestionnaire(newVal);
                  if (newVal) {
                    setTimeout(() => {
                      const el = document.getElementById('print-page-questionnaire-copy-0-page-0');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 150);
                  }
                }}
                className={`py-2 px-3 text-xs font-bold rounded-lg border transition-all flex items-center justify-between ${
                  printQuestionnaire 
                    ? 'bg-blue-950/40 text-blue-400 border-blue-900/60' 
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-300'
                }`}
              >
                <span>{printQuestionnaire ? 'Questionnaire Displayed' : 'Preview Questionnaire'}</span>
                {printQuestionnaire && <Check size={14} />}
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setPrintTable(false);
                  setPrintDifficultyOverview(false);
                  setPrintMps(false);
                  setPrintMostLeastMastered(false);
                  setPrintAnswerSheets(false);
                  setPrintQuestionnaire(true);
                  setQueuedPrint(true);
                }}
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg shadow-lg shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer size={14} />
                Print Questionnaire Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. PRINT DESIGN PREVIEW AREA */}
      {/* Page Navigator & Print Range Controls - visible on screen, hidden when printing */}
      <div className="sticky top-4 z-40 no-print flex flex-row flex-wrap justify-center items-center gap-3 w-full px-2 mb-4">
        {/* Capsule 1: Page Navigator */}
        <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-full px-4 py-2 shadow-2xl flex items-center justify-between gap-3 flex-wrap w-fit max-w-full text-xs text-slate-300 transition-all">
          <div className="flex items-center gap-1.5 shrink-0" title="Print View Navigator">
            <Eye size={13} className="text-indigo-400 animate-pulse" />
            <span className="font-mono text-[9px] font-black uppercase tracking-wider text-indigo-400">Nav</span>
          </div>
          
          <div className="flex items-center gap-1">
            {/* Page 1 */}
            <button
              onClick={() => {
                if (!printTable) {
                  setPrintTable(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-1');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-1');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-1'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printTable
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Page 1: Item Analysis Table"
            >
              1
            </button>

            {/* Page 2 */}
            <button
              onClick={() => {
                if (!printDifficultyOverview) {
                  setPrintDifficultyOverview(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-2');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-2');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-2'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printDifficultyOverview
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Page 2: Quality Diagnostics (Difficulty Index)"
            >
              2
            </button>

            {/* Page 3 */}
            <button
              onClick={() => {
                if (!printMps) {
                  setPrintMps(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-3');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-3');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-3'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printMps
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Page 3: MPS Performance Card"
            >
              3
            </button>

            {/* Page 4 */}
            <button
              onClick={() => {
                if (!printMostLeastMastered) {
                  setPrintMostLeastMastered(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-4');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-4');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-4'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printMostLeastMastered
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Page 4: Most/Least Mastered Diagnosis"
            >
              4
            </button>

            {/* Table of Specification page button */}
            <button
              onClick={() => {
                if (!printTos) {
                  setPrintTos(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-tos');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-tos');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-tos'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printTos
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Table of Specification"
            >
              TS
            </button>

            {/* Key to Correction page button */}
            <button
              onClick={() => {
                if (!printAnswerKey) {
                  setPrintAnswerKey(true);
                  setTimeout(() => {
                    const el = document.getElementById('print-page-key');
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 150);
                } else {
                  const el = document.getElementById('print-page-key');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              }}
              className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                activePage === 'print-page-key'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-600/15'
                  : printAnswerKey
                    ? 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                    : 'bg-slate-950/30 border-slate-900 border-dashed text-slate-500 hover:text-slate-400 opacity-60'
              }`}
              title="Key to Correction"
            >
              KC
            </button>

            {/* Blank Answer Sheets page button */}
            {printAnswerSheets && (
              <button
                onClick={() => {
                  const el = document.getElementById('print-page-as-0');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                  activePage && activePage.startsWith('print-page-as-')
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-600/15'
                    : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                }`}
                title={`Answer Sheets for ${classroom.students.length} Students`}
              >
                AS
              </button>
            )}

            {/* Test Questionnaire page button */}
            {printQuestionnaire && (
              <button
                onClick={() => {
                  const el = document.getElementById('print-page-questionnaire-copy-0-page-0');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className={`w-7 h-7 rounded-full font-black border transition-all flex items-center justify-center cursor-pointer text-[10px] ${
                  activePage && activePage.startsWith('print-page-questionnaire-')
                    ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-600/15'
                    : 'bg-slate-950/90 border-slate-800 hover:border-slate-700 text-slate-300'
                }`}
                title="Test Questionnaire"
              >
                Q
              </button>
            )}
          </div>

          {/* Go to Page Selector */}
          <div className="flex items-center gap-1.5 ml-1 border-l border-slate-800/80 pl-2">
            <select
              value={activePage || ''}
              onChange={(e) => {
                const pageId = e.target.value;
                if (pageId) {
                  setActivePage(pageId);
                  
                  // Make sure the section is actually enabled!
                  if (pageId === 'print-page-1') setPrintTable(true);
                  else if (pageId === 'print-page-2') setPrintDifficultyOverview(true);
                  else if (pageId === 'print-page-3') setPrintMps(true);
                  else if (pageId === 'print-page-4') setPrintMostLeastMastered(true);
                  else if (pageId === 'print-page-tos') setPrintTos(true);
                  else if (pageId === 'print-page-key') setPrintAnswerKey(true);
                  else if (pageId.startsWith('print-page-as-')) setPrintAnswerSheets(true);
                  else if (pageId.startsWith('print-page-questionnaire-')) setPrintQuestionnaire(true);

                  setTimeout(() => {
                    const el = document.getElementById(pageId);
                    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 100);
                }
              }}
              className="bg-slate-950 border border-slate-800 text-[10px] font-bold text-white rounded-lg px-2 py-1 w-24 cursor-pointer outline-none focus:border-indigo-500 font-mono transition-colors"
              title="Quick Jump to Page (Go to Page)"
            >
              <option value="" disabled>Go to Page...</option>
              {renderedPages.map((page) => (
                <option key={page.id} value={page.id}>
                  P.{page.pageNum}: {page.name.replace('Quality Diagnostics (Difficulty Index)', 'Quality Diagnostics').replace('Most/Least Mastered Diagnosis', 'Mastery Diagnosis').replace('Answer Sheet: ', 'AS: ')}
                </option>
              ))}
            </select>
          </div>

          {/* Quick print total pages active badge */}
          <div className="flex items-center gap-1 text-[9px] font-mono font-black bg-slate-950 border border-slate-800 rounded-full px-2.5 py-1 text-indigo-300 shrink-0" title="Total Active Pages to Print">
            <span>P:</span>
            <span className="text-white">
              { [printTable, printDifficultyOverview, printMps, printMostLeastMastered].filter(Boolean).length + (printAnswerSheets ? classroom.students.length : 0) + (printQuestionnaire ? 1 : 0) }
            </span>
          </div>
        </div>

        {/* Capsule 2: Print Range Mode selection */}
        <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-full px-4 py-1.5 shadow-2xl flex items-center gap-2.5 flex-wrap w-fit max-w-full text-xs text-slate-300 transition-all">
          <div className="flex items-center gap-1.5 shrink-0" title="Print Range Settings">
            <Printer size={13} className="text-indigo-400" />
            <span className="font-mono text-[9px] font-black uppercase tracking-wider text-indigo-400">Mode</span>
          </div>

          <div className="bg-slate-950 border border-slate-800/80 rounded-full p-0.5 flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setPrintRangeMode('all')}
              className={`px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                printRangeMode === 'all'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
              title="Print All Enabled Pages"
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setPrintRangeMode('current')}
              className={`px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                printRangeMode === 'current'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
              title="Print Current Page Only"
            >
              Current
            </button>
            <button
              type="button"
              onClick={() => setPrintRangeMode('custom')}
              className={`px-2.5 py-1 rounded-full text-[10px] font-black transition-all cursor-pointer ${
                printRangeMode === 'custom'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
              title="Print Custom Page Range"
            >
              Custom
            </button>
          </div>

          {printRangeMode === 'custom' && (
            <div className="flex items-center gap-1 ml-1 border-l border-slate-800/80 pl-2 shrink-0">
              <input
                type="text"
                value={customPageRange}
                onChange={(e) => setCustomPageRange(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-[10px] font-bold text-white rounded-lg px-2 py-1 w-16 sm:w-24 outline-none placeholder-slate-600 focus:border-indigo-500 font-mono transition-colors"
                placeholder="e.g. 1,3,5"
                title="Enter pages/ranges (e.g., 1, 3-5)"
              />
            </div>
          )}

          {printRangeMode === 'current' && activePage && (
            <div className="flex items-center gap-1 text-[9px] font-mono font-black bg-slate-950 border border-slate-800 rounded-full px-2 py-1 text-emerald-400 shrink-0" title="Target Active Page to Print">
              <span>P.{renderedPages.find(p => p.id === activePage)?.pageNum || '?'}</span>
            </div>
          )}
        </div>
      </div>

      {/* This has a styles rule specifically to format it cleanly for window.print() */}
      <div id="school-print-workspace" className="print-area space-y-12">
        
        {/* Style block dedicated to window printing and on-screen light mode presentation inside Print Reports tab */}
        <style dangerouslySetInnerHTML={{ __html: printHideCss }} />
        <style dangerouslySetInnerHTML={{ __html: `
          @media screen {
            /* 1. ROOT CONTAINER & CONTROL CONTROLS LIGHT MODE */
            .school-print-tab-root {
              --bg-tab-primary: #ffffff;
              --bg-tab-secondary: #f8fafc;
              --bg-tab-card: #ffffff;
              --border-tab-light: #e2e8f0;
              --border-tab-strong: #cbd5e1;
              --text-tab-primary: #0f172a;
              --text-tab-secondary: #334155;
              --text-tab-muted: #64748b;
              --bg-tab-input: #ffffff;
            }

            /* Container & Background Overrides for Print Controls Bar on Screen */
            .school-print-tab-root #print-controls {
              background-color: #f8fafc !important;
              border-color: #e2e8f0 !important;
              color: #334155 !important;
              box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.05), 0 2px 4px -2px rgb(0 0 0 / 0.05) !important;
            }
            
            /* Text elements inside control panel */
            .school-print-tab-root #print-controls h2 {
              color: #0f172a !important;
            }
            .school-print-tab-root #print-controls h3 {
              color: #1e293b !important;
              border-bottom-color: #cbd5e1 !important;
            }
            .school-print-tab-root #print-controls p,
            .school-print-tab-root #print-controls span,
            .school-print-tab-root #print-controls label {
              color: #475569 !important;
            }
            
            /* Inputs: Turn into clean light mode text boxes and text input ranges */
            .school-print-tab-root #print-controls input,
            .school-print-tab-root #print-controls select,
            .school-print-tab-root #print-controls textarea {
              background-color: #ffffff !important;
              border-color: #cbd5e1 !important;
              color: #0f172a !important;
              box-shadow: inset 0 1px 2px 0 rgb(0 0 0 / 0.05) !important;
            }
            .school-print-tab-root #print-controls input:focus,
            .school-print-tab-root #print-controls select:focus {
              border-color: #4f46e5 !important;
              outline: 2px solid rgba(79, 70, 229, 0.1) !important;
            }
            
            /* Reset button & save indications overrides */
            .school-print-tab-root #print-controls button.bg-slate-800 {
              background-color: #f1f5f9 !important;
              border-color: #cbd5e1 !important;
              color: #334155 !important;
            }
            .school-print-tab-root #print-controls button.bg-slate-800:hover {
              background-color: #e2e8f0 !important;
            }
            .school-print-tab-root #print-controls span.bg-emerald-950\/80 {
              background-color: #d1fae5 !important;
              color: #065f46 !important;
              border-color: #a7f3d0 !important;
            }
            .school-print-tab-root #print-controls span.bg-amber-950\/80 {
              background-color: #fef3c7 !important;
              color: #92400e !important;
              border-color: #fde68a !important;
            }

            /* Toggle selection buttons inside control panel */
            .school-print-tab-root #print-controls button[class*="bg-slate-950"],
            .school-print-tab-root #print-controls button[class*="border-slate-800"] {
              background-color: #f1f5f9 !important;
              border-color: #cbd5e1 !important;
              color: #475569 !important;
            }
            .school-print-tab-root #print-controls button[class*="bg-indigo-950"] {
              background-color: #e0e7ff !important;
              color: #3730a3 !important;
              border-color: #99f6e4 !important;
            }

            /* Diagnostic alert/notice banners */
            .school-print-tab-root div[class*="bg-amber-955"],
            .school-print-tab-root div[class*="bg-amber-950"] {
              background-color: #fffbeb !important;
              border-color: #fde68a !important;
              color: #92400e !important;
            }
            .school-print-tab-root div[class*="bg-amber-950"] p.text-amber-100 {
              color: #78350f !important;
            }
            .school-print-tab-root div[class*="bg-amber-950"] p.text-amber-300 {
              color: #92400e !important;
            }
            .school-print-tab-root div[class*="bg-amber-955"] .bg-amber-950\/80 {
              background-color: #fef3c7 !important;
              border-color: #fde68a !important;
              color: #b45309 !important;
            }

            /* Dashed drag/drop logo preview block */
            .school-print-tab-root div[class*="border-dashed"] {
              border-color: #cbd5e1 !important;
              background-color: #f8fafc !important;
            }
            .school-print-tab-root div[class*="border-dashed"]:hover {
              background-color: #f1f5f9 !important;
              border-color: #94a3b8 !important;
            }
            .school-print-tab-root div[class*="bg-indigo-950\/20"] {
              background-color: #e0e7ff !important;
              border-color: #818cf8 !important;
            }
            .school-print-tab-root div[class*="border-dashed"] .text-slate-350 {
              color: #475569 !important;
            }
            .school-print-tab-root div[class*="border-dashed"] .text-slate-500 {
              color: #64748b !important;
            }

            /* 2. LIVE PRINT PREVIEW CARDS (PAGES) ON SCREEN - AUTHENTIC PAPER SHEET SHEETS PREVIEW */
            /* Default viewing mode: Light theme for preview */
            .school-print-tab-root #school-print-workspace {
              background-color: #cbd5e1 !important; /* Clean blueprint grey backdrop */
              padding: 2.5rem 1.5rem !important;
              border-radius: 1.5rem !important;
              border: 1px solid #94a3b8 !important;
              display: flex !important;
              flex-direction: column !important;
              align-items: center !important;
              gap: 2rem !important;
              overflow-x: auto !important;
            }
            
            .school-print-tab-root #school-print-workspace .print-page {
              background-color: #ffffff !important; /* Perfect physical printable letter white */
              color: #000000 !important;
              border: 1px solid #cbd5e1 !important;
              box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04) !important;
              border-radius: 0.5rem !important;
              width: 210mm !important;
              min-height: 297mm !important;
              padding: 1.0cm 1.0cm !important;
              box-sizing: border-box !important;
              margin: 0 auto !important;
            }


            .school-print-tab-root #school-print-workspace .print-page table td {
              color: #000000 !important;
            }

            /* LIGHT/PRINT THEME MODE PREVIEW OVERRIDES (Enabled by Print Theme switch) */
            .school-print-tab-root.theme-light-mode #school-print-workspace {
              background-color: #cbd5e1 !important; /* Clean blueprint grey backdrop */
              padding: 2.5rem 1.5rem !important;
              border-radius: 1.5rem !important;
              border: 1px solid #94a3b8 !important;
              display: flex !important;
              flex-direction: column !important;
              align-items: center !important;
              gap: 2rem !important;
              overflow-x: auto !important;
            }
            
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page {
              background-color: #ffffff !important; /* Perfect physical printable letter white */
              color: #000000 !important;
              border: 1px solid #cbd5e1 !important;
              box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04) !important;
              border-radius: 0.5rem !important;
              width: 210mm !important;
              min-height: 297mm !important;
              padding: 1.0cm 1.0cm !important;
              box-sizing: border-box !important;
              margin: 0 auto !important;
            }

            /* DepEd Header on screen preview */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .border-b-2 {
              border-bottom-color: #1e293b !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page h1 {
              color: #000000 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span {
              color: #000000 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div {
              color: #000000 !important;
            }
            
            /* Subject header info badge block */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-indigo-950\/40,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-teal-950\/40 {
              background-color: #f1f5f9 !important;
              border-color: #cbd5e1 !important;
              color: #1e293b !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-indigo-950\/40 span,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-teal-950\/40 span {
              color: #4f46e5 !important;
            }

            /* Class roster / metadata rows and signatory boundaries */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .border-t {
              border-color: #cbd5e1 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .text-slate-300,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .text-white {
              color: #0f172a !important;
              font-weight: 700 !important;
            }

            /* Core Statistics grid boxes */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-950 {
              background-color: #f8fafc !important;
              border-color: #cbd5e1 !important;
              color: #0f172a !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-950 span {
              color: #475569 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-950 .text-white {
              color: #0f172a !important;
              font-weight: 800 !important;
            }

            /* Tables and Rows */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page table {
              border-color: #000000 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page table th {
              background-color: #f1f5f9 !important;
              color: #000000 !important;
              border: 1px solid #000000 !important;
              font-weight: 750 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page table td {
              border: 1px solid #000000 !important;
              color: #000000 !important;
              background-color: transparent !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page table tr:hover {
              background-color: #f8fafc !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page table td span.text-white {
              color: #0f172a !important;
            }

            /* Difficulty diagnostics panels */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page h3.border-b-2,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page h3.border-b {
              border-color: #cbd5e1 !important;
              color: #0f172a !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page h4 {
              color: #1e293b !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .divide-slate-800 > * + * {
              border-color: #e2e8f0 !important;
            }

            /* Flagged Action Blocks */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-slate-950 {
              background-color: #f8fafc !important;
              border-color: #e2e8f0 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div[class*="border-red-955"],
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div[class*="border-red-950"] {
              border-color: #fca5a5 !important;
              background-color: #fff5f5 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.text-rose-450,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.text-rose-400 {
              color: #dc2626 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-red-955,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-red-950\/40 {
              background-color: #fee2e2 !important;
              border-color: #fca5a5 !important;
              color: #b91c1c !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div[class*="border-red"] strong.text-white {
              color: #1e293b !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div[class*="border-red"] span.text-slate-200 {
              color: #475569 !important;
            }

            /* MPS Gauge Block */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-900 {
              background-color: #f8fafc !important;
              border-color: #e2e8f0 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-900 h3 {
              color: #4f46e5 !important; /* Beautiful deep indigo for active score */
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-900 span.bg-indigo-950 {
              background-color: #e0e7ff !important;
              color: #3730a3 !important;
              border-color: #c7d2fe !important;
            }

            /* Mastery Distribution items */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-slate-800 {
              background-color: #cbd5e1 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .bg-indigo-500 {
              background-color: #4f46e5 !important;
            }

            /* Competencies summaries action guides */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-emerald-950\/30 {
              background-color: #f0fdf4 !important;
              border-color: #bbf7d0 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-emerald-950\/30 span.text-emerald-400 {
              color: #166534 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-rose-950\/30 {
              background-color: #fdf2f8 !important;
              border-color: #fbcfe8 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page div.bg-rose-950\/30 span.text-rose-400 {
              color: #9d174d !important;
            }
            
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .border-t.border-slate-900 {
              border-color: #e2e8f0 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .text-emerald-400 {
              color: #15803d !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .text-rose-455,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .text-rose-400 {
              color: #b91c1c !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-emerald-955,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-emerald-950 {
              background-color: #d1fae5 !important;
              border-color: #a7f3d0 !important;
              color: #065f46 !important;
            }
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-rose-955,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page span.bg-rose-950 {
              background-color: #ffe4e6 !important;
              border-color: #fecdd3 !important;
              color: #9f1239 !important;
            }

            /* Signatures Section */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .border-slate-700,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page .border-slate-800 {
              border-color: #cbd5e1 !important;
            }

            /* OMR Bubble on-screen display aesthetics */
            .school-print-tab-root:not(.theme-light-mode) .omr-bubble {
              background-color: transparent !important;
              border: 2px solid #475569 !important;
              color: #94a3b8 !important;
            }
            .school-print-tab-root.theme-light-mode .omr-bubble {
              background-color: transparent !important;
              border: 2px solid #000000 !important;
              color: #000000 !important;
            }
            
            /* Universal override for light-mode on-screen reports: 100% solid black text */
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page,
            .school-print-tab-root.theme-light-mode #school-print-workspace .print-page * {
              color: #000000 !important;
            }

            /* Permanent pristine white paper styling for physical pages (Questionnaires & Answer Sheets) */
            .school-print-tab-root #school-print-workspace .print-page.bg-white,
            .school-print-tab-root #school-print-workspace .print-page.bg-white * {
              background-color: #ffffff !important;
              color: #000000 !important;
              border-color: #000000 !important;
            }
          }

          @media print {
            body, html {
              background-color: #ffffff !important;
              color: #000000 !important;
              font-family: "Inter", -apple-system, system-ui, sans-serif !important;
              font-size: 11pt !important;
              line-height: 1.4 !important;
              margin: 0 !important;
              padding: 0 !important;
              width: 100% !important;
              height: auto !important;
            }
            /* Deep SPA container resets to avoid single screen clipping or scrollbars */
            html, body, #root, .min-h-screen, main, [class*="overflow-y-auto"], [class*="max-h-screen"], .flex-1 {
              height: auto !important;
              width: 100% !important;
              min-height: 0 !important;
              max-height: none !important;
              overflow: visible !important;
              display: block !important;
              flex: none !important;
              padding: 0 !important;
              margin: 0 !important;
            }
            #print-controls, aside, nav, header, button, .no-print {
              display: none !important;
            }
            .print-area {
              display: block !important;
              width: 100% !important;
              padding: 0 !important;
              margin: 0 !important;
            }
            /* Explicit sheet splits */
            @page {
              size: A4;
              margin: 10mm;
            }
            .print-page {
              display: block !important;
              page-break-after: always !important;
              break-after: page !important;
              background-color: #ffffff !important;
              color: #000000 !important;
              margin: 0 !important;
              box-sizing: border-box !important;
              min-height: auto !important;
              width: 100% !important;
              max-width: 100% !important;
              border: none !important;
              box-shadow: none !important;
              border-radius: 0 !important;
            }
            .print-page:last-child {
              page-break-after: avoid !important;
              break-after: avoid !important;
            }
            /* Table rendering optimizations */
            table {
              width: 100% !important;
              border-collapse: collapse !important;
              font-size: 10.5pt !important;
              margin: 10px 0 !important;
              color: #000000 !important;
            }
            th {
              background-color: #f1f5f9 !important;
              color: #000000 !important;
              border: 1px solid #1e293b !important;
              font-weight: bold !important;
              text-transform: uppercase !important;
              font-size: 10pt !important;
              padding: 4px !important;
            }
            td {
              border: 1px solid #1e293b !important;
              color: #000000 !important;
              background-color: transparent !important;
              padding: 4px !important;
            }
            /* Force every element inside printable pages to be pure black during print */
            .print-page,
            .print-page * {
              color: #000000 !important;
            }
            .text-indigo-400, .text-teal-400, .text-emerald-400, .text-emerald-700 {
              color: #000000 !important;
              font-weight: 700 !important;
            }
            /* Keep circles visual for printing */
            circle {
              print-color-adjust: exact !important;
              -webkit-print-color-adjust: exact !important;
            }

            /* Pristine outline-only bubbles for printed/saved pages */
            .omr-bubble {
              background-color: transparent !important;
              border: 2px solid #000000 !important; /* Thicker crisp solid black outline */
              color: #000000 !important; /* Bold solid black letters inside */
              font-weight: 850 !important;
            }
          }

          /* Prevent application-wide dynamic font-scale or comfort padding from distorting printable/saved pages */
          #school-print-workspace .print-page {
            font-size: 11pt !important;
            line-height: 1.4 !important;
          }
          #school-print-workspace .print-page * {
            box-sizing: border-box !important;
          }
          #school-print-workspace .print-page h1 {
            font-size: 2.25rem !important; /* 36px standard */
            line-height: 2.5rem !important;
            font-weight: 900 !important;
          }
          #school-print-workspace .print-page h2 {
            font-size: 1.5rem !important; /* 24px standard */
            line-height: 2rem !important;
            font-weight: 800 !important;
          }
          #school-print-workspace .print-page h3 {
            font-size: 1.25rem !important; /* 20px standard */
            line-height: 1.75rem !important;
            font-weight: 700 !important;
          }
          #school-print-workspace .print-page p,
          #school-print-workspace .print-page span,
          #school-print-workspace .print-page label,
          #school-print-workspace .print-page div {
            font-size: unset;
            padding-top: unset;
            padding-bottom: unset;
          }
          #school-print-workspace .print-page table th,
          #school-print-workspace .print-page table td {
            padding-top: 4px !important;
            padding-bottom: 4px !important;
            font-size: 10pt !important;
            line-height: 1.2 !important;
          }
          #school-print-workspace .print-page .text-4xl {
            font-size: 2.25rem !important;
          }
          #school-print-workspace .print-page .text-3xl {
            font-size: 1.875rem !important;
          }
          #school-print-workspace .print-page .text-2xl {
            font-size: 1.5rem !important;
          }
          #school-print-workspace .print-page .text-xl {
            font-size: 1.25rem !important;
          }
          #school-print-workspace .print-page .text-lg {
            font-size: 1.125rem !important;
          }
          #school-print-workspace .print-page .text-base {
            font-size: 1rem !important;
          }
          #school-print-workspace .print-page .text-sm {
            font-size: 0.875rem !important;
          }
          #school-print-workspace .print-page .text-xs {
            font-size: 0.75rem !important;
          }
          #school-print-workspace .print-page .text-[15px] {
            font-size: 15px !important;
          }
          #school-print-workspace .print-page .text-[13px] {
            font-size: 13px !important;
          }
          #school-print-workspace .print-page .text-[12px] {
            font-size: 12px !important;
          }
          #school-print-workspace .print-page .text-[10px],
          #school-print-workspace .print-page .text-[11px],
          #school-print-workspace .print-page .text-[9px] {
            font-size: 9px !important;
            font-weight: 700 !important;
          }
          #school-print-workspace .print-page .omr-bubble {
            width: 1.75rem !important; /* w-7 */
            height: 1.75rem !important; /* h-7 */
            font-size: 13px !important;
            font-weight: 850 !important;
          }
        `}} />

        {/* ======================================================== */}
        {/* PAGE 1: ITEM ANALYSES GRID & ITEM DETAIL OVERVIEW */}
        {/* ======================================================== */}
        {printTable && (
          <div id="print-page-1" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-8 lg:p-12 shadow-xl space-y-8 max-w-5xl mx-auto text-slate-100">
            {/* Standard DepEd Header */}
            {renderDepedHeader("REPORT MODULE 1: COMPREHENSIVE ITEM ANALYSIS MATRIX")}

            {/* Core Statistics Mini-Summary */}
            <div className="grid grid-cols-4 gap-4 p-4 bg-slate-950 border border-slate-800 rounded-xl text-center">
              <div>
                <span className="text-[9px] uppercase font-mono font-black text-slate-400">Class Size</span>
                <span className="block text-lg font-black text-white font-mono mt-0.5">{statistics.studentCount} s</span>
              </div>
              <div>
                <span className="text-[9px] uppercase font-mono font-black text-slate-405 text-slate-400">Total Items</span>
                <span className="block text-lg font-black text-white font-mono mt-0.5">{statistics.itemCount} items</span>
              </div>
              <div>
                <span className="text-[9px] uppercase font-mono font-black text-slate-400">Mean Raw Score</span>
                <span className="block text-lg font-black text-white font-mono mt-0.5">{statistics.meanScore.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[9px] uppercase font-mono font-black text-slate-400">KR-20 Reliability</span>
                <span className="block text-lg font-black text-white font-mono mt-0.5">{statistics.reliabilityIndex.toFixed(3)}</span>
              </div>
            </div>

            {/* Print Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-800 text-slate-205 border-b border-slate-705 border-slate-800">
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-16">Item ID</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300">Competency / Topic area</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-14">Key</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-16">Diff (p)</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-16">Disc (D)</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-16">Pt-Bis (r)</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300">Action Advisory / Verdict</th>
                    <th className="py-2.5 px-3 font-bold uppercase text-slate-300 text-center w-14">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {metrics.map((item) => {
                    return (
                      <tr key={`print-row-${item.questionId}`} className="hover:bg-slate-800/10 transition-colors">
                        <td className="py-2 px-3 font-mono font-bold text-white text-center align-middle border-slate-800">
                          {item.questionId}
                        </td>
                        <td className="py-2 px-3 text-slate-300 align-middle border-slate-800">
                          {item.topic}
                        </td>
                        <td className="py-2 px-3 text-center text-slate-300 font-black font-mono align-middle border-slate-800 uppercase">
                          {item.correctResponse}
                        </td>
                        <td className="py-2 px-3 text-center align-middle border-slate-800">
                          <span className="font-bold font-mono text-white block">{item.difficultyIndex.toFixed(2)}</span>
                          <span className="text-[9px] text-slate-400 block">{item.difficultyLabel}</span>
                        </td>
                        <td className="py-2 px-3 text-center align-middle border-slate-800">
                          <span className="font-bold font-mono text-white block">{item.discriminationIndex.toFixed(2)}</span>
                          <span className="text-[9px] text-slate-400 block">{item.discriminationLabel}</span>
                        </td>
                        <td className="py-2 px-3 text-center align-middle border-slate-800 font-mono text-slate-300">
                          {item.pointBiserial.toFixed(2)}
                        </td>
                        <td className="py-2 px-3 text-slate-400 align-middle border-slate-800">
                          {item.recommendations[0]}
                        </td>
                        <td className="py-2 px-2 text-center align-middle border-slate-800">
                          {item.flagged ? (
                            <span className="text-red-500 font-black text-xs">ALERT</span>
                          ) : (
                            <span className="text-indigo-400 font-black font-mono text-xs">OK</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Signatory Footer Spacer */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared & Analyzed by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Noted & Checked by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PAGE 2: DIFFICULTY INDEX PSYCHOMETRICS EXPLANATORY SHEETS */}
        {/* ======================================================== */}
        {printDifficultyOverview && (
          <div id="print-page-2" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-8 lg:p-12 shadow-xl space-y-8 max-w-5xl mx-auto text-slate-100">
            {/* Standard DepEd Header */}
            {renderDepedHeader("REPORT MODULE 2: TEST ITEM DIFFICULTY & QUALITY DIAGNOSTICS")}

            {/* Analysis Diagnostics Breakdown section */}
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-white border-b border-light-slate-800 border-slate-800 pb-2">
                1. Item Difficulty & Discrimination Diagnostic Distribution
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Panel left: Quality distribution counters */}
                <div className="p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-3.5">
                  <h4 className="text-xs uppercase font-mono font-black text-slate-400 tracking-wider">Difficulty Classification Rates (p-value index)</h4>
                  <div className="space-y-2">
                    {(() => {
                      const easyCount = metrics.filter(m => m.difficultyIndex > 0.8).length;
                      const modCount = metrics.filter(m => m.difficultyIndex >= 0.3 && m.difficultyIndex <= 0.8).length;
                      const diffCount = metrics.filter(m => m.difficultyIndex < 0.3).length;
                      const total = metrics.length || 1;
                      
                      return (
                        <>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Easy Items (p &gt; 0.80):</span>
                            <span className="font-black font-mono text-white">{easyCount} ({(easyCount/total*100).toFixed(0)}%)</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Moderate Items (0.30 to 0.80) [Ideal]:</span>
                            <span className="font-black font-mono text-white">{modCount} ({(modCount/total*100).toFixed(0)}%)</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Difficult Items (p &lt; 0.30):</span>
                            <span className="font-black font-mono text-white">{diffCount} ({(diffCount/total*100).toFixed(0)}%)</span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Panel Right: Discrimination distributions */}
                <div className="p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-3.5">
                  <h4 className="text-xs uppercase font-mono font-black text-slate-405 text-slate-400 tracking-wider">Item Discrimination Indexes (D-value index)</h4>
                  <div className="space-y-2">
                    {(() => {
                      const excellentD = metrics.filter(m => m.discriminationIndex >= 0.4).length;
                      const goodD = metrics.filter(m => m.discriminationIndex >= 0.3 && m.discriminationIndex < 0.4).length;
                      const marginalD = metrics.filter(m => m.discriminationIndex >= 0.2 && m.discriminationIndex < 0.3).length;
                      const poorD = metrics.filter(m => m.discriminationIndex < 0.2).length;
                      const total = metrics.length || 1;

                      return (
                        <>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Highly Discriminating (D &ge; 0.40):</span>
                            <span className="font-black font-mono text-white">{excellentD} ({(excellentD/total*100).toFixed(0)}%)</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Good Discrimination (0.30 to 0.39):</span>
                            <span className="font-black font-mono text-white">{goodD} ({(goodD/total*100).toFixed(0)}%)</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-semibold">Marginal Consistency (0.20 to 0.29):</span>
                            <span className="font-black font-mono text-white">{marginalD} ({(marginalD/total*100).toFixed(0)}%)</span>
                          </div>
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-300 font-bold text-red-400">Poor / Subject to Review (&lt; 0.20):</span>
                            <span className="font-black font-mono text-white">{poorD} ({(poorD/total*100).toFixed(0)}%)</span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

              </div>
            </div>

            {/* List of Flagged items demanding action */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white border-b border-slate-800 pb-2">
                2. Actions Demanded & Diagnostic Advisory Listing
              </h3>
              
              <div className="space-y-3">
                {metrics.filter(m => m.flagged).length > 0 ? (
                  metrics.filter(m => m.flagged).map((item, index) => (
                    <div key={`flagged-diag-${index}`} className="p-4 bg-slate-950 border border-red-950/40 rounded-xl space-y-1.5">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-black text-rose-400 font-mono">Item Alert ID: {item.questionId}</span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-red-950/40 border border-red-900 text-rose-450 text-rose-400 font-mono font-black uppercasing font-sans">Needs Direct Action</span>
                      </div>
                      <p className="text-xs text-slate-300 leading-normal">
                        Topic Focus: <strong className="text-slate-100 font-bold">{item.topic}</strong> (Correct answer key: <strong className="text-white uppercase">{item.correctResponse}</strong>)
                      </p>
                      <div className="text-xs text-slate-400 leading-relaxed font-semibold">
                        Diagnostics recommendation: <span className="text-slate-200">{item.recommendations.join(". ")}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-slate-400 bg-slate-950 border border-slate-800 rounded-xl text-sm font-semibold">
                    ⭐ Perfect Diagnostic Record: There are no items flagged as poor discrimination or invalid keyed key options in this exam.
                  </div>
                )}
              </div>
            </div>

            {/* Signatories Section */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared & Analyzed by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Noted & Checked by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PAGE 3: CLASSROOM MEAN PERCENTAGE SCORE (MPS) REPORT CARD */}
        {/* ======================================================== */}
        {printMps && (
          <div id="print-page-3" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-8 lg:p-12 shadow-xl space-y-8 max-w-5xl mx-auto text-slate-100">
            {/* Standard DepEd Header */}
            {renderDepedHeader("REPORT MODULE 3: MEAN PERCENTAGE SCORE & MASTERY LEVELS (MPS)")}

            {/* Core Box: Ultimate MPS Gauge */}
            <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
              <div className="space-y-2">
                <span className="text-[10px] bg-indigo-950 text-indigo-400 px-3 py-1 rounded-full font-black border border-indigo-900/40 uppercase tracking-widest font-mono">Mean Performance Rating</span>
                <h3 className="text-5xl font-black text-white font-mono leading-none pt-2">{mpsVal.toFixed(2)}%</h3>
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400 block pt-1">Mean Percentage Score (MPS)</span>
              </div>
              <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2 text-sm text-slate-300 max-w-md">
                <div className="flex justify-between">
                  <span className="text-slate-400">Class Room Size:</span>
                  <span className="font-bold text-white font-mono">{statistics.studentCount} Students</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Diagnostic Pass Rate:</span>
                  <span className="font-bold text-white font-mono">
                    {((statistics.studentScores.filter(s => s.pctScore >= 75).length / (statistics.studentCount || 1)) * 100).toFixed(1)}% (75% passing)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Standard Deviation SD:</span>
                  <span className="font-bold text-white font-mono">{statistics.standardDeviation.toFixed(2)} pts</span>
                </div>
              </div>
            </div>

            {/* Roster & Mastery Distribution breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              <div className="p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-4">
                <h4 className="text-xs uppercase font-mono font-black text-slate-400 tracking-wider flex items-center gap-1">
                  <Award size={14} className="text-indigo-400" />
                  <span>Classroom Mastery Index Scale</span>
                </h4>
                <div className="space-y-4">
                  {masteryGroups.map((grp, gIdx) => (
                    <div key={`print-mg-grp-${gIdx}`} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-300 font-semibold">{grp.label}</span>
                        <span className="font-bold font-mono text-white">
                          {grp.count} Student{grp.count !== 1 ? 's' : ''} ({grp.pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="w-full bg-slate-800 h-2 rounded-full ">
                        <div 
                          className="bg-indigo-500 h-full rounded-full" 
                          style={{ width: `${grp.pct}%` }} 
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 bg-slate-950 border border-slate-800 rounded-xl space-y-4">
                <h4 className="text-xs uppercase font-mono font-black text-slate-400 tracking-wider flex items-center gap-1">
                  <BookOpen size={14} className="text-teal-400" />
                  <span>Topic / Competency MPS Summary</span>
                </h4>
                <div className="space-y-3.5 max-h-[300px] overflow-y-auto pr-1">
                  {topicMpsBreakdown.map((tItem, tIdx) => (
                    <div key={`tab-m-t-${tIdx}`} className="space-y-1">
                      <div className="flex justify-between text-xs gap-1">
                        <span className="text-slate-250 text-slate-300 font-bold truncate leading-tight flex-1">
                          {tItem.topicName}
                        </span>
                        <span className="font-bold font-mono text-white text-right shrink-0">
                          {tItem.mps.toFixed(1)}% MPS
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[10px] text-slate-405 text-slate-400 font-mono">
                        <span>{tItem.itemCount} active item{tItem.itemCount !== 1 ? 's' : ''}</span>
                        <span className={`font-black uppercase text-[9px] px-1.5 py-0.2 rounded ${
                          tItem.mps >= 75 ? 'text-teal-400 border border-teal-950/60 bg-teal-950/20' : 'text-amber-400 border border-amber-950/60 bg-amber-950/20'
                        }`}>{tItem.evaluation}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            {/* Signatories Footer Section */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared & Analyzed by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Noted & Checked by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PAGE 4: MOST & LEAST MASTERED COMPETENCIES DIAGNOSTIC REPORT */}
        {/* ======================================================== */}
        {printMostLeastMastered && (
          <div id="print-page-4" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-8 lg:p-12 shadow-xl space-y-8 max-w-5xl mx-auto text-slate-100 mt-8">
            {/* Standard DepEd Header */}
            {renderDepedHeader("REPORT MODULE 4: MOST & LEAST MASTERED COMPETENCIES DIAGNOSIS")}

            {/* Analysis Grid for Most and Least Mastered topics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              
              {/* Column 1: MOST MASTERED COMPETENCIES (Strengths) */}
              <div className="space-y-4">
                <div className="p-4 bg-emerald-950/30 border border-emerald-900/30 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="bg-emerald-500 text-slate-950 font-black px-1.5 py-0.5 rounded text-[10px] select-none">STRENGTHS</div>
                    <span className="text-xs uppercase font-mono font-black text-emerald-400 tracking-wider">Most Mastered Competencies</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-normal font-semibold">
                    Topics where classroom evaluation meets or exceeds high performance. Use this to identify curricular concepts that were successfully transferred.
                  </p>
                </div>

                <div className="space-y-4">
                  {topicMpsBreakdown.slice(0, 3).map((t, idx) => {
                    // Smart teachers guide based on scores
                    let advice = "Integrate into complex applications & project tasks.";
                    if (t.mps >= 90) advice = "Incentivize as peer tutoring mentors inside cooperative groups.";
                    else if (t.mps >= 80) advice = "Sustain learning pace with extension challenge materials.";

                    return (
                      <div key={`print-most-${idx}`} className="p-4 bg-slate-950 border border-slate-800/80 rounded-xl space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-black text-white truncate block">{t.topicName}</span>
                            <span className="text-[10px] text-slate-400 mt-1 block">Roster Count: {classroom.students.length} students • {t.itemCount} exam items</span>
                          </div>
                          <span className="text-xs font-black px-2.5 py-1 rounded bg-emerald-950 border border-emerald-900 tracking-tight shrink-0 text-emerald-400 font-mono">
                            {t.mps.toFixed(1)}% MPS
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 leading-relaxed pt-1.5 border-t border-slate-900 font-semibold">
                          <strong className="text-emerald-400 font-bold">Action Guide:</strong> {advice}
                        </div>
                      </div>
                    );
                  })}
                  {topicMpsBreakdown.length === 0 && (
                    <div className="text-center py-8 text-slate-500 font-bold bg-slate-950 border border-slate-800 rounded-xl text-xs">
                      No competencies found.
                    </div>
                  )}
                </div>
              </div>

              {/* Column 2: LEAST MASTERED COMPETENCIES (Interventions Needed) */}
              <div className="space-y-4">
                <div className="p-4 bg-rose-950/30 border border-rose-900/30 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="bg-rose-500 text-slate-950 font-black px-1.5 py-0.5 rounded text-[10px] select-none text-white">FOCUS</div>
                    <span className="text-xs uppercase font-mono font-black text-rose-400 tracking-wider">Least Mastered Competencies</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-normal font-semibold">
                    Critical conceptual gaps requiring focused remedial lessons, strategic revision of visual aids, or modified instructional pacing.
                  </p>
                </div>

                <div className="space-y-4">
                  {[...topicMpsBreakdown].reverse().slice(0, 3).map((t, idx) => {
                    // Smart remediation guide based on scores
                    let advice = "Apply strategic intervention materials (SIM) with scaffolded guidance.";
                    if (t.mps < 50) advice = "Full instructional re-teaching advised using hands-on physical or virtual aids.";
                    else if (t.mps < 75) advice = "Conduct deliberate diagnostic review drills at the start of next lessons.";

                    return (
                      <div key={`print-least-${idx}`} className="p-4 bg-slate-950 border border-slate-800/80 rounded-xl space-y-2">
                        <div className="flex justify-between items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <span className="text-xs font-black text-white truncate block">{t.topicName}</span>
                            <span className="text-[10px] text-slate-400 mt-1 block">Roster Count: {classroom.students.length} students • {t.itemCount} exam items</span>
                          </div>
                          <span className="text-xs font-black px-2.5 py-1 rounded bg-rose-950 border border-rose-900 tracking-tight shrink-0 text-rose-450 text-rose-400 font-mono">
                            {t.mps.toFixed(1)}% MPS
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 leading-relaxed pt-1.5 border-t border-slate-900 font-semibold">
                          <strong className="text-rose-450 text-rose-400 font-bold">Action Guide:</strong> {advice}
                        </div>
                      </div>
                    );
                  })}
                  {topicMpsBreakdown.length === 0 && (
                    <div className="text-center py-8 text-slate-500 font-bold bg-slate-950 border border-slate-800 rounded-xl text-xs">
                      No competencies found.
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* Signatories Footer Section */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared & Analyzed by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Noted & Checked by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PAGE 5: TABLE OF SPECIFICATIONS (TOS) */}
        {/* ======================================================== */}
        {printTos && (
          <div id="print-page-tos" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-10 shadow-xl space-y-6 w-full max-w-[280mm] mx-auto text-slate-100 mt-8 print:m-0 print:border-0 print:shadow-none">
            {renderDepedHeader("TABLE OF SPECIFICATIONS")}

            <div className="bg-slate-950 p-6 rounded-xl border border-slate-800 print:bg-white print:text-black print:border-slate-300">
              <h2 className="text-xl font-black tracking-tight text-white mb-6 print:text-black">Test Specifications Overview</h2>
              <div className="w-full">
                <table className="w-full text-left border-collapse min-w-full">
                  <thead>
                    <tr className="border-b-2 border-slate-700 bg-slate-900 text-slate-300 print:bg-slate-100 print:text-slate-900 print:border-slate-400">
                      <th className="py-3 px-4 font-bold text-[11px]" rowSpan={2}>Learning Competency / Topic</th>
                      <th className="py-3 px-4 font-bold text-[11px] text-center" colSpan={6}>Cognitive Process Dimensions (Item Placement)</th>
                      <th className="py-3 px-4 font-bold text-[11px] text-center border-l border-slate-700 print:border-slate-400" rowSpan={2}>No. of Items</th>
                      <th className="py-3 px-4 font-bold text-[11px] text-center" rowSpan={2}>% of Total</th>
                    </tr>
                    <tr className="border-b border-slate-700 bg-slate-900/50 text-slate-400 text-[10px] print:bg-slate-50 print:text-slate-700 print:border-slate-400">
                      <th className="py-2 px-1 text-center font-semibold">Rem</th>
                      <th className="py-2 px-1 text-center font-semibold">Und</th>
                      <th className="py-2 px-1 text-center font-semibold">App</th>
                      <th className="py-2 px-1 text-center font-semibold">Ana</th>
                      <th className="py-2 px-1 text-center font-semibold">Eva</th>
                      <th className="py-2 px-1 text-center font-semibold">Cre</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tosData.map((row, idx) => (
                      <tr key={idx} className="border-b border-slate-800 hover:bg-slate-800/30 transition-colors print:border-slate-200">
                        <td className="py-2 px-4 text-[11px] font-semibold print:text-black">{row.topic}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-indigo-300 print:text-indigo-700">{row.bloom.remembering.join(', ') || '-'}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-emerald-300 print:text-emerald-700">{row.bloom.understanding.join(', ') || '-'}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-blue-300 print:text-blue-700">{row.bloom.applying.join(', ') || '-'}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-amber-300 print:text-amber-700">{row.bloom.analyzing.join(', ') || '-'}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-rose-300 print:text-rose-700">{row.bloom.evaluating.join(', ') || '-'}</td>
                        <td className="py-2 px-1 text-[10px] text-center text-purple-300 print:text-purple-700">{row.bloom.creating.join(', ') || '-'}</td>
                        <td className="py-2 px-4 text-center font-black text-white border-l border-slate-800 print:text-black print:border-slate-200">{row.count}</td>
                        <td className="py-2 px-4 text-center text-slate-400 font-mono text-[10px] print:text-slate-600">{row.percentage.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-900 font-black border-t-2 border-slate-700 text-white print:bg-slate-100 print:text-black print:border-slate-400">
                      <td className="py-3 px-4 text-right text-[11px]">TOTAL</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.remembering.length, 0)}</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.understanding.length, 0)}</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.applying.length, 0)}</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.analyzing.length, 0)}</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.evaluating.length, 0)}</td>
                      <td className="py-3 px-1 text-center text-[11px]">{tosData.reduce((acc, curr) => acc + curr.bloom.creating.length, 0)}</td>
                      <td className="py-3 px-4 text-center border-l border-slate-800 text-indigo-400 print:text-indigo-800 print:border-slate-400">{test.questions.length}</td>
                      <td className="py-3 px-4 text-center text-indigo-400 text-[11px] print:text-indigo-800">100%</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Signatories Footer Section */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Noted by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* PAGE 6: KEY TO CORRECTION */}
        {/* ======================================================== */}
        {printAnswerKey && (
          <div id="print-page-key" className="print-page print:break-after-page bg-slate-900 border border-slate-800 rounded-2xl p-8 lg:p-12 shadow-xl space-y-8 max-w-5xl mx-auto text-slate-100 mt-8">
            {renderDepedHeader("KEY TO CORRECTION")}

            <div className="bg-slate-950 p-8 rounded-xl border border-slate-800">
              <h2 className="text-2xl font-black tracking-tight text-white mb-8 border-b border-slate-800 pb-4">
                {summativeOrTermNo || "Answer Key"}
              </h2>
              
              <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 gap-8 pb-6 border-b border-slate-800/50 mb-6">
                {test.questions.map((q, idx) => (
                  <div key={q.id} className="flex gap-4 items-center mb-3 break-inside-avoid">
                    <span className="w-8 text-right font-black text-slate-400 tabular-nums">{idx + 1}.</span>
                    <span className="font-bold text-white text-lg">{q.correctResponse}</span>
                  </div>
                ))}
              </div>

              {test.questions.some(q => q.explanation) && (
                <div className="space-y-4 pt-4">
                  <h3 className="text-sm font-black text-indigo-400 uppercase tracking-wider mb-3">Explanations of Correct Answers</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {test.questions.filter(q => q.explanation).map((q) => {
                      const overallIdx = test.questions.findIndex(item => item.id === q.id);
                      return (
                        <div key={q.id} className="p-4 bg-slate-900/60 rounded-xl border border-slate-800 break-inside-avoid flex flex-col gap-2 text-left">
                          <div className="flex items-center gap-2.5">
                            <span className="bg-slate-800 text-slate-300 font-black px-2 py-0.5 rounded text-[10px] tabular-nums">Item {overallIdx + 1}</span>
                            <span className="bg-indigo-500/10 text-indigo-300 font-extrabold px-2.5 py-0.5 rounded border border-indigo-500/20 text-xs uppercase">Key: {q.correctResponse}</span>
                            {q.topic && (
                              <span className="text-[9px] text-slate-400 font-semibold truncate max-w-[150px]" title={q.topic}>
                                {q.topic}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-200 font-medium leading-relaxed italic border-l-2 border-indigo-500 pl-2.5">
                            "{q.text}"
                          </p>
                          <p className="text-[11px] text-slate-300 font-normal leading-relaxed bg-black/30 p-2.5 rounded-lg border border-white/5">
                            <strong className="text-emerald-400 font-extrabold uppercase tracking-wider text-[9px] block mb-1">Explanation:</strong>
                            {q.explanation}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Signatories Footer Section */}
            <div className="pt-8 border-t border-slate-800 grid grid-cols-2 gap-8 text-xs font-bold text-slate-300">
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Prepared by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{teachersName}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Classroom Subject Teacher</div>
                </div>
              </div>
              <div className="flex flex-col items-center text-center">
                <span className="text-slate-400 text-[10px] uppercase tracking-wider font-mono mb-12">Checked by:</span>
                <div className="w-full max-w-[220px] flex flex-col items-center">
                  <div className="w-full border-t border-slate-700 mb-2"></div>
                  <div className="text-white font-black text-sm">{schoolHead}</div>
                  <div className="text-slate-400 text-[10px] tracking-wider uppercase font-mono">Principal / School Head</div>
                </div>
              </div>
              <div className="col-span-2 pt-4 text-center text-[10px] text-slate-500 font-mono">
                {reportDate}
              </div>
            </div>
          </div>
        )}

        {/* 5. ANSWER SHEETS */}
        {printAnswerSheets && classroom.students.map((student, sIdx) => {
          return (
            <div 
              key={`print-answer-sheet-${student.id}`} 
              id={`print-page-as-${sIdx}`} 
              className="print-page print:break-after-page bg-white shadow-2xl rounded-sm text-black relative mx-auto px-8 py-6 border border-slate-200"
              
            >
              <div className="flex justify-between items-start mb-4 border-b-2 border-black pb-3">
                <div className="space-y-2 flex-1">
                  <h1 className="text-2xl font-black uppercase tracking-tighter border-b-2 border-black pb-0.5 inline-block text-black">
                    Answer Sheet
                  </h1>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-black">
                    <div className="space-y-0.5">
                      <label className="text-[11px] font-black text-black uppercase">Subject / Course</label>
                      <p className="text-sm font-black border-b border-black pb-0.5">{test.subject || classroom.subject}</p>
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[11px] font-black text-black uppercase">Student ID</label>
                      <p className="text-sm font-black border-b border-black pb-0.5 h-5">
                        {student.id || '_________________________'}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[11px] font-black text-black uppercase">Student Name</label>
                      <p className="text-sm font-black border-b border-black pb-0.5 h-5 truncate">
                        {student.name}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <label className="text-[11px] font-black text-black uppercase">Date of Examination</label>
                      <p className="text-sm font-black border-b border-black pb-0.5 h-5">
                        _________________________
                      </p>
                    </div>
                  </div>
                  <div className="mt-2.5 p-2 bg-transparent border border-black rounded-lg">
                    <p className="text-[10px] font-black text-black uppercase tracking-tight mb-0.5">Test Information:</p>
                    <p className="text-xs font-black text-black">{test.title} {summativeOrTermNo ? `— ${summativeOrTermNo}` : ''}</p>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-center gap-4 mb-3 w-full">
                  <div className="h-[1.5px] flex-1 bg-black"></div>
                  <p className="text-[11px] font-black uppercase tracking-[0.1em] text-black shrink-0 text-center px-2">
                    Direction: Use a black or dark blue pen. Shade bubble completely.
                  </p>
                  <div className="h-[1.5px] flex-1 bg-black"></div>
                </div>
                
                {(() => {
                  const total = test.questions.length;
                  const numCols = total <= 15 ? 1 : total <= 30 ? 2 : 3;
                  const itemsPerCol = Math.ceil(total / numCols);
                  
                  const cols = Array.from({ length: numCols }, (_, colIdx) => {
                    const start = colIdx * itemsPerCol;
                    const end = Math.min(start + itemsPerCol, total);
                    return test.questions.slice(start, end).map((q, localIdx) => ({
                      q,
                      originalIdx: start + localIdx
                    }));
                  });

                  const colGapClass = numCols === 3 ? 'gap-x-6 sm:gap-x-8' : numCols === 2 ? 'gap-x-12' : 'gap-x-0';
                  const outerMaxW = numCols === 1 ? 'max-w-[200px]' : numCols === 2 ? 'max-w-[480px]' : 'max-w-[700px]';

                  return (
                    <div className={`flex w-full mx-auto justify-center ${colGapClass} ${outerMaxW}`}>
                      {cols.map((colItems, colIdx) => (
                        <div key={colIdx} className={`flex flex-col w-[190px] shrink-0 ${
                          total <= 15 ? 'gap-y-1.5' : total <= 30 ? 'gap-y-1.5' : 'gap-y-1'
                        }`}>
                          {colItems.map(({ q, originalIdx }) => (
                            <div key={originalIdx} className="flex items-center justify-start gap-3 py-1 border-b border-dashed border-black break-inside-avoid w-full">
                              <span className="text-[14px] font-black text-black w-8 font-mono shrink-0">{(originalIdx + 1).toString().padStart(2, '0')}.</span>
                              <div className="flex gap-1.5 shrink-0">
                                {['A', 'B', 'C', 'D'].map(letter => (
                                  <div key={letter} className="omr-bubble w-6 h-6 border-2 border-black rounded-full flex-shrink-0 flex items-center justify-center text-[11px] font-black text-black bg-transparent select-none">
                                    {letter}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          );
        })}

        {/* 6. QUESTIONNAIRE - MULTI-COPY AND MULTI-PAGE SYSTEM */}
        {printQuestionnaire && (() => {
          const qItems = test.questions;
          const qPerPage = questionnaireQuestionsPerPage;
          const qTotalPages = Math.ceil(qItems.length / qPerPage);
          
          const copiesArray = Array.from({ length: questionnaireCopies });
          
          return copiesArray.map((_, copyIdx) => {
            const isFirstCopy = copyIdx === 0;
            
            // Generate list of pages we should render for this copy
            const pagesToRender: { pageIdx: number; questions: typeof test.questions; isBlank?: boolean }[] = [];
            
            for (let pIdx = 0; pIdx < qTotalPages; pIdx++) {
              const pageNum = pIdx + 1;
              const isOdd = pageNum % 2 !== 0;
              
              if (questionnaireFilterMode === 'all' || 
                  (questionnaireFilterMode === 'odd' && isOdd) || 
                  (questionnaireFilterMode === 'even' && !isOdd)) {
                
                // Get slice of questions for this page
                const startIdx = pIdx * qPerPage;
                const endIdx = Math.min(startIdx + qPerPage, qItems.length);
                const pageQuestions = qItems.slice(startIdx, endIdx);
                
                pagesToRender.push({
                  pageIdx: pIdx,
                  questions: pageQuestions
                });
              }
            }
            
            // Add blank back-page spacer if back-to-back is true and total page count is odd
            if (questionnaireBackToBack && qTotalPages % 2 !== 0) {
              if (questionnaireFilterMode === 'all' || questionnaireFilterMode === 'even') {
                pagesToRender.push({
                  pageIdx: qTotalPages, // blank index
                  questions: [],
                  isBlank: true
                });
              }
            }
            
            return pagesToRender.map((pageData) => {
              const pageNum = pageData.pageIdx + 1;
              const uniqueId = pageData.isBlank 
                ? `print-page-questionnaire-copy-${copyIdx}-page-blank`
                : `print-page-questionnaire-copy-${copyIdx}-page-${pageData.pageIdx}`;
                
              return (
                <div 
                  key={uniqueId}
                  id={uniqueId} 
                  className={`print-page bg-white shadow-2xl rounded-sm text-black relative mx-auto px-10 py-8  border border-slate-200 mt-8 ${
                    isFirstCopy ? 'block' : 'hidden print:block'
                  }`}
                  
                >
                  {/* Page content */}
                  {pageData.isBlank ? (
                    <div className="flex flex-col items-center justify-center h-full text-black border border-dashed border-black rounded-lg p-10 min-h-[240mm]">
                      <Printer size={32} className="text-black mb-2" />
                      <p className="text-xs font-black uppercase tracking-wider font-sans">Blank Back Page</p>
                      <p className="text-[10px] text-center max-w-xs mt-1">This page is intentionally left blank for back-to-back/duplex printing of Copy {copyIdx + 1}.</p>
                    </div>
                  ) : (
                    <>
                      {/* Only Page 1 of each copy gets the big main header with Name/Score/Date inputs */}
                      {pageData.pageIdx === 0 ? (
                        <div className="text-center mb-4 pb-3 border-b-2 border-black relative">
                          <h1 className="text-2xl font-black uppercase tracking-tighter text-black">
                            {schoolName || "Test Questionnaire"}
                          </h1>
                          <p className="text-sm font-bold mt-1 text-black">
                            {test.subject || classroom.subject} — {test.title} {summativeOrTermNo ? `(${summativeOrTermNo})` : ''}
                          </p>
                          
                          {/* Copy counter watermarked cleanly on page 1 of printout */}
                          <div className="absolute right-0 top-0 text-[10px] font-mono font-black border border-black rounded px-2.5 py-1 text-black uppercase">
                            Copy {copyIdx + 1} of {questionnaireCopies}
                          </div>
                          
                          <div className="flex justify-between items-center mt-4 text-sm font-bold text-left">
                            <div>
                              Name: __________________________________________________
                            </div>
                            <div>
                              Score: _______ / {test.questions.length}
                            </div>
                          </div>
                          <div className="flex justify-between items-center mt-3 text-sm font-bold text-left">
                            <div>
                              Grade & Section: _____________________________________
                            </div>
                            <div>
                              Date: ________________________
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Secondary header for pages 2+ */
                        <div className="flex justify-between items-center mb-4 pb-2 border-b-2 border-black text-xs font-black uppercase tracking-wider text-black">
                          <div>
                            {test.subject || classroom.subject} — {test.title}
                          </div>
                          <div className="font-mono text-[10px]">
                            Copy {copyIdx + 1} • Page {pageNum} of {qTotalPages}
                          </div>
                        </div>
                      )}

                      {/* Directions only shown on page 1 of copy */}
                      {pageData.pageIdx === 0 && (
                        <p className="text-xs font-black uppercase tracking-wider mb-4 text-black pl-1">
                          Directions: Read each question carefully. Shade the bubble corresponding to the correct answer on the ANSWER SHEET.
                        </p>
                      )}

                      <div className="mt-2 mb-12">
                        <div className="space-y-2">
                          {pageData.questions.map((q, i) => {
                            // Calculate the global index of the question
                            const globalIdx = pageData.pageIdx * qPerPage + i;
                            
                            // Calculate dynamic column layouts based on option lengths
                            const maxOptLength = Math.max(...q.options.map((opt: any) => (opt || '').trim().length));
                            const gridColsClass = maxOptLength <= 15 
                              ? "grid-cols-4" 
                              : maxOptLength <= 35 
                                ? "grid-cols-2" 
                                : "grid-cols-1";

                            return (
                              <div key={globalIdx} className="flex flex-col gap-0.5 break-inside-avoid">
                                <div className="flex gap-2">
                                  <span className="w-5 shrink-0 text-sm font-black text-black">{globalIdx + 1}.</span>
                                  <span className="text-sm font-semibold text-black leading-tight">{q.text}</span>
                                </div>
                                <div className={`grid ${gridColsClass} gap-x-4 gap-y-0.5 ml-7 mt-0.5`}>
                                  {q.options.map((opt, optIdx) => (
                                    <div key={optIdx} className="flex gap-2 items-start text-sm">
                                      <span className="font-bold text-black shrink-0 w-4">{String.fromCharCode(65 + optIdx)}.</span>
                                      <span className="text-black">{opt}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      
                      {/* Show footer end of test only on the last question page */}
                      {pageNum === qTotalPages && (
                        <div className="mt-8 pt-4 border-t-2 border-dashed border-black text-center break-inside-avoid">
                          <p className="text-[10px] font-black uppercase tracking-widest text-black">*** End of Questionnaire ***</p>
                        </div>
                      )}
                      
                      {/* Standard page footers */}
                      <div className="absolute bottom-6 left-10 right-10 flex justify-between items-center text-[10px] font-mono font-black text-black border-t border-black pt-3">
                        <span>{schoolName} • {test.subject || classroom.subject}</span>
                        <span>Page {pageNum} of {qTotalPages}</span>
                      </div>
                    </>
                  )}
                </div>
              );
            });
          });
        })()}

      </div>

      {/* Interactive Sandbox Print Warning Modal */}
      {showSandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowSandboxModal(false)}></div>
          <div className="relative bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl animate-in fade-in zoom-in duration-200 text-left">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-2xl shrink-0">
                <Printer size={28} className="animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-white">Save as PDF / Print Offline</h3>
                <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                  Because this app is running inside a secure, sandboxed preview frame, direct print commands are blocked by browser security policies.
                </p>
              </div>
            </div>

            <div className="space-y-3.5 my-5 bg-slate-950/50 border border-slate-800/60 rounded-2xl p-5">
              <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 font-mono">1-Click PDF Save Solution:</h4>
              <div className="space-y-3 text-xs font-semibold text-slate-300">
                <div className="flex gap-2.5 items-start">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-950 text-emerald-400 font-bold text-[10px] border border-emerald-900/40 shrink-0">✓</span>
                  <div className="space-y-0.5">
                    <p className="text-white font-bold">Export Offline HTML Document</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed mt-1">
                      Click <span className="text-emerald-400 font-bold">"Export Offline HTML"</span> below. It downloads a clean, self-contained file of your reports. 
                    </p>
                    <p className="text-slate-400 text-[11px] leading-relaxed mt-1.5">
                      When you open that file, your browser's Print dialog will <strong>automatically launch</strong>, letting you choose <strong>"Save as PDF"</strong> or print with 100% correct layout and scaling instantly!
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSandboxModal(false)}
                className="px-4.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded-xl transition-all cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSandboxModal(false);
                  handleExportHtml();
                }}
                className="px-4.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl transition-all shadow-lg shadow-emerald-600/10 flex items-center gap-1.5 cursor-pointer"
              >
                <FileDown size={14} />
                Export Offline HTML
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
