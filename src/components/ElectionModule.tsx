import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { doc, onSnapshot, setDoc, db } from '../lib/firebase';
import { safeStorage } from '../utils/storage';
import { Classroom, Student, UserProfile } from '../types';
import { 
  Users, Vote, CheckCircle, BarChart3, Settings, Search, AlertCircle, 
  Eye, Printer, X, Save, Trash2, Edit2, ShieldAlert, Award, FileText, 
  UserPlus, UserCheck, LayoutDashboard, Flag, Download, Plus, ArrowUp, ArrowDown, ArrowLeft,
  Lock, Unlock, ClipboardCheck, Upload, Image as ImageIcon, RefreshCw, RotateCcw,
  ZoomIn, ZoomOut, Move
} from 'lucide-react';

interface ElectionModuleProps {
  classrooms: Classroom[];
  teachers?: UserProfile[];
}

interface Position {
  id: string;
  name: string;
  maxWinners: number;
  order: number;
}

interface Candidate {
  id: string;
  studentId: string;
  positionId: string;
  party: string;
  photoUrl?: string;
}

interface VoterRecord {
  studentId: string;
  hasVoted: boolean;
  votedAt?: string;
  receiptId?: string;
}

interface CastVote {
  id: string;
  timestamp: string;
  selections: Record<string, string[]>; // positionId -> array of candidateIds
}

interface ElectionConfig {
  eventName: string;
  schoolYear: string;
  status: 'setup' | 'registration' | 'voting' | 'closed';
  schoolChairman?: string;
  pollChairman?: string;
  pollClerk?: string;
  thirdMember?: string;
  pollWatcher?: string;
  votingMethod?: 'manual' | 'terminal';
  sslgLogo?: string;
}

const DEFAULT_POSITIONS: Position[] = [
  { id: 'pos_1', name: 'President', maxWinners: 1, order: 1 },
  { id: 'pos_2', name: 'Vice President', maxWinners: 1, order: 2 },
  { id: 'pos_3', name: 'Secretary', maxWinners: 1, order: 3 },
  { id: 'pos_4', name: 'Treasurer', maxWinners: 1, order: 4 },
  { id: 'pos_5', name: 'Auditor', maxWinners: 1, order: 5 },
  { id: 'pos_6', name: 'Public Information Officer (PIO)', maxWinners: 1, order: 6 },
  { id: 'pos_7', name: 'Protocol Officer', maxWinners: 1, order: 7 },
];

export const DEFAULT_GRADE_11_12_VOTERS: any[] = [];

function ZoomControls({
  zoom,
  setZoom,
  onReset,
}: {
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  onReset: () => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1 bg-black/5 p-1 rounded-xl border border-black/10 text-black select-none">
        <button
          type="button"
          onClick={() => setZoom(z => Math.max(0.3, parseFloat((z - 0.1).toFixed(2))))}
          className="p-1.5 hover:bg-black/10 rounded-lg text-black transition-all cursor-pointer"
          title="Zoom Out (-10%)"
        >
          <ZoomOut size={14} />
        </button>
        
        <button
          type="button"
          onClick={onReset}
          className="px-2 py-0.5 text-[10px] font-mono font-bold text-black hover:bg-black/10 rounded-lg transition-all min-w-[42px] text-center cursor-pointer"
          title="Reset Zoom (100%)"
        >
          {Math.round(zoom * 100)}%
        </button>

        <button
          type="button"
          onClick={() => setZoom(z => Math.min(3.0, parseFloat((z + 0.1).toFixed(2))))}
          className="p-1.5 hover:bg-black/10 rounded-lg text-black transition-all cursor-pointer"
          title="Zoom In (+10%)"
        >
          <ZoomIn size={14} />
        </button>

        <button
          type="button"
          onClick={onReset}
          className="p-1.5 hover:bg-black/10 rounded-lg text-black transition-all cursor-pointer flex items-center gap-1 text-[10px] font-bold"
          title="Reset Zoom & Pan"
        >
          <RotateCcw size={13} />
        </button>
      </div>

      <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 border border-indigo-200/80 text-indigo-950 rounded-xl text-[10px] font-semibold select-none">
        <Move size={12} className="text-indigo-600 shrink-0" />
        <span>Ctrl + Scroll = zoom • Drag = pan</span>
      </div>
    </div>
  );
}

function ZoomableCanvas({
  children,
  zoom,
  setZoom,
  pan,
  setPan,
  isDragging,
  setIsDragging,
  className = ""
}: {
  children: React.ReactNode;
  zoom: number;
  setZoom: React.Dispatch<React.SetStateAction<number>>;
  pan: { x: number; y: number };
  setPan: React.Dispatch<React.SetStateAction<{ x: number; y: number }>>;
  isDragging: boolean;
  setIsDragging: React.Dispatch<React.SetStateAction<boolean>>;
  className?: string;
}) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const dragStart = React.useRef({ x: 0, y: 0 });

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      // Zoom only with Ctrl / Cmd key pressed
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = -e.deltaY;
        const zoomFactor = delta > 0 ? 1.05 : 0.95;
        setZoom((prevZoom) => {
          const nextZoom = Math.min(3.0, Math.max(0.3, prevZoom * zoomFactor));
          return parseFloat(nextZoom.toFixed(2));
        });
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [setZoom]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    setIsDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      setPan({
        x: e.clientX - dragStart.current.x,
        y: e.clientY - dragStart.current.y
      });
    };

    const handleMouseUp = () => {
      if (isDragging) {
        setIsDragging(false);
      }
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, setIsDragging, setPan]);

  return (
    <div 
      ref={containerRef}
      onMouseDown={handleMouseDown}
      className={`zoom-pan-canvas w-full flex flex-col items-center select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} transition-transform duration-75 ease-out origin-top ${className}`}
      style={{
        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
        transformOrigin: 'top center',
        willChange: 'transform'
      }}
    >
      {children}
    </div>
  );
}

export function ElectionPrintHeader({ reportTitle, config, schoolProfile }: { reportTitle: string; config?: any; schoolProfile?: any }) {
  const region = schoolProfile?.region || 'Region V (Bicol)';
  const division = schoolProfile?.division || 'SDO - Albay';
  const district = schoolProfile?.district || 'Polangui South District';
  const schoolName = schoolProfile?.schoolName || 'LA MEDALLA HIGH SCHOOL';
  const schoolId = schoolProfile?.schoolId || '301867';

  const depedLogo = schoolProfile?.depedLogo;
  const schoolLogo = schoolProfile?.schoolLogo;
  const sslgLogo = schoolProfile?.sslgLogo || schoolProfile?.lsslgLogo || config?.sslgLogo;

  return (
    <div className="text-center border-b-2 border-black pb-3 mb-6 relative text-black">
      <div className="flex items-center justify-between gap-4">
        {/* Left Side Logos: SSLG logo, then La Medalla School Logo */}
        <div className="flex items-center gap-2 h-16 min-w-[110px] justify-start shrink-0">
          {sslgLogo ? (
            <img src={sslgLogo} alt="SSLG Logo" className="h-14 w-auto object-contain max-w-[60px]" referrerPolicy="no-referrer" />
          ) : (
            <div className="h-12 w-12 rounded-full border-2 border-indigo-700 bg-indigo-50 flex items-center justify-center text-[7.5px] font-black text-indigo-950 uppercase text-center p-1 leading-tight shadow-sm">
              SSLG
            </div>
          )}
          {schoolLogo && (
            <img src={schoolLogo} alt="School Logo" className="h-14 w-auto object-contain max-w-[60px]" referrerPolicy="no-referrer" />
          )}
        </div>

        {/* Center Text Header */}
        <div className="flex-1 text-center space-y-0.5">
          <h5 className="font-bold text-[10px] tracking-widest text-gray-700 uppercase leading-none">
            Republic of the Philippines
          </h5>
          <h4 className="font-extrabold text-[12px] tracking-wide text-gray-900 uppercase leading-tight">
            Department of Education
          </h4>
          <p className="text-[10px] font-bold text-gray-700 uppercase tracking-wide leading-tight">
            {region} • {division}
          </p>
          <p className="text-[10px] font-semibold text-gray-700 uppercase leading-tight">
            {district}
          </p>
          <h3 className="font-black text-[13px] uppercase text-black leading-tight tracking-wide my-0.5">
            {schoolName}
          </h3>
          <p className="text-[9px] font-mono font-bold text-gray-600 uppercase">
            School ID: {schoolId}
          </p>
          <div className="pt-2">
            <h2 className="font-black text-[14px] uppercase text-black leading-tight border-t-2 border-b-2 border-black py-1 tracking-normal inline-block px-4 bg-gray-50/50">
              {reportTitle}
            </h2>
          </div>
        </div>

        {/* Right Side Logos: DepEd Logo ONLY */}
        <div className="flex items-center gap-2 h-16 min-w-[110px] justify-end shrink-0">
          {depedLogo ? (
            <img src={depedLogo} alt="DepEd Logo" className="h-14 w-auto object-contain max-w-[60px]" referrerPolicy="no-referrer" />
          ) : (
            <div className="h-12 w-12 rounded-full border border-gray-400 flex items-center justify-center text-[8px] font-bold text-gray-700 uppercase text-center p-1 leading-tight">
              DepEd
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center text-[9px] text-gray-600 font-mono mt-2 font-bold px-1 pt-1 border-t border-gray-300">
        <span>ORGANIZATION: {config?.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}</span>
        <span>SCHOOL YEAR: {config?.schoolYear || '2026-2027'}</span>
      </div>
    </div>
  );
}

const printContent = (elementSelector: string, title: string, landscape: boolean = false) => {
  if (typeof window === 'undefined') return;
  const element = document.querySelector(elementSelector);
  if (!element) {
    alert("Printable content not found.");
    return;
  }

  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert("Could not open print window. Please allow popups for this site.");
    return;
  }

  // Copy all stylesheets from current document
  let stylesHtml = '';
  try {
    for (let i = 0; i < document.styleSheets.length; i++) {
      const sheet = document.styleSheets[i];
      try {
        if (sheet.cssRules) {
          let rules = '';
          for (let j = 0; j < sheet.cssRules.length; j++) {
            rules += sheet.cssRules[j].cssText;
          }
          stylesHtml += `<style>${rules}</style>\n`;
        } else if (sheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${sheet.href}">\n`;
        }
      } catch (e) {
        // Fallback for cross-origin stylesheets
        if (sheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${sheet.href}">\n`;
        }
      }
    }
  } catch (err) {
    console.error("Error reading stylesheets:", err);
  }

  // Fallback to ensure Tailwind is included if compiled
  stylesHtml += `<link rel="stylesheet" href="${window.location.origin}/src/index.css">\n`;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>${title}</title>
        ${stylesHtml}
        <style>
          body { 
            margin: 0; 
            padding: 0;
            background: white !important; 
            color: black !important;
            -webkit-print-color-adjust: exact !important; 
            print-color-adjust: exact !important; 
            font-family: system-ui, -apple-system, sans-serif;
          }
          .no-print { display: none !important; }
          @media print {
            .no-print { display: none !important; }
          }
          @page {
            size: A4 ${landscape ? 'landscape' : 'portrait'};
            margin: 0 !important;
          }
          .printable-ballot-pages, .printable-voters-pages {
            width: 100% !important;
            display: flex !important;
            flex-direction: column !important;
            align-items: center !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .A4-sheet {
            box-shadow: none !important;
            border: none !important;
            margin-bottom: 0 !important;
            page-break-after: always !important;
            break-after: page !important;
          }
          /* Unique position highlights for print helper */
          .pos-highlight-0 { background-color: #fef08a !important; color: #713f12 !important; }
          .pos-highlight-1 { background-color: #bfdbfe !important; color: #1e3a8a !important; }
          .pos-highlight-2 { background-color: #a7f3d0 !important; color: #064e3b !important; }
          .pos-highlight-3 { background-color: #fecdd3 !important; color: #881337 !important; }
          .pos-highlight-4 { background-color: #fed7aa !important; color: #7c2d12 !important; }
          .pos-highlight-5 { background-color: #ddd6fe !important; color: #4c1d95 !important; }
          .pos-highlight-6 { background-color: #99f6e4 !important; color: #115e59 !important; }
          .pos-highlight-7 { background-color: #bae6fd !important; color: #0c4a6e !important; }
          .pos-highlight-8 { background-color: #d9f99d !important; color: #365314 !important; }
          .pos-highlight-9 { background-color: #f5d0fe !important; color: #701a75 !important; }
          .pos-highlight-10 { background-color: #a5f3fc !important; color: #083344 !important; }
          .pos-highlight-11 { background-color: #ffe4e6 !important; color: #9f1239 !important; }
          .pos-highlight-12 { background-color: #e0f2fe !important; color: #0369a1 !important; }
          .pos-highlight-13 { background-color: #ede9fe !important; color: #5b21b6 !important; }
          .pos-highlight-14 { background-color: #ccfbf1 !important; color: #115e59 !important; }
          .pos-highlight-15 { background-color: #fbcfe8 !important; color: #831843 !important; }
          .pos-highlight-16 { background-color: #fef9c3 !important; color: #854d0e !important; }
          .pos-highlight-17 { background-color: #ffedd5 !important; color: #9a3412 !important; }
          .pos-highlight-18 { background-color: #e9d5ff !important; color: #581c87 !important; }
          .pos-highlight-19 { background-color: #fae8ff !important; color: #86198f !important; }
          .pos-highlight-20 { background-color: #d1fae5 !important; color: #065f46 !important; }
          .pos-highlight-21 { background-color: #cbd5e1 !important; color: #0f172a !important; }
          .pos-highlight-22 { background-color: #e7e5e4 !important; color: #1c1917 !important; }
          .pos-highlight-23 { background-color: #fecaca !important; color: #7f1d1d !important; }
          .pos-highlight-24 { background-color: #c7d2fe !important; color: #1e1b4b !important; }
          .pos-highlight-25 { background-color: #f0fdf4 !important; color: #166534 !important; }
          .pos-highlight-26 { background-color: #dbeafe !important; color: #1e40af !important; }
          .pos-highlight-27 { background-color: #e5e7eb !important; color: #1f2937 !important; }
          .pos-highlight-28 { background-color: #ffd2e8 !important; color: #9d174d !important; }
          .pos-highlight-29 { background-color: #e2f0d9 !important; color: #2e5b1c !important; }
        </style>
      </head>
      <body>
        <div class="no-print" style="position: sticky; top: 0; left: 0; right: 0; background: #1e293b; border-bottom: 1px solid #334155; padding: 12px; display: flex; justify-content: center; gap: 12px; font-family: system-ui, sans-serif; align-items: center; z-index: 9999;">
          <span style="font-weight: bold; color: #f8fafc; font-size: 14px;">Print Helper Preview</span>
          <button onclick="window.print()" style="background: #4f46e5; color: white; border: none; padding: 8px 16px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 13px; box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1);">
            🖨️ Print / Save to PDF
          </button>
          <button onclick="window.close()" style="background: #334155; color: #f8fafc; border: 1px solid #475569; padding: 8px 16px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 13px;">
            ✕ Close Preview
          </button>
        </div>
        <div style="width: 100%; display: flex; flex-direction: column; align-items: center; padding: 20px 0;">
          ${element.innerHTML}
        </div>
        <script>
          window.addEventListener('load', () => {
            setTimeout(() => {
              window.focus();
              window.print();
            }, 350);
          });
          // Fallback timer
          setTimeout(() => {
            window.focus();
            if (!window.printAttempted) {
              window.printAttempted = true;
              window.print();
            }
          }, 800);
        </script>
      </body>
    </html>
  `);
  printWindow.document.close();
};

export default function ElectionModule({ classrooms, teachers = [] }: ElectionModuleProps) {
  // --- SCHOOL PROFILE FOR PRINT HEADERS & LOGOS ---
  const [schoolProfile, setSchoolProfile] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('tm_school_profile') || safeStorage.getItem('tm_school_profile');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {}
    return {
      schoolName: 'LA MEDALLA HIGH SCHOOL',
      schoolId: '301867',
      schoolAddress: 'La Medalla, Polangui, Albay',
      district: 'Polangui South District',
      division: 'SDO - Albay',
      region: 'Region V (Bicol)',
      schoolHeadName: '',
      schoolLogo: '',
      depedLogo: '',
      officialDocLogo: '',
      lsslgLogo: ''
    };
  });

  useEffect(() => {
    try {
      const profileRef = doc(db, 'settings', 'school_profile');
      const unsubscribe = onSnapshot(profileRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setSchoolProfile((prev: any) => ({ ...prev, ...data }));
        }
      }, (err) => {
        console.warn("Could not read school profile in ElectionModule:", err);
      });
      return () => unsubscribe();
    } catch (e) {
      console.warn("Firestore onSnapshot error:", e);
    }
  }, []);

  // --- STATE ---
  const [activeTab, setActiveTab] = useState<'setup' | 'dashboard' | 'candidates' | 'voter-data-center' | 'poll-center' | 'voting' | 'results' | 'settings' | 'lgp-checklist'>(() => {
    try {
      const savedConfig = localStorage.getItem('tm_election_config');
      if (savedConfig) {
        const parsed = JSON.parse(savedConfig);
        // If status is setup, default to setup tab. Otherwise dashboard.
        return parsed.status === 'setup' ? 'setup' : 'dashboard';
      }
    } catch (e) {}
    return 'setup'; // Default to setup for new users
  });

  const [lgpChecklist, setLgpChecklist] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('tm_election_lgp_checklist');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem('tm_election_lgp_checklist', JSON.stringify(lgpChecklist));
  }, [lgpChecklist]);
  
  const [config, setConfig] = useState<ElectionConfig>(() => {
    try {
      const saved = localStorage.getItem('tm_election_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (!parsed.votingMethod) {
          parsed.votingMethod = 'manual';
        }
        // Migration from academicYear to schoolYear
        if (parsed.academicYear && !parsed.schoolYear) {
          parsed.schoolYear = parsed.academicYear;
          delete parsed.academicYear;
        }
        return parsed;
      }
      return {
        eventName: 'Supreme Secondary Learner Government (SSLG) Election',
        schoolYear: '2026-2027',
        status: 'setup',
        votingMethod: 'manual'
      };
    } catch (e) {
      return {
        eventName: 'Supreme Secondary Learner Government (SSLG) Election',
        schoolYear: '2026-2027',
        status: 'setup',
        votingMethod: 'manual'
      };
    }
  });
  
  const [positions, setPositions] = useState<Position[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_positions');
      return saved ? JSON.parse(saved) : DEFAULT_POSITIONS;
    } catch (e) {
      return DEFAULT_POSITIONS;
    }
  });

  const [parties, setParties] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_parties');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [candidates, setCandidates] = useState<Candidate[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_candidates');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [confirmDialog, setConfirmDialog] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  const showConfirm = (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText = 'Yes, Delete',
    cancelText = 'Cancel'
  ) => {
    setConfirmDialog({
      isOpen: true,
      title,
      message,
      confirmText,
      cancelText,
      onConfirm: () => {
        onConfirm();
        setConfirmDialog(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const [editCandidateDialog, setEditCandidateDialog] = useState<{
    isOpen: boolean;
    candidateId: string;
    studentName: string;
    party: string;
  }>({
    isOpen: false,
    candidateId: '',
    studentName: '',
    party: ''
  });

  const [parsedStudents, setParsedStudents] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_parsed_students');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [votersLocked, setVotersLocked] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tm_election_voters_locked') === 'true';
    } catch (e) {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem('tm_election_voters_locked', String(votersLocked));
  }, [votersLocked]);

  // Sanitize section names to remove redundant grade prefixes (e.g. "11 - Courage" -> "Courage")
  useEffect(() => {
    if (parsedStudents.length > 0) {
      let hasChanges = false;
      const cleaned = parsedStudents.map(s => {
        let updated = { ...s };
        
        if (updated.section && typeof updated.section === 'string') {
          // Explicitly tag Courage and Honesty as Grade 11
          if (updated.section.includes("Courage - Academics") || updated.section.includes("Honesty - Academics")) {
            if (updated.gradeLevel !== "Grade 11" && updated.gradeLevel !== "11") {
              updated.gradeLevel = "Grade 11";
              hasChanges = true;
            }
          }

          // If section starts with digits matching its grade level + hyphen
          const gMatch = (updated.gradeLevel || '').match(/\d+/);
          if (gMatch) {
            const gradeNum = gMatch[0];
            // Regex to match "11 - " or "11-"
            const prefixRegex = new RegExp(`^${gradeNum}\\s*-\\s*`, 'i');
            if (prefixRegex.test(updated.section)) {
              hasChanges = true;
              updated.section = updated.section.replace(prefixRegex, '').trim();
            }
          }
          
          const prefixMatch = updated.section.match(/^(11|12|10|9|8|7)\s*-\s*/);
          if (prefixMatch) {
             hasChanges = true;
             const matchedGrade = `Grade ${prefixMatch[1]}`;
             if (!updated.gradeLevel || updated.gradeLevel === 'Unassigned' || updated.gradeLevel === '7' || updated.gradeLevel === 'Grade 7') {
               updated.gradeLevel = matchedGrade;
             }
             updated.section = updated.section.replace(/^(11|12|10|9|8|7)\s*-\s*/, '').trim();
          }
        }
        
        // Return updated if changed, else s to avoid unnecessary object creation if possible, but we just use updated here
        // to simplify, we can just compare properties.
        if (updated.section !== s.section || updated.gradeLevel !== s.gradeLevel) {
            hasChanges = true;
        }
        return updated;
      });
      if (hasChanges) {
        setParsedStudents(cleaned);
      }
    }
  }, [parsedStudents]);

  const [voterRecords, setVoterRecords] = useState<VoterRecord[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_voter_records');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [votes, setVotes] = useState<CastVote[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_votes');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [manualReturns, setManualReturns] = useState<Record<string, Record<string, number>>>(() => {
    try {
      const saved = localStorage.getItem('tm_election_manual_returns');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });

  // Ballot Printing States (Global)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [printPages, setPrintPages] = useState(1);
  const [printFilterGrade, setPrintFilterGrade] = useState('All');
  const [printFilterSection, setPrintFilterSection] = useState('All');

  // Ballot Zoom & Pan State
  const [ballotZoom, setBallotZoom] = useState(1);
  const [ballotPan, setBallotPan] = useState({ x: 0, y: 0 });
  const [ballotIsDragging, setBallotIsDragging] = useState(false);

  const resetBallotZoomPan = () => {
    setBallotZoom(1);
    setBallotPan({ x: 0, y: 0 });
  };

  const isIframe = useMemo(() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch (e) {
      return true;
    }
  }, []);

  const handlePrintTrigger = () => {
    if (isIframe) {
      printContent('.printable-ballot-pages', 'Official Ballots', true);
      return;
    }
    // Focus the current window first to ensure the printing target is correct
    window.focus();
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.error("Failed to trigger print:", err);
        printContent('.printable-ballot-pages', 'Official Ballots', true);
      }
    }, 150);
  };
  
  // Save to localStorage when changed
  useEffect(() => {
    localStorage.setItem('tm_election_config', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem('tm_election_manual_returns', JSON.stringify(manualReturns));
  }, [manualReturns]);
  useEffect(() => {
    localStorage.setItem('tm_election_positions', JSON.stringify(positions));
  }, [positions]);
  useEffect(() => {
    localStorage.setItem('tm_election_candidates', JSON.stringify(candidates));
  }, [candidates]);
  useEffect(() => {
    localStorage.setItem('tm_election_voter_records', JSON.stringify(voterRecords));
  }, [voterRecords]);
  useEffect(() => {
    localStorage.setItem('tm_election_votes', JSON.stringify(votes));
  }, [votes]);
  useEffect(() => {
    localStorage.setItem('tm_election_parties', JSON.stringify(parties));
  }, [parties]);
  useEffect(() => {
    localStorage.setItem('tm_election_parsed_students', JSON.stringify(parsedStudents));
  }, [parsedStudents]);

  // --- DERIVED DATA ---
  // The voter database is completely unlinked from Class Builder to prevent duplicate student files or rosters.
  const allStudents = parsedStudents;

  // Scrub mock voters and mock candidates on load to maintain a strictly clean voter list
  useEffect(() => {
    setParsedStudents((prev: any[]) => {
      if (!prev || prev.length === 0) return prev;
      const cleaned = prev.filter((s: any) => {
        const id = String(s.id || s.lrn || '').trim();
        return !id.startsWith('1092837482') && !id.startsWith('1102837483') && !id.startsWith('1202837484');
      });
      if (cleaned.length !== prev.length) {
        localStorage.setItem('tm_election_parsed_students', JSON.stringify(cleaned));
      }
      return cleaned;
    });

    setCandidates((prev: any[]) => {
      if (!prev || prev.length === 0) return prev;
      const cleaned = prev.filter((c: any) => {
        const id = String(c.id || '').trim();
        const studentId = String(c.studentId || '').trim();
        return !id.startsWith('cand_mock_') && !studentId.startsWith('1092837482') && !studentId.startsWith('1102837483') && !studentId.startsWith('1202837484');
      });
      if (cleaned.length !== prev.length) {
        localStorage.setItem('tm_election_candidates', JSON.stringify(cleaned));
      }
      return cleaned;
    });
  }, []);

  const availableGrades = useMemo(() => {
    const grades = new Set<string>();
    allStudents.forEach((s: any) => { if (s.gradeLevel) grades.add(s.gradeLevel); });
    return ['All', ...Array.from(grades).sort()];
  }, [allStudents]);

  const availableSections = useMemo(() => {
    const sections = new Set<string>();
    allStudents.forEach((s: any) => {
      if (printFilterGrade === 'All' || s.gradeLevel === printFilterGrade) {
        if (s.section) sections.add(s.section);
      }
    });
    return ['All', ...Array.from(sections).sort()];
  }, [allStudents, printFilterGrade]);

  const studentsToPrint = useMemo(() => {
    return allStudents.filter((s: any) => {
      const matchGrade = printFilterGrade === 'All' || s.gradeLevel === printFilterGrade;
      const matchSection = printFilterSection === 'All' || s.section === printFilterSection;
      return matchGrade && matchSection;
    });
  }, [allStudents, printFilterGrade, printFilterSection]);

  // Auto-set recommended print pages
  useEffect(() => {
    if (isPrintModalOpen && studentsToPrint.length > 0) {
      setPrintPages(Math.max(1, Math.ceil(studentsToPrint.length / 2)));
    }
  }, [isPrintModalOpen, studentsToPrint]);

  const eligibleVotersCount = allStudents.length;
  const votedCount = voterRecords.filter(r => r.hasVoted).length;
  const turnoutPercentage = eligibleVotersCount > 0 ? Math.round((votedCount / eligibleVotersCount) * 100) : 0;
  
  const addPosition = () => {
    const newPosition = {
      id: `pos_${Date.now()}`,
      name: 'New Position',
      maxWinners: 1,
      order: positions.length + 1
    };
    setPositions(prev => [...prev, newPosition]);
  };
  
  const handleRemoveCandidate = (id: string) => {
    showConfirm(
      "Remove Candidate",
      "Are you sure you want to remove this candidate? This action cannot be undone.",
      () => {
        setCandidates(prev => prev.filter((c: any) => c.id !== id));
      },
      "Yes, Remove",
      "Cancel"
    );
  };
  
  const handleEditCandidate = (id: string) => {
    const candidate = candidates.find((c: any) => c.id === id);
    if (!candidate) return;
    
    // Find student name
    const student = allStudents.find((s: any) => s.id === candidate.studentId);
    const studentName = student ? `${student.lastName}, ${student.firstName}` : `Candidate (${candidate.studentId})`;
    
    setEditCandidateDialog({
      isOpen: true,
      candidateId: id,
      studentName,
      party: candidate.party || ''
    });
  };
  
  const updatePosition = (id: string, field: string, value: any) => {
    setPositions(prev => prev.map((p: any) => p.id === id ? { ...p, [field]: value } : p));
  };

  const deletePosition = (id: string) => {
    showConfirm(
      "Delete Position",
      "Are you sure you want to delete this position? Any candidates assigned to it will remain but won't be visible in the voting sheet.",
      () => {
        setPositions(prev => prev.filter((p: any) => p.id !== id));
      },
      "Yes, Delete",
      "Cancel"
    );
  };

  const movePosition = (index: number, direction: 'up' | 'down') => {
    setPositions(prev => {
      const newPositions = [...prev];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= newPositions.length) return prev;
      
      [newPositions[index], newPositions[targetIndex]] = [newPositions[targetIndex], newPositions[index]];
      
      // Update order property
      return newPositions.map((p, i) => ({ ...p, order: i + 1 }));
    });
  };

  const handleLoadMockData = () => {
    // Set default positions and partylists only (no mock voters or mock candidates)
    setPositions(DEFAULT_POSITIONS);
    setParties(['Aksyon Party', 'Sulong Koalisyon', 'Independent']);
    alert("Default SSLG positions and partylists initialized! You can now register candidates from your clean voter registry.");
  };

  const handleUnloadMockData = () => {
    localStorage.removeItem('tm_election_backup_before_mock');
    setCandidates((prev: any) => prev.filter((c: any) => {
      const id = String(c.id || '').trim();
      const studentId = String(c.studentId || '').trim();
      return !id.startsWith('cand_mock_') && !studentId.startsWith('1092837482') && !studentId.startsWith('1102837483') && !studentId.startsWith('1202837484');
    }));
    setParsedStudents((prev: any[]) => prev.filter((s: any) => {
      const id = String(s.id || s.lrn || '').trim();
      return !id.startsWith('1092837482') && !id.startsWith('1102837483') && !id.startsWith('1202837484');
    }));
    setVotes([]);
    alert("Mock candidates and mock voters have been permanently purged from the election database.");
  };

  const handleResetData = () => {
    if (votersLocked) {
      alert("The Voter Registry is currently locked. To protect against accidental database deletion, you must unlock the registry first under the Voter's Data Center tab.");
      return;
    }
    showConfirm(
      "Reset Election Database",
      "WARNING: This will permanently delete ALL election data (including configured positions, registered parties, candidates, voter records, votes cast, and manual returns). This action is irreversible.",
      () => {
        const p = prompt("Type 'RESET' to confirm deletion:");
        if (p === 'RESET') {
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
          
          setPositions(DEFAULT_POSITIONS);
          setParties([]);
          setCandidates([]);
          setVoterRecords([]);
          setVotes([]);
          setManualReturns({});
          setParsedStudents([]);
          setConfig({
            eventName: 'Supreme Secondary Learner Government (SSLG) Election',
            schoolYear: '2026-2027',
            status: 'setup',
            votingMethod: 'manual'
          });
          setActiveTab('setup');
          alert("All election database records have been reset successfully!");
          window.location.reload();
        } else {
          alert("Reset cancelled. Confirmation phrase did not match 'RESET'.");
        }
      },
      "Yes, Reset Everything",
      "No, Keep Data"
    );
  };

  // Render components based on activeTab
  const renderDashboard = () => (
    <div className="space-y-6">
      {config.status === 'setup' && (
        <div className="bg-gradient-to-br from-indigo-600 to-violet-700 rounded-3xl p-8 text-white shadow-xl shadow-indigo-900/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-8 opacity-10 group-hover:scale-110 transition-transform duration-500">
            <Settings size={120} />
          </div>
          <div className="relative z-10">
            <h3 className="text-3xl font-black mb-3">Election Setup Required</h3>
            <p className="text-indigo-100 mb-6 max-w-xl text-lg leading-relaxed">
              Your Campus Election Center is ready but needs initialization. Follow the setup wizard to define positions, import voters, and open registration.
            </p>
            <button 
              onClick={() => setActiveTab('setup')}
              className="px-8 py-3.5 bg-white text-indigo-700 rounded-2xl font-black text-lg hover:bg-indigo-50 transition-all flex items-center gap-3 shadow-lg"
            >
              <Settings size={22} className="animate-spin-slow" />
              Launch Setup Wizard
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center mb-3">
            <Users size={24} />
          </div>
          <h3 className="text-3xl font-black text-white">{eligibleVotersCount}</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">Eligible Voters</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center mb-3">
            <CheckCircle size={24} />
          </div>
          <h3 className="text-3xl font-black text-white">{votedCount}</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">Votes Cast</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-sky-500/10 text-sky-400 rounded-full flex items-center justify-center mb-3">
            <BarChart3 size={24} />
          </div>
          <h3 className="text-3xl font-black text-white">{turnoutPercentage}%</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">Voter Turnout</p>
        </div>
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 bg-amber-500/10 text-amber-400 rounded-full flex items-center justify-center mb-3">
            <Flag size={24} />
          </div>
          <h3 className="text-3xl font-black text-white">{candidates.length}</h3>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">Registered Candidates</p>
        </div>
      </div>
      
      {config.votingMethod !== 'terminal' && (
        <div className="bg-indigo-600/10 border border-indigo-500/30 rounded-2xl p-5 flex gap-4 items-start">
          <Printer className="text-indigo-400 shrink-0 mt-0.5" size={20} />
          <div>
            <h4 className="text-sm font-bold text-white mb-1">Manual Paper-Based Voting Active</h4>
            <p className="text-xs text-slate-400 leading-relaxed mb-3">
              This election is configured for manual/paper voting. Print official A4 ballots and voters registries from the <strong>Poll Center</strong> tab, then encode the physical tally sheets (Election Returns) under the <strong>Real-Time Canvassing</strong> tab to aggregate and audit voters' results.
            </p>
            <div className="flex gap-2">
              <button 
                onClick={() => setActiveTab('poll-center')} 
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all"
              >
                Go to Poll Center (Print Ballots & Registries)
              </button>
              <button 
                onClick={() => setActiveTab('results')} 
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-all"
              >
                Go to Canvassing (Encode Returns)
              </button>
            </div>
          </div>
        </div>
      )}
      
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-lg font-black text-white mb-4">Election Status: <span className="text-indigo-400 uppercase">{config.status}</span></h3>
        <div className="flex flex-wrap gap-4">
          <button 
            onClick={() => setConfig({...config, status: 'setup'})}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${config.status === 'setup' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
          >
            Setup Phase
          </button>
          <button 
            onClick={() => setConfig({...config, status: 'registration'})}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${config.status === 'registration' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
          >
            Candidate Registration
          </button>
          <button 
            onClick={() => setConfig({...config, status: 'voting'})}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${config.status === 'voting' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
          >
            Active Voting
          </button>
          <button 
            onClick={() => setConfig({...config, status: 'closed'})}
            className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${config.status === 'closed' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}
          >
            Election Closed
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-full flex flex-col bg-slate-950">
      {/* Header */}
      <div className="flex-none p-6 border-b border-slate-800/60 bg-slate-900/40">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 max-w-7xl mx-auto w-full">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-rose-500/10 rounded-xl text-rose-500 border border-rose-500/20">
                <Vote size={24} />
              </div>
              <h1 className="text-2xl font-black text-white tracking-tight">Campus Election Center</h1>
            </div>
            <p className="text-sm text-slate-400 font-medium">
              Central data center for campus elections. Manage candidates, voting, and official canvassing.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden flex flex-col max-w-7xl mx-auto w-full p-6">
        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto pb-4 mb-2 flex-none scrollbar-hide border-b border-slate-800/60">
          {[
            { id: 'setup', label: 'Setup Wizard', icon: Settings },
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'lgp-checklist', label: 'LGP Compliance Checklist', icon: ClipboardCheck },
            { id: 'candidates', label: 'Candidates', icon: UserPlus },
            { id: 'voter-data-center', label: 'Voter\'s Data Center', icon: Users },
            { id: 'poll-center', label: 'Poll Center', icon: Search },
            ...(config.votingMethod === 'terminal' ? [{ id: 'voting', label: 'Voting Terminal (Ballot)', icon: Vote }] : []),
            { id: 'results', label: 'Real-Time Canvassing', icon: BarChart3 },
            { id: 'settings', label: 'Election Settings', icon: Settings },
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                  activeTab === tab.id 
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/20' 
                    : 'bg-slate-800/50 text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon size={16} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Area */}
        <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
          {activeTab === 'setup' && <SetupTab 
            config={config} 
            setConfig={setConfig} 
            positions={positions} 
            setPositions={setPositions} 
            allStudents={allStudents} 
            voterRecords={voterRecords} 
            setVoterRecords={setVoterRecords} 
            setActiveTab={setActiveTab}
            addPosition={addPosition}
            showConfirm={showConfirm}
            handleResetData={handleResetData}
            votersLocked={votersLocked}
          />}
          {activeTab === 'dashboard' && renderDashboard()}
          {activeTab === 'lgp-checklist' && <LgpChecklistTab lgpChecklist={lgpChecklist} setLgpChecklist={setLgpChecklist} schoolProfile={schoolProfile} />}
          {activeTab === 'candidates' && <CandidatesTab 
            config={config} 
            candidates={candidates} 
            setCandidates={setCandidates} 
            positions={positions} 
            setPositions={setPositions} 
            parties={parties} 
            setParties={setParties} 
            parsedStudents={parsedStudents} 
            setParsedStudents={setParsedStudents} 
            allStudents={allStudents} 
            setActiveTab={setActiveTab} 
            handleRemoveCandidate={handleRemoveCandidate} 
            handleEditCandidate={handleEditCandidate} 
            handleLoadMockData={handleLoadMockData} 
            handleUnloadMockData={handleUnloadMockData} 
            showConfirm={showConfirm}
            setIsPrintModalOpen={setIsPrintModalOpen}
            printPages={printPages}
            setPrintPages={setPrintPages}
            printFilterGrade={printFilterGrade}
            setPrintFilterGrade={setPrintFilterGrade}
            printFilterSection={printFilterSection}
            setPrintFilterSection={setPrintFilterSection}
            handleResetData={handleResetData}
            votersLocked={votersLocked}
            schoolProfile={schoolProfile}
          />}
          {activeTab === 'voter-data-center' && <VotersDataCenterTab parsedStudents={parsedStudents} setParsedStudents={setParsedStudents} handleUnloadMockData={handleUnloadMockData} showConfirm={showConfirm} votersLocked={votersLocked} setVotersLocked={setVotersLocked} />}
          {activeTab === 'poll-center' && <PollCenterTab 
            allStudents={allStudents} 
            config={config} 
            setIsPrintModalOpen={setIsPrintModalOpen}
            schoolProfile={schoolProfile}
          />}
          {activeTab === 'voting' && <VotingTab config={config} positions={positions} candidates={candidates} allStudents={allStudents} voterRecords={voterRecords} setVoterRecords={setVoterRecords} votes={votes} setVotes={setVotes} showConfirm={showConfirm} />}
          {activeTab === 'results' && <ResultsTab config={config} positions={positions} candidates={candidates} votes={votes} allStudents={allStudents} voterRecords={voterRecords} manualReturns={manualReturns} setManualReturns={setManualReturns} showConfirm={showConfirm} schoolProfile={schoolProfile} />}
          {activeTab === 'settings' && <SettingsTab 
            config={config} 
            setConfig={setConfig} 
            positions={positions} 
            setPositions={setPositions} 
            parties={parties} 
            setParties={setParties} 
            setActiveTab={setActiveTab} 
            addPosition={addPosition}
            updatePosition={updatePosition}
            deletePosition={deletePosition}
            movePosition={movePosition}
            showConfirm={showConfirm}
            teachers={teachers}
            parsedStudents={parsedStudents}
            handleResetData={handleResetData}
            votersLocked={votersLocked}
            schoolProfile={schoolProfile}
            setSchoolProfile={setSchoolProfile}
          />}
        </div>
      </div>

      {/* Ballot Print Preview Modal */}
      <AnimatePresence>
        {isPrintModalOpen && (
          <div 
            id="print-preview-modal"
            className="fixed inset-0 z-[60] overflow-y-auto pt-0 p-4 md:pt-0 md:p-6 flex flex-col items-center select-none"
            style={{ backgroundColor: '#f4f4f5', color: '#000000', colorScheme: 'light' }}
          >
            <style dangerouslySetInnerHTML={{__html: `
              /* AGGRESSIVE LIGHT MODE ENFORCEMENT */
              #print-preview-modal, 
              #print-preview-modal * {
                color-scheme: light !important;
                -webkit-print-color-adjust: exact !important;
                print-color-adjust: exact !important;
              }
              #print-preview-modal select, #print-preview-modal input {
                color: #1e293b !important;
                background-color: #f8fafc !important;
              }

              #print-preview-modal {
                background-color: #f8fafc !important; /* Very light background for screen view */
                color: #000000 !important;
              }

              .A4-sheet {
                background-color: #ffffff !important;
                color: #000000 !important;
                box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.1) !important;
                border: 1px solid #e2e8f0 !important;
                margin-bottom: 3rem !important;
              }

              /* Force ALL elements inside the A4 sheet to have white background and black text */
              .A4-sheet, 
              .A4-sheet div, 
              .A4-sheet span, 
              .A4-sheet p, 
              .A4-sheet h1, 
              .A4-sheet h2, 
              .A4-sheet h3, 
              .A4-sheet h4, 
              .A4-sheet h5, 
              .A4-sheet h6 {
                background-color: transparent !important;
                color: #000000 !important;
                border-color: #000000 !important;
                box-shadow: none !important;
                text-shadow: none !important;
              }

              /* Position highlights (using specific selector to bypass blanket transparent rule) */
              .A4-sheet .pos-highlight-0 { background-color: #fef08a !important; color: #713f12 !important; }
              .A4-sheet .pos-highlight-1 { background-color: #bfdbfe !important; color: #1e3a8a !important; }
              .A4-sheet .pos-highlight-2 { background-color: #a7f3d0 !important; color: #064e3b !important; }
              .A4-sheet .pos-highlight-3 { background-color: #fecdd3 !important; color: #881337 !important; }
              .A4-sheet .pos-highlight-4 { background-color: #fed7aa !important; color: #7c2d12 !important; }
              .A4-sheet .pos-highlight-5 { background-color: #ddd6fe !important; color: #4c1d95 !important; }
              .A4-sheet .pos-highlight-6 { background-color: #99f6e4 !important; color: #115e59 !important; }
              .A4-sheet .pos-highlight-7 { background-color: #bae6fd !important; color: #0c4a6e !important; }
              .A4-sheet .pos-highlight-8 { background-color: #d9f99d !important; color: #365314 !important; }
              .A4-sheet .pos-highlight-9 { background-color: #f5d0fe !important; color: #701a75 !important; }
              .A4-sheet .pos-highlight-10 { background-color: #a5f3fc !important; color: #083344 !important; }
              .A4-sheet .pos-highlight-11 { background-color: #ffe4e6 !important; color: #9f1239 !important; }
              .A4-sheet .pos-highlight-12 { background-color: #e0f2fe !important; color: #0369a1 !important; }
              .A4-sheet .pos-highlight-13 { background-color: #ede9fe !important; color: #5b21b6 !important; }
              .A4-sheet .pos-highlight-14 { background-color: #ccfbf1 !important; color: #115e59 !important; }
              .A4-sheet .pos-highlight-15 { background-color: #fbcfe8 !important; color: #831843 !important; }
              .A4-sheet .pos-highlight-16 { background-color: #fef9c3 !important; color: #854d0e !important; }
              .A4-sheet .pos-highlight-17 { background-color: #ffedd5 !important; color: #9a3412 !important; }
              .A4-sheet .pos-highlight-18 { background-color: #e9d5ff !important; color: #581c87 !important; }
              .A4-sheet .pos-highlight-19 { background-color: #fae8ff !important; color: #86198f !important; }
              .A4-sheet .pos-highlight-20 { background-color: #d1fae5 !important; color: #065f46 !important; }
              .A4-sheet .pos-highlight-21 { background-color: #cbd5e1 !important; color: #0f172a !important; }
              .A4-sheet .pos-highlight-22 { background-color: #e7e5e4 !important; color: #1c1917 !important; }
              .A4-sheet .pos-highlight-23 { background-color: #fecaca !important; color: #7f1d1d !important; }
              .A4-sheet .pos-highlight-24 { background-color: #c7d2fe !important; color: #1e1b4b !important; }
              .A4-sheet .pos-highlight-25 { background-color: #f0fdf4 !important; color: #166534 !important; }
              .A4-sheet .pos-highlight-26 { background-color: #dbeafe !important; color: #1e40af !important; }
              .A4-sheet .pos-highlight-27 { background-color: #e5e7eb !important; color: #1f2937 !important; }
              .A4-sheet .pos-highlight-28 { background-color: #ffd2e8 !important; color: #9d174d !important; }
              .A4-sheet .pos-highlight-29 { background-color: #e2f0d9 !important; color: #2e5b1c !important; }

              /* Specific container for the sheet to ensure white background */
              .A4-sheet {
                background-color: #ffffff !important;
              }

              @media print {
                @page { margin: 0; size: A4 landscape; }
                html, body {
                  background-color: #ffffff !important;
                  color: #000000 !important;
                  margin: 0 !important;
                  padding: 0 !important;
                  width: 297mm !important;
                  height: 210mm !important;
                }
                .no-print { display: none !important; }
                #print-preview-modal {
                  position: static !important;
                  padding: 0 !important;
                  margin: 0 !important;
                  background-color: #ffffff !important;
                }
                .A4-sheet {
                  margin: 0 !important;
                  padding: 0 !important;
                  border: none !important;
                  box-shadow: none !important;
                  width: 297mm !important;
                  height: 210mm !important;
                  page-break-after: always !important;
                  break-after: page !important;
                }
              }
            `}} />

            {/* Navigation / Control Sticky Bar */}
            <div className="no-print w-full max-w-[297mm] bg-white border border-slate-200/80 p-2 px-3 md:py-2 md:px-4 rounded-b-xl text-black sticky top-0 z-20 flex flex-col lg:flex-row justify-between items-center gap-3 mb-3 shadow-md">
              <div className="flex items-center gap-2 flex-1 min-w-0 w-full lg:w-auto">
                <Printer size={15} className="text-indigo-600 shrink-0" />
                <div className="flex items-baseline gap-2 truncate">
                  <h3 className="text-xs md:text-sm font-black text-slate-900 truncate">
                    Ballot Print Preview
                  </h3>
                  <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap">
                    {studentsToPrint.length} voters ({Math.ceil(studentsToPrint.length / 2)} sheets)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto justify-between lg:justify-end shrink-0">
                {/* Filters */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Grade</span>
                    <select 
                      value={printFilterGrade}
                      onChange={(e) => { setPrintFilterGrade(e.target.value); setPrintFilterSection('All'); }}
                      className="bg-slate-50 border border-slate-200 text-slate-800 text-[10px] font-bold px-1.5 py-0.5 rounded-lg outline-none focus:border-indigo-500 h-7 min-w-[65px]"
                    >
                      {availableGrades.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Sec</span>
                    <select 
                      value={printFilterSection}
                      onChange={(e) => setPrintFilterSection(e.target.value)}
                      className="bg-slate-50 border border-slate-200 text-slate-800 text-[10px] font-bold px-1.5 py-0.5 rounded-lg outline-none focus:border-indigo-500 h-7 min-w-[85px]"
                    >
                      {availableSections.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Sheets</span>
                  <div className="flex items-center bg-slate-50 px-1 h-7 rounded-lg border border-slate-200">
                    <input 
                      type="number" 
                      min={1} 
                      max={500}
                      value={printPages}
                      onChange={(e) => setPrintPages(Math.max(1, parseInt(e.target.value) || 1))}
                      className="bg-transparent text-slate-800 font-bold text-[10px] w-7 text-center outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <ZoomControls zoom={ballotZoom} setZoom={setBallotZoom} onReset={resetBallotZoomPan} />
                </div>

                <div className="flex items-center gap-1.5">
                  {isIframe && (
                    <a 
                      href={typeof window !== 'undefined' ? window.location.href : '#'} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="px-2.5 py-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all h-7 shadow-sm"
                      title="Open in a New Tab to print without iframe restrictions"
                    >
                      <span>New Tab</span> ↗
                    </a>
                  )}
                  <button 
                    onClick={handlePrintTrigger}
                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 shadow-sm transition-all h-7 cursor-pointer"
                  >
                    <Printer size={12} /> Save PDF / Print
                  </button>
                  <button 
                    onClick={() => setIsPrintModalOpen(false)}
                    className="px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-black rounded-lg transition-all h-7 flex items-center justify-center border border-slate-200 w-7 cursor-pointer"
                    title="Close Preview"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Print Settings Warning Tip */}
            <div className="no-print w-full max-w-[297mm] bg-amber-500/5 border border-amber-500/10 text-amber-900/80 p-3 rounded-xl text-[11px] flex gap-2 items-start mb-6">
              <AlertCircle size={16} className="text-amber-600 flex-none mt-0.5 opacity-60" />
              <div>
                <strong className="font-bold">PRINT ALIGNMENT TIP:</strong> To make sure ballots fit perfectly on the paper, in your browser's Print Dialog, set <strong>Orientation</strong> to <span className="underline">Landscape</span>, <strong>Margins</strong> to <span className="underline">None</span> (0 margin), and <strong>Scale</strong> to <span className="underline">100%</span>.
              </div>
            </div>

            {/* Renderable Ballot Area (Visible in print) */}
            <ZoomableCanvas
              zoom={ballotZoom}
              setZoom={setBallotZoom}
              pan={ballotPan}
              setPan={setBallotPan}
              isDragging={ballotIsDragging}
              setIsDragging={setBallotIsDragging}
            >
              <div className="printable-ballot-pages w-full flex flex-col items-center">
              {Array.from({ length: printPages }).map((_, pageIdx) => (
                <div 
                  key={pageIdx} 
                  className="A4-sheet w-[297mm] h-[210mm] p-0 grid grid-cols-[1fr_0.5in_1fr] gap-0 relative overflow-hidden mb-8 shadow-2xl shrink-0 border border-slate-300"
                  style={{ backgroundColor: '#ffffff', color: '#000000', colorScheme: 'light' }}
                >
                  {[0, 1].map((colIdx) => {
                    const columnKey = colIdx === 0 ? 'A' : 'B';
                    const studentIdx = pageIdx * 2 + colIdx;
                    const student = studentsToPrint[studentIdx];
                    // Create a unique ballot number that is NOT the LRN for anonymity
                    const ballotNo = student 
                      ? `112005-${studentIdx + 1}` 
                      : `VOID-${pageIdx + 1}${columnKey}`;

                    return (
                      <React.Fragment key={columnKey}>
                        {colIdx === 1 && (
                          /* 0.5" Gutter with Clean White Background & Center Cutting Guide */
                          <div 
                            className="w-[0.5in] h-[210mm] bg-white flex flex-col items-center justify-between py-6 relative border-x border-dashed border-gray-300 select-none overflow-hidden shrink-0"
                            style={{ backgroundColor: '#ffffff', color: '#000000' }}
                          >
                            {/* Vertical Center Cutting Line */}
                            <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 border-r border-dashed border-gray-400"></div>
                            {/* Top Scissors */}
                            <div className="z-10 bg-white px-1 text-black text-[11px] font-bold">✂</div>
                            {/* Center Vertical Cut Label */}
                            <div 
                              className="z-10 bg-white py-1 px-0.5 text-black text-[7px] font-extrabold tracking-widest uppercase flex items-center gap-2"
                              style={{ writingMode: 'vertical-lr', transform: 'rotate(180deg)' }}
                            >
                              <span>✂</span>
                              <span>CENTER CUTTING GUIDE</span>
                              <span>✂</span>
                            </div>
                            {/* Bottom Scissors */}
                            <div className="z-10 bg-white px-1 text-black text-[11px] font-bold">✂</div>
                          </div>
                        )}

                        <div 
                          className="p-3.5 flex flex-col justify-between overflow-hidden select-none h-[210mm] box-border relative"
                          style={{ backgroundColor: '#ffffff', color: '#000000' }}
                        >
                          <div className="text-center border-b border-black pb-1 mb-1 flex-none relative">
                            <div className="flex items-center justify-between gap-1 mb-0.5">
                              <div className="flex items-center gap-0.5">
                                {(schoolProfile?.sslgLogo || schoolProfile?.lsslgLogo || config?.sslgLogo) ? (
                                  <img src={schoolProfile?.sslgLogo || schoolProfile?.lsslgLogo || config?.sslgLogo} alt="SSLG" className="h-6 w-auto object-contain" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-[8px] font-black text-black border border-black px-0.5">SSLG</span>
                                )}
                                {schoolProfile?.schoolLogo && (
                                  <img src={schoolProfile.schoolLogo} alt="School" className="h-6 w-auto object-contain" referrerPolicy="no-referrer" />
                                )}
                              </div>
                              <div className="text-center leading-none">
                                <p className="font-bold text-[8px] tracking-tight text-black uppercase">
                                  Republic of the Philippines • Dept. of Education
                                </p>
                                <p className="font-bold text-[8px] text-black uppercase">
                                  {schoolProfile?.region || 'Region V (Bicol)'} • {schoolProfile?.division || 'SDO - Albay'}
                                </p>
                                <p className="font-extrabold text-[9px] text-black uppercase mt-0.5">
                                  {schoolProfile?.schoolName || 'LA MEDALLA HIGH SCHOOL'} (ID: {schoolProfile?.schoolId || '301867'})
                                </p>
                              </div>
                              <div className="flex items-center gap-0.5">
                                {schoolProfile?.depedLogo ? (
                                  <img src={schoolProfile.depedLogo} alt="DepEd" className="h-6 w-auto object-contain" referrerPolicy="no-referrer" />
                                ) : (
                                  <span className="text-[8px] font-bold text-black border border-black px-0.5">DepEd</span>
                                )}
                              </div>
                            </div>
                            <h5 className="font-extrabold text-[10px] uppercase tracking-wide leading-tight text-black border-t border-black/30 pt-0.5">
                              {config.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}
                            </h5>
                            <h4 className="font-black text-[13px] uppercase tracking-widest text-black my-0.5 leading-none">
                              ★ OFFICIAL BALLOT ★
                            </h4>
                            <div className="flex justify-between items-center text-[9px] text-black font-mono mt-0.5 px-1 font-bold">
                              <span>S.Y. {config.schoolYear || '2026-2027'}</span>
                              <span className="border border-black px-1 rounded uppercase">BALLOT ID: {ballotNo}</span>
                            </div>
                            
                            {student && (
                              <div className="mt-1 pt-0.5 border-t border-dashed border-black/20 text-left">
                                <div className="flex justify-between items-center">
                                  <div className="flex gap-2">
                                    <span className="text-[9px] font-black text-black border border-black px-1 rounded uppercase tracking-tighter">GRADE {student.gradeLevel}</span>
                                    <span className="text-[9px] font-black text-black border border-black px-1 rounded uppercase tracking-tighter">{student.section}</span>
                                  </div>
                                  <span className="text-[8px] font-bold text-black/50 italic">OFFICIAL BALLOT COPY</span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="text-[9px] leading-none text-black px-1.5 py-1 rounded border border-black mb-1 flex-none bg-transparent flex items-center justify-center gap-1.5">
                            <strong className="font-black uppercase">VOTING DIRECTIONS:</strong>
                            <span>Completely darken/shade the bubble preceding the name of your chosen candidates.</span>
                          </div>

                          {/* Single Column Layout for Positions, 2 Columns for Candidates */}
                          <div className="space-y-2 my-1 flex-1 min-h-0 overflow-y-auto pr-1 leading-tight">
                            {positions.map((pos: any, idx: number) => {
                              const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
                              const lightTones = [
                                'bg-yellow-100 text-yellow-900',
                                'bg-blue-100 text-blue-900',
                                'bg-emerald-100 text-emerald-900',
                                'bg-rose-100 text-rose-900',
                                'bg-orange-100 text-orange-900',
                                'bg-violet-100 text-violet-900',
                                'bg-teal-100 text-teal-900',
                                'bg-sky-100 text-sky-900',
                                'bg-lime-100 text-lime-900',
                                'bg-fuchsia-100 text-fuchsia-900',
                                'bg-cyan-100 text-cyan-900',
                                'bg-red-100 text-red-900',
                                'bg-sky-50 text-sky-800',
                                'bg-purple-100 text-purple-900',
                                'bg-teal-50 text-teal-800',
                                'bg-pink-100 text-pink-900',
                                'bg-yellow-50 text-yellow-800',
                                'bg-orange-50 text-orange-800',
                                'bg-purple-50 text-purple-800',
                                'bg-fuchsia-50 text-fuchsia-800',
                                'bg-emerald-50 text-emerald-800',
                                'bg-slate-100 text-slate-800',
                                'bg-stone-100 text-stone-800',
                                'bg-rose-50 text-rose-800',
                                'bg-indigo-100 text-indigo-900',
                                'bg-green-100 text-green-900',
                                'bg-blue-50 text-blue-800',
                                'bg-gray-200 text-gray-800',
                                'bg-pink-50 text-pink-800',
                                'bg-green-50 text-green-800',
                              ];
                              const highlightClass = `pos-highlight-${idx % 30}`;
                              const toneClass = lightTones[idx % lightTones.length];
                              return (
                                <div key={pos.id} className="space-y-1">
                                  <h6 className="font-extrabold uppercase text-[9.5px] tracking-tight flex justify-center items-center text-center pb-0.5 border-b border-black/10">
                                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm ${highlightClass} ${toneClass}`}>
                                      <span>{pos.name}</span>
                                      <span className="text-[8px] opacity-85 font-black">({pos.maxWinners > 1 ? `Vote for up to ${pos.maxWinners}` : 'Vote 1'})</span>
                                    </span>
                                  </h6>
                                  <div className="grid grid-cols-2 gap-x-2 gap-y-1 pl-0.5 pt-0.5">
                                    {posCandidates.length === 0 ? (
                                      <p className="text-[8.5px] italic text-black/40 col-span-2">No candidates</p>
                                    ) : (
                                      posCandidates.map((cand: any) => {
                                        const s = allStudents.find((st: any) => st.id === cand.studentId);
                                        return (
                                          <div key={cand.id} className="flex items-center gap-1.5 py-0.5 min-w-0">
                                            {/* Egg-shaped / Oval OMR shading bubble */}
                                            <div className="w-[18px] h-[11px] rounded-[50%] border-[1.5px] border-black flex-none bg-white"></div>
                                            <span className="truncate text-[11px] font-bold text-black leading-tight">
                                              {s ? `${s.lastName.toUpperCase()}, ${s.firstName}` : 'Unknown'}
                                              <span className="text-[8.5px] text-black/75 font-normal ml-1">({cand.party})</span>
                                            </span>
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          <div className="border-t border-dashed border-black/30 my-1 pt-1 text-center flex-none">
                            <p className="text-[8.5px] tracking-widest text-black/60 uppercase font-bold">
                              ✂ - - - - - DETACHABLE AUDIT SLIP / VOTER RECEIPT - - - - - ✂
                            </p>
                          </div>

                        <div className="grid grid-cols-12 gap-2 mt-1 text-[9px] leading-tight flex-none items-center">
                          <div className="col-span-9 space-y-1.5 pr-1">
                            <div className="flex justify-between items-center border-b border-black/20 pb-0.5">
                              <p className="font-black text-[9.5px] uppercase text-black tracking-wide">Official Voter Registry</p>
                              <span className="font-mono font-bold text-[8.5px] text-black border border-black px-1.5 py-0.2 rounded uppercase">
                                BALLOT ID: {ballotNo}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-0.5">
                              <div className="flex flex-col justify-end">
                                <span className="text-black/70 text-[8px] font-bold">Printed Full Name:</span>
                                <div className="border-b border-black min-h-[14px] mt-0.5 w-full font-black uppercase text-[10px] text-center truncate">
                                  {student ? `${student.lastName}, ${student.firstName}` : ''}
                                </div>
                              </div>
                              <div className="flex flex-col justify-end">
                                <span className="text-black/70 text-[8px] font-bold">Voter Signature:</span>
                                <div className="border-b border-black h-[14px] mt-0.5 w-full"></div>
                              </div>
                            </div>
                          </div>

                          <div className="col-span-3 flex flex-col items-center justify-center">
                            <div className="w-14 h-14 border border-black/60 border-dashed flex flex-col items-center justify-center p-1 bg-transparent text-center leading-none">
                              <span className="text-[7.5px] font-bold uppercase text-gray-400 tracking-wider">THUMBMARK</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
              ))}
              </div>
            </ZoomableCanvas>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Confirmation Dialog */}
      {confirmDialog.isOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-black text-white mb-2">{confirmDialog.title}</h3>
            <p className="text-sm text-slate-400 mb-6 leading-relaxed">{confirmDialog.message}</p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDialog(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm transition-all"
              >
                {confirmDialog.cancelText || 'Cancel'}
              </button>
              <button
                onClick={confirmDialog.onConfirm}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl font-bold text-sm transition-all"
              >
                {confirmDialog.confirmText || 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Candidate Dialog */}
      {editCandidateDialog.isOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-black text-white mb-4">Edit Candidate</h3>
            
            <div className="space-y-4 mb-6">
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Candidate Name</label>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-slate-300 font-medium text-sm">
                  {editCandidateDialog.studentName}
                </div>
              </div>
              
              <div>
                <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Party/Partylist</label>
                <select
                  value={editCandidateDialog.party}
                  onChange={(e) => setEditCandidateDialog(prev => ({ ...prev, party: e.target.value }))}
                  className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500 text-sm"
                >
                  {parties.length === 0 && <option value="">No parties defined</option>}
                  {parties.map((p: string) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setEditCandidateDialog(prev => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold text-sm transition-all"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setCandidates((prev: any) => prev.map((c: any) => 
                    c.id === editCandidateDialog.candidateId ? { ...c, party: editCandidateDialog.party } : c
                  ));
                  setEditCandidateDialog(prev => ({ ...prev, isOpen: false }));
                }}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm transition-all"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- SUB-COMPONENTS ---

// LGP Compliance Checklist Tab Component
function LgpChecklistTab({ lgpChecklist, setLgpChecklist, schoolProfile }: { lgpChecklist: Record<string, boolean>; setLgpChecklist: React.Dispatch<React.SetStateAction<Record<string, boolean>>>; schoolProfile?: any }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'required' | 'completed' | 'pending'>('all');
  const [activeCategory, setActiveCategory] = useState<string>('All');

  const LGP_CHECKLIST_ITEMS = useMemo(() => [
    {
      id: 'lgp_timeline_exam',
      category: '1. Timing & Windows',
      title: 'Post-Term 2 Exam Scheduling',
      description: 'Verify that the school-based elections are scheduled during the two-week period immediately following the Term 2 Examination of the current school year.',
      type: 'required',
      badge: 'DepEd Rule'
    },
    {
      id: 'lgp_timeline_window',
      category: '1. Timing & Windows',
      title: 'School-Based Election Window',
      description: 'Ensure the school election is conducted within the indicative window (typically late January to mid-February, e.g., Jan 26–Feb 13).',
      type: 'indicative',
      badge: 'Jan 26 - Feb 13'
    },
    {
      id: 'lgp_timeline_federation',
      category: '1. Timing & Windows',
      title: 'District/Division Federation Coordination',
      description: 'Ensure preparation and alignment for District/Division Federation elections scheduled in the following two weeks (mid-February to early March).',
      type: 'indicative',
      badge: 'Mid-Feb - Early Mar'
    },
    {
      id: 'lgp_timeline_regional',
      category: '1. Timing & Windows',
      title: 'Regional Federation Alignment',
      description: 'Align results and submit reports ahead of the Regional Federation elections scheduled for mid-to-late March.',
      type: 'indicative',
      badge: 'Mid - Late Mar'
    },
    {
      id: 'lgp_comea_establish',
      category: '2. LG COMEA Setup',
      title: 'Establish Independent LG COMEA student body',
      description: 'Appoint student commissioners and define committee tasks. The LG COMEA must organize, manage, and facilitate the election independently.',
      type: 'required',
      badge: 'LGEAC Mandated'
    },
    {
      id: 'lgp_comea_adviser',
      category: '2. LG COMEA Setup',
      title: 'Designate SELG/SSLG Teacher-Adviser',
      description: 'Ensure the designated Teacher-Adviser and School Head are assigned to supervise but not directly run the LG COMEA operations.',
      type: 'required',
      badge: 'Supervisory Rule'
    },
    {
      id: 'lgp_coc_filing',
      category: '3. COC Filing & Qualifications',
      title: 'Establish COC Filing Guidelines',
      description: 'Release official Certificate of Candidacy (COC) templates and set submission deadlines for interested learners.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_coc_evaluation',
      category: '3. COC Filing & Qualifications',
      title: 'Evaluate Qualifications against LGEAC Criteria',
      description: 'The LG COMEA must evaluate COCs for: actively enrolled status, academic standing, and good moral character as mandated by DepEd.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_coc_publication',
      category: '3. COC Filing & Qualifications',
      title: 'Publish Final Official List of Candidates',
      description: 'Once qualified, post the certified official candidate roster in prominent school bulletin boards or official digital spaces.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_campaign_period',
      category: '4. Campaigning & Forum',
      title: 'Enforce Controlled Campaign Period',
      description: 'Set a dedicated, short campaign window. Strictly enforce the LGEAC prohibition against commercialized, expensive, or extravagant campaign materials.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_campaign_miting',
      category: '4. Campaigning & Forum',
      title: 'Organize School Miting de Avance & Forum',
      description: 'Coordinate a public forum or presidential/representational debates where candidates can address the student body and present platforms.',
      type: 'required',
      badge: 'Student Voice'
    },
    {
      id: 'lgp_voting_secret',
      category: '5. Polling & Tallying',
      title: 'Ensure Secret Balloting & Fair Counting',
      description: 'Provide secure physical polling stations (manual voting) or secure terminal interfaces (digital voting) to guarantee voter confidentiality.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_voting_registry',
      category: '5. Polling & Tallying',
      title: 'Print Voters Registry & Poll Center Checklist',
      description: 'Utilize official voter list registries and secure digital/paper canvassing sheets to track voter turnout and verify tallies.',
      type: 'required',
      badge: 'LGEAC Rule'
    },
    {
      id: 'lgp_proclaim_oath',
      category: '6. Proclamation & Governance',
      title: 'LG COMEA Proclamation and Oath Taking',
      description: 'Ensure official proclamation of winning candidates is made immediately, followed by the formal oath-taking ceremony with the School Head.',
      type: 'required',
      badge: 'LGEAC Mandated'
    },
    {
      id: 'lgp_funding_mooe',
      category: '6. Proclamation & Governance',
      title: 'MOOE Election Expense Charging Check',
      description: 'Confirm that all election printing materials and logistics are officially charged against the School MOOE or approved local funds.',
      type: 'guideline',
      badge: 'School MOOE'
    },
    {
      id: 'lgp_umbrella_club',
      category: '6. Proclamation & Governance',
      title: 'Umbrella Coordinating Body Activation',
      description: 'Establish the SSLG/SELG as the umbrella student body to represent all school clubs under DepEd’s rights-based education framework.',
      type: 'guideline',
      badge: 'Umbrella Org'
    }
  ], []);

  const categories = useMemo(() => {
    const list = new Set(LGP_CHECKLIST_ITEMS.map(item => item.category));
    return ['All', ...Array.from(list)];
  }, [LGP_CHECKLIST_ITEMS]);

  const toggleCheck = (id: string) => {
    setLgpChecklist(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleMarkAllRequired = () => {
    const next = { ...lgpChecklist };
    LGP_CHECKLIST_ITEMS.forEach(item => {
      if (item.type === 'required') {
        next[item.id] = true;
      }
    });
    setLgpChecklist(next);
  };

  const handleClearProgress = () => {
    if (confirm("Are you sure you want to clear all checklist progress?")) {
      setLgpChecklist({});
    }
  };

  const filteredItems = useMemo(() => {
    return LGP_CHECKLIST_ITEMS.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            item.description.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = activeCategory === 'All' || item.category === activeCategory;
      const isChecked = !!lgpChecklist[item.id];
      const matchesType = filterType === 'all' || 
                          (filterType === 'required' && item.type === 'required') ||
                          (filterType === 'completed' && isChecked) ||
                          (filterType === 'pending' && !isChecked);
      return matchesSearch && matchesCategory && matchesType;
    });
  }, [LGP_CHECKLIST_ITEMS, searchTerm, activeCategory, filterType, lgpChecklist]);

  const stats = useMemo(() => {
    const total = LGP_CHECKLIST_ITEMS.length;
    const completed = LGP_CHECKLIST_ITEMS.filter(item => lgpChecklist[item.id]).length;
    const requiredTotal = LGP_CHECKLIST_ITEMS.filter(item => item.type === 'required').length;
    const requiredCompleted = LGP_CHECKLIST_ITEMS.filter(item => item.type === 'required' && lgpChecklist[item.id]).length;
    const percentage = total > 0 ? Math.round((completed / total) * 100) : 0;
    const requiredPercentage = requiredTotal > 0 ? Math.round((requiredCompleted / requiredTotal) * 100) : 0;
    return { total, completed, requiredTotal, requiredCompleted, percentage, requiredPercentage };
  }, [LGP_CHECKLIST_ITEMS, lgpChecklist]);

  const handleExportLgpPdf = () => {
    const doc = new jsPDF();
    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();

    const region = schoolProfile?.region || 'Region V (Bicol)';
    const division = schoolProfile?.division || 'SDO - Albay';
    const district = schoolProfile?.district || 'Polangui South District';
    const schoolName = schoolProfile?.schoolName || 'LA MEDALLA HIGH SCHOOL';
    const schoolId = schoolProfile?.schoolId || '301867';

    // Clean professional background & colors
    doc.setFillColor(15, 23, 42); // slate-900 background for top header
    doc.rect(0, 0, width, 45, 'F');

    // Header Title
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('REPUBLIC OF THE PHILIPPINES • DEPARTMENT OF EDUCATION', width / 2, 10, { align: 'center' });
    doc.setFontSize(8);
    doc.setFont('Helvetica', 'normal');
    doc.text(`${region} • ${division} • ${district}`, width / 2, 15, { align: 'center' });
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`${schoolName} (School ID: ${schoolId})`, width / 2, 20, { align: 'center' });

    doc.setFontSize(12);
    doc.text("LEARNER GOVERNMENT PROGRAM (LGP) COMPLIANCE REPORT", width / 2, 28, { align: 'center' });
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.text("In accordance with the Learner Government Election and Appointment Code (LGEAC) - DepEd Framework", width / 2, 34, { align: 'center' });
    doc.text(`Generated on: ${new Date().toLocaleDateString()} (UTC)`, width / 2, 39, { align: 'center' });

    // Performance Summary Card
    doc.setFillColor(248, 250, 252); // slate-50
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.roundedRect(14, 48, width - 28, 24, 3, 3, 'FD');

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.setFont('Helvetica', 'bold');
    doc.text("Compliance Scorecard", 20, 56);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Total Tasks: ${stats.completed}/${stats.total} (${stats.percentage}%)`, 20, 64);
    doc.text(`Mandatory Requirements Met: ${stats.requiredCompleted}/${stats.requiredTotal} (${stats.requiredPercentage}%)`, 100, 64);

    // List of items
    const rows = LGP_CHECKLIST_ITEMS.map((item, idx) => {
      const isCompliant = !!lgpChecklist[item.id];
      const statusText = isCompliant ? "COMPLIANT [✓]" : "PENDING [ ]";
      const importanceText = item.type === 'required' ? "MANDATORY" : item.type === 'indicative' ? "INDICATIVE" : "GUIDELINE";
      return [
        (idx + 1).toString(),
        item.title,
        item.category,
        importanceText,
        statusText
      ];
    });

    autoTable(doc, {
      startY: 78,
      head: [['#', 'Compliance Standard Task', 'Phase / Category', 'Type', 'Status']],
      body: rows,
      theme: 'grid',
      headStyles: {
        fillColor: [79, 70, 229], // Indigo-600
        textColor: 255,
        fontSize: 9,
        fontStyle: 'bold'
      },
      bodyStyles: {
        fontSize: 8,
        textColor: [51, 65, 85]
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 70 },
        2: { cellWidth: 45 },
        3: { cellWidth: 28, halign: 'center' },
        4: { cellWidth: 32, halign: 'center', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 4) {
          const text = data.cell.text[0];
          if (text && text.includes('COMPLIANT')) {
            data.cell.styles.textColor = [22, 101, 52]; // Green-800
          } else {
            data.cell.styles.textColor = [153, 27, 27]; // Red-800
          }
        }
      }
    });

    // Signatures
    const finalY = (doc as any).lastAutoTable.finalY || 120;
    
    // Check if we need to add a page for signatures
    let sigY = finalY + 25;
    if (sigY + 30 > height) {
      doc.addPage();
      sigY = 30;
    }

    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    doc.setFont('Helvetica', 'bold');
    doc.text("OFFICIAL ATTESTATION SIGNATORIES", 14, sigY - 8);

    doc.setDrawColor(203, 213, 225); // slate-300
    doc.line(14, sigY, 70, sigY);
    doc.line(110, sigY, 196, sigY);

    doc.setFontSize(8);
    doc.setFont('Helvetica', 'normal');
    doc.text("LG COMEA Representative / Student Commissioner", 14, sigY + 5);
    doc.text("SELG / SSLG Designated Teacher-Adviser", 110, sigY + 5);

    doc.line(62, sigY + 25, 148, sigY + 25);
    doc.text("School Principal / School Head Signature", 62, sigY + 30);

    doc.save("LGP_Election_Compliance_Report.pdf");
  };

  return (
    <div className="space-y-6">
      {/* Title banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>
        <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 text-[10px] font-black uppercase tracking-wider rounded-lg">
                DepEd Compliance Anchor
              </span>
              <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider rounded-lg">
                LGEAC Framework
              </span>
            </div>
            <h2 className="text-xl font-black mt-2 text-white">
              Learner Government Program (LGP) Compliance Checklist
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Supervise student elections through the official <strong className="text-slate-200">Learner Government Election and Appointment Code (LGEAC)</strong>. 
              The Supreme Pupil Government (SPG) has been updated to the <strong className="text-indigo-400">Supreme Elementary Learner Government (SELG)</strong>, 
              and the Supreme Student Government (SSG) has been updated to the <strong className="text-indigo-400">Supreme Secondary Learner Government (SSLG)</strong>.
            </p>
          </div>
          
          <button
            onClick={handleExportLgpPdf}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md self-start md:self-auto cursor-pointer"
          >
            <Download size={14} /> Export Compliance PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Interactive Checklist items */}
        <div className="lg:col-span-2 space-y-4">
          {/* Controls */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row gap-3 justify-between items-center">
            {/* Search */}
            <div className="relative w-full sm:w-64">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Search size={14} />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Search standards & guidelines..."
                className="w-full pl-9 pr-4 py-1.5 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Type Filter */}
            <div className="flex gap-1 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-hide">
              {[
                { id: 'all', label: 'All Tasks' },
                { id: 'required', label: 'Mandatory' },
                { id: 'completed', label: 'Compliant' },
                { id: 'pending', label: 'Pending' }
              ].map(opt => (
                <button
                  key={opt.id}
                  onClick={() => setFilterType(opt.id as any)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                    filterType === opt.id 
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category Scroller */}
          <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-hide">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all border cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-indigo-600 text-white border-indigo-500 shadow-md'
                    : 'bg-slate-900/50 text-slate-400 border-slate-800/80 hover:bg-slate-800/50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Item List */}
          <div className="space-y-2.5">
            {filteredItems.length === 0 ? (
              <div className="bg-slate-900/40 border border-slate-800/60 rounded-xl p-8 text-center text-slate-500">
                <ClipboardCheck className="mx-auto text-slate-700 mb-2" size={28} />
                <p className="text-xs font-medium">No compliance items match your current filter criteria.</p>
              </div>
            ) : (
              filteredItems.map(item => {
                const isChecked = !!lgpChecklist[item.id];
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleCheck(item.id)}
                    className={`p-4 border rounded-xl transition-all cursor-pointer flex gap-3.5 group select-none ${
                      isChecked
                        ? 'bg-indigo-950/15 border-indigo-500/40'
                        : 'bg-slate-900/35 border-slate-800/80 hover:border-slate-700/80'
                    }`}
                  >
                    {/* Checkbox Icon */}
                    <div className="mt-0.5 flex-none">
                      {isChecked ? (
                        <div className="p-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 rounded-lg">
                          <CheckCircle size={16} className="fill-emerald-500/10" />
                        </div>
                      ) : (
                        <div className="p-1 bg-slate-800 text-slate-500 border border-slate-700 rounded-lg group-hover:border-indigo-500/40 group-hover:text-indigo-400 transition-colors">
                          <div className="w-4 h-4 rounded" />
                        </div>
                      )}
                    </div>

                    {/* Text Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-bold tracking-wider uppercase">
                          {item.category.substring(3)}
                        </span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${
                          item.type === 'required'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : item.type === 'indicative'
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                        }`}>
                          {item.badge}
                        </span>
                      </div>

                      <h4 className={`text-sm font-bold mt-1.5 transition-colors ${
                        isChecked ? 'text-slate-300 line-through decoration-slate-600' : 'text-white'
                      }`}>
                        {item.title}
                      </h4>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Progress Card & Informational Framework */}
        <div className="space-y-6">
          {/* Progress Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 relative overflow-hidden">
            <h3 className="text-sm font-black text-slate-200 flex items-center gap-1.5 border-b border-slate-800 pb-3 mb-4">
              <ClipboardCheck size={16} className="text-indigo-400" /> Compliance Performance
            </h3>

            {/* Circular score display */}
            <div className="flex flex-col items-center py-4">
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* SVG Circle indicator */}
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    className="text-slate-800"
                    strokeWidth="8"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                  <circle
                    className="text-indigo-500 transition-all duration-500 ease-out"
                    strokeWidth="8"
                    strokeDasharray={251.2}
                    strokeDashoffset={251.2 - (251.2 * stats.percentage) / 100}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="40"
                    cx="50"
                    cy="50"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-2xl font-black text-white">{stats.percentage}%</span>
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Compliant</span>
                </div>
              </div>

              <p className="text-xs text-slate-400 text-center mt-4 leading-relaxed">
                Completed <strong className="text-white font-bold">{stats.completed}</strong> of <strong className="text-white font-bold">{stats.total}</strong> checklist steps.
              </p>
            </div>

            {/* Required Items progress bar */}
            <div className="mt-2 space-y-1.5 border-t border-slate-800 pt-4">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-slate-400">Mandatory Standards Met</span>
                <span className="text-rose-400">{stats.requiredCompleted}/{stats.requiredTotal}</span>
              </div>
              <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                <div 
                  className="bg-rose-500 h-full rounded-full transition-all duration-500" 
                  style={{ width: `${stats.requiredPercentage}%` }}
                />
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-col gap-2 mt-5 pt-4 border-t border-slate-800">
              <button
                onClick={handleMarkAllRequired}
                className="w-full py-2 bg-indigo-600/10 hover:bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 rounded-xl text-xs font-black transition-all cursor-pointer"
              >
                Mark Mandatory as Met
              </button>
              <button
                onClick={handleClearProgress}
                className="w-full py-2 bg-slate-800 hover:bg-slate-755 text-slate-400 hover:text-slate-200 rounded-xl text-xs font-bold transition-all border border-slate-700/60 cursor-pointer"
              >
                Reset Checklist Progress
              </button>
            </div>
          </div>

          {/* Educational Framework Reference Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-black text-slate-200 flex items-center gap-1.5 border-b border-slate-800 pb-3">
              <Award size={16} className="text-amber-500" /> DepEd LGP Framework Fact Sheet
            </h3>

            <div className="space-y-3 text-[11px] leading-relaxed">
              <div>
                <strong className="text-indigo-400 block font-bold text-xs">Framework Transformation</strong>
                <p className="text-slate-400 mt-1">
                  The <strong className="text-slate-200">Learner Government Program (LGP)</strong> replaces the old Student Government Program (SGP) terms. 
                  Supreme Pupil Government (SPG) has transitioned to <strong className="text-slate-200">SELG</strong> and Supreme Student Government (SSG) to <strong className="text-slate-200">SSLG</strong>.
                </p>
              </div>

              <div>
                <strong className="text-indigo-400 block font-bold text-xs">Independent Administration (LG COMEA)</strong>
                <p className="text-slate-400 mt-1">
                  Elections must be facilitated exclusively by the student-led <strong className="text-slate-200">Learner Government Commission on Elections and Appointments (LG COMEA)</strong>, 
                  supervised by the Teacher-Adviser. Direct control or running of voting by teachers is strictly prohibited.
                </p>
              </div>

              <div>
                <strong className="text-indigo-400 block font-bold text-xs">Synchronized Post-Exam Timeline</strong>
                <p className="text-slate-400 mt-1 font-sans">
                  By structural rule, campaigns & secret ballot elections are initiated in the <strong className="text-slate-200">2-week window immediately following the Term 2 Examination</strong>.
                </p>
              </div>

              <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 text-indigo-300">
                <strong className="font-black flex items-center gap-1">
                  <span>💡</span> Legal MOOE Allocation Notice:
                </strong>
                <p className="mt-1 font-medium">
                  Under LGEAC directives, funding for learner government ballots, materials, campaigns, and operational expenses is officially charged against the **School Maintenance and Other Operating Expenses (MOOE)** budget.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- SUB-COMPONENTS ---

// Setup Wizard Tab
function SetupTab({ config, setConfig, positions, setPositions, allStudents, voterRecords, setVoterRecords, setActiveTab, addPosition, showConfirm, handleResetData, votersLocked }: any) {
  const [step, setStep] = useState(1);

  const initializeVoters = () => {
    showConfirm(
      "Initialize Voter Records",
      `Initialize voter records for all ${allStudents.length} students?`,
      () => {
        const records: VoterRecord[] = allStudents.map((s: any) => ({
          studentId: s.id,
          hasVoted: false
        }));
        setVoterRecords(records);
        alert("Voter records initialized successfully.");
      },
      "Initialize",
      "Cancel"
    );
  };

  const useDefaultPositions = () => {
    setPositions(DEFAULT_POSITIONS);
    alert("Standard SSLG positions applied.");
  };

  const completeSetup = () => {
    setConfig({ ...config, status: 'registration' });
    setActiveTab('candidates');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 py-6">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-10">
          <Settings size={120} className="animate-spin-slow" />
        </div>
        
        <div className="relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 border-b border-slate-800 pb-6">
            <div>
              <h2 className="text-3xl font-black text-white mb-2">SSLG Election Setup Wizard</h2>
              <p className="text-slate-400">Follow these steps to initialize your campus election data center.</p>
            </div>
            {handleResetData && (
              <button
                onClick={handleResetData}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all self-start md:self-center border cursor-pointer ${
                  votersLocked 
                    ? 'bg-amber-950/20 hover:bg-amber-900/20 text-amber-400 border-amber-900/40' 
                    : 'bg-rose-950/40 hover:bg-rose-900/40 text-rose-400 border border-rose-900/40'
                }`}
                title={votersLocked ? "Election Database is locked because Voter Registry is locked." : "Reset Election Database"}
              >
                {votersLocked ? (
                  <>
                    <Lock size={14} className="text-amber-500 animate-pulse" /> Reset Locked
                  </>
                ) : (
                  <>
                    <Trash2 size={14} className="text-rose-400" /> Reset Database
                  </>
                )}
              </button>
            )}
          </div>

          <div className="space-y-6">
            {/* Step 1: Basic Info */}
            <div className={`p-6 rounded-2xl border transition-all ${step === 1 ? 'bg-indigo-600/10 border-indigo-500 shadow-lg shadow-indigo-900/20' : 'bg-slate-950 border-slate-800 opacity-60'}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black ${step === 1 ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>1</div>
                <h3 className="text-lg font-bold text-white">Election Identity</h3>
              </div>
              {step === 1 && (
                <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <label className="text-xs font-bold text-slate-400 uppercase block">Event Name</label>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfig({...config, eventName: 'Supreme Elementary Learner Government (SELG) Election'})}
                            className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wide border cursor-pointer transition-all ${
                              config.eventName?.includes('SELG')
                                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                                : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                            }`}
                          >
                            SELG (Elementary)
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfig({...config, eventName: 'Supreme Secondary Learner Government (SSLG) Election'})}
                            className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wide border cursor-pointer transition-all ${
                              config.eventName?.includes('SSLG')
                                ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                                : 'bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300'
                            }`}
                          >
                            SSLG (Secondary)
                          </button>
                        </div>
                      </div>
                      <input 
                        type="text" 
                        value={config.eventName} 
                        onChange={(e) => setConfig({...config, eventName: e.target.value})}
                        className="w-full bg-slate-900 border border-slate-700 text-white px-4 py-2 rounded-xl outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">School Year</label>
                      <input 
                        type="text" 
                        value={config.schoolYear} 
                        onChange={(e) => setConfig({...config, schoolYear: e.target.value})}
                        className="w-full bg-slate-900 border border-slate-700 text-white px-4 py-2 rounded-xl outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                  
                  <div className="pt-2">
                    <label className="text-xs font-bold text-slate-400 uppercase mb-2.5 block">Voting Method / Mode</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setConfig({...config, votingMethod: 'manual'})}
                        className={`p-4 rounded-xl border text-left transition-all ${config.votingMethod !== 'terminal' ? 'bg-indigo-600/15 border-indigo-500 text-white animate-in fade-in zoom-in-95 duration-100' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'}`}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <Printer size={16} className={config.votingMethod !== 'terminal' ? 'text-indigo-400' : 'text-slate-500'} />
                          <span className="font-bold text-sm text-white">Manual / Paper Ballots</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-normal">
                          Recommended. Voters use paper ballots. Election returns (tally sheets) are manually encoded per Polling Area. The Voting Terminal is hidden.
                        </p>
                      </button>
                      
                      <button
                        type="button"
                        onClick={() => setConfig({...config, votingMethod: 'terminal'})}
                        className={`p-4 rounded-xl border text-left transition-all ${config.votingMethod === 'terminal' ? 'bg-indigo-600/15 border-indigo-500 text-white animate-in fade-in zoom-in-95 duration-100' : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'}`}
                      >
                        <div className="flex items-center gap-2 mb-1.5">
                          <Vote size={16} className={config.votingMethod === 'terminal' ? 'text-indigo-400' : 'text-slate-500'} />
                          <span className="font-bold text-sm text-white">Electronic Voting Terminal</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-normal">
                          Voters cast votes electronically on-screen. Includes dynamic receipt generation and paperless logs.
                        </p>
                      </button>
                    </div>
                  </div>

                  <button onClick={() => setStep(2)} className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-all">Next Step</button>
                </div>
              )}
            </div>

            {/* Step 2: Positions */}
            <div className={`p-6 rounded-2xl border transition-all ${step === 2 ? 'bg-indigo-600/10 border-indigo-500 shadow-lg shadow-indigo-900/20' : 'bg-slate-950 border-slate-800 opacity-60'}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black ${step === 2 ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>2</div>
                <h3 className="text-lg font-bold text-white">Organizational Positions</h3>
              </div>
              {step === 2 && (
                <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                  <p className="text-sm text-slate-400">Define the positions available for this election. You can use standard SSLG positions or define custom ones.</p>
                  <div className="flex flex-wrap gap-3">
                    <button onClick={useDefaultPositions} className="px-4 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 flex items-center gap-2">
                      <Award size={16} className="text-amber-400" /> Apply Default SSLG Positions
                    </button>
                    <button 
                      onClick={() => {
                        addPosition();
                      }} 
                      className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 flex items-center gap-2"
                    >
                      <Plus size={16} /> Add Custom Position
                    </button>
                    <button onClick={() => setActiveTab('settings')} className="px-4 py-2 bg-slate-800 text-white rounded-xl font-bold hover:bg-slate-700 flex items-center gap-2">
                      <Edit2 size={16} /> Advanced Settings
                    </button>
                  </div>
                  
                  {positions.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 max-h-40 overflow-y-auto pr-2 custom-scrollbar">
                      {[...positions].sort((a, b) => a.order - b.order).map((p: any) => (
                        <div key={p.id} className="flex items-center justify-between p-2 bg-slate-900 border border-slate-800 rounded-lg">
                          <span className="text-xs font-bold text-slate-300 truncate">{p.name}</span>
                          <span className="text-[10px] bg-slate-800 text-slate-500 px-1.5 rounded font-mono">Win: {p.maxWinners}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => setStep(1)} className="px-6 py-2 bg-slate-800 text-slate-400 rounded-xl font-bold">Back</button>
                    <button onClick={() => setStep(3)} className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-all">Next Step</button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Voters */}
            <div className={`p-6 rounded-2xl border transition-all ${step === 3 ? 'bg-indigo-600/10 border-indigo-500 shadow-lg shadow-indigo-900/20' : 'bg-slate-950 border-slate-800 opacity-60'}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black ${step === 3 ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}`}>3</div>
                <h3 className="text-lg font-bold text-white">Voter List Initialization</h3>
              </div>
              {step === 3 && (
                <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                  <p className="text-sm text-slate-400">Import students from your Class Builder registries to the official Book of Voters.</p>
                  <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-slate-500 uppercase font-bold">Available Students</p>
                      <p className="text-xl font-black text-white">{allStudents.length}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 uppercase font-bold text-right">Current Voters</p>
                      <p className="text-xl font-black text-indigo-400 text-right">{voterRecords.length}</p>
                    </div>
                  </div>
                  <button onClick={initializeVoters} className="w-full py-3 bg-indigo-600 text-white rounded-xl font-black hover:bg-indigo-500 transition-all flex items-center justify-center gap-2">
                    <UserPlus size={20} /> Initialize Official Voter List
                  </button>
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => setStep(2)} className="px-6 py-2 bg-slate-800 text-slate-400 rounded-xl font-bold">Back</button>
                    <button onClick={() => setStep(4)} className="px-6 py-2 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-all">Next Step</button>
                  </div>
                </div>
              )}
            </div>

            {/* Step 4: Finalize */}
            <div className={`p-6 rounded-2xl border transition-all ${step === 4 ? 'bg-emerald-600/10 border-emerald-500 shadow-lg shadow-emerald-900/20' : 'bg-slate-950 border-slate-800 opacity-60'}`}>
              <div className="flex items-center gap-4 mb-4">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-black ${step === 4 ? 'bg-emerald-500 text-white' : 'bg-slate-800 text-slate-400'}`}>4</div>
                <h3 className="text-lg font-bold text-white">Finalize & Open Registration</h3>
              </div>
              {step === 4 && (
                <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                  <p className="text-sm text-slate-400">Once setup is complete, you can begin registering candidates for the election.</p>
                  <button 
                    onClick={completeSetup}
                    className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-black text-lg hover:bg-emerald-500 transition-all shadow-xl shadow-emerald-900/20 flex items-center justify-center gap-2"
                  >
                    <CheckCircle size={24} /> Complete Setup & Open Registration
                  </button>
                  <div className="flex gap-2 pt-2">
                    <button onClick={() => setStep(3)} className="px-6 py-2 bg-slate-800 text-slate-400 rounded-xl font-bold">Back</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Candidate Registration Tab
function CandidatesTab({ 
  config, 
  candidates, 
  setCandidates, 
  positions, 
  setPositions, 
  parties, 
  setParties, 
  parsedStudents, 
  setParsedStudents, 
  allStudents, 
  setActiveTab, 
  handleRemoveCandidate, 
  handleEditCandidate,
  handleLoadMockData,
  handleUnloadMockData,
  showConfirm,
  setIsPrintModalOpen,
  printPages,
  setPrintPages,
  printFilterGrade,
  setPrintFilterGrade,
  printFilterSection,
  setPrintFilterSection,
  handleResetData,
  votersLocked,
  schoolProfile
}: any) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [newCandidatePos, setNewCandidatePos] = useState(positions[0]?.id || '');
  const [newCandidateParty, setNewCandidateParty] = useState(parties[0] || '');

  const remnantCandidates = useMemo(() => {
    return candidates.filter((c: any) => !allStudents.some((s: any) => s.id === c.studentId));
  }, [candidates, allStudents]);

  const handlePurgeRemnants = () => {
    if (remnantCandidates.length === 0) {
      alert("No remnant candidates found.");
      return;
    }

    const performPurge = () => {
      setCandidates((prev: any) => prev.filter((c: any) => allStudents.some((s: any) => s.id === c.studentId)));
      alert(`Successfully removed ${remnantCandidates.length} remnant candidate(s).`);
    };

    if (showConfirm) {
      showConfirm(
        "Purge Remnant Candidates?",
        `This will permanently remove ${remnantCandidates.length} candidate record(s) whose student ID / LRN cannot be found in the current registered voter roster. This action is irreversible.`,
        performPurge,
        "Yes, Purge",
        "Cancel"
      );
    } else {
      if (confirm(`Are you sure you want to permanently remove ${remnantCandidates.length} remnant candidate(s)?`)) {
        performPurge();
      }
    }
  };

  const filteredStudents = useMemo(() => {
    if (!searchTerm) return [];
    const term = searchTerm.toLowerCase();
    return allStudents.filter((s: any) => 
      s.lastName.toLowerCase().includes(term) || 
      s.firstName.toLowerCase().includes(term) ||
      s.id.toLowerCase().includes(term)
    ).slice(0, 10);
  }, [searchTerm, allStudents]);

  const handleRegisterCandidate = () => {
    if (!selectedStudent || !newCandidatePos || !newCandidateParty) return;
    
    // Check if already a candidate
    if (candidates.some((c: any) => c.studentId === selectedStudent.id)) {
      alert("This student is already registered as a candidate.");
      return;
    }

    const newCandidate: Candidate = {
      id: `cand_${Date.now()}`,
      studentId: selectedStudent.id,
      positionId: newCandidatePos,
      party: newCandidateParty,
      photoUrl: selectedStudent.avatar
    };

    setCandidates([...candidates, newCandidate]);
    setSelectedStudent(null);
    setSearchTerm('');
    setNewCandidateParty('');
  };

  const saveSlate = () => {
    localStorage.setItem('tm_election_slate_draft', JSON.stringify(candidates));
    alert("Slate saved!");
  };

  const loadSlate = () => {
    const saved = localStorage.getItem('tm_election_slate_draft');
    if (saved) {
      setCandidates(JSON.parse(saved));
      alert("Slate loaded!");
    } else {
      alert("No saved slate found.");
    }
  };

  // Ballot generation helper
  const handlePrintTrigger = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Bento Slate Actions Header */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Left Bento: Slate Backup & Mock Setup */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div>
            <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider mb-1">Slate Management</h4>
            <p className="text-xs text-slate-400">Save drafts of your finalized slate locally, load saved backups, or purge temporary mock records.</p>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button onClick={saveSlate} className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all">
              <Save size={14} className="text-indigo-400" /> Save Slate
            </button>
            <button onClick={loadSlate} className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all">
              <FileText size={14} className="text-sky-400" /> Load Slate
            </button>
            <button 
              onClick={handleUnloadMockData} 
              className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              title="Purge mock candidates and voters from the election database"
            >
              <Trash2 size={14} className="text-rose-400" /> Purge Mock Data
            </button>
            {handleResetData && (
              <button 
                onClick={handleResetData} 
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                  votersLocked 
                    ? 'bg-amber-950/20 hover:bg-amber-900/20 text-amber-400 border-amber-900/40' 
                    : 'bg-red-600/25 hover:bg-red-600/35 text-red-300 border border-red-500/30'
                }`}
                title={votersLocked ? "Election Database is locked because Voter Registry is locked." : "Reset Election Database"}
              >
                {votersLocked ? (
                  <>
                    <Lock size={14} className="text-amber-500 animate-pulse" /> Reset Locked
                  </>
                ) : (
                  <>
                    <Trash2 size={14} className="text-red-400" /> Reset All Data
                  </>
                )}
              </button>
            )}
            {remnantCandidates.length > 0 && (
              <button 
                onClick={handlePurgeRemnants} 
                className="px-3.5 py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer animate-pulse"
                title={`Purge ${remnantCandidates.length} candidate(s) without matching student record`}
              >
                <Trash2 size={14} className="text-amber-400" /> Purge Remnants ({remnantCandidates.length})
              </button>
            )}
          </div>
        </div>

        {/* Right Bento: Ballot Printing Center */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Printer size={16} className="text-indigo-400" />
              <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Ballot Printing Center</h4>
            </div>
            <p className="text-xs text-slate-400">
              Print optical shade-style official ballots in high density <strong>A4 layout (4 ballots per page)</strong> with directions, dashed cutting lines, and voter audit slips.
            </p>
          </div>
          <div className="flex gap-3 items-center pt-2">
            <div className="flex-1">
              <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Sheets count (x4 ballots)</label>
              <div className="flex gap-2 items-center">
                <input 
                  type="number" 
                  min={1} 
                  max={500}
                  value={printPages} 
                  onChange={(e) => setPrintPages(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 bg-slate-950 border border-slate-800 text-white text-xs font-bold px-2 py-1.5 rounded-lg text-center outline-none focus:border-indigo-500"
                />
                <span className="text-[10px] text-slate-500">
                  ({printPages * 4} Ballots total)
                </span>
              </div>
            </div>
            <button 
              onClick={() => setIsPrintModalOpen(true)}
              disabled={candidates.length === 0}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-all self-end shadow-md shadow-indigo-900/10"
            >
              <Printer size={14} /> Print Ballots
            </button>
          </div>
        </div>
      </div>

      {config.status === 'registration' || config.status === 'setup' ? (
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
          <h3 className="text-lg font-black text-white mb-4">Register Candidate</h3>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            <div className="col-span-12 md:col-span-4 relative">
              <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Search Student</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <input 
                  type="text"
                  placeholder="Search by name or ID..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white pl-10 pr-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
                />
              </div>
              
              {searchTerm && !selectedStudent && (
                <div className="absolute z-10 w-full mt-1 bg-slate-800 border border-slate-700 rounded-xl shadow-xl max-h-48 overflow-y-auto">
                  {filteredStudents.length > 0 ? (
                    filteredStudents.map((s: any) => (
                      <div 
                        key={s.id}
                        onClick={() => { setSelectedStudent(s); setSearchTerm(''); }}
                        className="px-4 py-2 hover:bg-indigo-600/20 cursor-pointer border-b border-slate-700/50 last:border-0"
                      >
                        <p className="text-sm font-bold text-white">{s.lastName}, {s.firstName}</p>
                        <p className="text-[10px] text-slate-400">{s.gradeLevel} - {s.section}</p>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center text-xs text-slate-400">No students found</div>
                  )}
                </div>
              )}
            </div>

            <div className="col-span-12 md:col-span-3">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-400 uppercase block">Position</label>
                <button 
                  onClick={() => setActiveTab('settings')}
                  className="text-[10px] text-indigo-400 hover:text-indigo-300 font-bold uppercase"
                >
                  Manage
                </button>
              </div>
              <select
                value={newCandidatePos}
                onChange={(e) => setNewCandidatePos(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
              >
                {positions.length === 0 && <option value="">No positions defined</option>}
                {positions.map((p: any) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div className="col-span-12 md:col-span-3">
              <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Party/Partylist</label>
              <select
                value={newCandidateParty}
                onChange={(e) => setNewCandidateParty(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
              >
                {parties.length === 0 && <option value="">No parties defined</option>}
                {parties.map((p: string) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <div className="col-span-12 md:col-span-2">
              <button
                onClick={handleRegisterCandidate}
                disabled={!selectedStudent || !newCandidateParty}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed text-xs uppercase tracking-wider"
              >
                Register
              </button>
            </div>
          </div>
          
          {selectedStudent && (
            <div className="mt-4 p-4 bg-slate-950 rounded-xl flex items-center justify-between border border-slate-800">
              <div>
                <p className="text-sm text-slate-400">Selected Candidate:</p>
                <p className="text-lg font-bold text-white">{selectedStudent.firstName} {selectedStudent.lastName}</p>
                <p className="text-xs text-indigo-400">{selectedStudent.gradeLevel} - {selectedStudent.section}</p>
              </div>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    const dummyCandidate = {
                      party: newCandidateParty || 'INDEPENDENT',
                      platform: ''
                    };
                    const posObj = positions.find((p: any) => p.id === newCandidatePos);
                    generateCOC(dummyCandidate, selectedStudent, posObj, config, schoolProfile);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg text-xs font-bold hover:bg-emerald-500/20 cursor-pointer transition-all"
                >
                  <FileText size={14} />
                  <span>PREVIEW COC</span>
                </button>
                <button onClick={() => setSelectedStudent(null)} className="p-2 text-slate-500 hover:text-white hover:bg-slate-800 rounded-lg transition-all">
                  <X size={20} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle size={20} />
          <span className="font-bold">Candidate Registration is closed during the {config.status} phase.</span>
        </div>
      )}

      {/* Candidates List by Position */}
      <div className="space-y-6">
        {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
          const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
          if (posCandidates.length === 0) return null;
          
          return (
            <div key={pos.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="bg-slate-800/50 px-6 py-3 border-b border-slate-800 flex justify-between items-center">
                <h4 className="font-black text-white text-lg">{pos.name}</h4>
                <span className="text-xs font-bold text-slate-400">{posCandidates.length} Candidates</span>
              </div>
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {posCandidates.map((cand: any) => {
                  const student = allStudents.find((s: any) => s.id === cand.studentId);
                  
                  const lastName = student?.lastName || 'Remnant';
                  const firstName = student?.firstName || `Candidate (${cand.studentId || 'No ID'})`;
                  const gradeLevel = student?.gradeLevel || 'Unknown Grade';
                  const section = student?.section || 'Unknown Section';
                  const isRemnant = !student;
                  
                  return (
                    <div key={cand.id} className={`bg-slate-950 border rounded-xl p-4 flex flex-col items-center text-center relative group ${isRemnant ? 'border-rose-500/30 bg-rose-950/5' : 'border-slate-800'}`}>
                      <div className="w-16 h-16 bg-slate-800 rounded-full mb-3 overflow-hidden">
                        {cand.photoUrl ? (
                          <img src={cand.photoUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className={`w-full h-full flex items-center justify-center ${isRemnant ? 'text-rose-400/60' : 'text-slate-500'}`}>
                            <Users size={24} />
                          </div>
                        )}
                      </div>
                      <h5 className={`font-bold text-sm ${isRemnant ? 'text-rose-300' : 'text-white'}`}>{lastName}, {firstName}</h5>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-2 mb-1 ${isRemnant ? 'bg-rose-950 text-rose-300 border border-rose-500/20' : 'bg-slate-800 text-slate-300'}`}>
                        {cand.party}
                      </span>
                      <p className="text-[10px] text-slate-500">{gradeLevel} - {section}</p>
                      {isRemnant && <p className="text-[9px] text-rose-400/80 mt-1 font-semibold italic">Dangling/Mock student remnant</p>}
                      
                      {(config.status === 'registration' || config.status === 'setup' || isRemnant) && (
                        <div className="absolute top-2 right-2 flex gap-1">
                          {!isRemnant && (
                            <button 
                              onClick={() => generateCOC(cand, student, pos, config, schoolProfile)}
                              className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded text-[10px] font-bold hover:bg-emerald-500/20 cursor-pointer transition-all"
                              title="Print Certificate of Candidacy (COC)"
                            >
                              <FileText size={12} />
                              <span>PRINT COC</span>
                            </button>
                          )}
                          {!isRemnant && (config.status === 'registration' || config.status === 'setup') && (
                            <button 
                              onClick={() => handleEditCandidate(cand.id)}
                              className="p-1.5 bg-indigo-500/10 text-indigo-500 rounded-lg hover:bg-indigo-500/20 cursor-pointer"
                            >
                              <Edit2 size={14} />
                            </button>
                          )}
                          <button 
                            onClick={() => {
                              console.log("Delete clicked for candidate:", cand.id);
                              handleRemoveCandidate(cand.id);
                            }}
                            className="p-1.5 bg-red-500/10 text-red-500 rounded-lg hover:bg-red-500/20 cursor-pointer"
                            title="Remove candidate"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

    </div>
  );
}

/**
 * Generates a Certificate of Candidacy (COC) for a student candidate
 * Compliant with DepEd / LGEAC standard formats
 */
export const generateCOC = (candidate: any, student: any, position: any, config: any, schoolProfile?: any) => {
  if (!student) {
    alert("Cannot generate COC for remnant record.");
    return;
  }

  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();
  
  const profile = schoolProfile || (function() {
    try {
      const saved = localStorage.getItem('tm_school_profile') || safeStorage.getItem('tm_school_profile');
      return saved ? JSON.parse(saved) : {};
    } catch (e) { return {}; }
  })();

  const region = profile.region || 'Region V (Bicol)';
  const division = profile.division || 'SDO - Albay';
  const district = profile.district || 'Polangui South District';
  const schoolName = profile.schoolName || 'LA MEDALLA HIGH SCHOOL';
  const schoolId = profile.schoolId || '301867';

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(0, 0, 0);
  doc.text('REPUBLIC OF THE PHILIPPINES', pageWidth / 2, 11, { align: 'center' });
  doc.setFontSize(10);
  doc.text('DEPARTMENT OF EDUCATION', pageWidth / 2, 15, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`${region.toUpperCase()} • ${division.toUpperCase()}`, pageWidth / 2, 19, { align: 'center' });
  doc.text(`${district.toUpperCase()}`, pageWidth / 2, 23, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(`${schoolName.toUpperCase()} (School ID: ${schoolId})`, pageWidth / 2, 27, { align: 'center' });
  
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(20, 31, pageWidth - 20, 31);
  
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('CERTIFICATE OF CANDIDACY', pageWidth / 2, 42, { align: 'center' });
  doc.setFontSize(10);
  doc.text(`${config.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}`, pageWidth / 2, 48, { align: 'center' });
  doc.text(`SCHOOL YEAR ${config.schoolYear || '2026-2027'}`, pageWidth / 2, 53, { align: 'center' });

  // Body
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  let y = 65;
  
  doc.text('To the SCHOOLS DIVISION OFFICE / LG COMEA:', 20, y);
  y += 10;
  
  const fullName = `${student.firstName} ${student.middleName ? student.middleName + ' ' : ''}${student.lastName}`.toUpperCase();
  const introText = `I, ${fullName}, after having been duly sworn in accordance with the law, hereby announce my candidacy for the position of:`;
  const splitIntro = doc.splitTextToSize(introText, pageWidth - 40);
  doc.text(splitIntro, 20, y);
  y += (splitIntro.length * 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(position?.name?.toUpperCase() || 'POSITION', pageWidth / 2, y + 6, { align: 'center' });
  doc.setLineWidth(0.5);
  doc.line(60, y + 8, pageWidth - 60, y + 8);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Under the Party/Partylist of:', 20, y);
  doc.setFont('helvetica', 'bold');
  doc.text(candidate.party?.toUpperCase() || 'INDEPENDENT', 80, y);
  doc.line(80, y + 1, pageWidth - 20, y + 1);
  y += 12;

  // Personal Info Table
  doc.setFont('helvetica', 'bold');
  doc.text('PERSONAL INFORMATION', 20, y);
  y += 3;
  doc.line(20, y, pageWidth - 20, y);
  y += 8;

  const personalData = [
    ['LEARNER REFERENCE NUMBER (LRN)', student.id],
    ['GRADE LEVEL & SECTION', `${student.gradeLevel} - ${student.section}`],
    ['DATE OF BIRTH', student.birthDate || 'N/A'],
    ['GENDER', student.gender || 'N/A'],
    ['CONTACT NUMBER', student.contact || 'N/A'],
    ['HOME ADDRESS', student.address || 'N/A']
  ];

  autoTable(doc, {
    startY: y,
    head: [],
    body: personalData,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 2, textColor: [0, 0, 0] },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
    margin: { left: 20 }
  });
  
  y = (doc as any).lastAutoTable.finalY + 15;

  // Statement of Platform
  doc.setFont('helvetica', 'bold');
  doc.text('STATEMENT OF PLATFORM / OBJECTIVES', 20, y);
  y += 3;
  doc.line(20, y, pageWidth - 20, y);
  y += 8;
  
  doc.setFont('helvetica', 'normal');
  const platform = candidate.platform || 'The candidate pledges to serve the student body with integrity, promoting programs that enhance learner welfare, academic excellence, and inclusive student governance.';
  const splitPlatform = doc.splitTextToSize(platform, pageWidth - 40);
  doc.text(splitPlatform, 20, y);
  y += (splitPlatform.length * 6) + 12;

  // Oath
  const oathText = "I hereby certify that the facts stated herein are true and correct to the best of my knowledge and that I am eligible to run for the position under the DepEd Learner Government Constitution and By-Laws.";
  const splitOath = doc.splitTextToSize(oathText, pageWidth - 40);
  doc.text(splitOath, 20, y);
  y += 25;

  // Signatures
  doc.line(20, y, 90, y);
  doc.setFontSize(9);
  doc.text('Signature of Candidate', 35, y + 5);

  doc.line(pageWidth - 90, y, pageWidth - 20, y);
  doc.text('Date Signed', pageWidth - 70, y + 5);
  
  y += 30;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('NOTED BY / RECEIVED BY:', 20, y);
  y += 15;
  
  doc.line(20, y, 90, y);
  doc.setFontSize(9);
  doc.text('LG COMEA Commissioner', 32, y + 5);

  doc.line(pageWidth - 90, y, pageWidth - 20, y);
  doc.text('School Head / Adviser', pageWidth - 75, y + 5);

  // Footer
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(150, 150, 150);
  doc.text('Generated via Teacher\'s Suite - Election Automation Module (LGEAC Compliance Engine)', pageWidth / 2, 285, { align: 'center' });

  doc.save(`COC_${student.lastName}_${position.name.replace(/\s+/g, '_')}.pdf`);
};

// PDF Exporter for Voter List
export const exportVotersToPdf = (students: any[], filterGrade?: string, filterSection?: string, schoolProfile?: any, filterGender?: string) => {
  if (!students || students.length === 0) {
    alert("No voters available to export.");
    return;
  }

  // Create a new jsPDF document (A4 size, portrait)
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = doc.internal.pageSize.getWidth();

  const profile = schoolProfile || (function() {
    try {
      const saved = localStorage.getItem('tm_school_profile') || safeStorage.getItem('tm_school_profile');
      return saved ? JSON.parse(saved) : {};
    } catch (e) { return {}; }
  })();

  const region = profile.region || 'Region V (Bicol)';
  const division = profile.division || 'SDO - Albay';
  const district = profile.district || 'Polangui South District';
  const schoolName = profile.schoolName || 'LA MEDALLA HIGH SCHOOL';
  const schoolId = profile.schoolId || '301867';
  
  // Add DepEd style title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(60, 60, 60);
  doc.text('REPUBLIC OF THE PHILIPPINES', pageWidth / 2, 10, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setTextColor(0, 0, 0);
  doc.text('DEPARTMENT OF EDUCATION', pageWidth / 2, 14, { align: 'center' });
  
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`${region.toUpperCase()} • ${division.toUpperCase()}`, pageWidth / 2, 18, { align: 'center' });
  doc.text(`${district.toUpperCase()} • ${schoolName.toUpperCase()} (ID: ${schoolId})`, pageWidth / 2, 22, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(0, 0, 0);
  doc.text('OFFICIAL LIST OF ELIGIBLE VOTERS', pageWidth / 2, 28, { align: 'center' });
  
  doc.setFontSize(8);
  doc.setTextColor(120, 120, 120);
  doc.text('SUPREME SECONDARY LEARNER GOVERNMENT (SSLG) ELECTIONS', pageWidth / 2, 33, { align: 'center' });
  
  let filterText = "All Registered Voters";
  if (filterGrade || filterSection || filterGender) {
    const gradePart = filterGrade && filterGrade !== 'All' && filterGrade !== '' ? filterGrade : 'All Grades';
    const sectionPart = filterSection && filterSection !== 'All' && filterSection !== '' ? filterSection : 'All Sections';
    const genderPart = filterGender && filterGender !== 'All' && filterGender !== '' ? `Gender: ${filterGender}` : '';
    filterText = `Filtered by: ${gradePart} - ${sectionPart}${genderPart ? ` | ${genderPart}` : ''}`;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(`${filterText} | Total: ${students.length} voters`, pageWidth / 2, 38, { align: 'center' });
  
  // Line separator
  doc.setLineWidth(0.5);
  doc.setDrawColor(0, 0, 0);
  doc.line(15, 41, 195, 41);
  
  // Sort students by Last Name, then First Name
  const sortedStudents = [...students].sort((a, b) => {
    const lastNameCompare = (a.lastName || '').localeCompare(b.lastName || '');
    if (lastNameCompare !== 0) return lastNameCompare;
    return (a.firstName || '').localeCompare(b.firstName || '');
  });
  
  // Table columns
  const tableHeaders = ['No.', 'Student ID / LRN', 'Last Name', 'First Name', 'Grade Level', 'Section', 'Gender'];
  
  // Table rows
  const tableRows = sortedStudents.map((s, idx) => [
    idx + 1,
    s.id || 'N/A',
    (s.lastName || '').toUpperCase(),
    (s.firstName || '').toUpperCase(),
    s.gradeLevel || 'N/A',
    s.section || 'N/A',
    s.gender || 'N/A'
  ]);
  
  // Generate Table using jspdf-autotable
  autoTable(doc, {
    head: [tableHeaders],
    body: tableRows,
    startY: 45,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.5,
      textColor: [0, 0, 0],
      lineColor: [200, 200, 200],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [79, 70, 229], // indigo-600
      textColor: [255, 255, 255],
      fontSize: 9,
      fontStyle: 'bold',
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 35 },
      2: { cellWidth: 40 },
      3: { cellWidth: 45 },
      4: { cellWidth: 30 },
      5: { cellWidth: 28 },
    },
    didDrawPage: (data) => {
      // Footer text on each page
      doc.setFontSize(7.5);
      doc.setTextColor(150, 150, 150);
      const str = 'Page ' + doc.internal.getNumberOfPages();
      doc.text(str, 195, 287, { align: 'right' });
      doc.text('Generated via Teachers Suite SSLG Election System', 15, 287);
    },
    margin: { top: 42, bottom: 15, left: 15, right: 15 }
  });
  
  // Save PDF
  const filename = `voters_list_${filterGrade || 'all'}_${filterSection || 'all'}.pdf`.replace(/\s+/g, '_').toLowerCase();
  doc.save(filename);
};

// Voter's Data Center Tab
function VotersDataCenterTab({ parsedStudents, setParsedStudents, handleUnloadMockData, showConfirm, votersLocked, setVotersLocked }: any) {
  const [gradeFilter, setGradeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  
  const [tempStudents, setTempStudents] = useState<any[]>([]);
  const [tempGrade, setTempGrade] = useState('');
  const [tempSection, setTempSection] = useState('');

  const activeVotersList = parsedStudents || [];

  console.log("VotersDataCenterTab rendered, parsedStudents:", parsedStudents, "activeVotersList:", activeVotersList.length);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (votersLocked) {
      alert("The Voter Registry is currently locked. Please unlock it first to upload files.");
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: 'array' });
        if (workbook.SheetNames.length === 0) {
          alert("No sheets found in the file.");
          return;
        }
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json: any[] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
        
        if (json.length < 2) {
          alert("File is empty or not in the expected format (e.g. no data rows).");
          return;
        }

        // 1. Detect Grade and Section from anywhere in the top rows of the spreadsheet
        let detectedGrade = "";
        let detectedSection = "";

        for (let r = 0; r < Math.min(json.length, 25); r++) {
          const row = json[r];
          if (!row || !Array.isArray(row)) continue;
          for (let c = 0; c < row.length; c++) {
            const cellVal = String(row[c]).trim();
            if (!cellVal) continue;

            // Check for section e.g. "Section: Narra"
            const secMatch = cellVal.match(/section\s*[:\-]?\s*([A-Za-z0-9\s\-_]+)/i);
            if (secMatch && !detectedSection) {
              const val = secMatch[1].trim();
              if (val && !/^(name|id|lrn|code|no|level)$/i.test(val)) {
                detectedSection = val;
              }
            }

            // Check for grade e.g. "Grade Level: 10" or "Grade: Grade 10"
            const gradeMatch = cellVal.match(/(?:grade\s*level|grade)\s*[:\-]?\s*([A-Za-z0-9\s\-_]+)/i);
            if (gradeMatch && !detectedGrade) {
              const val = gradeMatch[1].trim();
              if (val && !/^(name|id|lrn|code|no|section)$/i.test(val)) {
                detectedGrade = val;
              }
            }

            // Also look at adjacent cells
            const lowerCell = cellVal.toLowerCase().replace(/[:\-\s]+/g, '');
            if (lowerCell === "grade" || lowerCell === "gradelevel" || lowerCell === "grade/level") {
              if (c + 1 < row.length) {
                const nextVal = String(row[c+1]).trim();
                if (nextVal && !detectedGrade) detectedGrade = nextVal;
              }
            }
            if (lowerCell === "section") {
              if (c + 1 < row.length) {
                const nextVal = String(row[c+1]).trim();
                if (nextVal && !detectedSection) detectedSection = nextVal;
              }
            }
          }
        }

        console.log("Auto-detected Grade:", detectedGrade, "Section:", detectedSection);

        // 2. Find the column headers row (contains both LRN and NAME)
        let headerRowIndex = -1;
        let idIdx = -1;
        let nameIdx = -1;
        let sexIdx = -1;

        for (let r = 0; r < json.length; r++) {
          const row = json[r];
          if (!row || !Array.isArray(row)) continue;
          
          let foundLrnIdx = -1;
          let foundNameIdx = -1;
          let foundSexIdx = -1;

          for (let c = 0; c < row.length; c++) {
            const cellVal = String(row[c]).trim().toLowerCase();
            if (!cellVal) continue;

            if (cellVal === "lrn" || cellVal === "student id" || cellVal === "studentid" || cellVal === "lrn no." || cellVal.includes("lrn")) {
              foundLrnIdx = c;
            }
            if (cellVal.includes("name") && (cellVal.includes("last") || cellVal.includes("first") || cellVal === "name" || cellVal === "student name")) {
              foundNameIdx = c;
            }
            if (cellVal === "sex" || cellVal === "gender" || cellVal === "gender/sex") {
              foundSexIdx = c;
            }
          }

          if (foundLrnIdx !== -1 && foundNameIdx !== -1) {
            headerRowIndex = r;
            idIdx = foundLrnIdx;
            nameIdx = foundNameIdx;
            sexIdx = foundSexIdx;
            break;
          }
        }

        if (headerRowIndex === -1) {
          alert("Could not find the student list headers (LRN and Student Name columns) in the file. Please make sure the sheet has columns for LRN/ID and Name.");
          return;
        }

        console.log(`Found headers at row index ${headerRowIndex}: idIdx=${idIdx}, nameIdx=${nameIdx}`);

        // 3. Parse subsequent rows as student rows
        const rows = json.slice(headerRowIndex + 1);
        const parsed: any[] = [];

        rows.forEach((row: any[]) => {
          if (!row || row.length <= Math.max(idIdx, nameIdx)) return;
          
          const lrnStr = String(row[idIdx]).trim();
          const cleanLrn = lrnStr.replace(/[^0-9]/g, '');
          const fullName = String(row[nameIdx]).trim();

          // A valid student row must have a numeric LRN/ID of at least 5 digits and a valid non-empty name
          const isStudent = cleanLrn.length >= 5 && fullName.length > 0 && 
                            !fullName.toLowerCase().includes("total") && 
                            !fullName.toLowerCase().includes("male") && 
                            !fullName.toLowerCase().includes("female") &&
                            !fullName.toLowerCase().includes("name") &&
                            !fullName.toLowerCase().includes("school") &&
                            !fullName.toLowerCase().includes("teacher");

          if (!isStudent) return;

          let lastName = "";
          let firstName = "";
          if (fullName.includes(',')) {
            const parts = fullName.split(',');
            lastName = parts[0].trim();
            firstName = parts[1]?.trim() || '';
          } else {
            const parts = fullName.split(/\s+/);
            if (parts.length > 1) {
              lastName = parts[parts.length - 1].trim();
              firstName = parts.slice(0, parts.length - 1).join(' ').trim();
            } else {
              firstName = fullName;
              lastName = "";
            }
          }

          let gender: 'Male' | 'Female' | undefined = undefined;
          if (sexIdx !== -1) {
            const sexVal = String(row[sexIdx]).trim().toLowerCase();
            if (sexVal.startsWith('m')) gender = 'Male';
            else if (sexVal.startsWith('f')) gender = 'Female';
          }

          parsed.push({
            id: cleanLrn,
            lastName,
            firstName,
            gender,
            gradeLevel: detectedGrade || '7',
            section: detectedSection || 'Section A'
          });
        });

        console.log(`Parsed ${parsed.length} students from sheet.`);

        if (parsed.length === 0) {
          alert("No students were parsed. Please check if the spreadsheet format is correct and contains valid numeric LRNs/IDs.");
          return;
        }

        setTempStudents(parsed);
        setTempGrade(detectedGrade || '7');
        setTempSection(detectedSection || 'Section A');
      } catch (err) {
        console.error("Parsing error:", err);
        alert("Failed to parse file. Please ensure it's a valid Excel/CSV file.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const grades = [...new Set((activeVotersList || []).map((s: any) => s.gradeLevel))].filter(Boolean).sort();
  const sections = [...new Set((activeVotersList || []).map((s: any) => s.section))].filter(Boolean).sort();

  const filteredVoters = (activeVotersList || []).filter((s: any) => {
    return (!gradeFilter || s.gradeLevel === gradeFilter) &&
           (!sectionFilter || s.section === sectionFilter) &&
           (!genderFilter || s.gender === genderFilter);
  });
  
  console.log("Filtered voters:", filteredVoters);

  const hasMockBackup = typeof window !== 'undefined' && !!localStorage.getItem('tm_election_backup_before_mock');

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h3 className="text-lg font-black text-white">Voter's Data Center</h3>
          <p className="text-xs text-slate-400 mt-1">Upload SF1 registries or spreadsheets to manage voter records independently.</p>
        </div>
        <div className="flex gap-2 items-center flex-wrap">

          <button
            onClick={() => {
              if (!activeVotersList || activeVotersList.length === 0) {
                alert("No voter records to backup.");
                return;
              }
              const blob = new Blob([JSON.stringify(activeVotersList, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `voters_registry_backup_${new Date().toISOString().slice(0, 10)}.json`;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
            }}
            className="px-3.5 py-2 bg-indigo-950/50 hover:bg-indigo-900/50 text-indigo-400 border border-indigo-900/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
            title="Download JSON backup of all registered voters"
          >
            <Download size={14} /> Backup Voters
          </button>

          <label 
            className={`px-3.5 py-2 bg-emerald-950/50 hover:bg-emerald-900/50 text-emerald-400 border border-emerald-900/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${votersLocked ? 'opacity-65 cursor-not-allowed' : ''}`}
            title="Restore voter records from a JSON backup file"
          >
            <Upload size={14} /> Restore Voters
            <input 
              type="file" 
              accept=".json" 
              disabled={votersLocked}
              onChange={(e) => {
                if (votersLocked) {
                  alert("Please unlock the registry first before restoring voters.");
                  return;
                }
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = (evt) => {
                  try {
                    const parsed = JSON.parse(evt.target?.result as string);
                    if (Array.isArray(parsed)) {
                      setParsedStudents(parsed);
                      alert(`Successfully restored ${parsed.length} voter records!`);
                    } else {
                      alert("Invalid voter backup file format. Expected a JSON array of students.");
                    }
                  } catch (err: any) {
                    alert("Failed to parse voter backup file: " + err.message);
                  }
                };
                reader.readAsText(file);
                e.target.value = '';
              }}
              className="hidden" 
            />
          </label>

          {hasMockBackup && handleUnloadMockData && (
            <button 
              onClick={handleUnloadMockData}
              className="px-3.5 py-2 bg-indigo-950/40 hover:bg-indigo-900/40 text-indigo-400 border border-indigo-900/40 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="Restore previous voter database saved before mock data was loaded"
            >
              <RotateCcw size={14} /> Restore Pre-Mock Backup
            </button>
          )}

          <button 
            onClick={() => {
              if (votersLocked) {
                if (showConfirm) {
                  showConfirm(
                    "Unlock Voter Registry?",
                    "Unlocking the voter registry allows adding new voters, overwriting records, and clearing the database.",
                    () => setVotersLocked(false),
                    "Yes, Unlock",
                    "Keep Locked"
                  );
                } else {
                  if (confirm("Unlock Voter Registry?")) {
                    setVotersLocked(false);
                  }
                }
              } else {
                setVotersLocked(true);
                alert("Voter Registry is now locked and protected against accidental changes or Clear All.");
              }
            }}
            className={`px-3.5 py-2 border rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              votersLocked 
                ? "bg-amber-950/40 hover:bg-amber-900/40 text-amber-400 border-amber-900/30" 
                : "bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700"
            }`}
          >
            {votersLocked ? (
              <>
                <Lock size={14} className="text-amber-400 animate-pulse" /> Unlock Registry
              </>
            ) : (
              <>
                <Unlock size={14} className="text-slate-400" /> Lock Registry
              </>
            )}
          </button>

          {parsedStudents.length > 0 && (
            <button 
              onClick={() => {
                if (votersLocked) {
                  alert("The Voter Registry is currently locked. To protect against accidental erasure, please unlock the registry first.");
                  return;
                }
                if (showConfirm) {
                  showConfirm(
                    "Clear Voter Registry",
                    "Are you sure you want to clear all parsed voters? This action will permanently remove all student records from the voter registry. Any candidates linked to these students may also become unlinked.",
                    () => {
                      setParsedStudents([]);
                    },
                    "Yes, Clear All",
                    "No, Keep Voters"
                  );
                } else {
                  if (confirm("Are you sure you want to clear all parsed voters? This action cannot be undone.")) {
                    setParsedStudents([]);
                  }
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border ${
                votersLocked 
                  ? "bg-slate-900/50 text-slate-600 border-slate-850 cursor-not-allowed opacity-50" 
                  : "bg-rose-950/40 hover:bg-rose-900/40 text-rose-400 border border-rose-900/40 cursor-pointer"
              }`}
            >
              <Trash2 size={14} className={votersLocked ? "text-slate-600" : "text-rose-400"} /> Clear All
            </button>
          )}

          <label className={`px-4 py-2 rounded-xl text-xs font-bold transition-all border ${
            votersLocked 
              ? "bg-slate-900/50 text-slate-600 border-slate-850 cursor-not-allowed opacity-50" 
              : "bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          }`}>
            Upload SF1 File
            <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} disabled={votersLocked} className="hidden" />
          </label>
        </div>
      </div>

      {votersLocked && (
        <div className="bg-amber-950/30 border border-amber-900/20 p-4 rounded-xl flex items-start gap-3">
          <Lock className="text-amber-500 shrink-0 mt-0.5 animate-pulse" size={16} />
          <div>
            <h5 className="text-xs font-bold text-amber-400 uppercase tracking-wider">Voter Registry is Locked</h5>
            <p className="text-[11px] text-slate-400 mt-0.5">
              To protect against accidental erasure, removal, or duplicate imports, modification of the voter database is currently disabled. Click "Unlock Registry" above to make changes.
            </p>
          </div>
        </div>
      )}

      {tempStudents.length > 0 && (
        <div className="bg-indigo-950/40 border border-indigo-500/30 p-5 rounded-2xl space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="text-sm font-black text-indigo-300 uppercase tracking-wider">SF1 File Detected & Parsed!</h4>
            <button onClick={() => setTempStudents([])} className="text-slate-400 hover:text-white">
              <X size={18} />
            </button>
          </div>
          
          <p className="text-xs text-slate-300">
            We successfully extracted <strong className="text-white">{tempStudents.length}</strong> students from the file. Please review and confirm the Grade and Section for this batch:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Grade Level</label>
              <input 
                type="text" 
                value={tempGrade} 
                onChange={(e) => setTempGrade(e.target.value)} 
                className="w-full bg-slate-950 border border-slate-850 text-white px-3 py-2 rounded-xl text-sm"
                placeholder="e.g. Grade 10"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">Section Name</label>
              <input 
                type="text" 
                value={tempSection} 
                onChange={(e) => setTempSection(e.target.value)} 
                className="w-full bg-slate-950 border border-slate-850 text-white px-3 py-2 rounded-xl text-sm"
                placeholder="e.g. Bonifacio"
              />
            </div>
          </div>

          <div className="text-xs text-slate-400 bg-slate-950 p-3 rounded-lg max-h-36 overflow-y-auto">
            <p className="font-bold text-slate-300 mb-1">Preview (First 5 students):</p>
            {tempStudents.slice(0, 5).map((s, idx) => (
              <div key={idx} className="flex justify-between py-1 border-b border-slate-900 last:border-0">
                <span>{s.lastName}, {s.firstName}</span>
                <span className="text-[10px] text-slate-500">LRN: {s.id}</span>
              </div>
            ))}
            {tempStudents.length > 5 && <p className="text-center pt-1 text-[10px] text-slate-500">...and {tempStudents.length - 5} more students</p>}
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => {
                const finalized = tempStudents.map(s => ({
                  ...s,
                  gradeLevel: tempGrade.trim() || '7',
                  section: tempSection.trim() || 'Section A'
                }));

                setParsedStudents((prev: any[]) => {
                  const existingIds = new Set(prev.map(s => s.id));
                  const newUnique = finalized.filter(s => !existingIds.has(s.id));
                  return [...prev, ...newUnique];
                });

                alert(`Successfully added ${tempStudents.length} students of ${tempGrade} - ${tempSection} to the voter register.`);
                setTempStudents([]);
              }}
              className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all"
            >
              Confirm & Add to Voters List
            </button>
            <button 
              onClick={() => {
                const finalized = tempStudents.map(s => ({
                  ...s,
                  gradeLevel: tempGrade.trim() || '7',
                  section: tempSection.trim() || 'Section A'
                }));

                setParsedStudents(finalized);

                alert(`Successfully imported ${tempStudents.length} students as the new voter register.`);
                setTempStudents([]);
              }}
              className="px-4 py-2.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition-all"
            >
              Overwrite List
            </button>
          </div>
        </div>
      )}

      <div>
        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="bg-slate-950 text-white p-2.5 rounded-xl border border-slate-800 text-sm outline-none focus:border-indigo-500 transition-all">
              <option value="">All Grades</option>
              {grades.map((g: any) => <option key={g} value={g}>{g}</option>)}
            </select>
            <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="bg-slate-950 text-white p-2.5 rounded-xl border border-slate-800 text-sm outline-none focus:border-indigo-500 transition-all">
              <option value="">All Sections</option>
              {sections.map((s: any) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)} className="bg-slate-950 text-white p-2.5 rounded-xl border border-slate-800 text-sm outline-none focus:border-indigo-500 transition-all">
              <option value="">All Genders</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>
          {activeVotersList.length > 0 && (
            <button
              onClick={() => {
                exportVotersToPdf(filteredVoters, gradeFilter, sectionFilter, undefined, genderFilter);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-md shrink-0 cursor-pointer"
            >
              <Download size={14} /> Save List to PDF
            </button>
          )}
        </div>
        
        <div className="text-xs text-slate-400 mb-3 flex justify-between items-center">
          <span>Showing {filteredVoters.length} unique voters in current view.</span>
          <span>Total Registered: {activeVotersList.length}</span>
        </div>
        
        <div className="max-h-96 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {filteredVoters.length === 0 ? (
            <div className="p-8 text-center bg-slate-950 rounded-xl border border-slate-850 text-slate-500 text-xs">
              No registered voters in this selection. Please upload an SF1 spreadsheet or clear the filters.
            </div>
          ) : (
            filteredVoters.map((v: any) => (
              <div key={`${v.id}-${v.gradeLevel}-${v.section}`} className="bg-slate-950 border border-slate-850 p-3 rounded-xl text-white text-sm flex justify-between items-center hover:border-slate-750 transition-all">
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200">{v.lastName}, {v.firstName}</span>
                    {v.gender && (
                      <span className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase ${v.gender === 'Male' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' : 'bg-pink-500/10 text-pink-400 border border-pink-500/20'}`}>
                        {v.gender === 'Male' ? 'M' : 'F'}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-slate-500 mt-0.5">LRN: {v.id}</span>
                </div>
                <span className="text-[10px] font-bold px-2 py-1 rounded-md bg-slate-900 text-indigo-400 border border-indigo-500/10">
                  {v.gradeLevel} - {v.section}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// Shared Polling Area Clustering Utility
export function getPollAreas(allStudents: any[]) {
  // Group students by Grade and Section
  const gradeGroups: Record<string, Record<string, any[]>> = {};
  allStudents.forEach(v => {
    const g = v.gradeLevel || 'Grade 7';
    const s = v.section || 'Unassigned';
    if (!gradeGroups[g]) gradeGroups[g] = {};
    if (!gradeGroups[g][s]) gradeGroups[g][s] = [];
    gradeGroups[g][s].push(v);
  });

  const pollAreas: Record<string, { id: string; name: string; gradeLevel: string; sections: string[]; voters: any[]; isClustered: boolean }> = {};
  const studentPollAreaIdMap: Record<string, string> = {};

  Object.entries(gradeGroups).forEach(([grade, sectionsMap]) => {
    const clusteredSections: string[] = [];
    let clusteredVoters: any[] = [];

    Object.entries(sectionsMap).forEach(([section, sectionVoters]) => {
      if (sectionVoters.length > 50) {
        // Exclusive Poll Area
        const areaId = `area_${grade.replace(/[^a-zA-Z0-9]/g, '')}_${section.replace(/[^a-zA-Z0-9]/g, '')}`;
        pollAreas[areaId] = {
          id: areaId,
          name: `Voting Area: ${grade} - ${section}`,
          gradeLevel: grade,
          sections: [section],
          voters: sectionVoters,
          isClustered: false
        };
        sectionVoters.forEach(v => {
          studentPollAreaIdMap[`${v.id}-${v.gradeLevel}-${v.section}`] = areaId;
        });
      } else {
        clusteredSections.push(section);
        clusteredVoters = clusteredVoters.concat(sectionVoters);
      }
    });

    if (clusteredSections.length > 0) {
      // Clustered Poll Area for sections of the same grade with <= 50 voters
      const areaId = `area_${grade.replace(/[^a-zA-Z0-9]/g, '')}_${clusteredSections.length > 1 ? 'clustered' : clusteredSections[0].replace(/[^a-zA-Z0-9]/g, '')}`;
      const sectionsList = clusteredSections.join(', ');
      const isClustered = clusteredSections.length > 1;
      pollAreas[areaId] = {
        id: areaId,
        name: isClustered ? `Voting Area: ${grade} - Clustered (${sectionsList})` : `Voting Area: ${grade} - ${sectionsList}`,
        gradeLevel: grade,
        sections: clusteredSections,
        voters: clusteredVoters,
        isClustered: isClustered
      };
      clusteredVoters.forEach(v => {
        studentPollAreaIdMap[`${v.id}-${v.gradeLevel}-${v.section}`] = areaId;
      });
    }
  });

  return { pollAreas, studentPollAreaIdMap };
}

// Poll Center Tab (Filter Voter's List & Designate Poll Areas with Printing)
// Poll Center Tab
function PollCenterTab({ allStudents, config, setIsPrintModalOpen, schoolProfile }: any) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedAreaId, setSelectedAreaId] = useState('');
  
  // Print-related state
  const isIframe = useMemo(() => {
    try {
      return typeof window !== 'undefined' && window.self !== window.top;
    } catch (e) {
      return true;
    }
  }, []);

  const [isPrintRegistryOpen, setIsPrintRegistryOpen] = useState(false);
  const [printAreaId, setPrintAreaId] = useState('');

  // Registry Zoom & Pan State
  const [registryZoom, setRegistryZoom] = useState(1);
  const [registryPan, setRegistryPan] = useState({ x: 0, y: 0 });
  const [registryIsDragging, setRegistryIsDragging] = useState(false);
  const resetRegistryZoomPan = () => {
    setRegistryZoom(1);
    setRegistryPan({ x: 0, y: 0 });
  };

  // Compute poll areas dynamically
  const { pollAreas, studentPollAreaIdMap } = useMemo(() => getPollAreas(allStudents), [allStudents]);
  const pollAreaList = useMemo(() => {
    const list = Object.values(pollAreas);
    list.sort((a: any, b: any) => {
      const gradeOrder = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
      const indexA = gradeOrder.indexOf(a.gradeLevel);
      const indexB = gradeOrder.indexOf(b.gradeLevel);
      if (indexA !== indexB) {
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [pollAreas]);

  // Filtered list of voters for table search/filter
  const filteredVoters = useMemo(() => {
    return allStudents.filter((v: any) => {
      const studentKey = `${v.id}-${v.gradeLevel}-${v.section}`;
      const areaId = studentPollAreaIdMap[studentKey];
      
      const matchesSearch = searchTerm === '' || 
        `${v.lastName} ${v.firstName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.id.includes(searchTerm);
        
      const matchesArea = selectedAreaId === '' || areaId === selectedAreaId;
      
      return matchesSearch && matchesArea;
    }).sort((a: any, b: any) => (a.lastName || '').localeCompare(b.lastName || ''));
  }, [allStudents, studentPollAreaIdMap, searchTerm, selectedAreaId]);

  // Determine which area(s) to print
  const areasToPrint = useMemo(() => {
    if (printAreaId) {
      return pollAreaList.filter(area => area.id === printAreaId);
    }
    return pollAreaList;
  }, [pollAreaList, printAreaId]);

  const handlePrintRegistry = () => {
    if (isIframe) {
      printContent('.printable-voters-pages', 'Official Voter Registry', false);
      return;
    }
    window.focus();
    setTimeout(() => {
      try {
        window.print();
      } catch (err) {
        console.error("Failed to trigger print:", err);
        printContent('.printable-voters-pages', 'Official Voter Registry', false);
      }
    }, 150);
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Bento Header */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Left: General Info Card */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <Users className="text-indigo-400" size={18} />
              <h4 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Voting Poll Center</h4>
            </div>
            <p className="text-xs text-slate-400">
              Voters are automatically designated into their respective <strong>Voting Poll Areas</strong>. 
              Sections of the same grade level with <strong>not more than 50 voters</strong> are automatically clustered together 
              to maximize efficiency and resources.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            <button 
              onClick={() => setIsPrintModalOpen(true)}
              className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              <Printer size={14} /> Print Official Ballots
            </button>
            <button 
              onClick={() => {
                setPrintAreaId('');
                setIsPrintRegistryOpen(true);
              }}
              disabled={allStudents.length === 0}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Printer size={14} /> Print Voters Registry
            </button>
            {allStudents.length > 0 && (
              <button 
                onClick={() => exportVotersToPdf(allStudents)}
                className="px-3.5 py-2 bg-indigo-950 hover:bg-indigo-900 border border-indigo-500/20 text-indigo-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Download size={14} /> Save Voters as PDF
              </button>
            )}
            <button 
              onClick={() => {
                const searchInput = document.getElementById('voter-search') as HTMLInputElement;
                if (searchInput) searchInput.focus();
              }}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Search size={14} /> Look Up Voter
            </button>
          </div>
        </div>

        {/* Right: Quick Stats Card */}
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
          <div>
            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Clustering Statistics</h4>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-850">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Total Areas</span>
                <span className="text-lg font-black text-white">{pollAreaList.length}</span>
              </div>
              <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-850">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Clustered Areas</span>
                <span className="text-lg font-black text-indigo-400">
                  {pollAreaList.filter(a => a.isClustered).length}
                </span>
              </div>
            </div>
          </div>
          <div className="text-[11px] text-slate-400 mt-3 pt-2 border-t border-slate-850 flex justify-between items-center">
            <span>Total Voters Registered:</span>
            <strong className="text-white font-bold">{allStudents.length}</strong>
          </div>
        </div>
      </div>

      {/* Dynamic Polling Places Cards */}
      <div>
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Designated Voting Poll Areas</h3>
        {pollAreaList.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center text-slate-500 text-xs">
            No active voters registry. Go to Voter's Data Center to import students.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pollAreaList.map((area) => (
              <div 
                key={area.id} 
                className={`bg-slate-900 border p-5 rounded-2xl flex flex-col justify-between space-y-4 hover:border-slate-700 transition-all ${
                  selectedAreaId === area.id ? 'border-indigo-500 ring-1 ring-indigo-500/30' : 'border-slate-800'
                }`}
              >
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <h4 className="font-extrabold text-white text-sm leading-snug">{area.name}</h4>
                    {area.isClustered ? (
                      <span className="px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded text-[9px] font-black uppercase whitespace-nowrap">
                        Clustered
                      </span>
                    ) : (
                      <span className="px-1.5 py-0.5 bg-slate-950 text-slate-400 border border-slate-800 rounded text-[9px] font-black uppercase whitespace-nowrap">
                        Exclusive
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold font-mono">
                    Grade: {area.gradeLevel} | Sections: {area.sections.join(', ')}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-850/60 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-slate-500 block uppercase font-bold">Capacity</span>
                    <span className="text-xs font-black text-slate-200">{area.voters.length} Voters</span>
                  </div>
                  <div className="flex gap-1.5">
                    <button 
                      onClick={() => {
                        setSelectedAreaId(selectedAreaId === area.id ? '' : area.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        selectedAreaId === area.id 
                          ? 'bg-indigo-600 text-white' 
                          : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                      }`}
                    >
                      {selectedAreaId === area.id ? 'Viewing' : 'Filter'}
                    </button>
                    <button 
                      onClick={() => {
                        setPrintAreaId(area.id);
                        setIsPrintRegistryOpen(true);
                      }}
                      className="p-1.5 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white rounded-lg border border-slate-800 transition-all"
                      title="Print Registry for this area"
                    >
                      <Printer size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Voters List Search Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between mb-4">
          <h3 className="text-base font-black text-white">Voter Registry Lookup</h3>
          <div className="flex flex-wrap gap-2 w-full md:w-auto">
            {selectedAreaId && (
              <button 
                onClick={() => setSelectedAreaId('')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-xl text-xs font-bold border border-slate-750"
              >
                Clear Area Filter
              </button>
            )}
            <div className="relative flex-1 md:w-64">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
                <Search size={14} />
              </span>
              <input 
                id="voter-search"
                type="text"
                placeholder="Search name, ID / LRN..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 pl-9 pr-4 py-1.5 rounded-xl text-xs text-white outline-none focus:border-indigo-500 transition-all"
              />
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 mb-3 flex justify-between items-center">
          <span>Found {filteredVoters.length} matching voter records.</span>
          {selectedAreaId && (
            <span className="font-bold text-indigo-400">
              Filtered by: {pollAreas[selectedAreaId]?.name}
            </span>
          )}
        </div>

        <div className="max-h-[350px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
          {filteredVoters.length === 0 ? (
            <div className="p-8 text-center bg-slate-950 rounded-xl border border-slate-850 text-slate-500 text-xs">
              No registered voters found. Verify your search or import a list.
            </div>
          ) : (
            filteredVoters.map((v: any, index: number) => {
              const studentKey = `${v.id}-${v.gradeLevel}-${v.section}`;
              const areaId = studentPollAreaIdMap[studentKey];
              const areaName = pollAreas[areaId]?.name || 'Unassigned';

              return (
                <div key={v.id} className="bg-slate-950 border border-slate-850 p-3.5 rounded-xl text-white text-sm flex flex-col md:flex-row md:items-center justify-between gap-3 hover:border-slate-750 transition-all">
                  <div className="flex items-center gap-3">
                    <span className="w-5 h-5 bg-slate-900 text-[10px] text-slate-500 rounded-full flex items-center justify-center font-bold font-mono">
                      {index + 1}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-bold text-slate-200">{v.lastName.toUpperCase()}, {v.firstName}</span>
                      <span className="text-[10px] text-slate-500 mt-0.5 font-mono">Student LRN: {v.id}</span>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 items-center md:justify-end">
                    <span className="text-[10px] font-bold px-2.5 py-1 rounded-md bg-slate-900 text-indigo-400 border border-indigo-500/10">
                      {v.gradeLevel} - {v.section}
                    </span>
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-md bg-indigo-600/10 text-indigo-300 border border-indigo-500/20 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span>
                      {areaName}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL VOTERS REGISTRY */}
      <AnimatePresence>
        {isPrintRegistryOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-100 pt-0 p-4 md:pt-0 md:p-6 flex flex-col items-center select-none text-black">
            {/* Embedded Custom Stylesheet for Print Mode */}
            <style dangerouslySetInnerHTML={{__html: `
              @media print {
                body * {
                  visibility: hidden !important;
                }
                .printable-voters-pages, .printable-voters-pages * {
                  visibility: visible !important;
                }
                .printable-voters-pages {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 210mm !important;
                  background: white !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
                .no-print {
                  display: none !important;
                }
                @page {
                  size: A4;
                  margin: 0 !important;
                }
                .A4-sheet {
                  box-shadow: none !important;
                  border: none !important;
                  margin-bottom: 0 !important;
                  page-break-after: always !important;
                  break-after: page !important;
                }
              }
            `}} />

             {/* Sticky Navigation/Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-white border border-slate-200/85 p-2 px-3 md:py-2 md:px-4 rounded-b-xl text-black sticky top-0 z-20 flex flex-col lg:flex-row justify-between items-center gap-3 mb-3 shadow-md">
              <div className="flex items-center gap-2 flex-1 min-w-0 w-full lg:w-auto">
                <Printer size={15} className="text-indigo-600 shrink-0" />
                <div className="flex items-baseline gap-2 truncate">
                  <h3 className="text-xs md:text-sm font-black text-slate-900 truncate">
                    Registry Print Preview
                  </h3>
                  <span className="bg-slate-100 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap">
                    A4 Portrait
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-between lg:justify-end shrink-0">
                <div className="flex items-center">
                  <ZoomControls zoom={registryZoom} setZoom={setRegistryZoom} onReset={resetRegistryZoomPan} />
                </div>
                
                <select 
                  value={printAreaId}
                  onChange={(e) => setPrintAreaId(e.target.value)}
                  className="bg-slate-50 text-slate-800 font-bold text-[10px] px-2 py-0.5 rounded-lg border border-slate-200 outline-none max-w-[150px] truncate focus:border-indigo-500 h-7"
                >
                  <option value="">All Areas ({pollAreaList.length})</option>
                  {pollAreaList.map(area => (
                    <option key={area.id} value={area.id}>{area.name}</option>
                  ))}
                </select>

                <div className="flex items-center gap-1.5">
                  {isIframe && (
                    <a 
                      href={typeof window !== 'undefined' ? window.location.href : '#'} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="px-2.5 py-1 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-all h-7 shadow-sm"
                      title="Open in a New Tab to print without iframe restrictions"
                    >
                      <span>New Tab</span> ↗
                    </a>
                  )}
                  <button 
                    onClick={handlePrintRegistry}
                    className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold flex items-center gap-1.5 shadow-sm transition-all h-7 whitespace-nowrap cursor-pointer"
                  >
                    <Printer size={12} /> Save PDF / Print
                  </button>
                  <button 
                    onClick={() => setIsPrintRegistryOpen(false)}
                    className="px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-black rounded-lg transition-all h-7 flex items-center justify-center border border-slate-200 w-7 cursor-pointer"
                    title="Close Preview"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            </div>

            {/* Print Settings Warning Tip */}
            <div className="no-print w-full max-w-[210mm] bg-indigo-50 border border-indigo-200 text-indigo-950 p-4 rounded-xl text-[11px] flex gap-2 items-start mb-6">
              <AlertCircle size={16} className="text-indigo-600 flex-none mt-0.5 animate-pulse" />
              <div>
                <strong className="font-bold uppercase tracking-wide block mb-1">Print & PDF Alignment Instructions:</strong>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  <li><strong>Save as PDF:</strong> Select <strong>Save as PDF</strong> under the <em>Destination</em> dropdown inside the print panel.</li>
                  <li><strong>Alignment:</strong> Set your browser Print Dialog margins to <strong>None</strong> and Scale to <strong>100%</strong> to prevent cut-offs.</li>
                  <li><strong>Graphics:</strong> Ensure <strong>Background Graphics</strong> is checked to render high density table highlights.</li>
                  {isIframe && (
                    <li className="text-rose-600 font-extrabold mt-1">
                      <strong>🚨 Inside Preview Frame:</strong> Browser restricts printing inside this preview frame.{' '}
                      <a 
                        href={typeof window !== 'undefined' ? window.location.href : '#'} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="underline hover:text-rose-750 cursor-pointer"
                      >
                        Click here to open the app in a New Tab to print instantly!
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </div>

            {/* Renderable voters sheets (Visible in print) */}
            <ZoomableCanvas
              zoom={registryZoom}
              setZoom={setRegistryZoom}
              pan={registryPan}
              setPan={setRegistryPan}
              isDragging={registryIsDragging}
              setIsDragging={setRegistryIsDragging}
            >
              <div className="printable-voters-pages w-full flex flex-col items-center">
                {areasToPrint.map((area, areaIdx) => (
                <div 
                  key={area.id} 
                  className="A4-sheet w-[210mm] min-h-[297mm] bg-white border border-gray-300 p-[15mm] flex flex-col mb-8 shadow-2xl relative shrink-0 text-black select-none"
                  style={{ pageBreakBefore: areaIdx > 0 ? 'always' : 'auto' }}
                >
                  {/* DepEd style Registry Header */}
                  <ElectionPrintHeader reportTitle="OFFICIAL REGISTER OF ELIGIBLE VOTERS" config={config} schoolProfile={schoolProfile} />

                  {/* Polling Area details */}
                  <div className="bg-gray-100 border border-gray-300 p-4 rounded-lg mb-6 grid grid-cols-2 gap-4 text-xs leading-normal">
                    <div>
                      <p className="text-gray-500 font-semibold uppercase text-[9px]">DESIGNATED POLLING PLACE</p>
                      <h4 className="font-black text-sm text-gray-950 mt-0.5">{area.name} (Grade {area.gradeLevel} - {area.sections.join(', ')})</h4>
                    </div>
                    <div className="text-right">
                      <p className="text-gray-500 font-semibold uppercase text-[9px]">REGISTRY STATISTICS</p>
                      <h4 className="font-black text-sm text-gray-950 mt-0.5">
                        {area.voters.length} REGISTERED VOTERS
                      </h4>
                    </div>
                    <div className="col-span-2 text-[10px] text-gray-600 font-medium">
                      <strong>Scope:</strong> Grade {area.gradeLevel} sections included: <span className="underline font-bold text-black">{area.sections.join(', ')}</span>.
                    </div>
                  </div>

                  {/* Voters Signature Table */}
                  <div className="flex-1">
                    <table className="w-full border-collapse border border-black text-[11px]">
                      <thead>
                        <tr className="bg-gray-200 text-black uppercase font-bold text-[10px] border-b border-black">
                          <th className="border border-black p-2 text-center w-8">#</th>
                          <th className="border border-black p-2 text-left w-32">LRN / ID NO</th>
                          <th className="border border-black p-2 text-left">VOTER FULL NAME (A-Z)</th>
                          <th className="border border-black p-2 text-center w-40">AUTHENTICATION SIGNATURE</th>
                          <th className="border border-black p-2 text-center w-32">REMARKS / THUMB MARK</th>
                        </tr>
                      </thead>
                      <tbody>
                        {area.voters.map((v: any, index: number) => (
                          <tr key={v.id} className="border-b border-gray-400 hover:bg-gray-50">
                            <td className="border border-black p-2.5 text-center font-bold font-mono text-gray-700">{index + 1}</td>
                            <td className="border border-black p-2.5 font-mono text-gray-900">{v.id}</td>
                            <td className="border border-black p-2.5 font-extrabold text-black uppercase">
                              {v.lastName}, {v.firstName}
                            </td>
                            <td className="border border-black p-2.5 text-center relative">
                              <div className="border-b border-gray-400 h-5 w-full"></div>
                            </td>
                            <td className="border border-black p-2 text-center">
                              <div className="w-10 h-10 border border-gray-300 mx-auto rounded-sm"></div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Footnote / Certifying Signatures */}
                  <div className="mt-8 pt-6 border-t border-gray-300 grid grid-cols-2 gap-8 text-[11px] leading-tight text-gray-700">
                    <div>
                      <p className="font-bold uppercase mb-6">CERTIFIED CORRECT BY:</p>
                      <div className="inline-flex flex-col items-center min-w-[250px]">
                        <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                          {config.pollChairman || ''}
                        </div>
                        <p className="font-bold uppercase text-black mt-1 text-center w-full">Assigned Chairman of the Polling Area, Teacher to particular Polling Area</p>
                        <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="w-auto text-left">
                        <p className="font-bold uppercase mb-6">ATTESTED BY:</p>
                        <div className="inline-flex flex-col items-center min-w-[250px] max-w-[300px]">
                          <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                            {config.schoolChairman || ''}
                          </div>
                          <p className="font-bold uppercase text-black mt-1 text-center w-full">Teacher assigned as Chairman of the Board of Election</p>
                          <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              ))}
              </div>
            </ZoomableCanvas>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}


// Voting Terminal Tab
function VotingTab({ config, positions, candidates, allStudents, voterRecords, setVoterRecords, votes, setVotes }: any) {
  const [voterIdInput, setVoterIdInput] = useState('');
  const [activeVoter, setActiveVoter] = useState<any>(null);
  const [selections, setSelections] = useState<Record<string, string[]>>({}); // positionId -> array of candidateIds
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Authenticate Voter
  const [selectedGrade, setSelectedGrade] = useState('');
  const grades = useMemo(() => [...new Set(allStudents.map((s: any) => s.gradeLevel))].sort(), [allStudents]);

  const handleAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voterIdInput.trim()) return;
    if (!selectedGrade) {
        alert("Please select your grade level.");
        return;
    }
    
    const student = allStudents.find((s: any) => s.id === voterIdInput.trim() && s.gradeLevel === selectedGrade);
    if (!student) {
      alert("Student ID not found in database or does not match selected grade.");
      return;
    }
    
    const record = voterRecords.find((r: any) => r.studentId === student.id);
    if (record?.hasVoted) {
      alert("This student has already voted!");
      return;
    }
    
    setActiveVoter(student);
    setSelections({});
  };


  const toggleSelection = (positionId: string, candidateId: string, maxWinners: number) => {
    setSelections(prev => {
      const currentSelections = prev[positionId] || [];
      
      if (currentSelections.includes(candidateId)) {
        // Deselect
        return { ...prev, [positionId]: currentSelections.filter(id => id !== candidateId) };
      } else {
        // Select (enforce max)
        if (currentSelections.length >= maxWinners) {
          alert(`You can only select up to ${maxWinners} candidate(s) for this position.`);
          return prev;
        }
        return { ...prev, [positionId]: [...currentSelections, candidateId] };
      }
    });
  };

  const submitVote = () => {
    if (!activeVoter) return;
    if (confirm("Are you sure you want to cast this ballot? This action is final.")) {
      setIsSubmitting(true);
      setTimeout(() => {
        const newVote: CastVote = {
          id: `vote_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          timestamp: new Date().toISOString(),
          selections: { ...selections }
        };
        
        const newRecord: VoterRecord = {
          studentId: activeVoter.id,
          hasVoted: true,
          votedAt: newVote.timestamp,
          receiptId: newVote.id
        };
        
        setVotes([...votes, newVote]);
        
        // Update voter record
        const filteredRecords = voterRecords.filter((r: any) => r.studentId !== activeVoter.id);
        setVoterRecords([...filteredRecords, newRecord]);
        
        setIsSubmitting(false);
        setShowSuccess(true);
        
        setTimeout(() => {
          setShowSuccess(false);
          setActiveVoter(null);
          setVoterIdInput('');
          setSelections({});
        }, 3000);
      }, 1000);
    }
  };

  if (config.status !== 'voting') {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center">
        <ShieldAlert size={64} className="text-amber-500 mb-6 opacity-80" />
        <h2 className="text-3xl font-black text-white mb-4">Voting Terminal Offline</h2>
        <p className="text-slate-400 max-w-md">The election is currently in <strong>{config.status}</strong> mode. Voting is only available when the election is active.</p>
      </div>
    );
  }

  if (showSuccess) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10 text-center animate-in zoom-in duration-300">
        <CheckCircle size={80} className="text-emerald-500 mb-6" />
        <h2 className="text-4xl font-black text-white mb-2">Vote Cast Successfully!</h2>
        <p className="text-slate-400 text-lg">Thank you for participating in the SSLG Election.</p>
      </div>
    );
  }

  if (!activeVoter) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-10">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 max-w-md w-full text-center shadow-2xl">
          <div className="w-16 h-16 bg-indigo-500/10 text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Vote size={32} />
          </div>
          <h2 className="text-2xl font-black text-white mb-2">Voter Authentication</h2>
          <p className="text-sm text-slate-400 mb-8">Please enter your Student ID or LRN to access your ballot.</p>
          
          <form onSubmit={handleAuth} className="space-y-4">
            <select
              value={selectedGrade}
              onChange={(e) => setSelectedGrade(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white px-6 py-4 rounded-2xl outline-none focus:border-indigo-500"
              required
            >
              <option value="">Select Grade Level</option>
              {grades.map((g: any) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input
              type="text"
              placeholder="Enter Student ID / LRN"
              value={voterIdInput}
              onChange={(e) => setVoterIdInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-center text-xl font-mono text-white px-6 py-4 rounded-2xl outline-none focus:border-indigo-500"
              required
            />
            <button
              type="submit"
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-lg rounded-2xl transition-all shadow-lg shadow-indigo-900/20"
            >
              Access Ballot
            </button>
          </form>

        </div>
      </div>
    );
  }

  // Active Ballot View
  return (
    <div className="max-w-4xl mx-auto w-full pb-20">
      <div className="bg-slate-900/80 border border-slate-800 p-6 rounded-3xl mb-8 flex items-center justify-between sticky top-0 z-20 backdrop-blur-md">
        <div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Official Ballot</p>
          <h2 className="text-xl font-black text-white">{config.eventName}</h2>
        </div>
        <div className="text-right">
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Voter</p>
          <p className="text-sm font-bold text-indigo-400">{activeVoter.lastName}, {activeVoter.firstName}</p>
        </div>
      </div>

      <div className="space-y-8">
        {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
          const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
          if (posCandidates.length === 0) return null;
          
          const currentSels = selections[pos.id] || [];
          
          return (
            <div key={pos.id} className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden">
              <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                <h3 className="text-xl font-black text-white uppercase tracking-wider">{pos.name}</h3>
                <span className="text-xs font-bold bg-slate-800 text-slate-300 px-3 py-1 rounded-full">
                  Vote for {pos.maxWinners}
                </span>
              </div>
              <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                {posCandidates.map((cand: any) => {
                  const student = allStudents.find((s: any) => s.id === cand.studentId);
                  if (!student) return null;
                  
                  const isSelected = currentSels.includes(cand.id);
                  
                  return (
                    <div 
                      key={cand.id}
                      onClick={() => toggleSelection(pos.id, cand.id, pos.maxWinners)}
                      className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center gap-4 ${
                        isSelected 
                          ? 'bg-indigo-600/10 border-indigo-500' 
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        isSelected ? 'border-indigo-500 bg-indigo-500' : 'border-slate-600'
                      }`}>
                        {isSelected && <CheckCircle size={14} className="text-white" />}
                      </div>
                      
                      <div className="w-12 h-12 bg-slate-800 rounded-full shrink-0 overflow-hidden">
                        {cand.photoUrl ? (
                          <img src={cand.photoUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-500">
                            <Users size={20} />
                          </div>
                        )}
                      </div>
                      
                      <div>
                        <h4 className="font-bold text-white text-base leading-tight">
                          {student.lastName}, {student.firstName}
                        </h4>
                        <p className="text-xs text-indigo-400 font-bold mt-1">{cand.party}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      
      <div className="mt-10 flex justify-between items-center">
        <button 
          onClick={() => {
            if (confirm("Cancel voting and return to start?")) setActiveVoter(null);
          }}
          className="px-6 py-3 text-slate-400 hover:text-white font-bold"
        >
          Cancel
        </button>
        <button 
          onClick={submitVote}
          disabled={isSubmitting}
          className="px-10 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-lg transition-all shadow-xl shadow-emerald-900/20 flex items-center gap-2"
        >
          {isSubmitting ? "Casting Ballot..." : "Submit Official Ballot"}
          <Vote size={20} />
        </button>
      </div>
    </div>
  );
}

// Real-Time Results / Canvassing Tab
function ResultsTab({ config, positions, candidates, votes, allStudents, voterRecords, manualReturns, setManualReturns, showConfirm, schoolProfile }: any) {
  const [resultsSubTab, setResultsSubTab] = useState<'tally' | 'tabulation' | 'election-returns' | 'winners' | 'oath'>('tally');
  const [tossResult, setTossResult] = useState<Record<string, string>>({});
  
  // Oath Printing state
  const [selectedOathWinner, setSelectedOathWinner] = useState<any | null>(null);

  // Oath Zoom & Pan State
  const [oathZoom, setOathZoom] = useState(1);
  const [oathPan, setOathPan] = useState({ x: 0, y: 0 });
  const [oathIsDragging, setOathIsDragging] = useState(false);
  const resetOathZoomPan = () => {
    setOathZoom(1);
    setOathPan({ x: 0, y: 0 });
  };

  // Compute Results (Tally)
  const results = useMemo(() => {
    const tally: Record<string, number> = {};
    candidates.forEach((c: any) => { tally[c.id] = 0; });
    
    votes.forEach((v: any) => {
      Object.values(v.selections).forEach((selectedIds: any) => {
        selectedIds.forEach((id: string) => {
          if (tally[id] !== undefined) {
            tally[id]++;
          }
        });
      });
    });

    if (manualReturns) {
      Object.values(manualReturns).forEach((areaVotes: any) => {
        Object.entries(areaVotes).forEach(([candId, count]: any) => {
          if (tally[candId] !== undefined) {
            tally[candId] += (count || 0);
          }
        });
      });
    }

    return tally;
  }, [votes, candidates, manualReturns]);

  // Compute computed poll areas and mapping
  const { pollAreas, studentPollAreaIdMap } = useMemo(() => getPollAreas(allStudents), [allStudents]);
  const pollAreaList = useMemo(() => {
    const list = Object.values(pollAreas);
    list.sort((a: any, b: any) => {
      const gradeOrder = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
      const indexA = gradeOrder.indexOf(a.gradeLevel);
      const indexB = gradeOrder.indexOf(b.gradeLevel);
      if (indexA !== indexB) {
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [pollAreas]);

  // Compute votes per candidate per polling area
  const votesByArea = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    
    // Initialize map
    candidates.forEach((cand: any) => {
      map[cand.id] = {};
      pollAreaList.forEach(area => {
        map[cand.id][area.id] = 0;
      });
      map[cand.id]['unknown'] = 0;
    });

    // Match each cast vote to its voter's designated polling area
    const voteToAreaId: Record<string, string> = {};
    voterRecords.forEach((rec: any) => {
      if (rec.hasVoted && rec.receiptId) {
        const student = allStudents.find((s: any) => s.id === rec.studentId);
        if (student) {
          const studentKey = `${student.id}-${student.gradeLevel}-${student.section}`;
          const areaId = studentPollAreaIdMap[studentKey];
          if (areaId) {
            voteToAreaId[rec.receiptId] = areaId;
          }
        }
      }
    });

    // Populate counts
    votes.forEach((v: any) => {
      const areaId = voteToAreaId[v.id] || 'unknown';
      Object.values(v.selections).forEach((selectedIds: any) => {
        selectedIds.forEach((candId: string) => {
          if (map[candId] !== undefined) {
            if (map[candId][areaId] === undefined) {
              map[candId][areaId] = 0;
            }
            map[candId][areaId]++;
          }
        });
      });
    });

    // Add manual returns
    if (manualReturns) {
      Object.entries(manualReturns).forEach(([areaId, areaVotes]: any) => {
        Object.entries(areaVotes).forEach(([candId, count]: any) => {
          if (map[candId] && map[candId][areaId] !== undefined) {
            map[candId][areaId] += (count || 0);
          }
        });
      });
    }

    return map;
  }, [votes, candidates, voterRecords, allStudents, pollAreaList, studentPollAreaIdMap, manualReturns]);

  // Compute winners
  const winnersByPosition = useMemo(() => {
    const winners: Record<string, any[]> = {};
    
    positions.forEach((pos: any) => {
      const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
      if (posCandidates.length === 0) return;
      
      const sorted = [...posCandidates].sort((a: any, b: any) => {
        const votesA = results[a.id] || 0;
        const votesB = results[b.id] || 0;
        return votesB - votesA;
      });

      // Top maxWinners who actually received at least 1 vote
      winners[pos.id] = sorted.slice(0, pos.maxWinners).filter(cand => (results[cand.id] || 0) > 0);
    });

    return winners;
  }, [positions, candidates, results]);

  const performToss = (positionId: string) => {
    const result = Math.random() < 0.5 ? 'Heads' : 'Tails';
    setTossResult(prev => ({ ...prev, [positionId]: result }));
  };

  const printOath = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Upper Control Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900 p-6 rounded-2xl border border-slate-800 gap-4 no-print">
        <div>
          <h2 className="text-xl font-black text-white">Election Canvassing & Results</h2>
          <p className="text-xs text-slate-400 mt-1">
            Official summary of votes obtained. Total Cast Ballots: <strong className="text-indigo-400 font-bold font-mono">{votes.length}</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => window.print()}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-white rounded-xl font-bold flex items-center gap-1.5 text-xs transition-all border border-slate-750"
          >
            <Printer size={14} /> Print Current Page
          </button>
        </div>
      </div>

      {/* Internal Canvassing Nav Tabs */}
      <div className="flex gap-2 border-b border-slate-800 pb-3 no-print overflow-x-auto">
        {[
          { id: 'tally', label: 'Summary of Votes Obtained', icon: BarChart3 },
          { id: 'tabulation', label: 'Consolidated Tally Sheet (Excel Matrix Worksheet)', icon: LayoutDashboard },
          { id: 'election-returns', label: 'Electronic Tally for Election Returns (Form View)', icon: FileText },
          { id: 'winners', label: 'Certified Winners', icon: Award },
          { id: 'oath', label: 'Oath of Office Certificates', icon: FileText }
        ].map((subTab) => {
          const Icon = subTab.icon;
          const isActive = resultsSubTab === subTab.id;
          return (
            <button
              key={subTab.id}
              onClick={() => setResultsSubTab(subTab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                isActive 
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 shadow-md'
                  : 'bg-slate-950 text-slate-400 hover:bg-slate-900 border border-transparent'
              }`}
            >
              <Icon size={14} />
              {subTab.label}
            </button>
          );
        })}
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @media print {
          /* Hide everything by default using visibility to keep parent tree intact */
          body * {
            visibility: hidden !important;
          }
          
          /* Show only the active printable container and its descendants */
          .printable-results, 
          .printable-results * {
            visibility: visible !important;
            color: #000000 !important;
            background-color: transparent !important;
            border-color: #000000 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          
          /* Position printable container at the top left of the physical paper */
          .printable-results {
            visibility: visible !important;
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: #ffffff !important;
            margin: 0 !important;
            padding: 10mm !important;
          }
          
          /* Specific display rules for table/grid elements */
          table.printable-results, .printable-results table { 
            display: table !important; 
            width: 100% !important;
            border-collapse: collapse !important;
            border: 1px solid #000000 !important;
          }
          thead.printable-results, .printable-results thead { display: table-header-group !important; }
          tbody.printable-results, .printable-results tbody { display: table-row-group !important; }
          tr.printable-results, .printable-results tr { 
            display: table-row !important; 
            border-bottom: 1px solid #000000 !important;
          }
          th.printable-results, .printable-results th, 
          td.printable-results, .printable-results td { 
            display: table-cell !important; 
            border: 1px solid #000000 !important;
            padding: 8px !important;
            color: #000000 !important;
          }
          
          /* Hide buttons, interactive items, and informational alerts in print */
          .printable-results button,
          .printable-results .no-print,
          .printable-results input[type="button"],
          .no-print {
            display: none !important;
            visibility: hidden !important;
          }

          /* Ensure proper styling for inputs in print (e.g., manual returns) */
          .printable-results input {
            visibility: visible !important;
            border: none !important;
            border-bottom: 1px dashed #000000 !important;
            background: transparent !important;
            color: #000000 !important;
            text-align: right !important;
            padding: 0 !important;
            width: 60px !important;
          }
          
          @page {
            size: portrait;
            margin: 15mm !important;
          }
          
          /* Force standard slate layouts into pristine black and white for ink economy */
          .printable-results .bg-slate-900,
          .printable-results .bg-slate-950,
          .printable-results .bg-slate-850,
          .printable-results .bg-slate-850\/25,
          .printable-results .bg-indigo-950\/25,
          .printable-results .bg-indigo-950\/40,
          .printable-results .bg-slate-950\/80 {
            background-color: #ffffff !important;
            background: #ffffff !important;
            border: 1px solid #000000 !important;
            border-radius: 6px !important;
          }

          /* Progress bar container styling for clean print */
          .printable-results .w-full.h-2.bg-slate-950 {
            background-color: #e5e7eb !important;
            border: 1px solid #9ca3af !important;
            height: 10px !important;
            border-radius: 9999px !important;
          }

          /* Progress bar fill styling */
          .printable-results .h-full.rounded-full {
            background-color: #4b5563 !important; /* solid gray for ink economy and high contrast */
            height: 100% !important;
            border-radius: 9999px !important;
          }
          
          .printable-results .text-white, 
          .printable-results .text-slate-200,
          .printable-results .text-slate-300,
          .printable-results .text-slate-400, 
          .printable-results .text-indigo-300,
          .printable-results .text-indigo-400 {
            color: #000000 !important;
          }
          
          .printable-results .shadow-xl, 
          .printable-results .shadow-md, 
          .printable-results .shadow-2xl,
          .printable-results .blur-2xl {
            box-shadow: none !important;
            filter: none !important;
            display: none !important;
          }
        }
      `}} />
      
      {/* 1. REAL-TIME TALLY */}
      {resultsSubTab === 'tally' && (
        <div className="space-y-6 printable-results">
          {/* Print Header */}
          <div className="hidden print:block">
            <ElectionPrintHeader reportTitle="OFFICIAL ELECTION CERTIFICATE OF CANVASS (SUMMARY OF VOTES OBTAINED)" config={config} schoolProfile={schoolProfile} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 no-print">
            <h4 className="text-sm font-bold text-white mb-2">Summary of Votes Obtained</h4>
            <p className="text-xs text-slate-400">
              The real-time summary of votes obtained by candidates across all polling areas.
            </p>
            {config.votingMethod !== 'terminal' && (
              <div className="mt-4 p-4 bg-indigo-600/10 border border-indigo-500/20 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="space-y-1">
                  <p className="text-xs text-white font-bold">
                    💡 Manual Voting Mode Active
                  </p>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    You can input and edit candidate votes directly inside our spreadsheet matrix table per Polling Area.
                  </p>
                </div>
                <button
                  onClick={() => setResultsSubTab('tabulation')}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 shadow-lg shadow-indigo-950/40"
                >
                  Open Excel Worksheet →
                </button>
              </div>
            )}
          </div>
          {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
            const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
            if (posCandidates.length === 0) return null;
            
            const sortedCandidates = [...posCandidates].sort((a: any, b: any) => results[b.id] - results[a.id]);
            const totalVotesForPos = sortedCandidates.reduce((sum, c) => sum + results[c.id], 0);
            const isTied = posCandidates.length > 1 && results[sortedCandidates[pos.maxWinners - 1]?.id] === results[sortedCandidates[pos.maxWinners]?.id];
            
            return (
              <div key={pos.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl print-section">
                <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">{pos.name}</h3>
                    <p className="text-[10px] text-slate-500 mt-0.5 font-bold uppercase">
                      Select Up to {pos.maxWinners} Winner(s)
                    </p>
                  </div>
                  {isTied && (
                    <button 
                      onClick={() => performToss(pos.id)}
                      className="px-3 py-1.5 bg-amber-600/10 hover:bg-amber-600/20 text-amber-400 border border-amber-500/10 rounded-lg text-xs font-bold transition-all flex items-center gap-1"
                    >
                      <span>🎲</span> {tossResult[pos.id] ? `Tied (Toss: ${tossResult[pos.id]})` : 'Resolve Tie (Toss Coin)'}
                    </button>
                  )}
                </div>
                <div className="p-6 space-y-5">
                  {sortedCandidates.map((cand: any, index: number) => {
                    const student = allStudents.find((s: any) => s.id === cand.studentId);
                    if (!student) return null;
                    
                    const voteCount = results[cand.id] || 0;
                    const percentage = totalVotesForPos > 0 ? Math.round((voteCount / totalVotesForPos) * 100) : 0;
                    const isWinner = index < pos.maxWinners && voteCount > 0;
                    
                    return (
                      <div key={cand.id} className="relative">
                        <div className="flex justify-between items-end mb-2">
                          <div className="flex items-center gap-3">
                            <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                              isWinner ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-500'
                            }`}>
                              {index + 1}
                            </span>
                            <div>
                              <h4 className="font-bold text-white text-sm">
                                {student.lastName}, {student.firstName}
                              </h4>
                              <p className="text-[10px] text-indigo-400 uppercase tracking-wider font-bold mt-0.5">{cand.party}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-base font-black text-white">{voteCount}</span>
                            <span className="text-[11px] text-slate-500 ml-1">votes ({percentage}%)</span>
                          </div>
                        </div>
                        
                        <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-850">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${percentage}%` }}
                            className={`h-full rounded-full ${isWinner ? 'bg-indigo-500 shadow-md shadow-indigo-500/50' : 'bg-slate-700'}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Print Footer / Certifying Signatures for Summary of Votes Obtained */}
          <div className="hidden print:block mt-12 pt-6 border-t-2 border-black text-black">
            <p className="font-bold text-[11px] uppercase mb-6 tracking-wide text-center">
              BOARD OF ELECTION CANVASSERS & TABULATORS CERTIFICATION
            </p>
            <p className="text-[10px] mb-8 leading-relaxed text-justify">
              WE, the undersigned Chairman and Members of the Board of Election Canvassers, do hereby certify that we have canvassed and tabulated the votes cast in the Supreme Secondary Learner Government (SSLG) election for the School Year {config?.schoolYear || '2026-2027'}. The above summary reflects the true and correct total of all votes obtained by each candidate. In witness whereof, we hereunto set our hands this ______ day of ________________, 20____.
            </p>
            
            <div className="grid grid-cols-3 gap-y-10 gap-x-6 text-[10px] leading-tight">
              {/* Row 1 */}
              <div className="flex flex-col items-center text-center">
                <div className="border-b border-black w-full min-h-[18px] pb-0.5 font-bold uppercase text-[11px] text-center">
                  {config?.schoolChairman || '_________________________________'}
                </div>
                <p className="font-bold uppercase text-gray-800 mt-1">School Chairman</p>
                <p className="text-gray-500 font-mono text-[8px] mt-0.5">Board of Canvassers Chair</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <div className="border-b border-black w-full min-h-[18px] pb-0.5 font-bold uppercase text-[11px] text-center">
                  {config?.pollChairman || '_________________________________'}
                </div>
                <p className="font-bold uppercase text-gray-800 mt-1">Poll Chairman</p>
                <p className="text-gray-500 font-mono text-[8px] mt-0.5">Polling Area Inspector</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <div className="border-b border-black w-full min-h-[18px] pb-0.5 font-bold uppercase text-[11px] text-center">
                  {config?.pollClerk || '_________________________________'}
                </div>
                <p className="font-bold uppercase text-gray-800 mt-1">Poll Clerk</p>
                <p className="text-gray-500 font-mono text-[8px] mt-0.5">Board Secretary</p>
              </div>

              {/* Row 2 */}
              <div className="flex flex-col items-center text-center col-start-1 col-end-2">
                <div className="border-b border-black w-full min-h-[18px] pb-0.5 font-bold uppercase text-[11px] text-center">
                  {config?.thirdMember || '_________________________________'}
                </div>
                <p className="font-bold uppercase text-gray-800 mt-1">Third Member</p>
                <p className="text-gray-500 font-mono text-[8px] mt-0.5">Committee Member</p>
              </div>

              <div className="flex flex-col items-center text-center col-start-3 col-end-4">
                <div className="border-b border-black w-full min-h-[18px] pb-0.5 font-bold uppercase text-[11px] text-center">
                  {config?.pollWatcher || '_________________________________'}
                </div>
                <p className="font-bold uppercase text-gray-800 mt-1">Poll Watcher</p>
                <p className="text-gray-500 font-mono text-[8px] mt-0.5">Official Representative / Observer</p>
              </div>
            </div>
            
            <div className="mt-12 flex justify-between items-end text-[8px] font-mono text-gray-400">
              <span>Date Generated: {new Date().toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
              <span className="border border-dashed border-gray-400 px-6 py-4 rounded uppercase text-[9px] font-bold text-gray-500 tracking-widest bg-gray-50">
                [ OFFICIAL SEAL ]
              </span>
              <span>System Tally ID: SOVO-{config?.schoolYear?.replace('-', '') || '20262027'}-AUTO</span>
            </div>
          </div>
        </div>
      )}

      {/* 2. CONSOLIDATED TABULATION SHEET */}
      {resultsSubTab === 'tabulation' && (
        <div className="space-y-8 printable-results">
          {/* Print Header */}
          <div className="hidden print:block">
            <ElectionPrintHeader reportTitle="CONSOLIDATED ELECTION TALLY BOARD PER POLLING AREA" config={config} schoolProfile={schoolProfile} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 no-print">
            <h4 className="text-sm font-bold text-white mb-2">Consolidated Tally Sheet (Excel Matrix Worksheet)</h4>
            <p className="text-xs text-slate-400 mb-3">
              Below is the dynamic tally matrix of votes obtained by candidates in each <strong>Voting Poll Area</strong>.
            </p>
            {config.votingMethod !== 'terminal' ? (
              <div className="p-3.5 bg-emerald-600/10 border border-emerald-500/20 rounded-xl">
                <p className="text-xs text-emerald-400 font-bold mb-1 flex items-center gap-1.5">
                  <span>🟢</span> Spreadsheet Editing Mode Active
                </p>
                <p className="text-[11px] text-slate-400 leading-normal">
                  This is a fully editable spreadsheet. You can <strong>directly type numbers</strong> into any candidate cell to record physical votes per Polling Area. All totals, candidate standings, and official certified winners will re-compute automatically!
                </p>
              </div>
            ) : (
              <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl">
                <p className="text-xs text-slate-400 font-bold mb-1">
                  🔒 Electronic Voting View Only
                </p>
                <p className="text-[11px] text-slate-500 leading-normal">
                  Voting is set to Electronic Terminal mode. Votes are automatically tallied from the secure database in real-time. Direct cell edits are locked.
                </p>
              </div>
            )}
          </div>

          {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
            const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
            if (posCandidates.length === 0) return null;

            return (
              <div key={pos.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl print-section">
                <div className="bg-slate-950 px-6 py-4 border-b border-slate-800 flex justify-between items-center">
                  <h3 className="text-xs font-black text-indigo-400 uppercase tracking-widest">{pos.name}</h3>
                  <span className="text-[10px] font-bold bg-slate-900 text-slate-400 px-2.5 py-1 rounded border border-slate-800/80">
                    {config.votingMethod !== 'terminal' ? 'Spreadsheet Editor (Manual)' : 'Consolidated Matrix'}
                  </span>
                </div>
                
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-extrabold border-b border-slate-800">
                        <th className="p-4 w-48 font-bold">Candidate Details</th>
                        <th className="p-4 font-bold">Party Affiliation</th>
                        {pollAreaList.map(area => (
                          <th key={area.id} className="p-4 text-center font-bold font-mono text-[10px] border-l border-slate-850/60 min-w-[120px] leading-tight">
                            {area.name.replace('Voting Area: ', '')}
                          </th>
                        ))}
                        <th className="p-4 text-center font-extrabold text-white border-l border-slate-800 bg-indigo-950/40 w-28">
                          TOTAL VOTES
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {posCandidates.map((cand: any) => {
                        const student = allStudents.find((s: any) => s.id === cand.studentId);
                        if (!student) return null;
                        
                        const candVotesByArea = votesByArea[cand.id] || {};
                        const grandTotal = results[cand.id] || 0;

                        return (
                          <tr key={cand.id} className="border-b border-slate-850/80 hover:bg-slate-850/25 transition-all">
                            <td className="p-4 font-bold text-white">
                              {student.lastName.toUpperCase()}, {student.firstName}
                            </td>
                            <td className="p-4 text-slate-400 font-semibold">{cand.party.toUpperCase()}</td>
                            {pollAreaList.map(area => {
                              const vCount = candVotesByArea[area.id] || 0;
                              const manualVal = (manualReturns && manualReturns[area.id] && manualReturns[area.id][cand.id]) || 0;

                              return (
                                <td key={area.id} className="p-2 text-center font-bold font-mono text-slate-200 border-l border-slate-850/60 min-w-[120px]">
                                  {config.votingMethod === 'terminal' ? (
                                    vCount > 0 ? (
                                      <span className="text-indigo-400 text-sm font-black">{vCount}</span>
                                    ) : (
                                      <span className="text-slate-600">-</span>
                                    )
                                  ) : (
                                    <input 
                                      type="number"
                                      min={0}
                                      value={manualVal === 0 ? '' : manualVal}
                                      placeholder="0"
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value) || 0;
                                        setManualReturns((prev: any) => ({
                                          ...prev,
                                          [area.id]: {
                                            ...(prev[area.id] || {}),
                                            [cand.id]: val
                                          }
                                        }));
                                      }}
                                      className="w-full bg-slate-950 border border-slate-800 hover:border-slate-700 focus:border-indigo-500 rounded px-2.5 py-1.5 text-center font-mono font-bold text-sm text-indigo-300 focus:outline-none transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />
                                  )}
                                </td>
                              );
                            })}
                            <td className="p-4 text-center font-black text-white border-l border-slate-800 bg-indigo-950/25 font-mono text-sm text-indigo-300">
                              {grandTotal}
                            </td>
                          </tr>
                        );
                      })}

                      {/* Column Totals Row at the bottom of the Position table */}
                      <tr className="bg-slate-950/40 border-t border-slate-800 font-bold text-slate-300">
                        <td className="p-4 font-black text-[11px] uppercase tracking-wide" colSpan={2}>
                          TOTAL VOTES IN AREA
                        </td>
                        {pollAreaList.map(area => {
                          const areaTotal = posCandidates.reduce((sum: number, c: any) => {
                            const val = (manualReturns && manualReturns[area.id] && manualReturns[area.id][c.id]) || 0;
                            return sum + val;
                          }, 0);
                          return (
                            <td key={area.id} className="p-4 text-center font-mono text-xs font-black border-l border-slate-850/60 text-slate-400">
                              {areaTotal > 0 ? (
                                <span className="text-emerald-400">{areaTotal}</span>
                              ) : (
                                <span className="text-slate-600">0</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="p-4 text-center font-black text-indigo-400 border-l border-slate-800 bg-indigo-950/35 font-mono text-sm">
                          {posCandidates.reduce((sum: number, c: any) => sum + (results[c.id] || 0), 0)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. OFFICIAL RESULTS OF WINNERS */}
            {resultsSubTab === 'election-returns' && (
        <div className="space-y-8 printable-results">
          {/* Print Header */}
          <div className="hidden print:block">
            <ElectionPrintHeader reportTitle="ELECTRONIC TALLY FOR ELECTION RETURNS" config={config} schoolProfile={schoolProfile} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-white mb-2">Electronic Tally for Election Returns</h4>
            <p className="text-xs text-slate-400">
              Input the manual summary of votes obtained for each candidate per Polling Area. This is used to encode manual Election Returns if voting was done on paper.
            </p>
          </div>

          <div className="space-y-6">
            {pollAreaList.map(area => (
              <div key={area.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                <h4 className="text-sm font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-3 mb-4">
                  {area.name}
                </h4>
                
                <div className="grid grid-cols-1 gap-6">
                  {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
                    const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
                    if (posCandidates.length === 0) return null;
                    return (
                      <div key={pos.id} className="border border-slate-800 rounded-xl overflow-hidden">
                        <div className="bg-slate-950 px-4 py-2 border-b border-slate-800">
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{pos.name}</h5>
                        </div>
                        <div className="divide-y divide-slate-800">
                          {posCandidates.map((cand: any) => {
                            const student = allStudents.find((s: any) => s.id === cand.studentId);
                            if (!student) return null;
                            const manualVal = (manualReturns && manualReturns[area.id] && manualReturns[area.id][cand.id]) || 0;
                            return (
                              <div key={cand.id} className="flex justify-between items-center p-3 hover:bg-slate-800/30">
                                <div className="flex-1">
                                  <h6 className="text-xs font-bold text-white">{student.lastName.toUpperCase()}, {student.firstName}</h6>
                                  <p className="text-[10px] text-slate-500 uppercase">{cand.party}</p>
                                </div>
                                <div className="w-24">
                                  <input 
                                    type="number"
                                    min={0}
                                    value={manualVal === 0 ? '' : manualVal}
                                    placeholder="0"
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value) || 0;
                                      setManualReturns((prev: any) => ({
                                        ...prev,
                                        [area.id]: {
                                          ...(prev[area.id] || {}),
                                          [cand.id]: val
                                        }
                                      }));
                                    }}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-right font-mono font-bold text-sm focus:outline-none focus:border-indigo-500"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {/* Print Footer / Certifying Signatures */}
          <div className="hidden print:grid mt-12 pt-8 border-t-2 border-black grid-cols-2 gap-8 text-[11px] leading-tight text-black">
            <div>
              <p className="font-bold uppercase mb-8">CERTIFIED CORRECT BY:</p>
              <div className="inline-flex flex-col items-center min-w-[250px]">
                <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                  {config?.pollChairman || ''}
                </div>
                <p className="font-bold uppercase text-black mt-1 text-center w-full">Assigned Chairman of the Polling Area, Teacher to particular Polling Area</p>
                <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <div className="w-auto text-left">
                <p className="font-bold uppercase mb-8">ATTESTED BY:</p>
                <div className="inline-flex flex-col items-center min-w-[250px] max-w-[300px]">
                  <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                    {config?.schoolChairman || ''}
                  </div>
                  <p className="font-bold uppercase text-black mt-1 text-center w-full">Teacher assigned as Chairman of the Board of Election</p>
                  <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {resultsSubTab === 'winners' && (
        <div className="space-y-6 printable-results">
          {/* Print Header */}
          <div className="hidden print:block">
            <ElectionPrintHeader reportTitle="CERTIFIED ELECTION WINNERS (FOR PROCLAMATION)" config={config} schoolProfile={schoolProfile} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-white mb-2">Supreme Secondary Learner Government (SSLG) Winners</h4>
            <p className="text-xs text-slate-400">
              The certified winners list is computed automatically from the tallied ballots. In compliance with student-commission rules, winners are certified for official commission records below.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
              const posWinners = winnersByPosition[pos.id] || [];
              if (posWinners.length === 0) {
                return (
                  <div key={pos.id} className="bg-slate-900/50 border border-slate-850 p-6 rounded-2xl flex flex-col justify-between text-center min-h-48 border-dashed">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">{pos.name}</span>
                    <p className="text-xs text-slate-600 font-medium py-4">No votes cast yet or no candidates registered.</p>
                    <span className="text-[10px] text-slate-500 uppercase font-bold">Unresolved Status</span>
                  </div>
                );
              }

              return (
                <div key={pos.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6 hover:border-slate-750 transition-all shadow-xl relative overflow-hidden">
                  {/* Decorative Amber glow behind winner banner */}
                  <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-full blur-2xl"></div>
                  
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest block mb-0.5">Position</span>
                      <h4 className="font-extrabold text-white text-base leading-tight uppercase">{pos.name}</h4>
                    </div>
                    <span className="px-2.5 py-1 bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                      <Award size={10} /> Certified
                    </span>
                  </div>

                  <div className="space-y-3.5">
                    {posWinners.map((cand, winIdx) => {
                      const student = allStudents.find((s: any) => s.id === cand.studentId);
                      if (!student) return null;

                      const candVotes = results[cand.id] || 0;
                      const totalVotesForPos = candidates.filter((c: any) => c.positionId === pos.id).reduce((sum: any, c: any) => sum + (results[c.id] || 0), 0);
                      const percentage = totalVotesForPos > 0 ? Math.round((candVotes / totalVotesForPos) * 100) : 0;

                      return (
                        <div key={cand.id} className="bg-slate-950 p-4 rounded-xl border border-slate-850 flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-slate-900 border border-slate-800 rounded-full overflow-hidden shrink-0 flex items-center justify-center relative">
                              {cand.photoUrl ? (
                                <img src={cand.photoUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <Users size={16} className="text-slate-600" />
                              )}
                              <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-amber-950 rounded-full flex items-center justify-center text-[8px] font-black">
                                {winIdx + 1}
                              </span>
                            </div>
                            <div>
                              <h5 className="font-black text-slate-200 text-sm">
                                {student.lastName.toUpperCase()}, {student.firstName}
                              </h5>
                              <p className="text-[9px] text-indigo-400 uppercase tracking-wider font-extrabold mt-0.5">{cand.party}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-base font-black text-amber-400 font-mono block leading-none">{candVotes}</span>
                            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-1 block">votes ({percentage}%)</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-slate-850/60 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Winners Limit: <strong>{pos.maxWinners} Seat(s)</strong></span>
                    <button 
                      onClick={() => {
                        setResultsSubTab('oath');
                        setSelectedOathWinner({
                          ...posWinners[0],
                          positionName: pos.name,
                          student: allStudents.find((s: any) => s.id === posWinners[0]?.studentId)
                        });
                      }}
                      className="text-xs font-bold text-indigo-400 hover:text-indigo-300 transition-all flex items-center gap-1"
                    >
                      <span>Issue Oath Of Office</span> &rarr;
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. OATH OF OFFICE CERTIFICATES */}
      {resultsSubTab === 'oath' && (
        <div className="space-y-6 printable-results">
          {/* Print Header */}
          <div className="hidden print:block">
            <ElectionPrintHeader reportTitle="OATH TAKING CERTIFICATES STATUS" config={config} schoolProfile={schoolProfile} />
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-white mb-2">Oath Taking Certificate Issuance</h4>
            <p className="text-xs text-slate-400">
              Generate and print the formal <strong>Oath of Office Certificates</strong> for each winning candidate. 
              Each certificate is rendered to official A4 print dimensions with official legal oath text.
            </p>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-sm font-black text-white uppercase tracking-wider mb-4">Certified Officers</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
                const posWinners = winnersByPosition[pos.id] || [];
                return posWinners.map((cand, idx) => {
                  const student = allStudents.find((s: any) => s.id === cand.studentId);
                  if (!student) return null;

                  return (
                    <div key={cand.id} className="bg-slate-950 border border-slate-850 p-4 rounded-xl flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-black leading-none">{pos.name}</span>
                          <span className="text-[8px] bg-emerald-600/10 text-emerald-400 px-1.5 py-0.5 rounded uppercase font-black tracking-widest border border-emerald-500/10">Certified</span>
                        </div>
                        <h4 className="font-extrabold text-white text-base mt-2 leading-tight">
                          {student.lastName.toUpperCase()}, {student.firstName}
                        </h4>
                        <p className="text-[10px] text-slate-500 mt-1 uppercase font-bold font-mono">Party: {cand.party}</p>
                      </div>

                      <button 
                        onClick={() => {
                          setSelectedOathWinner({
                            ...cand,
                            positionName: pos.name,
                            student
                          });
                        }}
                        className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-md"
                      >
                        <FileText size={13} /> View & Print Certificate
                      </button>
                    </div>
                  );
                });
              })}
            </div>
          </div>
        </div>
      )}

{/* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL OATH OF OFFICE CERTIFICATE */}
      <AnimatePresence>
        {selectedOathWinner && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-100 p-4 md:p-8 flex flex-col items-center select-none text-black">
            {/* Embedded Custom Stylesheet for Certificate Print Mode */}
            <style dangerouslySetInnerHTML={{__html: `
              @media print {
                body * {
                  visibility: hidden !important;
                }
                .printable-oath-pages, .printable-oath-pages * {
                  visibility: visible !important;
                }
                .printable-oath-pages {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 210mm !important;
                  height: 297mm !important;
                  background: white !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
                .no-print {
                  display: none !important;
                }
                @page {
                  size: A4 portrait;
                  margin: 0 !important;
                }
              }
            `}} />

            {/* Sticky Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-white border border-black/10 p-4 rounded-2xl text-black sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-black flex items-center gap-2 truncate text-black">
                  <Award size={18} className="text-indigo-600 shrink-0" />
                  Print Preview: Oath of Office
                </h3>
                <p className="text-[10px] text-slate-500 mt-0.5 hidden sm:block">
                  Official certificate layout formatted for crisp high-resolution A4 printing.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <ZoomControls zoom={oathZoom} setZoom={setOathZoom} onReset={resetOathZoomPan} />
                <button 
                  onClick={printOath}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all whitespace-nowrap cursor-pointer"
                >
                  <Printer size={14} /> Print Certificate
                </button>
                <button 
                  onClick={() => setSelectedOathWinner(null)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-black rounded-xl transition-all border border-gray-200 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Renderable Certificate (Visible in print) */}
            <ZoomableCanvas
              zoom={oathZoom}
              setZoom={setOathZoom}
              pan={oathPan}
              setPan={setOathPan}
              isDragging={oathIsDragging}
              setIsDragging={setOathIsDragging}
            >
              <div className="printable-oath-pages w-full flex flex-col items-center">
                <div className="A4-sheet w-[210mm] h-[297mm] bg-white border-[12px] border-double border-indigo-950 p-[20mm] flex flex-col justify-between relative text-black select-none shadow-2xl shrink-0">
                
                {/* Decorative border internal thin line */}
                <div className="absolute inset-[4px] border border-indigo-900"></div>

                {/* Top Headers with Logos */}
                <div className="relative z-10 pt-2 pb-2 border-b-2 border-indigo-900">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 h-14 min-w-[90px] justify-start shrink-0">
                      {(schoolProfile?.sslgLogo || schoolProfile?.lsslgLogo || config?.sslgLogo) ? (
                        <img src={schoolProfile?.sslgLogo || schoolProfile?.lsslgLogo || config?.sslgLogo} alt="SSLG Logo" className="h-12 w-auto object-contain max-w-[50px]" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="h-10 w-10 rounded-full border-2 border-indigo-900 bg-indigo-50 flex items-center justify-center text-[7px] font-black text-indigo-950 uppercase text-center p-1 leading-tight">
                          SSLG
                        </div>
                      )}
                      {schoolProfile?.schoolLogo && (
                        <img src={schoolProfile.schoolLogo} alt="School Logo" className="h-12 w-auto object-contain max-w-[50px]" referrerPolicy="no-referrer" />
                      )}
                    </div>

                    <div className="flex-1 text-center space-y-0.5">
                      <h5 className="font-bold text-[9px] tracking-widest text-indigo-950 uppercase leading-none">
                        Republic of the Philippines
                      </h5>
                      <h4 className="font-extrabold text-[11px] tracking-wide text-indigo-900 uppercase leading-tight">
                        Department of Education
                      </h4>
                      <p className="text-[9px] font-bold text-indigo-900 uppercase tracking-wide leading-tight">
                        {schoolProfile?.region || 'Region V (Bicol)'} • {schoolProfile?.division || 'SDO - Albay'}
                      </p>
                      <p className="text-[9px] font-semibold text-gray-700 uppercase leading-tight">
                        {schoolProfile?.district || 'Polangui South District'}
                      </p>
                      <h3 className="font-black text-[12px] uppercase text-indigo-950 leading-tight tracking-wide my-0.5">
                        {schoolProfile?.schoolName || 'LA MEDALLA HIGH SCHOOL'}
                      </h3>
                      <p className="text-[8px] font-mono font-bold text-gray-600 uppercase">
                        School ID: {schoolProfile?.schoolId || '301867'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 h-14 min-w-[90px] justify-end shrink-0">
                      {schoolProfile?.depedLogo ? (
                        <img src={schoolProfile.depedLogo} alt="DepEd Logo" className="h-12 w-auto object-contain max-w-[50px]" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="h-10 w-10 rounded-full border border-indigo-900 flex items-center justify-center text-[7px] font-bold text-indigo-950 uppercase text-center p-1 leading-tight">
                          DepEd
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Big Title */}
                <div className="text-center space-y-1 my-4">
                  <h1 className="font-serif font-black text-4xl text-indigo-950 tracking-wider">
                    Oath of Office
                  </h1>
                </div>

                {/* Main Body */}
                <div className="space-y-6 text-justify text-xs leading-relaxed px-6 font-serif relative z-10 text-gray-800">
                  <p className="text-center text-sm font-sans font-bold text-black mb-4">
                    I, <span className="underline font-serif font-black text-lg text-indigo-950 tracking-wide">
                      {((selectedOathWinner.student?.firstName || '') + ' ' + (selectedOathWinner.student?.lastName || '')).toUpperCase()}
                    </span>
                  </p>

                  <p>
                    having been elected to the position of <strong className="font-sans font-extrabold text-indigo-900 uppercase underline text-[13px]">{selectedOathWinner.positionName}</strong> of the <strong>Supreme Secondary Learner Government</strong> of our school, for the School Year <strong className="font-sans font-bold text-black underline">{config.schoolYear || '2026-2027'}</strong>, do solemnly swear that I will faithfully discharge to the best of my ability, the duties and responsibilities of my present position;
                  </p>

                  <p>
                    that I will support and defend the Constitution and By-Laws of the Supreme Secondary Learner Government; that I will obey all rules, directives, and regulations promulgated by the Department of Education; that I will seek to serve my fellow learners with integrity, humility, and dedication;
                  </p>

                  <p>
                    and that I impose this obligation upon myself voluntarily, without mental reservation or purpose of evasion.
                  </p>

                  <p className="text-center font-sans font-black text-sm text-indigo-950 pt-3 italic tracking-wide">
                    So help me God.
                  </p>
                </div>

                {/* Signatures Panel */}
                <div className="grid grid-cols-2 gap-8 text-xs px-6 pt-10 mt-auto relative z-10">
                  <div className="space-y-5">
                    <div className="border-b border-black w-full h-8 flex items-end justify-center">
                      <span className="font-sans font-bold text-black uppercase text-[11px]">
                        {((selectedOathWinner.student?.firstName || '') + ' ' + (selectedOathWinner.student?.lastName || '')).toUpperCase()}
                      </span>
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-indigo-950 uppercase tracking-wide text-[10px]">OATH TAKING OFFICER</p>
                      <p className="text-[9px] text-gray-500 mt-0.5">(Signature over Printed Name)</p>
                    </div>
                  </div>

                  <div className="space-y-5 text-right">
                    <div className="border-b border-black w-full h-8 flex items-end justify-center">
                      {/* Administering officer blank placeholder */}
                    </div>
                    <div className="text-center">
                      <p className="font-bold text-indigo-950 uppercase tracking-wide text-[10px]">ADMINISTERING OFFICIAL</p>
                      <p className="text-[9px] text-gray-500 mt-0.5">(Signature over Printed Name / Designation)</p>
                    </div>
                  </div>
                </div>

                {/* Footer details */}
                <div className="text-center border-t border-gray-300 pt-4 text-[9px] text-gray-500 font-mono flex justify-between px-6 pb-2">
                  <span>DATE ISSUED: {new Date().toLocaleDateString('en-US', {month: 'long', day: 'numeric', year: 'numeric'})}</span>
                  <span>CERTIFICATION ID: COMMISSION-SSLG-OATH-{selectedOathWinner.id.toUpperCase().split('_')[1] || 'WINNER'}</span>
                </div>

              </div>
              </div>
            </ZoomableCanvas>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Settings Tab
function SettingsTab({ config, setConfig, positions, setPositions, parties, setParties, setActiveTab, addPosition, updatePosition, deletePosition, movePosition, teachers, parsedStudents, handleResetData, votersLocked, schoolProfile, setSchoolProfile }: any) {
  const [newParty, setNewParty] = useState('');
  const [showToast, setShowToast] = useState(false);
  const [isSavingLogo, setIsSavingLogo] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const addParty = () => {
    if (newParty && !parties.includes(newParty)) {
      setParties([...parties, newParty]);
      setNewParty('');
    }
  };

  const deleteParty = (party: string) => {
    setParties(parties.filter(p => p !== party));
  };

  const handleSaveLogo = async () => {
    if (!config.sslgLogo) return;
    setIsSavingLogo(true);
    try {
      const profileRef = doc(db, 'settings', 'school_profile');
      await setDoc(profileRef, {
        sslgLogo: config.sslgLogo,
        lsslgLogo: config.sslgLogo,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      if (setSchoolProfile) {
        setSchoolProfile((prev: any) => ({
          ...prev,
          sslgLogo: config.sslgLogo,
          lsslgLogo: config.sslgLogo
        }));
      }

      const updatedProfile = {
        ...schoolProfile,
        sslgLogo: config.sslgLogo,
        lsslgLogo: config.sslgLogo
      };
      localStorage.setItem('tm_school_profile', JSON.stringify(updatedProfile));
      safeStorage.setItem('tm_school_profile', JSON.stringify(updatedProfile));

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error("Error saving SSLG logo:", err);
    } finally {
      setIsSavingLogo(false);
    }
  };

  const handleDownloadLogo = () => {
    if (!config.sslgLogo) return;
    const link = document.createElement('a');
    link.href = config.sslgLogo;
    link.download = `${config.eventName || 'sslg'}-logo.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-10 relative">
      <AnimatePresence>
        {showToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2 font-medium border border-emerald-500/30"
          >
            <CheckCircle size={18} className="text-emerald-100" />
            <span>Organizational positions saved successfully!</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-lg font-black text-white mb-6">General Settings</h3>
        
        <div className="space-y-4">
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-bold text-slate-400 uppercase block">Election Event Name</label>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfig({...config, eventName: 'Supreme Elementary Learner Government (SELG) Election'})}
                  className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wide border cursor-pointer transition-all ${
                    config.eventName?.includes('SELG')
                      ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                      : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
                  }`}
                >
                  SELG (Elementary)
                </button>
                <button
                  type="button"
                  onClick={() => setConfig({...config, eventName: 'Supreme Secondary Learner Government (SSLG) Election'})}
                  className={`px-2 py-0.5 rounded text-[10px] font-black tracking-wide border cursor-pointer transition-all ${
                    config.eventName?.includes('SSLG')
                      ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                      : 'bg-slate-950 text-slate-500 border-slate-800 hover:text-slate-300'
                  }`}
                >
                  SSLG (Secondary)
                </button>
              </div>
            </div>
            <input 
              type="text"
              value={config.eventName}
              onChange={(e) => setConfig({...config, eventName: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">School Year</label>
            <input 
              type="text"
              value={config.schoolYear}
              onChange={(e) => setConfig({...config, schoolYear: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">SSLG / SELG Official Logo</label>
            <div className="flex items-start gap-4">
              <div className="w-20 h-20 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
                {config.sslgLogo ? (
                  <img src={config.sslgLogo} alt="SSLG Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                ) : (
                  <ImageIcon size={24} className="text-slate-700" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <input 
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          setConfig({...config, sslgLogo: ev.target?.result as string});
                        };
                        reader.readAsDataURL(file);
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                    <button className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2">
                      <Upload size={14} />
                      Upload Logo
                    </button>
                  </div>
                  
                  {config.sslgLogo && (
                    <button 
                      onClick={handleSaveLogo}
                      disabled={isSavingLogo}
                      className={`flex-1 py-2.5 text-white rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                        saveSuccess 
                          ? 'bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/30' 
                          : 'bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/30'
                      }`}
                    >
                      {saveSuccess ? (
                        <>
                          <CheckCircle size={14} className="animate-bounce" />
                          Saved!
                        </>
                      ) : (
                        <>
                          <Save size={14} />
                          {isSavingLogo ? 'Saving...' : 'Save Logo'}
                        </>
                      )}
                    </button>
                  )}
                </div>

                {config.sslgLogo && (
                  <div className="flex items-center gap-4">
                    <button 
                      type="button"
                      onClick={handleDownloadLogo}
                      className="inline-flex items-center gap-1.5 text-[10px] text-blue-400 font-bold uppercase tracking-widest hover:text-blue-300 transition-colors"
                    >
                      <Download size={11} />
                      Download Image
                    </button>
                    <span className="text-slate-700 text-xs">•</span>
                    <button 
                      type="button"
                      onClick={() => setConfig({...config, sslgLogo: ''})}
                      className="text-[10px] text-rose-500 font-bold uppercase tracking-widest hover:text-rose-400 transition-colors"
                    >
                      Remove Logo
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-2 block">Voting Method / Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfig({...config, votingMethod: 'manual'})}
                className={`p-4 rounded-xl border text-left transition-all ${config.votingMethod !== 'terminal' ? 'bg-indigo-600/15 border-indigo-500 text-white animate-in fade-in duration-100' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <Printer size={16} className={config.votingMethod !== 'terminal' ? 'text-indigo-400' : 'text-slate-500'} />
                  <span className="font-bold text-sm text-white">Manual / Paper Ballots</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Voters mark paper ballots. Officials encode the manual returns (tallies) per Polling Area under Canvassing. Voting Terminal is hidden to avoid confusion.
                </p>
              </button>
              
              <button
                type="button"
                onClick={() => setConfig({...config, votingMethod: 'terminal'})}
                className={`p-4 rounded-xl border text-left transition-all ${config.votingMethod === 'terminal' ? 'bg-indigo-600/15 border-indigo-500 text-white animate-in fade-in duration-100' : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'}`}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <Vote size={16} className={config.votingMethod === 'terminal' ? 'text-indigo-400' : 'text-slate-500'} />
                  <span className="font-bold text-sm text-white">Electronic Voting Terminal</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Voters cast votes electronically on-screen in real-time. Includes voter receipt codes and digital logs.
                </p>
              </button>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button 
              onClick={addPosition}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <Plus size={18} />
              Add New Position
            </button>
            <button 
              onClick={() => {
                setConfig({...config, status: 'setup'});
                setActiveTab('setup');
              }}
              className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
            >
              <Settings size={18} />
              Run Setup Wizard Again
            </button>
          </div>
        </div>
      </div>


      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-lg font-black text-white mb-6">Election Board & Officials</h3>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Teacher assigned as Chairman of the Board of Election</label>
            <select 
              value={config.schoolChairman || ''}
              onChange={(e) => setConfig({...config, schoolChairman: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Teacher...</option>
              {teachers?.map((t: any) => (
                <option key={t.uid} value={t.displayName}>{t.displayName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Assigned Chairman of the Polling Area</label>
            <select 
              value={config.pollChairman || ''}
              onChange={(e) => setConfig({...config, pollChairman: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Teacher...</option>
              {teachers?.map((t: any) => (
                <option key={t.uid} value={t.displayName}>{t.displayName}</option>
              ))}
            </select>
          </div>
<div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Clerk</label>
            <select 
              value={config.pollClerk || ''}
              onChange={(e) => setConfig({...config, pollClerk: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Third Member</label>
            <select 
              value={config.thirdMember || ''}
              onChange={(e) => setConfig({...config, thirdMember: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Watcher</label>
            <select 
              value={config.pollWatcher || ''}
              onChange={(e) => setConfig({...config, pollWatcher: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-lg font-black text-white mb-6">Registered Parties</h3>
        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={newParty}
            onChange={(e) => setNewParty(e.target.value)}
            placeholder="Add new party (e.g. Independent)"
            className="flex-1 bg-slate-950 border border-slate-800 text-white px-4 py-2 rounded-xl outline-none focus:border-indigo-500"
          />
          <button 
            onClick={addParty}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-2"
          >
            <Plus size={16} /> Add
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {parties.map(party => (
            <div key={party} className="flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full text-sm text-white">
              {party}
              <button onClick={() => deleteParty(party)} className="text-rose-400 hover:text-rose-300">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-black text-white">Organizational Positions</h3>
          <button 
            onClick={addPosition}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-all"
          >
            <Plus size={14} /> Add Position
          </button>
        </div>

        <div className="space-y-3">
          {[...positions].sort((a: any, b: any) => a.order - b.order).map((pos: any, index: number) => (
            <div key={pos.id} className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center gap-4">
              <div className="flex flex-col gap-1">
                <button 
                  onClick={() => movePosition(index, 'up')}
                  disabled={index === 0}
                  className="p-1 text-slate-500 hover:text-white disabled:opacity-30"
                >
                  <ArrowUp size={14} />
                </button>
                <button 
                  onClick={() => movePosition(index, 'down')}
                  disabled={index === positions.length - 1}
                  className="p-1 text-slate-500 hover:text-white disabled:opacity-30"
                >
                  <ArrowDown size={14} />
                </button>
              </div>
              
              <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-3">
                  <input 
                    type="text"
                    value={pos.name}
                    onChange={(e) => updatePosition(pos.id, 'name', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 text-white px-3 py-1.5 rounded-lg text-sm outline-none focus:border-indigo-500"
                    placeholder="Position Name"
                  />
                </div>
                <div>
                  <div className="relative">
                    <input 
                      type="number"
                      min="1"
                      value={pos.maxWinners}
                      onChange={(e) => updatePosition(pos.id, 'maxWinners', parseInt(e.target.value) || 1)}
                      className="w-full bg-slate-900 border border-slate-700 text-white pl-3 pr-8 py-1.5 rounded-lg text-sm outline-none focus:border-indigo-500"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 uppercase pointer-events-none">Win</span>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => deletePosition(pos.id)}
                className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all"
                title="Delete position"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {positions.length === 0 && (
            <div className="text-center py-10 border-2 border-dashed border-slate-800 rounded-2xl">
              <Award className="mx-auto text-slate-700 mb-2" size={32} />
              <p className="text-slate-500 text-sm">No positions defined yet.</p>
            </div>
          )}
          <div className="pt-4 flex justify-between">
            <button
              onClick={() => setActiveTab('setup')}
              className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl font-bold flex items-center gap-2"
            >
              <ArrowLeft size={16} /> Back to Setup
            </button>
            <button
              onClick={() => {
                localStorage.setItem('tm_election_positions', JSON.stringify(positions));
                setShowToast(true);
                setTimeout(() => setShowToast(false), 3000);
              }}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center gap-2"
            >
              <Save size={16} /> Save Positions
            </button>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-lg font-black text-white mb-6">Danger Zone</h3>
        <div className="p-4 border border-red-500/20 bg-red-500/5 rounded-xl flex items-center justify-between">
          <div>
            <h4 className="font-bold text-red-400">Reset Election Database</h4>
            <p className="text-xs text-slate-400 mt-1">
              {votersLocked 
                ? "Unlock Voter Registry first under Voters' Data Center to reset database."
                : "Permanently deletes all candidates, voters, and ballot data."
              }
            </p>
          </div>
          <button 
            onClick={handleResetData}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
              votersLocked 
                ? 'bg-amber-950/40 border border-amber-900/30 text-amber-400' 
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            {votersLocked ? (
              <>
                <Lock size={12} className="text-amber-500 animate-pulse" /> Reset Locked
              </>
            ) : (
              "Reset All Data"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
