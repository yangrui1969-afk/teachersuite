import React, { useState, useMemo, useEffect, useRef } from 'react';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { 
  Calendar, 
  Users, 
  Check, 
  X, 
  AlertCircle, 
  Settings, 
  FileSpreadsheet, 
  ArrowLeft, 
  ArrowRight, 
  Clock, 
  HelpCircle, 
  Sparkles, 
  BarChart3, 
  RefreshCw, 
  Search, 
  Info,
  CalendarDays,
  ArrowUpDown,
  Save,
  LayoutGrid,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Flag,
  QrCode,
  Camera,
  Download,
  MessageSquare,
  Facebook,
  ExternalLink,
  Copy,
  Send,
  History,
  Timer,
  LogOut,
  LogIn,
  Gamepad2,
  ListChecks,
  User,
  Printer
} from 'lucide-react';
import { Classroom, Student, SeatingLayout, SuspendedDayReason, ExamSchedule } from '../types';
import SeatPlanMaker from './SeatPlanMaker';
import { motion, AnimatePresence } from 'motion/react';
import { Umbrella, Palmtree, Star, Ban, XCircle as XCircleIcon, FileText, Coffee } from 'lucide-react';
import jsQR from 'jsqr';
import { QRCodeSVG } from 'qrcode.react';
import { requestCameraStream } from '../utils/cameraPermissions';

interface AttendanceTrackerProps {
  classrooms: Classroom[];
  selectedClassroom: Classroom | null;
  onUpdateClassrooms: (updated: Classroom[]) => void;
  onSelectClassroom: (classroom: Classroom | null) => void;
}

const MigoActiveItem = ({ active, currentTime, onReturn }: { active: any, currentTime: number, onReturn: (id: string) => void }) => {
  const timeLeft = active.expiresAt ? Math.max(0, active.expiresAt - currentTime) : null;
  const mins = timeLeft !== null ? Math.floor(timeLeft / 60000) : null;
  const secs = timeLeft !== null ? Math.floor((timeLeft % 60000) / 1000) : null;
  const isOvertime = timeLeft !== null && timeLeft === 0;

  // For Permitted/Open mode, calculate elapsed time
  const elapsedMs = currentTime - active.startedAt;
  const elapsedMins = Math.floor(elapsedMs / 60000);
  const elapsedSecs = Math.floor((elapsedMs % 60000) / 1000);

  return (
    <div className={`flex items-center gap-3 px-3 py-2 rounded-xl border transition-all ${
      isOvertime ? 'bg-rose-500/10 border-rose-500/30 shadow-[0_0_15px_-3px_rgba(244,63,94,0.2)]' : 'bg-slate-900 border-slate-800 shadow-sm'
    }`}>
      <div className="relative">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] ${
          active.gender === 'Male' ? 'bg-sky-500/20 text-sky-400' : 'bg-rose-500/20 text-rose-400'
        }`}>
          {active.gender === 'Male' ? 'M' : 'F'}
        </div>
        <div className="absolute -top-2 -left-2 bg-slate-950 text-[7px] font-black px-1 py-0.5 rounded border border-slate-700 text-white shadow-xl">
          #{active.ticketNumber}
        </div>
      </div>
      <div>
        <div className="text-[11px] font-black text-slate-200 truncate max-w-[80px]">{active.studentName}</div>
        <div className="flex items-center gap-1.5">
          <div className={`text-[10px] font-mono font-black ${isOvertime ? 'text-rose-500 animate-pulse' : active.expiresAt ? 'text-emerald-400' : 'text-indigo-400'}`}>
            {active.expiresAt 
              ? `${mins}:${String(secs).padStart(2, '0')}` 
              : `+${elapsedMins}:${String(elapsedSecs).padStart(2, '0')}`
            }
          </div>
          <div className="text-[8px] text-slate-500 font-bold uppercase">
            {new Date(active.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </div>
      <button
        onClick={() => onReturn(active.studentId)}
        className="ml-1 p-1.5 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-white rounded-lg transition-all"
      >
        <LogIn size={12} />
      </button>
    </div>
  );
};

const MigoQueueItem = ({ req, idx, onAdmit }: { req: any, idx: number, onAdmit: (id: string) => void }) => {
  return (
    <div className="flex items-center gap-3 px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl group/q relative">
      <div className="relative">
        <div className="w-8 h-8 bg-slate-800 rounded-lg flex items-center justify-center font-black text-[10px] text-slate-500 group-hover/q:text-amber-400 transition-colors">
          {idx + 1}
        </div>
        <div className="absolute -top-2 -left-2 bg-amber-500 text-slate-950 text-[7px] font-black px-1 py-0.5 rounded border border-amber-600 shadow-xl">
          #{req.ticketNumber}
        </div>
      </div>
      <div>
        <div className="text-[11px] font-black text-slate-300 truncate max-w-[80px]">{req.studentName}</div>
        <div className="text-[8px] text-slate-600 font-bold uppercase">{req.gender} • {req.requestedAt}</div>
      </div>
      <button
        onClick={() => onAdmit(req.id)}
        className="ml-1 px-2 py-1 bg-amber-500/10 text-amber-400 hover:bg-amber-500 hover:text-white text-[9px] font-black uppercase rounded-lg transition-all"
      >
        Admit
      </button>
    </div>
  );
};

const MigoActiveSideRow = ({ active, currentTime, onReturn }: { active: any, currentTime: number, onReturn: (id: string) => void }) => {
  const timeLeft = active.expiresAt ? Math.max(0, active.expiresAt - currentTime) : null;
  const mins = timeLeft !== null ? Math.floor(timeLeft / 60000) : null;
  const secs = timeLeft !== null ? Math.floor((timeLeft % 60000) / 1000) : null;
  const isOvertime = timeLeft !== null && timeLeft === 0;

  // Calculate elapsed time for Open mode
  const elapsedMs = currentTime - active.startedAt;
  const elapsedMins = Math.floor(elapsedMs / 60000);
  const elapsedSecs = Math.floor((elapsedMs % 60000) / 1000);

  return (
    <div key={active.studentId} className={`p-3 rounded-xl border flex items-center justify-between transition-all ${isOvertime ? 'bg-rose-950/20 border-rose-500/50 shadow-lg shadow-rose-500/10' : 'bg-slate-900 border-slate-800 shadow-sm'}`}>
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs ${active.gender === 'Male' ? 'bg-sky-500/20 text-sky-400' : 'bg-rose-500/20 text-rose-400'}`}>
            {active.gender === 'Male' ? 'M' : 'F'}
          </div>
          <div className="absolute -top-2 -left-2 bg-slate-950 text-[8px] font-black px-1.5 py-0.5 rounded-lg border border-slate-700 text-white shadow-xl">
            #{active.ticketNumber}
          </div>
        </div>
        <div>
          <div className="text-xs font-black text-white flex items-center gap-2">
            {active.studentName}
          </div>
          <div className="text-[9px] text-slate-500 font-bold uppercase">Admitted: {new Date(active.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className={`text-sm font-black font-mono ${isOvertime ? 'text-rose-500 animate-pulse' : active.expiresAt ? 'text-emerald-400' : 'text-indigo-400'}`}>
          {active.expiresAt 
            ? `${mins}:${String(secs).padStart(2, '0')}` 
            : `+${elapsedMins}:${String(elapsedSecs).padStart(2, '0')}`
          }
        </div>
        <button
          onClick={() => onReturn(active.studentId)}
          className="p-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 transition-all"
        >
          <LogIn size={14} />
        </button>
      </div>
    </div>
  );
};

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const getCountdown = (dateStr?: string) => {
  if (!dateStr || dateStr.length < 10) return null; // Ensure we have a full YYYY-MM-DD
  
  const target = new Date(dateStr);
  if (isNaN(target.getTime())) return null;

  // Check if the year is realistic (e.g., > 1000) to avoid glitches while typing
  if (target.getFullYear() < 1000) return null;

  const now = new Date();
  // Normalize dates to midnight for simple day counting
  const targetMidnight = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  const diffTime = targetMidnight.getTime() - nowMidnight.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return "TODAY";
  if (diffDays < 0) return "PASSED";
  return `${diffDays}d left`;
};

const CalendarSelector = ({ value, onChange, onClose }: { value: string, onChange: (val: string) => void, onClose: () => void }) => {
  const [viewDate, setViewDate] = useState(value ? new Date(value) : new Date());
  const month = viewDate.getMonth();
  const year = viewDate.getFullYear();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, month, 1).getDay();
  
  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  return (
    <div className="bg-slate-900 border border-slate-800/50 rounded-lg p-2.5 space-y-2.5">
      <div className="flex items-center justify-between px-1">
        <button 
          type="button"
          onClick={() => setViewDate(new Date(year, month - 1, 1))}
          className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors"
        >
          <ChevronLeft size={14} />
        </button>
        <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest font-mono">
          {MONTH_NAMES[month]} {year}
        </span>
        <button 
          type="button"
          onClick={() => setViewDate(new Date(year, month + 1, 1))}
          className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-white transition-colors"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 text-center">
        {['S','M','T','W','T','F','S'].map((d, i) => (
          <div key={`day-header-${i}`} className="text-[7px] font-bold text-slate-600">{d}</div>
        ))}
        {days.map((day, i) => {
          if (day === null) return <div key={`empty-${i}`} />;
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isSelected = value === dateStr;
          const isToday = new Date().toISOString().split('T')[0] === dateStr;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onChange(dateStr)}
              className={`h-6 text-[9px] font-bold rounded transition-all flex items-center justify-center ${
                isSelected 
                  ? 'bg-emerald-600 text-white' 
                  : isToday 
                    ? 'border border-emerald-500/50 text-emerald-400' 
                    : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const ExamScheduleRow = ({ 
  label, 
  date, 
  onDateChange, 
  isDone, 
  onToggleDone 
}: { 
  label: string, 
  date?: string, 
  onDateChange: (val: string) => void,
  isDone?: boolean,
  onToggleDone: () => void
}) => {
  const countdown = getCountdown(date);
  const [showPicker, setShowPicker] = useState(false);
  
  const isSubmitGrades = label.toLowerCase().includes('submit grades');
  const bgClass = isSubmitGrades 
    ? "bg-blue-900/20 border-blue-800/30" 
    : "bg-emerald-900/20 border-emerald-800/30";
  
  return (
    <div 
      className={`relative space-y-3 p-3 rounded-xl border transition-all duration-300 ${bgClass}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1">
          <span className={`text-[11px] font-black uppercase tracking-widest leading-tight block mb-1 ${isSubmitGrades ? 'text-blue-400' : 'text-emerald-400'}`}>
            {label}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold text-slate-500 uppercase">Target:</span>
            <button 
              type="button"
              onClick={() => setShowPicker(!showPicker)}
              className="text-[10px] font-mono font-black text-slate-100 hover:text-white underline decoration-slate-600 underline-offset-2 transition-colors flex items-center gap-1"
            >
              {date || 'NOT SET'}
              <Calendar size={10} className="text-slate-500" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="flex flex-col items-end">
            {isDone ? (
               <div 
                 className="flex items-center justify-center w-10 h-7 bg-slate-900 rounded-lg border border-slate-700 overflow-hidden relative" 
                 title={`Finished ${isSubmitGrades ? 'Grading' : 'Exams'}`}
               >
                 <div className="grid grid-cols-2 grid-rows-2 w-full h-full opacity-20">
                    <div className="bg-white"></div>
                    <div className="bg-black"></div>
                    <div className="bg-black"></div>
                    <div className="bg-white"></div>
                 </div>
                 <Flag size={14} className={`absolute drop-shadow-[0_0_4px_rgba(52,211,153,0.3)] ${isSubmitGrades ? 'text-blue-400 fill-blue-400' : 'text-emerald-400 fill-emerald-400'}`} />
               </div>
            ) : (
              date && countdown && countdown !== 'PASSED' && (
                <div className="bg-yellow-400 text-red-600 px-2 py-0.5 rounded-lg font-black shadow-lg ring-1 ring-yellow-600/30 flex flex-col items-center leading-none">
                  <span className="text-[14px] leading-tight font-black">{countdown.replace('d left', '').replace('TODAY', '0').trim()}</span>
                  <span className="text-[7px] uppercase tracking-tighter opacity-80 font-black">Days</span>
                </div>
              )
            )}
          </div>

          <button
            type="button"
            onClick={onToggleDone}
            disabled={!date}
            className={`h-10 px-4 rounded-xl text-[10px] font-black transition-all border shrink-0 ${
              !date ? 'opacity-20 cursor-not-allowed bg-slate-900 border-slate-800 text-slate-600' :
              isDone 
                ? (isSubmitGrades ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/40' : 'bg-emerald-600 border-emerald-500 text-white shadow-lg shadow-emerald-900/40')
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-100 hover:border-slate-500'
            }`}
          >
            {isDone ? 'COMPLETED' : 'MARK DONE'}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showPicker && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="pt-3 border-t border-slate-800/40 overflow-hidden"
          >
            <CalendarSelector 
              value={date || ''} 
              onChange={(val) => {
                onDateChange(val);
                setShowPicker(false);
              }}
              onClose={() => setShowPicker(false)}
            />
            
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  onDateChange(new Date().toISOString().split('T')[0]);
                  setShowPicker(false);
                }}
                className="flex-1 py-1.5 bg-slate-900/50 hover:bg-slate-800 text-[8px] font-black text-slate-500 hover:text-slate-300 uppercase rounded-lg transition-all border border-slate-800/50"
              >
                Set Today
              </button>
              <button
                type="button"
                onClick={() => {
                  onDateChange('');
                  setShowPicker(false);
                }}
                className="flex-1 py-1.5 bg-slate-900/50 hover:bg-rose-950/20 text-[8px] font-black text-slate-600 hover:text-rose-400 uppercase rounded-lg transition-all border border-slate-800/50 hover:border-rose-900/30"
              >
                Clear Date
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function AttendanceTracker({
  classrooms,
  selectedClassroom,
  onUpdateClassrooms,
  onSelectClassroom
}: AttendanceTrackerProps) {
  // Config states
  const [syBeginning, setSyBeginning] = useState<string>(() => {
    return selectedClassroom?.attendanceBeginningDate || classrooms[0]?.attendanceBeginningDate || '2026-06-15';
  });
  const [syClosing, setSyClosing] = useState<string>(() => {
    return selectedClassroom?.attendanceClosingDate || classrooms[0]?.attendanceClosingDate || '2027-04-08';
  });

  // Terms start and end dates
  const [term1Start, setTerm1Start] = useState<string>(() => {
    return selectedClassroom?.term1StartDate || classrooms[0]?.term1StartDate || '2026-06-15';
  });
  const [term1End, setTerm1End] = useState<string>(() => {
    return selectedClassroom?.term1EndDate || classrooms[0]?.term1EndDate || '2026-09-15';
  });
  const [term2Start, setTerm2Start] = useState<string>(() => {
    return selectedClassroom?.term2StartDate || classrooms[0]?.term2StartDate || '2026-09-16';
  });
  const [term2End, setTerm2End] = useState<string>(() => {
    return selectedClassroom?.term2EndDate || classrooms[0]?.term2EndDate || '2026-12-18';
  });
  const [term3Start, setTerm3Start] = useState<string>(() => {
    return selectedClassroom?.term3StartDate || classrooms[0]?.term3StartDate || '2027-01-04';
  });
  const [term3End, setTerm3End] = useState<string>(() => {
    return selectedClassroom?.term3EndDate || classrooms[0]?.term3EndDate || '2027-04-08';
  });

  const [classDays, setClassDays] = useState<number[]>(() => {
    return selectedClassroom?.classDays || classrooms[0]?.classDays || [1, 2, 3, 4, 5]; // Default Mon-Fri
  });

  const [vacantDays, setVacantDays] = useState<number[]>(() => {
    return selectedClassroom?.vacantDays || classrooms[0]?.vacantDays || [];
  });

  // Exam Schedules states
  const [term1Exams, setTerm1Exams] = useState<ExamSchedule>(() => selectedClassroom?.examSchedules?.term1 || classrooms[0]?.examSchedules?.term1 || {});
  const [term2Exams, setTerm2Exams] = useState<ExamSchedule>(() => selectedClassroom?.examSchedules?.term2 || classrooms[0]?.examSchedules?.term2 || {});
  const [term3Exams, setTerm3Exams] = useState<ExamSchedule>(() => selectedClassroom?.examSchedules?.term3 || classrooms[0]?.examSchedules?.term3 || {});

  // Keep configuration in sync when switching classrooms
  useEffect(() => {
    if (selectedClassroom) {
      setClassDays(selectedClassroom.classDays || [0, 1, 2, 3, 4, 5, 6]);
      setVacantDays(selectedClassroom.vacantDays || []);
      setTerm1Start(selectedClassroom.term1StartDate || '2026-06-15');
      setTerm1End(selectedClassroom.term1EndDate || '2026-09-15');
      setTerm2Start(selectedClassroom.term2StartDate || '2026-09-16');
      setTerm2End(selectedClassroom.term2EndDate || '2026-12-18');
      setTerm3Start(selectedClassroom.term3StartDate || '2027-01-04');
      setTerm3End(selectedClassroom.term3EndDate || '2027-04-08');
      setTerm1Exams(selectedClassroom.examSchedules?.term1 || {});
      setTerm2Exams(selectedClassroom.examSchedules?.term2 || {});
      setTerm3Exams(selectedClassroom.examSchedules?.term3 || {});
    }
  }, [selectedClassroom?.id]);

  // Sorting state for student name listing (A-Z, Z-A or default sequence, and sex/gender)
  const [studentSortOrder, setStudentSortOrder] = useState<'asc' | 'desc' | 'default' | 'gender-asc' | 'gender-desc'>('default');

  // Height viewport limit display option (show 5 rows to provide room for scroll and keep horizontal scroll visible)
  const [maxRosterDisplayRows, setMaxRosterDisplayRows] = useState<'all' | '5'>('all');

  // Dynamic name column width based on the longest student name to prevent truncation and make it auto-adjusted!
  const nameColumnWidth = useMemo(() => {
    if (!selectedClassroom || selectedClassroom.students.length === 0) return 180;
    const longestName = selectedClassroom.students.reduce((max, s) => {
      return s.name.length > max ? s.name.length : max;
    }, 12);
    // 8.5px approx width per character, + 85px for spacing and sex indicator
    const calculated = Math.min(450, Math.max(180, longestName * 8.5 + 85));
    return Math.ceil(calculated);
  }, [selectedClassroom]);

  // active sub-tab for attendance workspace
  // 'daily' = Daily Register checklist
  // 'terms' = Three Term Monthly Monthly Summary Ledger
  // 'analytics' = Analytics and Warning Board
  // 'seating' = Seating Chart Maker
  // 'qr' = Attendance QR Scanning Check-in
  const [viewMode, setViewMode] = useState<'daily' | 'terms' | 'analytics' | 'seating' | 'qr'>('daily');

  // Daily tracker states
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });
  const [isRangeMode, setIsRangeMode] = useState(false);
  const [rangeEndDate, setRangeEndDate] = useState<string>('');
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [attShowEnrolledOnly, setAttShowEnrolledOnly] = useState<boolean>(false);

  // QR Scanning & Attendance states
  const [scanning, setScanning] = useState(false);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [defaultScanMarkStatus, setDefaultScanMarkStatus] = useState<'P' | 'T' | 'E'>('P');
  const [scanLogs, setScanLogs] = useState<{ id: string; name: string; time: string; status: 'P' | 'T' | 'E' }[]>([]);
  const [activeScanStatus, setActiveScanStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [scannedStudent, setScannedStudent] = useState<any>(null);
  const [activeQrSubMode, setActiveQrSubMode] = useState<'scanner' | 'badges' | 'sms'>('scanner');
  const [scannerInputMode, setScannerInputMode] = useState<'camera' | 'hardware'>('camera');
  const [hardwareInputVal, setHardwareInputVal] = useState<string>('');
  const hardwareInputRef = useRef<HTMLInputElement>(null);
  
  // Batch Card Customization States
  const [batchCardLayout, setBatchCardLayout] = useState<'square' | 'portrait'>('portrait');
  const [batchSchoolName, setBatchSchoolName] = useState(() => {
    return localStorage.getItem('print_school_name') || 'Republic Central High School';
  });
  const [batchSchoolId, setBatchSchoolId] = useState(() => {
    return selectedClassroom?.schoolId || localStorage.getItem('print_school_id') || '301234';
  });

  const [alertType, setAlertType] = useState<'sms' | 'messenger'>('sms');

  // SMS Notification States
  const [smsEnabled, setSmsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('sms_enabled') !== 'false';
  });
  const [smsGatewayMode, setSmsGatewayMode] = useState<'simulated' | 'real'>(() => {
    return (localStorage.getItem('sms_gateway_mode') as 'simulated' | 'real') || 'simulated';
  });
  const [smsApiKey, setSmsApiKey] = useState<string>(() => {
    return localStorage.getItem('sms_api_key') || '';
  });
  const [smsApiUrl, setSmsApiUrl] = useState<string>(() => {
    return localStorage.getItem('sms_api_url') || 'https://api.semaphore.co/api/v4/messages';
  });
  const [smsSenderName, setSmsSenderName] = useState<string>(() => {
    return localStorage.getItem('sms_sender_name') || 'SEMAPHORE';
  });
  const [smsTemplate, setSmsTemplate] = useState<string>(() => {
    return localStorage.getItem('sms_template') || 
      'Hi Parent/Guardian, this is to inform you that your child [Student] has arrived at school for [Subject] class on [Date] at [Time] and was marked [Status]. Thank you!';
  });
  const [smsTriggerStatuses, setSmsTriggerStatuses] = useState<('P' | 'T' | 'E')[]>(() => {
    try {
      const saved = localStorage.getItem('sms_trigger_statuses');
      return saved ? JSON.parse(saved) : ['P', 'T'];
    } catch {
      return ['P', 'T'];
    }
  });
  const [smsLogs, setSmsLogs] = useState<{ id: string; studentName: string; contact: string; message: string; status: 'sending' | 'sent' | 'failed' | 'simulated'; error?: string; time: string }[]>(() => {
    try {
      const saved = localStorage.getItem('sms_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [lastSmsStatus, setLastSmsStatus] = useState<{ status: 'sending' | 'sent' | 'failed' | 'simulated'; recipient: string; error?: string } | null>(null);
  const [smsToasts, setSmsToasts] = useState<{ id: string; studentName: string; contact: string; message: string; status: string; time: string }[]>([]);

  // Facebook Messenger Notification States
  const [fbEnabled, setFbEnabled] = useState<boolean>(() => {
    return localStorage.getItem('fb_enabled') === 'true'; // default to false so it doesn't interrupt initially unless enabled
  });
  const [fbGatewayMode, setFbGatewayMode] = useState<'clipboard_link' | 'simulated' | 'real_webhook'>(() => {
    return (localStorage.getItem('fb_gateway_mode') as 'clipboard_link' | 'simulated' | 'real_webhook') || 'clipboard_link';
  });
  const [fbWebhookUrl, setFbWebhookUrl] = useState<string>(() => {
    return localStorage.getItem('fb_webhook_url') || '';
  });
  const [fbTemplate, setFbTemplate] = useState<string>(() => {
    return localStorage.getItem('fb_template') || 
      '🔔 DepEd Class Alert 🔔\n\nDear Parent/Guardian, this is to inform you that [Student] has arrived for [Subject] class on [Date] at [Time] and has been marked [Status]. Thank you for your support!';
  });
  const [fbTriggerStatuses, setFbTriggerStatuses] = useState<('P' | 'T' | 'E')[]>(() => {
    try {
      const saved = localStorage.getItem('fb_trigger_statuses');
      return saved ? JSON.parse(saved) : ['P', 'T'];
    } catch {
      return ['P', 'T'];
    }
  });
  const [fbLogs, setFbLogs] = useState<{ id: string; studentName: string; recipient: string; message: string; status: 'copied' | 'simulated' | 'sent' | 'failed'; error?: string; time: string }[]>(() => {
    try {
      const saved = localStorage.getItem('fb_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [lastFbStatus, setLastFbStatus] = useState<{ status: 'copied' | 'simulated' | 'sent' | 'failed' | 'sending'; recipient: string; error?: string } | null>(null);
  const [fbToasts, setFbToasts] = useState<{ id: string; studentName: string; recipient: string; message: string; status: string; time: string }[]>([]);

  // May I Go Out (MIGO) / Health Break States
  type MigoReason = 'Bathroom' | 'Snack' | 'Teacher Call';
  
  const [migoQueue, setMigoQueue] = useState<{ 
    id: string; 
    studentId: string; 
    studentName: string; 
    gender: 'Male' | 'Female'; 
    requestedAt: string; 
    ticketNumber: number;
    reason: MigoReason;
  }[]>(() => {
    try {
      const saved = localStorage.getItem('migo_queue');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [migoActive, setMigoActive] = useState<{ 
    studentId: string; 
    studentName: string; 
    gender: 'Male' | 'Female'; 
    startedAt: number; 
    expiresAt: number | null; 
    ticketNumber: number;
    reason: MigoReason;
  }[]>(() => {
    try {
      const saved = localStorage.getItem('migo_active');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [migoLogs, setMigoLogs] = useState<{ 
    id: string; 
    studentName: string; 
    gender: 'Male' | 'Female'; 
    timeOut: string; 
    timeIn: string | null; 
    duration: string; 
    status: 'Returned' | 'Admitted'; 
    ticketNumber: number;
    reason: MigoReason;
  }[]>(() => {
    try {
      const saved = localStorage.getItem('migo_logs');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });

  const [nextTicketNumber, setNextTicketNumber] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('migo_next_ticket');
      return saved ? parseInt(saved) : 1;
    } catch { return 1; }
  });

  const [showMigoPanel, setShowMigoPanel] = useState(false);
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Persistence for MIGO
  useEffect(() => {
    localStorage.setItem('migo_queue', JSON.stringify(migoQueue));
  }, [migoQueue]);

  useEffect(() => {
    localStorage.setItem('migo_active', JSON.stringify(migoActive));
  }, [migoActive]);

  useEffect(() => {
    localStorage.setItem('migo_logs', JSON.stringify(migoLogs));
  }, [migoLogs]);

  useEffect(() => {
    localStorage.setItem('migo_next_ticket', String(nextTicketNumber));
  }, [nextTicketNumber]);

  // MIGO Timer & Auto-Return/Alert Logic
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleRequestMIGO = (student: Student, reason: MigoReason) => {
    if (!student.gender) {
      showNotice(`${student.name} needs gender assigned for the policy check.`);
      return;
    }
    
    // Check if already in queue or active
    if (migoQueue.find(q => q.studentId === student.id)) {
      showNotice(`${student.name} is already in the queue.`);
      return;
    }
    if (migoActive.find(a => a.studentId === student.id)) {
      showNotice(`${student.name} is currently on a break.`);
      return;
    }

    const ticketNumber = nextTicketNumber;
    setNextTicketNumber(prev => prev + 1);

    const newRequest = {
      id: Math.random().toString(36).substring(7),
      studentId: student.id,
      studentName: student.name,
      gender: student.gender as 'Male' | 'Female',
      requestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      ticketNumber,
      reason
    };

    setMigoQueue(prev => [...prev, newRequest]);
    showNotice(`${reason} request added for ${student.name}. Ticket: #${ticketNumber}`);
  };

  const handleAdmitFromQueue = (requestId: string) => {
    const request = migoQueue.find(q => q.id === requestId);
    if (!request) return;

    const activeInReason = migoActive.filter(a => a.reason === request.reason);
    const activeMales = activeInReason.filter(a => a.gender === 'Male').length;
    const activeFemales = activeInReason.filter(a => a.gender === 'Female').length;

    // Policies
    if (request.reason === 'Bathroom') {
      if (request.gender === 'Male' && activeMales >= 2) {
        showNotice("Policy Limit: Max 2 Males for Bathroom.");
        return;
      }
      if (request.gender === 'Female' && activeFemales >= 2) {
        showNotice("Policy Limit: Max 2 Females for Bathroom.");
        return;
      }
    } else if (request.reason === 'Snack') {
      // Assuming a reasonable limit for snack (e.g., 5 total or 3 per gender)
      if (activeInReason.length >= 5) {
        showNotice("Canteen Mode: Max 5 students at a time.");
        return;
      }
    } else if (request.reason === 'Teacher Call') {
      // Usually one-on-one or small group
      if (activeInReason.length >= 3) {
        showNotice("Permitted Mode: Max 3 students for Teacher Call.");
        return;
      }
    }

    const now = Date.now();
    let durationMs: number | null = null;
    if (request.reason === 'Bathroom') durationMs = 3 * 60 * 1000;
    else if (request.reason === 'Snack') durationMs = 15 * 60 * 1000;

    const newActive = {
      studentId: request.studentId,
      studentName: request.studentName,
      gender: request.gender,
      startedAt: now,
      expiresAt: durationMs ? now + durationMs : null,
      ticketNumber: request.ticketNumber,
      reason: request.reason
    };

    const newLogEntry = {
      id: Math.random().toString(36).substring(7),
      studentName: request.studentName,
      gender: request.gender,
      timeOut: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      timeIn: null,
      duration: durationMs ? `${Math.floor(durationMs / 60000)}:00` : 'RUNNING',
      status: 'Admitted' as const,
      ticketNumber: request.ticketNumber,
      reason: request.reason
    };

    setMigoActive(prev => [...prev, newActive]);
    setMigoQueue(prev => prev.filter(q => q.id !== requestId));
    setMigoLogs(prev => [newLogEntry, ...prev.slice(0, 99)]);
    showNotice(`${request.studentName} is now on ${request.reason} (Ticket #${request.ticketNumber}).`);
  };

  const handleReturnFromBreak = (studentId: string) => {
    const active = migoActive.find(a => a.studentId === studentId);
    if (!active) return;

    const timeIn = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const now = Date.now();
    const elapsedSecs = Math.floor((now - active.startedAt) / 1000);
    const duration = `${Math.floor(elapsedSecs / 60)}:${String(elapsedSecs % 60).padStart(2, '0')}`;

    setMigoActive(prev => prev.filter(a => a.studentId !== studentId));
    setMigoLogs(prev => prev.map(log => {
      if (log.studentName === active.studentName && log.timeIn === null) {
        return { ...log, timeIn, duration, status: 'Returned' as const };
      }
      return log;
    }));
    showNotice(`${active.studentName} has returned from health break.`);
  };

  const handleCancelQueue = (requestId: string) => {
    setMigoQueue(prev => prev.filter(q => q.id !== requestId));
  };

  useEffect(() => {
    localStorage.setItem('sms_enabled', String(smsEnabled));
    localStorage.setItem('sms_gateway_mode', smsGatewayMode);
    localStorage.setItem('sms_api_key', smsApiKey);
    localStorage.setItem('sms_api_url', smsApiUrl);
    localStorage.setItem('sms_sender_name', smsSenderName);
    localStorage.setItem('sms_template', smsTemplate);
    localStorage.setItem('sms_trigger_statuses', JSON.stringify(smsTriggerStatuses));
  }, [smsEnabled, smsGatewayMode, smsApiKey, smsApiUrl, smsSenderName, smsTemplate, smsTriggerStatuses]);

  useEffect(() => {
    localStorage.setItem('sms_logs', JSON.stringify(smsLogs));
  }, [smsLogs]);

  useEffect(() => {
    localStorage.setItem('fb_enabled', String(fbEnabled));
    localStorage.setItem('fb_gateway_mode', fbGatewayMode);
    localStorage.setItem('fb_webhook_url', fbWebhookUrl);
    localStorage.setItem('fb_template', fbTemplate);
    localStorage.setItem('fb_trigger_statuses', JSON.stringify(fbTriggerStatuses));
  }, [fbEnabled, fbGatewayMode, fbWebhookUrl, fbTemplate, fbTriggerStatuses]);

  useEffect(() => {
    localStorage.setItem('fb_logs', JSON.stringify(fbLogs));
  }, [fbLogs]);

  const handleUpdateStudentContact = (studentId: string, phone: string) => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            return {
              ...s,
              contactNumber: phone
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    showNotice("Contact number updated successfully.");
  };

  const handleUpdateStudentMessengerLink = (studentId: string, link: string) => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            return {
              ...s,
              messengerLink: link
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    showNotice("Messenger link/username updated successfully.");
  };

  const handleToggleStudentGender = (studentId: string) => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            let nextGender: 'Male' | 'Female' = 'Male';
            const currentGenderStr = String(s.gender || '').trim().toLowerCase();
            if (currentGenderStr.startsWith('f') || currentGenderStr === 'female') {
              nextGender = 'Male';
            } else {
              nextGender = 'Female';
            }
            return {
              ...s,
              gender: nextGender
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    showNotice("Student sex/gender updated successfully.");
  };

  const triggerStudentMessengerNotification = async (student: Student, status: 'P' | 'T' | 'E', timeStr: string) => {
    if (!fbEnabled) return;
    if (!fbTriggerStatuses.includes(status)) return;

    const rawLink = student.messengerLink?.trim() || '';
    const statusLabel = status === 'P' ? 'Present' : status === 'T' ? 'Tardy' : 'Excused';
    
    let parsedMsg = fbTemplate
      .replace(/\[Student\]/g, student.name)
      .replace(/\[Subject\]/g, selectedClassroom?.subject || 'Class')
      .replace(/\[Date\]/g, selectedDate)
      .replace(/\[Time\]/g, timeStr)
      .replace(/\[Status\]/g, statusLabel);

    // If username is supplied but not a full link, format as m.me link
    let finalLink = rawLink;
    if (rawLink && !rawLink.startsWith('http') && !rawLink.startsWith('https')) {
      finalLink = `https://m.me/${rawLink}`;
    }

    if (!rawLink) {
      const logEntry = {
        id: Math.random().toString(36).substring(7),
        studentName: student.name,
        recipient: 'No Messenger Link Saved',
        message: parsedMsg,
        status: 'failed' as const,
        error: 'Missing Parent Messenger Username',
        time: timeStr
      };
      setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
      setLastFbStatus({ status: 'failed', recipient: 'No Messenger Link Saved', error: 'Missing Parent Messenger Username' });
      return;
    }

    setLastFbStatus({ status: 'sending', recipient: rawLink });

    if (fbGatewayMode === 'clipboard_link') {
      try {
        await navigator.clipboard.writeText(parsedMsg);
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          recipient: rawLink,
          message: parsedMsg,
          status: 'copied' as const,
          time: timeStr
        };
        setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastFbStatus({ status: 'copied', recipient: rawLink });
        
        const toastId = Math.random().toString(36).substring(7);
        setFbToasts(prev => [
          {
            id: toastId,
            studentName: student.name,
            recipient: rawLink,
            message: `Arrival message copied to clipboard! Open chat to paste.`,
            status: 'copied',
            time: timeStr
          },
          ...prev
        ]);
        
        window.open(finalLink, '_blank');
        
        setTimeout(() => {
          setFbToasts(prev => prev.filter(t => t.id !== toastId));
        }, 8000);
      } catch (err: any) {
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          recipient: rawLink,
          message: parsedMsg,
          status: 'copied' as const,
          time: timeStr
        };
        setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastFbStatus({ status: 'copied', recipient: rawLink });
        window.open(finalLink, '_blank');
      }
    } else if (fbGatewayMode === 'simulated') {
      setTimeout(() => {
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          recipient: rawLink,
          message: parsedMsg,
          status: 'simulated' as const,
          time: timeStr
        };
        setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastFbStatus({ status: 'simulated', recipient: rawLink });
        
        const toastId = Math.random().toString(36).substring(7);
        setFbToasts(prev => [
          {
            id: toastId,
            studentName: student.name,
            recipient: rawLink,
            message: parsedMsg,
            status: 'simulated',
            time: timeStr
          },
          ...prev
        ]);
        
        setTimeout(() => {
          setFbToasts(prev => prev.filter(t => t.id !== toastId));
        }, 6000);
      }, 1000);
    } else {
      try {
        const response = await fetch(fbWebhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            student: student.name,
            recipient: rawLink,
            messengerUrl: finalLink,
            message: parsedMsg,
            status: statusLabel,
            time: timeStr,
            date: selectedDate
          })
        });

        if (response.ok) {
          const logEntry = {
            id: Math.random().toString(36).substring(7),
            studentName: student.name,
            recipient: rawLink,
            message: parsedMsg,
            status: 'sent' as const,
            time: timeStr
          };
          setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
          setLastFbStatus({ status: 'sent', recipient: rawLink });
        } else {
          const errorMsg = `Webhook error: ${response.status} ${response.statusText}`;
          const logEntry = {
            id: Math.random().toString(36).substring(7),
            studentName: student.name,
            recipient: rawLink,
            message: parsedMsg,
            status: 'failed' as const,
            error: errorMsg,
            time: timeStr
          };
          setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
          setLastFbStatus({ status: 'failed', recipient: rawLink, error: errorMsg });
        }
      } catch (err: any) {
        const errorMsg = err.message || 'Webhook request failed';
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          recipient: rawLink,
          message: parsedMsg,
          status: 'failed' as const,
          error: errorMsg,
          time: timeStr
        };
        setFbLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastFbStatus({ status: 'failed', recipient: rawLink, error: errorMsg });
      }
    }
  };

  const triggerStudentSmsNotification = async (student: Student, status: 'P' | 'T' | 'E', timeStr: string) => {
    if (!smsEnabled) return;
    if (!smsTriggerStatuses.includes(status)) return;

    const contact = student.contactNumber?.trim() || '';
    const statusLabel = status === 'P' ? 'Present' : status === 'T' ? 'Tardy' : 'Excused';
    
    let parsedMsg = smsTemplate
      .replace(/\[Student\]/g, student.name)
      .replace(/\[Subject\]/g, selectedClassroom?.subject || 'Class')
      .replace(/\[Date\]/g, selectedDate)
      .replace(/\[Time\]/g, timeStr)
      .replace(/\[Status\]/g, statusLabel);

    if (!contact) {
      const logEntry = {
        id: Math.random().toString(36).substring(7),
        studentName: student.name,
        contact: 'No Phone Saved',
        message: parsedMsg,
        status: 'failed' as const,
        error: 'Missing Parent Contact Number',
        time: timeStr
      };
      setSmsLogs(prev => [logEntry, ...prev.slice(0, 99)]);
      setLastSmsStatus({ status: 'failed', recipient: 'No Phone Saved', error: 'Missing Parent Contact Number' });
      return;
    }

    setLastSmsStatus({ status: 'sending', recipient: contact });

    if (smsGatewayMode === 'simulated') {
      setTimeout(() => {
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          contact: contact,
          message: parsedMsg,
          status: 'simulated' as const,
          time: timeStr
        };
        setSmsLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastSmsStatus({ status: 'simulated', recipient: contact });
        
        const toastId = Math.random().toString(36).substring(7);
        setSmsToasts(prev => [
          {
            id: toastId,
            studentName: student.name,
            contact: contact,
            message: parsedMsg,
            status: 'simulated',
            time: timeStr
          },
          ...prev
        ]);
        
        setTimeout(() => {
          setSmsToasts(prev => prev.filter(t => t.id !== toastId));
        }, 6000);
      }, 1200);
    } else {
      try {
        let response;
        if (smsApiUrl.includes('semaphore.co')) {
          const params = new URLSearchParams();
          params.append('apikey', smsApiKey);
          params.append('number', contact);
          params.append('message', parsedMsg);
          if (smsSenderName) params.append('sendername', smsSenderName);

          response = await fetch(smsApiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params
          });
        } else {
          response = await fetch(smsApiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              apiKey: smsApiKey,
              to: contact,
              message: parsedMsg,
              student: student.name,
              status: statusLabel,
              timestamp: timeStr
            })
          });
        }

        if (response.ok) {
          const logEntry = {
            id: Math.random().toString(36).substring(7),
            studentName: student.name,
            contact: contact,
            message: parsedMsg,
            status: 'sent' as const,
            time: timeStr
          };
          setSmsLogs(prev => [logEntry, ...prev.slice(0, 99)]);
          setLastSmsStatus({ status: 'sent', recipient: contact });
        } else {
          const errorMsg = `Server error: ${response.status} ${response.statusText}`;
          const logEntry = {
            id: Math.random().toString(36).substring(7),
            studentName: student.name,
            contact: contact,
            message: parsedMsg,
            status: 'failed' as const,
            error: errorMsg,
            time: timeStr
          };
          setSmsLogs(prev => [logEntry, ...prev.slice(0, 99)]);
          setLastSmsStatus({ status: 'failed', recipient: contact, error: errorMsg });
        }
      } catch (err: any) {
        const errorMsg = err.message || 'Network request failed';
        const logEntry = {
          id: Math.random().toString(36).substring(7),
          studentName: student.name,
          contact: contact,
          message: parsedMsg,
          status: 'failed' as const,
          error: errorMsg,
          time: timeStr
        };
        setSmsLogs(prev => [logEntry, ...prev.slice(0, 99)]);
        setLastSmsStatus({ status: 'failed', recipient: contact, error: errorMsg });
      }
    }
  };
  
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const requestRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ code: string; time: number } | null>(null);

  // Calendar browser navigation states (defaults to selectedDate's month and year)
  const [calYear, setCalYear] = useState<number>(() => {
    const today = new Date();
    return today.getFullYear();
  });
  const [calMonth, setCalMonth] = useState<number>(() => {
    const today = new Date();
    return today.getMonth(); // 0-11
  });
  const [showCalBrowser, setShowCalBrowser] = useState<boolean>(false);
  const [showResetConfirm, setShowResetConfirm] = useState<boolean>(false);

  // Synchronize calendar view when selectedDate changes
  useEffect(() => {
    if (selectedDate) {
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1; // 0-11
        if (!isNaN(y) && !isNaN(m)) {
          setCalYear(y);
          setCalMonth(m);
        }
      }
    }
  }, [selectedDate]);

  // Find all dates with logged attendance for the current classroom
  const datesWithLogs = useMemo(() => {
    const set = new Set<string>();
    if (!selectedClassroom?.students) return set;
    for (const student of selectedClassroom.students) {
      if (student.attendanceDaily) {
        for (const date of Object.keys(student.attendanceDaily)) {
          set.add(date);
        }
      }
    }
    return set;
  }, [selectedClassroom]);

  const getCalDayAttributes = (dateStr: string) => {
    if (!selectedClassroom) {
      return {
        isClassDay: true,
        suspendedReason: null,
        hasLogs: false,
        isVacantDay: false,
      };
    }
    const date = new Date(dateStr);
    const day = date.getDay();
    const allowed = selectedClassroom.classDays || [1, 2, 3, 4, 5];
    const vacant = selectedClassroom.vacantDays || [];
    const suspendedReason = selectedClassroom.suspendedDays?.[dateStr] || null;
    
    const isExamDay = suspendedReason === 'examination_day';
    const isVacantDay = vacant.includes(day) || suspendedReason === 'vacant_day';
    const isClassDay = isExamDay || (allowed.includes(day) && !vacant.includes(day));
    const hasLogs = datesWithLogs.has(dateStr);

    return {
      isClassDay,
      suspendedReason,
      hasLogs,
      isVacantDay,
    };
  };

  // Generate the monthly calendar grid days
  const calendarDays = useMemo(() => {
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calYear, calMonth, 1).getDay(); // 0: Sun, 1: Mon, etc.

    const prevMonthDays = calMonth === 0 ? new Date(calYear - 1, 12, 0).getDate() : new Date(calYear, calMonth, 0).getDate();
    const cells = [];

    // Format safe date strings
    const pad = (num: number) => String(num).padStart(2, '0');

    // Leading days from previous month
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i;
      const yr = calMonth === 0 ? calYear - 1 : calYear;
      const mo = calMonth === 0 ? 12 : calMonth;
      const dStr = `${yr}-${pad(mo)}-${pad(dayNum)}`;
      cells.push({
        day: dayNum,
        isCurrentMonth: false,
        dateStr: dStr,
      });
    }

    // Days of current month
    for (let i = 1; i <= daysInMonth; i++) {
      const dStr = `${calYear}-${pad(calMonth + 1)}-${pad(i)}`;
      cells.push({
        day: i,
        isCurrentMonth: true,
        dateStr: dStr,
      });
    }

    // Trailing days from next month to complete the row of 7
    const totalCount = cells.length;
    const remaining = totalCount % 7 === 0 ? 0 : 7 - (totalCount % 7);
    for (let i = 1; i <= remaining; i++) {
      const yr = calMonth === 11 ? calYear + 1 : calYear;
      const mo = calMonth === 11 ? 1 : calMonth + 2;
      const dStr = `${yr}-${pad(mo)}-${pad(i)}`;
      cells.push({
        day: i,
        isCurrentMonth: false,
        dateStr: dStr,
      });
    }

    return cells;
  }, [calYear, calMonth]);

  const monthNames = useMemo(() => [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ], []);

  // Local helper alerts/messages
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSavingDaily, setIsSavingDaily] = useState(false);

  // Helper to dynamically calculate months included between Start Date and End Date
  const getMonthsBetween = (startStr: string, endStr: string): string[] => {
    if (!startStr || !endStr) return [];
    try {
      const start = new Date(startStr);
      const end = new Date(endStr);
      if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return [];

      const months: string[] = [];
      const monthNames = [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ];

      // Safe monthly iteration, starting with 1st of monthly boundaries
      let current = new Date(start.getFullYear(), start.getMonth(), 1);
      const limit = new Date(end.getFullYear(), end.getMonth(), 1);

      let safetyCounter = 0;
      while (current <= limit && safetyCounter < 48) {
        safetyCounter++;
        const monthName = monthNames[current.getMonth()];
        if (!months.includes(monthName)) {
          months.push(monthName);
        }
        current.setMonth(current.getMonth() + 1);
      }
      return months;
    } catch (e) {
      return [];
    }
  };

  const defaultTerm1Months = ['August', 'September', 'October'];
  const defaultTerm2Months = ['November', 'December', 'January'];
  const defaultTerm3Months = ['February', 'March', 'April', 'May'];

  // Dynamically recalculate months included in Term based on Start and End date
  const term1Months = useMemo(() => {
    const calculated = getMonthsBetween(term1Start, term1End);
    return calculated.length > 0 ? calculated : defaultTerm1Months;
  }, [term1Start, term1End]);

  const term2Months = useMemo(() => {
    const calculated = getMonthsBetween(term2Start, term2End);
    return calculated.length > 0 ? calculated : defaultTerm2Months;
  }, [term2Start, term2End]);

  const term3Months = useMemo(() => {
    const calculated = getMonthsBetween(term3Start, term3End);
    return calculated.length > 0 ? calculated : defaultTerm3Months;
  }, [term3Start, term3End]);

  // Initialize or update classroom config for attendance
  const updateSYDates = () => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return {
          ...c,
          attendanceBeginningDate: syBeginning,
          attendanceClosingDate: syClosing,
          term1StartDate: term1Start,
          term1EndDate: term1End,
          term2StartDate: term2Start,
          term2EndDate: term2End,
          term3StartDate: term3Start,
          term3EndDate: term3End,
          attendanceTermMonths: {
            term1: term1Months,
            term2: term2Months,
            term3: term3Months
          },
          classDays: classDays,
          vacantDays: vacantDays
        };
      }
      return c;
    });
    onUpdateClassrooms(updated);
    showNotice('School Year Beginning, Closing, and Weekly schedule updated successfully.');
  };

  const toggleClassDay = (day: number) => {
    if (!selectedClassroom) return;
    const newClassDays = classDays.includes(day) ? classDays.filter(d => d !== day) : [...classDays, day].sort();
    setClassDays(newClassDays);
    
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return { ...c, classDays: newClassDays };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
  };

  const toggleVacantDay = (day: number) => {
    if (!selectedClassroom) return;
    const newVacantDays = vacantDays.includes(day) ? vacantDays.filter(d => d !== day) : [...vacantDays, day].sort();
    setVacantDays(newVacantDays);
    
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return { ...c, vacantDays: newVacantDays };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
  };

  const applyToAllClassrooms = () => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => ({
      ...c,
      classDays: classDays,
      vacantDays: vacantDays
    }));
    onUpdateClassrooms(updated);
  };

  const updateTermSchedule = () => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      return {
        ...c,
        term1StartDate: term1Start,
        term1EndDate: term1End,
        term2StartDate: term2Start,
        term2EndDate: term2End,
        term3StartDate: term3Start,
        term3EndDate: term3End,
        attendanceTermMonths: {
          term1: term1Months,
          term2: term2Months,
          term3: term3Months
        },
        examSchedules: {
          term1: term1Exams,
          term2: term2Exams,
          term3: term3Exams
        }
      };
    });
    onUpdateClassrooms(updated);
    showNotice('Three-Term academic calendar schedule, exam dates, and month distributions saved successfully.');
  };

  const showNotice = (msg: string) => {
    setInfoMessage(msg);
    setTimeout(() => setInfoMessage(null), 4000);
  };

  const handleSaveTodayAttendance = () => {
    if (!selectedClassroom) return;
    setIsSavingDaily(true);
    setTimeout(() => {
      setIsSavingDaily(false);
      onUpdateClassrooms([...classrooms]);
      showNotice(`Attendance records finalized and successfully saved for ${selectedDate}.`);
    }, 600);
  };

  // 1. DAILY RECORD HANDLERS
  const handleMarkAllStatus = (status: 'P' | 'A' | 'T' | 'E' | 'L') => {
    if (!selectedClassroom) return;
    if (suspendedReason || isNotClassDay) {
      showNotice(`Attendance logging is suspended for ${selectedDate} due to: ${(suspendedReason || 'no_classes').replace('_', ' ').toUpperCase()}`);
      return;
    }
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          const currentDaily = s.attendanceDaily || {};
          return {
            ...s,
            attendanceDaily: {
              ...currentDaily,
              [selectedDate]: status
            }
          };
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    showNotice(`All active students checked as "${status === 'P' ? 'Present' : status === 'A' ? 'Absent' : status === 'T' ? 'Tardy' : 'Excused'}" for safety.`);
  };

  const handleUpdateStudentDateStatus = (studentId: string, status: 'P' | 'A' | 'T' | 'E' | 'L' | 'present' | 'absent' | 'tardy' | 'excused') => {
    if (!selectedClassroom) return;
    
    // Normalize status from SeatPlanMaker if needed
    let finalStatus: 'P' | 'A' | 'T' | 'E' | 'L';
    if (status === 'present') finalStatus = 'P';
    else if (status === 'absent') finalStatus = 'A';
    else if (status === 'tardy') finalStatus = 'T';
    else if (status === 'excused') finalStatus = 'E';
    else finalStatus = status as any;

    if (suspendedReason || isNotClassDay) {
      showNotice(`Attendance logging is suspended for ${selectedDate}${isNotClassDay ? ' (Not a class day)' : ''}.`);
      return;
    }

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            const currentDaily = s.attendanceDaily || {};
            const isRemoving = currentDaily[selectedDate] === finalStatus;
            const nextDaily = { ...currentDaily };
            if (isRemoving) {
              delete nextDaily[selectedDate];
            } else {
              nextDaily[selectedDate] = finalStatus;
            }
            return {
              ...s,
              attendanceDaily: nextDaily
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
  };

  // 2. MONTHLY SUMMARY HANDLERS
  const handleUpdateSummaryMetric = (
    studentId: string, 
    month: string, 
    key: 'present' | 'absent' | 'tardy' | 'totalDays', 
    val: number
  ) => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          if (s.id === studentId) {
            const currentSummary = s.attendanceSummary || {};
            const item = currentSummary[month] || { present: 20, absent: 0, tardy: 0, totalDays: 20 };
            const nextItem = { ...item, [key]: val };
            
            // Adjust calculations if school days changed or if present/absent need basic validation
            if (key === 'totalDays') {
              // Ensure logical boundaries
              if (nextItem.present > val) nextItem.present = val;
            } else if (key === 'present') {
              if (val > nextItem.totalDays) nextItem.totalDays = val;
              nextItem.absent = Math.max(0, nextItem.totalDays - val);
            } else if (key === 'absent') {
              if (val > nextItem.totalDays) nextItem.totalDays = val;
              nextItem.present = Math.max(0, nextItem.totalDays - val);
            }

            return {
              ...s,
              attendanceSummary: {
                ...currentSummary,
                [month]: nextItem
              }
            };
          }
          return s;
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
  };

  // Sync / Calculate Month summaries automatically from Daily log records
  const handleSyncFromDailyLogs = () => {
    if (!selectedClassroom) return;

    // We will scan students' daily lists. For each month name (August -> May), we look at match.
    // e.g. August maps to MM="08"
    const monthMapping: Record<string, string> = {
      'January': '01', 'February': '02', 'March': '03', 'April': '04', 'May': '05', 'June': '06',
      'July': '07', 'August': '08', 'September': '09', 'October': '10', 'November': '11', 'December': '12'
    };

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          const daily = s.attendanceDaily || {};
          const currentSummary: Record<string, any> = {}; // Clear existing summaries to re-sync correctly

          const allMonths = [...term1Months, ...term2Months, ...term3Months];
          allMonths.forEach(m => {
            const targetMM = monthMapping[m];
            if (!targetMM) return;

            // Filter daily keys that match this month (YYYY-MM-DD has -targetMM-)
            const matchDates = Object.keys(daily).filter(dateStr => {
              const parts = dateStr.split('-');
              return parts[1] === targetMM;
            });

            if (matchDates.length > 0) {
              let presentCount = 0;
              let absentCount = 0;
              let tardyCount = 0;

              matchDates.forEach(d => {
                const status = daily[d];
                if (status === 'P') presentCount++;
                else if (status === 'A') absentCount++;
                else if (status === 'T') {
                  tardyCount++;
                  presentCount++; // Tardy is fundamentally present in total counts
                } else if (status === 'E' || status === 'L') {
                  presentCount++; // Excused & Left count as present/not penalizing
                }
              });

              currentSummary[m] = {
                present: presentCount,
                absent: absentCount,
                tardy: tardyCount,
                totalDays: matchDates.length
              };
            }
          });

          return {
            ...s,
            attendanceSummary: currentSummary
          };
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    showNotice("Synthesized all monthly summaries from historical daily registers successfully!");
  };

  const handleExportToExcel = () => {
    if (!selectedClassroom) return;

    // Prepare data
    const headers = ["Name", "Total Present", "Total Absent", "Total Tardy", "Total Scheduled Days", "Attendance Rate (%)"];
    const data = processedAnalytics.map(s => [
      s.name,
      s.grandPresent,
      s.grandAbsent,
      s.grandTardy,
      s.grandTotal,
      s.rate.toFixed(2)
    ]);

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance Report");
    
    // Save
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `Attendance_${selectedClassroom.name}_${new Date().toISOString().split('T')[0]}.xlsx`);
    showNotice("Attendance report exported to Excel successfully!");
  };

  const handleExportDailyLogs = () => {
    if (!selectedClassroom) return;

    let headers: string[] = [];
    let data: any[][] = [];
    let fileName = "";

    if (isRangeMode) {
      // Helper function to get array of dates in range
      const getDatesRange = (startStr: string, endStr: string) => {
        const dates: string[] = [];
        const start = new Date(startStr);
        const end = new Date(endStr || startStr);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) {
          return [startStr];
        }
        let current = new Date(start);
        let limit = 0;
        while (current <= end && limit < 180) {
          const yyyy = current.getFullYear();
          const mm = String(current.getMonth() + 1).padStart(2, '0');
          const dd = String(current.getDate()).padStart(2, '0');
          dates.push(`${yyyy}-${mm}-${dd}`);
          current.setDate(current.getDate() + 1);
          limit++;
        }
        return dates;
      };

      const datesList = getDatesRange(selectedDate, rangeEndDate);
      headers = ["No.", "LRN", "Student ID", "Full Name", "Gender/Sex", ...datesList];

      data = selectedClassroom.students.map((student, idx) => {
        const row: any[] = [
          idx + 1,
          student.lrn || 'N/A',
          student.id,
          student.name,
          student.gender || 'N/A'
        ];
        
        datesList.forEach(date => {
          const status = student.attendanceDaily?.[date];
          let statusStr = '-';
          if (status === 'P') statusStr = 'P';
          else if (status === 'A') statusStr = 'A';
          else if (status === 'T') statusStr = 'T';
          else if (status === 'E') statusStr = 'E';
          else if (status === 'L') statusStr = 'L';
          row.push(statusStr);
        });
        
        return row;
      });

      fileName = `Daily_Logs_Range_${selectedClassroom.name}_${selectedDate}_to_${rangeEndDate || selectedDate}.xlsx`;
    } else {
      headers = ["No.", "LRN", "Student ID", "Last Name", "First Name", "Middle Name", "Gender/Sex", "Attendance Status", "Timestamp / Scan Logs"];
      data = selectedClassroom.students.map((student, idx) => {
        const status = student.attendanceDaily?.[selectedDate];
        let statusStr = 'Unchecked';
        if (status === 'P') statusStr = 'Present';
        else if (status === 'A') statusStr = 'Absent';
        else if (status === 'T') statusStr = 'Tardy';
        else if (status === 'E') statusStr = 'Excused';
        else if (status === 'L') statusStr = 'Left School';
        
        // Find scan log in session for this student
        const scanLog = scanLogs.find(l => l.id === student.id);
        const scanTime = scanLog ? scanLog.time : 'N/A';

        return [
          idx + 1,
          student.lrn || 'N/A',
          student.id,
          student.lastName || student.name.split(',')[0] || student.name,
          student.firstName || student.name.split(',')[1] || '',
          student.middleName || '',
          student.gender || 'N/A',
          statusStr,
          scanTime
        ];
      });

      fileName = `Daily_Logs_${selectedClassroom.name}_${selectedDate}.xlsx`;
    }

    const titleRows = [
      ["DAILY ATTENDANCE LOG REPORT"],
      [`School Name: ${batchSchoolName || 'N/A'}`],
      [`Class Name: ${selectedClassroom.name} | Subject: ${selectedClassroom.subject}`],
      [`Generated Date: ${new Date().toLocaleDateString()} | Active Date(s): ${isRangeMode ? `${selectedDate} to ${rangeEndDate || selectedDate}` : selectedDate}`],
      []
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([...titleRows, headers, ...data]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Daily Attendance Logs");
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, fileName);
    showNotice("Daily attendance logs report downloaded successfully!");
  };

  const handleExportSessionScanLogs = () => {
    if (!selectedClassroom) return;
    if (scanLogs.length === 0) {
      showNotice("No scan logs registered in this session yet.");
      return;
    }

    const headers = ["Scan Time", "Student Name", "Student ID / LRN", "Default Status Marked"];
    const data = scanLogs.map(log => [
      log.time,
      log.name,
      log.id,
      log.status === 'P' ? 'Present' : log.status === 'T' ? 'Tardy' : 'Excused'
    ]);

    const titleRows = [
      ["SESSION SCAN LOGS REPORT (LIVE TERMINAL)"],
      [`School Name: ${batchSchoolName || 'N/A'}`],
      [`Class Name: ${selectedClassroom.name} | Subject: ${selectedClassroom.subject}`],
      [`Scan Session Date: ${selectedDate}`],
      [`Total Scans: ${scanLogs.length}`],
      []
    ];

    const worksheet = XLSX.utils.aoa_to_sheet([...titleRows, headers, ...data]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Session Scans");
    
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `Session_Scans_${selectedClassroom.name}_${selectedDate}.xlsx`);
    showNotice("Session scan logs report downloaded successfully!");
  };

  const handleResetAttendance = () => {
    if (!selectedClassroom) return;
    setShowResetConfirm(true);
  };

  const performResetAttendance = () => {
    if (!selectedClassroom) return;
    
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => ({
          ...s,
          attendanceDaily: {},
          attendanceSummary: {}
        }));
        return { ...c, students: updatedStudents };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    setShowResetConfirm(false);
    showNotice(`Attendance records for ${selectedClassroom.name} have been reset to zero.`);
  };

  // Auto populate mock attendance summaries for demonstration if empty
  const handleQuickSeedAttendance = () => {
    if (!selectedClassroom) return;
    const allMonths = [...term1Months, ...term2Months, ...term3Months];
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const updatedStudents = c.students.map(s => {
          const mockSummary: Record<string, { present: number; absent: number; tardy: number; totalDays: number }> = {};
          
          allMonths.forEach((m) => {
            const total = 20 + Math.floor(Math.random() * 3); // 20-22 days
            const absent = Math.random() > 0.75 ? Math.floor(Math.random() * 3) : 0;
            const tardy = Math.random() > 0.6 ? Math.floor(Math.random() * 2) : 0;
            const present = total - absent;

            mockSummary[m] = {
              present,
              absent,
              tardy,
              totalDays: total
            };
          });

          // Also write some daily logs for the selected date
          const dailyLogs = { ...(s.attendanceDaily || {}) };
          if (!dailyLogs[selectedDate]) {
            const statusRandom = Math.random();
            dailyLogs[selectedDate] = statusRandom > 0.9 ? 'A' : statusRandom > 0.8 ? 'T' : 'P';
          }

          return {
            ...s,
            attendanceSummary: mockSummary,
            attendanceDaily: dailyLogs
          };
        });
        return { ...c, students: updatedStudents };
      }
      return c;
    });

    onUpdateClassrooms(updatedClassrooms);
    showNotice("Seeded and generated premium demo entries for all terms month-by-month!");
  };

  const handleUpdateSeatingLayout = (layout: SeatingLayout) => {
    if (!selectedClassroom) return;
    const updated = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        return { ...c, seatingLayout: layout };
      }
      return c;
    });
    onUpdateClassrooms(updated);
  };

  // ==========================================
  // QR ATTENDANCE SCANNER FUNCTIONS & EFFECT
  // ==========================================
  const playSuccessBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 note
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.15);
    } catch (err) {
      console.warn("Audio Context beep error:", err);
    }
  };

  const playErrorBeep = () => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.type = 'sawtooth';
      oscillator.frequency.setValueAtTime(220, audioCtx.currentTime); // Low buzz
      gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.3);
    } catch (err) {
      console.warn("Audio Context beep error:", err);
    }
  };

  const startCamera = async (deviceId?: string) => {
    try {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showNotice("Webcam API is not supported in this browser context.");
        return;
      }

      let stream: MediaStream;
      if (deviceId) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: deviceId } } });
        } catch {
          stream = await requestCameraStream('environment');
        }
      } else {
        stream = await requestCameraStream('environment');
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        videoRef.current.play().catch(() => {});
        setScanning(true);
      }

      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(d => d.kind === 'videoinput');
      setCameras(videoDevices);
      if (videoDevices.length > 0 && !selectedCameraId) {
        setSelectedCameraId(deviceId || videoDevices[0].deviceId);
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      const isDenied = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
      if (isDenied) {
        showNotice("Camera permission blocked. Click the camera/lock icon in your browser address bar to allow camera access.");
      } else {
        showNotice("Failed to access webcam. Please check camera selection and permissions.");
      }
      setScanning(false);
    }
  };

  const stopCamera = () => {
    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    }
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    setScanning(false);
  };

  const handleQrDecoded = (data: string) => {
    const now = Date.now();
    if (lastScannedRef.current && lastScannedRef.current.code === data && now - lastScannedRef.current.time < 3000) {
      return; // Cooldown of 3 seconds for scanning the same card
    }
    lastScannedRef.current = { code: data, time: now };

    let parsedStudentId = data.trim();
    try {
      if (data.startsWith('{')) {
        const obj = JSON.parse(data);
        if (obj.studentId) parsedStudentId = obj.studentId;
      }
    } catch (e) {}

    if (!selectedClassroom) {
      playErrorBeep();
      return;
    }

    const student = selectedClassroom.students.find(s => s.id === parsedStudentId || (s.lrn && s.lrn === parsedStudentId));
    if (student) {
      playSuccessBeep();
      setActiveScanStatus('success');
      setScannedStudent(student);
      setTimeout(() => setActiveScanStatus('idle'), 2500);

      // Check attendance for this student
      handleUpdateStudentDateStatus(student.id, defaultScanMarkStatus);

      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      
      // Auto-trigger SMS alert to parent/guardian
      triggerStudentSmsNotification(student, defaultScanMarkStatus, timeStr);
      triggerStudentMessengerNotification(student, defaultScanMarkStatus, timeStr);

      setScanLogs(prev => [
        { id: student.id, name: student.name, time: timeStr, status: defaultScanMarkStatus },
        ...prev.slice(0, 49)
      ]);
    } else {
      playErrorBeep();
      setActiveScanStatus('error');
      setScannedStudent({ name: "Unknown ID", id: parsedStudentId });
      setTimeout(() => setActiveScanStatus('idle'), 2500);
    }
  };

  // QR Frame Reader Loop
  useEffect(() => {
    let active = true;
    const tick = () => {
      if (!active) return;
      if (viewMode === 'qr' && activeQrSubMode === 'scanner' && videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
        const video = videoRef.current;
        let canvas = canvasRef.current;
        if (!canvas) {
          canvas = document.createElement('canvas');
          canvasRef.current = canvas;
        }
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          if (code) {
            handleQrDecoded(code.data);
          }
        }
      }
      requestRef.current = requestAnimationFrame(tick);
    };

    if (viewMode === 'qr' && activeQrSubMode === 'scanner' && scannerInputMode === 'camera') {
      startCamera(selectedCameraId);
      requestRef.current = requestAnimationFrame(tick);
    } else {
      stopCamera();
    }

    return () => {
      active = false;
      stopCamera();
    };
  }, [viewMode, selectedCameraId, activeQrSubMode, defaultScanMarkStatus, selectedClassroom?.id, scannerInputMode]);

  // Hook to handle auto-focus for physical USB wedge/wireless barcode scanner input
  useEffect(() => {
    if (viewMode === 'qr' && activeQrSubMode === 'scanner' && scannerInputMode === 'hardware') {
      const focusScanner = () => {
        hardwareInputRef.current?.focus();
      };
      
      // Initial delay focus
      const timer = setTimeout(focusScanner, 200);
      
      // Global click listener to refocus automatically so teachers never lose scanner focus!
      const handleGlobalClick = () => {
        focusScanner();
      };
      
      document.addEventListener('click', handleGlobalClick);
      return () => {
        clearTimeout(timer);
        document.removeEventListener('click', handleGlobalClick);
      };
    }
  }, [viewMode, activeQrSubMode, scannerInputMode]);

  const handleExportToWord = () => {
    if (!selectedClassroom) return;
    
    // HTML structure for Microsoft Word
    const headerHtml = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' 
            xmlns:w='urn:schemas-microsoft-com:office:word' 
            xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <title>Student QR ID Cards - ${selectedClassroom.name}</title>
        <!--[if gte mso 9]>
        <xml>
          <w:WordDocument>
            <w:View>Print</w:View>
            <w:Zoom>100</w:Zoom>
            <w:DoNotOptimizeForBrowser/>
          </w:WordDocument>
        </xml>
        <![endif]-->
        <style>
          body {
            font-family: 'Segoe UI', Arial, sans-serif;
            margin: 20px;
          }
          .title {
            font-size: 16pt;
            font-weight: bold;
            text-align: center;
            margin-bottom: 20px;
            color: #1e1b4b;
          }
          .badge-table {
            width: 100%;
            border-collapse: collapse;
          }
          .badge-cell {
            padding: 10px;
            vertical-align: top;
          }
        </style>
      </head>
      <body>
        <div class="title">STUDENT QR ATTENDANCE CARDS<br/><span style="font-size:11pt;color:#4f46e5;font-weight:bold;">${batchSchoolName} &bull; ${selectedClassroom.name}</span></div>
        <table class="badge-table">
    `;

    let bodyHtml = '';
    const students = selectedClassroom.students;
    const isPortrait = batchCardLayout === 'portrait';
    const cols = isPortrait ? 3 : 2; // 3 portrait cards per row, or 2 square cards per row

    for (let i = 0; i < students.length; i += cols) {
      bodyHtml += '<tr>';
      
      for (let c = 0; c < cols; c++) {
        const student = students[i + c];
        if (student) {
          const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(student.id)}`;
          const avatarUrl = student.avatar || '';
          
          if (isPortrait) {
            bodyHtml += `
              <td class="badge-cell" style="width: 33.3%;">
                <div style="border: 2px solid #000000; border-radius: 8px; padding: 10px; background-color: #ffffff; text-align: center; width: 175px; height: 300px; overflow: hidden; margin: 0 auto; position: relative;">
                  <div style="height: 5px; background-color: #4f46e5; margin: -10px -10px 6px -10px;"></div>
                  <h5 style="font-size: 6.5pt; font-weight: bold; text-transform: uppercase; color: #4338ca; margin: 0; font-family: sans-serif; line-height: 1.1;">DEPARTMENT OF EDUCATION</h5>
                  <h4 style="font-size: 7.5pt; font-weight: 900; text-transform: uppercase; color: #0f172a; margin: 2px 0; font-family: sans-serif; line-height: 1.1; height: 22px; overflow: hidden;">${batchSchoolName}</h4>
                  <p style="font-size: 6.5pt; color: #64748b; margin: 0 0 5px 0; font-family: monospace;">SCHOOL ID: ${batchSchoolId}</p>
                  
                  <div style="width: 60px; height: 60px; border: 1px solid #cbd5e1; border-radius: 4px; display: inline-block; overflow: hidden; background-color: #f8fafc; margin-bottom: 2px;">
                    ${avatarUrl ? `<img src="${avatarUrl}" width="60" height="60" style="object-fit: cover;" />` : `<div style="font-size: 6pt; font-weight: bold; color: #94a3b8; line-height: 60px;">PHOTO</div>`}
                  </div>
                  
                  <div style="margin: 3px 0;">
                    <h4 style="font-size: 8.5pt; font-weight: 900; color: #0f172a; margin: 0; text-transform: uppercase; font-family: sans-serif; line-height: 1.1; height: 11px; overflow: hidden;">${student.name}</h4>
                    <p style="font-size: 6.5pt; font-family: monospace; color: #64748b; margin: 1px 0;">ID: ${student.id}</p>
                    <p style="font-size: 7.5pt; font-weight: bold; color: #4f46e5; margin: 0; font-family: sans-serif;">LRN: ${student.lrn || 'N/A'}</p>
                  </div>
                  
                  <div style="margin-top: 5px; display: inline-block; background-color: #ffffff; padding: 2px; border: 1px solid #cbd5e1; border-radius: 4px;">
                    <img src="${qrUrl}" width="85" height="85" alt="QR Code" />
                  </div>
                </div>
              </td>
            `;
          } else {
            bodyHtml += `
              <td class="badge-cell" style="width: 50%;">
                <div style="border: 2px solid #cbd5e1; border-radius: 12px; padding: 12px; background-color: #ffffff; text-align: center; width: 280px; height: 280px; overflow: hidden; margin: 0 auto; position: relative;">
                  <div style="height: 6px; background-color: #4f46e5; margin: -12px -12px 8px -12px;"></div>
                  <h5 style="font-size: 8pt; font-weight: bold; text-transform: uppercase; color: #4338ca; margin: 0; font-family: sans-serif;">DEPARTMENT OF EDUCATION</h5>
                  <p style="font-size: 7pt; font-weight: bold; color: #64748b; margin: 2px 0 5px 0; font-family: sans-serif;">OFFICIAL ATTENDANCE PASS</p>
                  
                  <table style="width: 100%; border: none; border-collapse: collapse; margin-top: 5px; margin-bottom: 5px;">
                    <tr>
                      <td style="vertical-align: top; width: 60%; text-align: left; padding-right: 5px;">
                        <h4 style="font-size: 9pt; font-weight: 950; color: #0f172a; margin: 0 0 3px 0; text-transform: uppercase; font-family: sans-serif; line-height: 1.2; height: 26px; overflow: hidden;">${student.name}</h4>
                        <p style="font-size: 7.5pt; font-weight: bold; color: #4f46e5; margin: 1px 0; font-family: sans-serif;">LRN: ${student.lrn || 'N/A'}</p>
                        <p style="font-size: 7pt; color: #64748b; margin: 1px 0; font-family: sans-serif;">ID: ${student.id}</p>
                        <p style="font-size: 7pt; color: #64748b; margin: 1px 0; font-family: sans-serif; height: 11px; overflow: hidden;">Class: ${selectedClassroom.name}</p>
                      </td>
                      <td style="vertical-align: middle; width: 40%; text-align: right;">
                        <div style="width: 70px; height: 70px; border: 1px solid #cbd5e1; border-radius: 6px; display: inline-block; overflow: hidden; background-color: #f8fafc;">
                          ${avatarUrl ? `<img src="${avatarUrl}" width="70" height="70" style="object-fit: cover;" />` : `<div style="font-size: 6pt; font-weight: bold; color: #94a3b8; line-height: 70px; text-align: center;">PHOTO</div>`}
                        </div>
                      </td>
                    </tr>
                  </table>
                  
                  <div style="margin-top: 4px; display: inline-block; background-color: #ffffff; padding: 2px; border: 1px solid #cbd5e1; border-radius: 4px;">
                    <img src="${qrUrl}" width="80" height="80" alt="QR Code" />
                  </div>
                </div>
              </td>
            `;
          }
        } else {
          bodyHtml += `<td class="badge-cell" style="width: ${isPortrait ? '33.3' : '50'}%;"></td>`;
        }
      }
      
      bodyHtml += '</tr>';
    }

    const footerHtml = `
        </table>
      </body>
      </html>
    `;

    const fullHtml = headerHtml + bodyHtml + footerHtml;
    const blob = new Blob(['\ufeff' + fullHtml], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Student_QR_ID_Cards_${selectedClassroom.name.replace(/\s+/g, '_')}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Launch clean window to Print/Save PDF beautifully
  const handleBatchPrint = () => {
    if (!selectedClassroom) return;
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    let cardsHtml = '';
    
    selectedClassroom.students.forEach((student) => {
      const studentNameStr = student.name;
      const avatarHtml = student.avatar 
        ? `<img src="${student.avatar}" style="width: 100%; height: 100%; object-fit: cover;" />`
        : `<div style="font-size: 7px; font-weight: bold; color: #94a3b8; text-transform: uppercase; text-align: center; display: flex; align-items: center; justify-content: center; height: 100%;">Photo</div>`;
        
      // Build a pure inline SVG for printing, fallback to API if not rendered in DOM yet
      const studentQrEl = document.getElementById(`student-qr-${student.id}`);
      const qrSvgHtml = studentQrEl 
        ? studentQrEl.outerHTML 
        : `<img src="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(student.id)}" style="width: 100%; height: 100%; display: block;" />`;

      if (batchCardLayout === 'portrait') {
        cardsHtml += `
          <div class="print-badge-portrait">
            <div class="badge-header-stripe"></div>
            <div style="margin-top: 6px; width: 100%;">
              <h5 class="dept-title">DEPARTMENT OF EDUCATION</h5>
              <h4 class="school-name-title">${batchSchoolName}</h4>
              <p class="school-id-title">SCHOOL ID: ${batchSchoolId}</p>
            </div>
            <div class="photo-container">
              ${avatarHtml}
            </div>
            <div class="student-details">
              <h4 class="student-name">${studentNameStr}</h4>
              <p class="student-id">ID: ${student.id}</p>
              <p class="student-lrn">LRN: ${student.lrn || 'N/A'}</p>
            </div>
            <div class="qr-container">
              ${qrSvgHtml}
            </div>
          </div>
        `;
      } else {
        cardsHtml += `
          <div class="print-badge-square">
            <div class="badge-header-stripe"></div>
            <div class="badge-title-header">
              <h5 class="dept-title-sq">DEPARTMENT OF EDUCATION</h5>
              <p class="pass-subtitle">OFFICIAL ATTENDANCE PASS</p>
            </div>
            <div class="badge-middle">
              <div class="student-details-sq">
                <h4 class="student-name-sq">${studentNameStr}</h4>
                <p class="student-lrn-sq">LRN: ${student.lrn || 'N/A'}</p>
                <p class="class-info-sq">ID: ${student.id}</p>
                <p class="class-info-sq">Class: ${selectedClassroom.name}</p>
              </div>
              <div class="photo-container-sq">
                ${avatarHtml}
              </div>
            </div>
            <div class="qr-container-sq">
              ${qrSvgHtml}
            </div>
          </div>
        `;
      }
    });

    const stylesHtml = batchCardLayout === 'portrait' ? `
      body {
        margin: 0;
        padding: 10px;
        background-color: #ffffff;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .print-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 15px;
        justify-items: center;
        width: 100%;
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
        page-break-inside: avoid;
        margin-bottom: 10px;
      }
      .badge-header-stripe {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 6px;
        background-color: #4f46e5;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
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
        overflow: hidden;
        background-color: #f8fafc;
        margin-bottom: 2px;
      }
      .photo-container img {
        width: 100%;
        height: 100%;
        object-fit: cover;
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
        width: 1.4in;
        height: 1.4in;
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
        body { padding: 0; margin: 0; }
        .print-grid { gap: 10px; }
      }
    ` : `
      body {
        margin: 0;
        padding: 10px;
        background-color: #ffffff;
        font-family: system-ui, -apple-system, sans-serif;
      }
      .print-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 15px;
        justify-items: center;
        width: 100%;
      }
      .print-badge-square {
        width: 3.3in;
        height: 3.3in;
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
        page-break-inside: avoid;
        margin-bottom: 10px;
      }
      .badge-header-stripe {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 8px;
        background-color: #4f46e5;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .badge-title-header {
        text-align: center;
        margin-bottom: 8px;
      }
      .dept-title-sq {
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
      .student-details-sq {
        text-align: left;
        flex: 1;
        min-width: 0;
      }
      .student-name-sq {
        font-size: 10px;
        font-weight: 900;
        color: #0f172a;
        margin: 0;
        text-transform: uppercase;
      }
      .student-lrn-sq {
        font-size: 8px;
        font-weight: bold;
        color: #4f46e5;
        margin: 2px 0;
      }
      .class-info-sq {
        font-size: 7px;
        color: #64748b;
        margin: 1px 0;
      }
      .photo-container-sq {
        width: 1.0in;
        height: 1.0in;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        overflow: hidden;
        background-color: #f8fafc;
      }
      .photo-container-sq img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .qr-container-sq {
        width: 1.1in;
        height: 1.1in;
        background-color: #ffffff;
        padding: 4px;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .qr-container-sq svg {
        width: 100% !important;
        height: 100% !important;
      }
      @media print {
        body { padding: 0; margin: 0; }
        .print-grid { gap: 10px; }
      }
    `;

    printWindow.document.write(`
      <html>
        <head>
          <title>Print Roster ID Cards - ${selectedClassroom.name}</title>
          <style>${stylesHtml}</style>
        </head>
        <body>
          <div class="print-grid">
            ${cardsHtml}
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
    printWindow.document.close();
  };

  const handleBatchSuspend = (reason: SuspendedDayReason | null) => {
    if (!selectedClassroom || !selectedDate || !rangeEndDate) return;
    const start = new Date(selectedDate);
    const end = new Date(rangeEndDate);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      showNotice('Invalid date range.');
      return;
    }
    
    if (start > end) {
      showNotice('End date must be after start date.');
      return;
    }

    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const nextSuspended = { ...(c.suspendedDays || {}) };
        const curr = new Date(start);
        // Safety limit to avoid infinite loop
        let safety = 0;
        while (curr <= end && safety < 366) {
          const dateStr = curr.toISOString().split('T')[0];
          if (reason === null) {
            delete nextSuspended[dateStr];
          } else {
            nextSuspended[dateStr] = reason;
          }
          curr.setDate(curr.getDate() + 1);
          safety++;
        }
        return { ...c, suspendedDays: nextSuspended };
      }
      return c;
    });
    
    onUpdateClassrooms(updatedClassrooms);
    showNotice(reason 
      ? `Dates from ${selectedDate} to ${rangeEndDate} marked as ${reason.replace('_', ' ')}.` 
      : `Suspensions removed for range ${selectedDate} to ${rangeEndDate}.`
    );
    setIsRangeMode(false);
  };

  const handleToggleSuspendedDay = (reason: SuspendedDayReason | null) => {
    if (!selectedClassroom) return;
    const updatedClassrooms = classrooms.map(c => {
      if (c.id === selectedClassroom.id) {
        const nextSuspended = { ...(c.suspendedDays || {}) };
        if (reason === null) {
          delete nextSuspended[selectedDate];
        } else {
          nextSuspended[selectedDate] = reason;
        }
        return { ...c, suspendedDays: nextSuspended };
      }
      return c;
    });
    onUpdateClassrooms(updatedClassrooms);
    showNotice(reason ? `Date ${selectedDate} marked as ${reason.replace('_', ' ')}.` : `Suspension removed for ${selectedDate}.`);
  };

  const suspendedReason = selectedClassroom?.suspendedDays?.[selectedDate];
  
  const isNotClassDay = useMemo(() => {
    if (!selectedDate || !selectedClassroom) return false;
    const date = new Date(selectedDate);
    const day = date.getDay(); // 0-6
    const allowed = classDays || [1, 2, 3, 4, 5];
    const vacant = vacantDays || [];
    const isExamDay = selectedClassroom.suspendedDays?.[selectedDate] === 'examination_day';
    if (isExamDay) return false;
    return !allowed.includes(day) || vacant.includes(day);
  }, [selectedDate, selectedClassroom, classDays, vacantDays]);

  // Dynamically sorted roster according to selected sorting order
  const activeRoster = useMemo(() => {
    const students = selectedClassroom?.students ? [...selectedClassroom.students] : [];
    if (studentSortOrder === 'asc') {
      return students.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (studentSortOrder === 'desc') {
      return students.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (studentSortOrder === 'gender-asc') {
      return students.sort((a, b) => {
        const isFemaleA = String(a.gender || '').trim().toLowerCase().startsWith('f');
        const isFemaleB = String(b.gender || '').trim().toLowerCase().startsWith('f');
        if (isFemaleA !== isFemaleB) {
          // Female is sorted after Male (i.e. Male first)
          return isFemaleA ? 1 : -1;
        }
        return (a.name || '').localeCompare(b.name || '');
      });
    } else if (studentSortOrder === 'gender-desc') {
      return students.sort((a, b) => {
        const isFemaleA = String(a.gender || '').trim().toLowerCase().startsWith('f');
        const isFemaleB = String(b.gender || '').trim().toLowerCase().startsWith('f');
        if (isFemaleA !== isFemaleB) {
          // Female is sorted before Male (i.e. Female first)
          return isFemaleA ? -1 : 1;
        }
        return (b.name || '').localeCompare(a.name || '');
      });
    }
    return students;
  }, [selectedClassroom?.students, studentSortOrder]);

  // Filter roster for search
  const filteredStudents = useMemo(() => {
    return activeRoster.filter(s => {
      if (attShowEnrolledOnly && s.isEnrolled === false) return false;
      return s.name.toLowerCase().includes(studentSearch.toLowerCase());
    });
  }, [activeRoster, studentSearch, attShowEnrolledOnly]);

  // Compute stats for current date
  const dailyStats = useMemo(() => {
    if (activeRoster.length === 0) return { P: 0, A: 0, T: 0, E: 0, missing: 0, rate: 0 };
    let p = 0, a = 0, t = 0, e = 0, missing = 0;
    activeRoster.forEach(s => {
      const st = s.attendanceDaily?.[selectedDate];
      if (st === 'P') p++;
      else if (st === 'A') a++;
      else if (st === 'T') t++;
      else if (st === 'E') e++;
      else if (st === 'L') p++; // Left school is present
      else missing++;
    });

    const attended = p + t + e;
    const checked = p + a + t + e;
    const rate = checked > 0 ? (attended / checked) * 100 : 100;
    return { P: p, A: a, T: t, E: e, missing, rate };
  }, [activeRoster, selectedDate]);

  // Compute student level overall analytics
  const processedAnalytics = useMemo(() => {
    return activeRoster.map(s => {
      // 1. Sum up daily
      const dailyKeys = Object.keys(s.attendanceDaily || {});
      let dailyPresent = 0;
      let dailyTotal = dailyKeys.length;
      dailyKeys.forEach(k => {
        const val = s.attendanceDaily?.[k];
        if (val === 'P' || val === 'T' || val === 'E' || val === 'L') {
          dailyPresent++;
        }
      });

      // 2. Sum up monthly summary cards
      const allMonths = [...term1Months, ...term2Months, ...term3Months];
      let summaryPresent = 0;
      let summaryAbsent = 0;
      let summaryTardy = 0;
      let summaryTotal = 0;

      allMonths.forEach(m => {
        const record = s.attendanceSummary?.[m];
        if (record) {
          summaryPresent += record.present;
          summaryAbsent += record.absent;
          summaryTardy += record.tardy;
          summaryTotal += record.totalDays;
        }
      });

      const grandPresent = summaryPresent;
      const grandAbsent = summaryAbsent;
      const grandTardy = summaryTardy;
      const grandTotal = summaryTotal;
      const rate = grandTotal > 0 ? (grandPresent / grandTotal) * 100 : 100;

      return {
        studentId: s.id,
        name: s.name,
        grandPresent,
        grandAbsent,
        grandTardy,
        grandTotal,
        rate,
        dailyChecked: dailyTotal,
        dailyPresentRate: dailyTotal > 0 ? (dailyPresent / dailyTotal) * 100 : 100,
        absentDates: dailyKeys.filter(k => s.attendanceDaily?.[k] === 'A')
      };
    });
  }, [activeRoster, term1Months, term2Months, term3Months]);

  // Risk profile checklist (Students with attendance under 90% or higher absences)
  const atRiskStudents = useMemo(() => {
    return processedAnalytics
      .filter(item => item.grandTotal > 0 && (item.rate < 90 || item.grandAbsent >= 5))
      .sort((a, b) => a.rate - b.rate);
  }, [processedAnalytics]);

  // General statistics for terms
  const termsOverallStats = useMemo(() => {
    const termStats = {
      term1: { present: 0, total: 0, rate: 100 },
      term2: { present: 0, total: 0, rate: 100 },
      term3: { present: 0, total: 0, rate: 100 },
      overall: { present: 0, total: 0, rate: 100 }
    };

    activeRoster.forEach(s => {
      const summary = s.attendanceSummary || {};
      term1Months.forEach(m => {
        if (summary[m]) {
          termStats.term1.present += summary[m].present;
          termStats.term1.total += summary[m].totalDays;
        }
      });
      term2Months.forEach(m => {
        if (summary[m]) {
          termStats.term2.present += summary[m].present;
          termStats.term2.total += summary[m].totalDays;
        }
      });
      term3Months.forEach(m => {
        if (summary[m]) {
          termStats.term3.present += summary[m].present;
          termStats.term3.total += summary[m].totalDays;
        }
      });
    });

    termStats.term1.rate = termStats.term1.total > 0 ? (termStats.term1.present / termStats.term1.total) * 100 : 100;
    termStats.term2.rate = termStats.term2.total > 0 ? (termStats.term2.present / termStats.term2.total) * 100 : 100;
    termStats.term3.rate = termStats.term3.total > 0 ? (termStats.term3.present / termStats.term3.total) * 100 : 100;

    const overallPres = termStats.term1.present + termStats.term2.present + termStats.term3.present;
    const overallTot = termStats.term1.total + termStats.term2.total + termStats.term3.total;
    termStats.overall.present = overallPres;
    termStats.overall.total = overallTot;
    termStats.overall.rate = overallTot > 0 ? (overallPres / overallTot) * 100 : 100;

    return termStats;
  }, [activeRoster, term1Months, term2Months, term3Months]);

  // Monthly totals for the ledger summation footer
  const monthlyTotals = useMemo(() => {
    const months = [...term1Months, ...term2Months, ...term3Months];
    const totals: Record<string, { sch: number; pre: number; abs: number; tar: number }> = {};
    
    months.forEach(m => {
      totals[m] = { sch: 0, pre: 0, abs: 0, tar: 0 };
    });

    let annualSch = 0;
    let annualPre = 0;
    let annualAbs = 0;
    let annualTar = 0;

    activeRoster.forEach(student => {
      months.forEach(m => {
        const rec = student.attendanceSummary?.[m] || { present: 0, absent: 0, tardy: 0, totalDays: 0 };
        totals[m].sch += rec.totalDays;
        totals[m].pre += rec.present;
        totals[m].abs += rec.absent;
        totals[m].tar += rec.tardy;

        annualSch += rec.totalDays;
        annualPre += rec.present;
        annualAbs += rec.absent;
        annualTar += rec.tardy;
      });
    });

    const annualRate = annualSch > 0 ? (annualPre / annualSch) * 100 : 100;

    return {
      months: totals,
      annualSch,
      annualPre,
      annualAbs,
      annualTar,
      annualRate
    };
  }, [activeRoster, term1Months, term2Months, term3Months]);

  if (!selectedClassroom) {
    return (
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-8 text-center text-slate-300 space-y-6">
        <div className="space-y-2">
          <Users size={48} className="mx-auto text-indigo-400 animate-bounce" />
          <h3 className="text-lg font-black text-white">No Classroom Selected</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Please pull a class build from the core workspace or select an existing active classroom to view and manage Three-Term attendance records.
          </p>
        </div>

        {classrooms.length > 0 ? (
          <div className="max-w-xs mx-auto space-y-3 p-4 bg-slate-950 border border-slate-800 rounded-xl text-left">
            <label className="text-[10px] text-indigo-400 font-bold block uppercase tracking-wider">
              Pull Classroom Build
            </label>
            <select
              id="select_pull_classroom_empty"
              value=""
              onChange={(e) => {
                const found = classrooms.find(c => c.id === e.target.value);
                if (found) onSelectClassroom(found);
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg py-2 px-3 text-xs text-slate-100 font-bold focus:border-indigo-500 outline-none cursor-pointer"
            >
              <option value="">-- Select Class Build --</option>
              {classrooms.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.students?.length || 0} Students)
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="text-amber-400/95 font-semibold text-xs border border-amber-900/40 bg-amber-950/20 py-2.5 px-4 rounded-xl max-w-md mx-auto">
            No class builds found. Go to the "Class Builder & WW/PT Encoder" tab first to create your classroom section and students!
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-950 p-6 overflow-hidden">
      {/* Header Area */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-6">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <Calendar className="text-indigo-400" />
            Attendance Intelligence
          </h2>
          <p className="text-sm text-slate-500 font-medium">Daily register, term ledgers, and seating logistics.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-1.5 flex items-center gap-1">
            {[
              { id: 'daily', label: 'Daily', icon: LayoutGrid },
              { id: 'terms', label: 'Term Ledger', icon: FileSpreadsheet },
              { id: 'analytics', label: 'Warning Board', icon: Flag },
              { id: 'seating', label: 'Seat Plan', icon: Users },
              { id: 'qr', label: 'QR Scan', icon: QrCode }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setViewMode(t.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer ${
                  viewMode === t.id 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' 
                    : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                }`}
              >
                <t.icon size={14} />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
          
          <button
            onClick={updateSYDates}
            className="p-3 bg-slate-900 border border-slate-800 text-slate-400 hover:text-indigo-400 hover:border-indigo-500/30 rounded-2xl transition-all shadow-xl"
            title="Save Configuration"
          >
            <Save size={18} />
          </button>
        </div>
      </div>

      {/* SY Config and Setup Accordion */}
      {/* SY Config Section Removed */}
      {/* SY Config Details Removed */}

        {/* Display Current division */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-900 text-[11px]">
          {/* Term 1 Card */}
          <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-xl p-3.5 space-y-3">
            <span className="font-black text-emerald-400 block font-mono uppercase tracking-widest text-[9px]">Term 1 (Opening Term)</span>
            
            <div className="grid grid-cols-2 gap-2 text-left">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">Start Date</span>
                <input
                  type="date"
                  value={term1Start}
                  onChange={(e) => setTerm1Start(e.target.value)}
                  className="w-full bg-slate-900 border border-emerald-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">End Date</span>
                <input
                  type="date"
                  value={term1End}
                  onChange={(e) => setTerm1End(e.target.value)}
                  className="w-full bg-slate-900 border border-emerald-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 block font-bold">Months Included</span>
              <div className="flex flex-wrap gap-1">
                {term1Months.map((m, i) => (
                  <span key={`t1-badge-${m}-${i}`} className="bg-emerald-900/30 text-emerald-300 px-2 py-0.5 rounded font-semibold text-[10px]">{m}</span>
                ))}
              </div>
            </div>

            {/* Exam Schedule */}
            <div className="pt-3 border-t border-emerald-900/20 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest block">IMPORTANT DATES TO REMEMBER</span>
                <span className="text-[8px] font-bold text-slate-500 uppercase bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">Term 1 Reference</span>
              </div>
              <div className="bg-emerald-950/40 p-2 rounded-lg border border-emerald-900/20 mb-3 space-y-1">
                <p className="text-[9px] text-emerald-400/80 leading-tight font-medium">
                  <span className="font-bold text-emerald-300">SA1:</span> Early to Mid-July (Week 4)
                </p>
                <p className="text-[9px] text-emerald-400/80 leading-tight font-medium">
                  <span className="font-bold text-emerald-300">SA2:</span> Early to Mid-August (Week 8)
                </p>
                <p className="text-[9px] text-emerald-400/80 leading-tight font-medium">
                  <span className="font-bold text-emerald-300">Term Exam:</span> Sept 2 – 15, 2026
                </p>
              </div>
              <ExamScheduleRow 
                label="Summative 1" 
                date={term1Exams.summative1Date} 
                onDateChange={(val) => setTerm1Exams(prev => ({ ...prev, summative1Date: val }))}
                isDone={term1Exams.summative1Done}
                onToggleDone={() => setTerm1Exams(prev => ({ ...prev, summative1Done: !prev.summative1Done }))}
              />
              <ExamScheduleRow 
                label="Summative 2" 
                date={term1Exams.summative2Date} 
                onDateChange={(val) => setTerm1Exams(prev => ({ ...prev, summative2Date: val }))}
                isDone={term1Exams.summative2Done}
                onToggleDone={() => setTerm1Exams(prev => ({ ...prev, summative2Done: !prev.summative2Done }))}
              />
              <ExamScheduleRow 
                label="Term Exam" 
                date={term1Exams.termExamDate} 
                onDateChange={(val) => setTerm1Exams(prev => ({ ...prev, termExamDate: val }))}
                isDone={term1Exams.termExamDone}
                onToggleDone={() => setTerm1Exams(prev => ({ ...prev, termExamDone: !prev.termExamDone }))}
              />
              <ExamScheduleRow 
                label="Submit Grades" 
                date={term1Exams.submitGradesDate} 
                onDateChange={(val) => setTerm1Exams(prev => ({ ...prev, submitGradesDate: val }))}
                isDone={term1Exams.submitGradesDone}
                onToggleDone={() => setTerm1Exams(prev => ({ ...prev, submitGradesDone: !prev.submitGradesDone }))}
              />
            </div>
          </div>

          {/* Term 2 Card */}
          <div className="bg-amber-950/20 border border-amber-900/30 rounded-xl p-3.5 space-y-3">
            <span className="font-black text-amber-400 block font-mono uppercase tracking-widest text-[9px]">Term 2 (Mid-Year)</span>
            
            <div className="grid grid-cols-2 gap-2 text-left">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">Start Date</span>
                <input
                  type="date"
                  value={term2Start}
                  onChange={(e) => setTerm2Start(e.target.value)}
                  className="w-full bg-slate-900 border border-amber-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-amber-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">End Date</span>
                <input
                  type="date"
                  value={term2End}
                  onChange={(e) => setTerm2End(e.target.value)}
                  className="w-full bg-slate-900 border border-amber-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-amber-500 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 block font-bold">Months Included</span>
              <div className="flex flex-wrap gap-1">
                {term2Months.map((m, i) => (
                  <span key={`t2-badge-${m}-${i}`} className="bg-amber-900/30 text-amber-300 px-2 py-0.5 rounded font-semibold text-[10px]">{m}</span>
                ))}
              </div>
            </div>

            {/* Exam Schedule */}
            <div className="pt-3 border-t border-amber-900/20 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest block">IMPORTANT DATES TO REMEMBER</span>
                <span className="text-[8px] font-bold text-slate-500 uppercase bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">Term 2 Reference</span>
              </div>
              <div className="bg-amber-950/40 p-2 rounded-lg border border-amber-900/20 mb-3 space-y-1">
                <p className="text-[9px] text-amber-400/80 leading-tight font-medium">
                  <span className="font-bold text-amber-300">SA1:</span> Mid-to-Late October
                </p>
                <p className="text-[9px] text-amber-400/80 leading-tight font-medium">
                  <span className="font-bold text-amber-300">SA2:</span> Mid-to-Late November
                </p>
                <p className="text-[9px] text-amber-400/80 leading-tight font-medium">
                  <span className="font-bold text-amber-300">Term Exam:</span> Dec 7 – 18, 2026
                </p>
              </div>
              <ExamScheduleRow 
                label="Summative 1" 
                date={term2Exams.summative1Date} 
                onDateChange={(val) => setTerm2Exams(prev => ({ ...prev, summative1Date: val }))}
                isDone={term2Exams.summative1Done}
                onToggleDone={() => setTerm2Exams(prev => ({ ...prev, summative1Done: !prev.summative1Done }))}
              />
              <ExamScheduleRow 
                label="Summative 2" 
                date={term2Exams.summative2Date} 
                onDateChange={(val) => setTerm2Exams(prev => ({ ...prev, summative2Date: val }))}
                isDone={term2Exams.summative2Done}
                onToggleDone={() => setTerm2Exams(prev => ({ ...prev, summative2Done: !prev.summative2Done }))}
              />
              <ExamScheduleRow 
                label="Term Exam" 
                date={term2Exams.termExamDate} 
                onDateChange={(val) => setTerm2Exams(prev => ({ ...prev, termExamDate: val }))}
                isDone={term2Exams.termExamDone}
                onToggleDone={() => setTerm2Exams(prev => ({ ...prev, termExamDone: !prev.termExamDone }))}
              />
              <ExamScheduleRow 
                label="Submit Grades" 
                date={term2Exams.submitGradesDate} 
                onDateChange={(val) => setTerm2Exams(prev => ({ ...prev, submitGradesDate: val }))}
                isDone={term2Exams.submitGradesDone}
                onToggleDone={() => setTerm2Exams(prev => ({ ...prev, submitGradesDone: !prev.submitGradesDone }))}
              />
            </div>
          </div>

          {/* Term 3 Card */}
          <div className="bg-indigo-950/20 border border-indigo-900/30 rounded-xl p-3.5 space-y-3">
            <span className="font-black text-indigo-400 block font-mono uppercase tracking-widest text-[9px]">Term 3 (Closing Term)</span>
            
            <div className="grid grid-cols-2 gap-2 text-left">
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">Start Date</span>
                <input
                  type="date"
                  value={term3Start}
                  onChange={(e) => setTerm3Start(e.target.value)}
                  className="w-full bg-slate-900 border border-indigo-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 font-bold">End Date</span>
                <input
                  type="date"
                  value={term3End}
                  onChange={(e) => setTerm3End(e.target.value)}
                  className="w-full bg-slate-900 border border-indigo-800/40 rounded-lg px-2 py-1 text-[11px] font-mono font-bold text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] text-slate-400 block font-bold">Months Included</span>
              <div className="flex flex-wrap gap-1">
                {term3Months.map((m, i) => (
                  <span key={`t3-badge-${m}-${i}`} className="bg-indigo-300/25 text-indigo-300 px-2 py-0.5 rounded font-semibold text-[10px]">{m}</span>
                ))}
              </div>
            </div>

            {/* Exam Schedule */}
            <div className="pt-3 border-t border-indigo-900/20 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-black text-indigo-500 uppercase tracking-widest block">IMPORTANT DATES TO REMEMBER</span>
                <span className="text-[8px] font-bold text-slate-500 uppercase bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">Term 3 Reference</span>
              </div>
              <div className="bg-indigo-950/40 p-2 rounded-lg border border-indigo-900/20 mb-3 space-y-1">
                <p className="text-[9px] text-indigo-400/80 leading-tight font-medium">
                  <span className="font-bold text-indigo-300">SA1:</span> Early to Mid-February
                </p>
                <p className="text-[9px] text-indigo-400/80 leading-tight font-medium">
                  <span className="font-bold text-indigo-300">SA2:</span> Early to Mid-March
                </p>
                <p className="text-[9px] text-indigo-400/80 leading-tight font-medium">
                  <span className="font-bold text-indigo-300">Term Exam:</span> March 24 – April 8, 2027
                </p>
              </div>
              <ExamScheduleRow 
                label="Summative 1" 
                date={term3Exams.summative1Date} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, summative1Date: val }))}
                isDone={term3Exams.summative1Done}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, summative1Done: !prev.summative1Done }))}
              />
              <ExamScheduleRow 
                label="Summative 2" 
                date={term3Exams.summative2Date} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, summative2Date: val }))}
                isDone={term3Exams.summative2Done}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, summative2Done: !prev.summative2Done }))}
              />
              <ExamScheduleRow 
                label="Term Exam (for Moving/Graduating)" 
                date={term3Exams.termExamGraduatingDate} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, termExamGraduatingDate: val }))}
                isDone={term3Exams.termExamGraduatingDone}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, termExamGraduatingDone: !prev.termExamGraduatingDone }))}
              />
              <ExamScheduleRow 
                label="Submit Grades (Graduating)" 
                date={term3Exams.submitGradesGraduatingDate} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, submitGradesGraduatingDate: val }))}
                isDone={term3Exams.submitGradesGraduatingDone}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, submitGradesGraduatingDone: !prev.submitGradesGraduatingDone }))}
              />
              <ExamScheduleRow 
                label="Term Exam (for Other Grades)" 
                date={term3Exams.termExamOtherDate} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, termExamOtherDate: val }))}
                isDone={term3Exams.termExamOtherDone}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, termExamOtherDone: !prev.termExamOtherDone }))}
              />
              <ExamScheduleRow 
                label="Submit Grades (Other Grades)" 
                date={term3Exams.submitGradesOtherDate} 
                onDateChange={(val) => setTerm3Exams(prev => ({ ...prev, submitGradesOtherDate: val }))}
                isDone={term3Exams.submitGradesOtherDone}
                onToggleDone={() => setTerm3Exams(prev => ({ ...prev, submitGradesOtherDone: !prev.submitGradesOtherDone }))}
              />
            </div>
          </div>
        </div>

        {/* Save Term Schedule Button Row */}
        <div className="flex justify-end pt-3 border-t border-slate-900">
          <button
            type="button"
            id="btn_update_term_dates"
            onClick={updateTermSchedule}
            className="px-5 py-2 rounded-xl text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold transition-all flex items-center gap-2 cursor-pointer shadow-md border border-indigo-400 border-b-2"
          >
            <CalendarDays size={14} className="text-indigo-150" />
            <span>Save Term Schedule</span>
          </button>
        </div>

      {/* Info notification */}
      {infoMessage && (
        <div className="bg-emerald-950/40 border border-emerald-800 text-emerald-250 text-xs px-4 py-2.5 rounded-xl animate-fade-in flex items-center gap-2">
          <Info size={14} className="text-emerald-400 animate-bounce" />
          <span className="font-bold">{infoMessage}</span>
        </div>
      )}

      {/* 2. SUBTABS CHASSIS & ACTIONS */}
      <div className="flex flex-col border-b border-slate-800/80">
        <div className="flex items-center justify-start gap-4 px-2 py-2">
           {/* Pull Classroom Dropdown */}
           <div className="flex items-center gap-2">
             <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">BUILD:</label>
             <select
               id="select_pull_classroom_header"
               value={selectedClassroom?.id || ''}
               onChange={(e) => {
                 const found = classrooms.find(c => c.id === e.target.value);
                 if (found) onSelectClassroom(found);
               }}
               className="bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-[11px] text-indigo-400 font-black focus:border-indigo-500 outline-none cursor-pointer"
             >
               {classrooms.map(c => (
                 <option key={c.id} value={c.id}>
                   {c.name} ({c.students?.length || 0} Students)
                 </option>
               ))}
             </select>
           </div>
   
           {/* Vacant days card */}
           <div className="flex items-center gap-2 bg-slate-900/40 px-3 py-1.5 rounded-xl border border-slate-800/50">
             <label className="text-[10px] font-black text-indigo-400 uppercase tracking-widest">{selectedClassroom?.subject ? `${selectedClassroom.subject} ` : ''}VACANT SCHEDULE:</label>
             <div className="flex gap-1.5">
               {[
                 { label: 'MON', day: 1 },
                 { label: 'TUE', day: 2 },
                 { label: 'WED', day: 3 },
                 { label: 'THU', day: 4 },
                 { label: 'FRI', day: 5 }
               ].map(({ label, day }) => (
                 <button
                   key={`day-${day}`}
                   onClick={() => toggleVacantDay(day)}
                   className={`px-5 py-2 flex items-center justify-center text-[11px] font-black rounded-lg border transition-all min-w-[80px] ${
                     vacantDays.includes(day)
                       ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-500/20'
                       : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300 hover:border-slate-700'
                   }`}
                 >
                   {vacantDays.includes(day) ? <><Coffee size={14} className="mr-2" />{label}</> : label}
                 </button>
               ))}
             </div>
           </div>
        </div>

        <div className="flex">
        <button
          type="button"
          onClick={() => setViewMode('daily')}
          className={`px-5 py-3 text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            viewMode === 'daily'
              ? 'border-indigo-500 text-indigo-400 bg-slate-900/30'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/10'
          }`}
        >
          <Calendar size={16} />
          <span>Daily Register Checklist</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('terms')}
          className={`px-5 py-3 text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            viewMode === 'terms'
              ? 'border-indigo-500 text-indigo-400 bg-slate-900/30'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/10'
          }`}
        >
          <FileSpreadsheet size={16} />
          <span>Three-Term Monthly Summary Ledger</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('analytics')}
          className={`px-5 py-3 text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            viewMode === 'analytics'
              ? 'border-indigo-500 text-indigo-400 bg-slate-900/30'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/10'
          }`}
        >
          <BarChart3 size={16} />
          <span>Attendance Analytics & Alerts</span>
          {atRiskStudents.length > 0 && (
            <span className="bg-rose-600 text-white text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center animate-pulse">
              {atRiskStudents.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setViewMode('seating')}
          className={`px-5 py-3 text-sm font-extrabold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            viewMode === 'seating'
              ? 'border-indigo-500 text-indigo-400 bg-slate-900/30'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/10'
          }`}
        >
          <LayoutGrid size={16} />
          <span>Seating Chart Maker</span>
        </button>
      </div>
      </div>

      {/* VIEWPORT AREA */}
      {viewMode === 'daily' && (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Controls for Daily */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
            {/* Choose Date & Suspension Toggle */}
            <div className="relative bg-slate-950 border border-slate-800/80 p-4 rounded-2xl flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <Calendar size={20} className="mt-1 text-indigo-400" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 font-mono block">
                      {isRangeMode ? 'Start Date:' : 'Active Logging Date:'}
                    </span>
                    <button 
                      type="button"
                      onClick={() => setIsRangeMode(!isRangeMode)}
                      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-lg border transition-all ${
                        isRangeMode 
                          ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg shadow-indigo-500/20' 
                          : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {isRangeMode ? 'Range Mode' : 'Single Date'}
                    </button>
                  </div>
                  
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="font-mono font-bold bg-slate-900 border border-slate-800 text-white text-xs px-2.5 py-1.5 rounded-lg flex-1 focus:border-indigo-500 outline-none"
                  />
                  
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCalBrowser(!showCalBrowser)}
                      className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                        showCalBrowser 
                          ? 'bg-indigo-600 border-indigo-500 text-white shadow-lg shadow-indigo-500/20' 
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                      title="Open Calendar Browser Popup"
                    >
                      <CalendarDays size={14} />
                      <span>Browse</span>
                    </button>
                    
                    <button
                      onClick={() => setShowMigoPanel(true)}
                      className={`px-3 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer relative z-10 ${
                        (migoQueue.length > 0 || migoActive.length > 0) ? 'animate-pulse' : ''
                      }`}
                    >
                      <LogOut size={14} />
                      <span>May I Go Out</span>
                      {(migoQueue.length > 0 || migoActive.length > 0) && (
                        <span className="bg-rose-500 text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center font-black">
                          {migoQueue.length + migoActive.length}
                        </span>
                      )}
                    </button>
                  </div>
                  
                  {isRangeMode && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-1 pt-1"
                    >
                      <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 font-mono block">End Date:</span>
                      <input
                        type="date"
                        value={rangeEndDate}
                        onChange={(e) => setRangeEndDate(e.target.value)}
                        className="font-mono font-bold bg-slate-900 border border-slate-800 text-white text-xs px-2.5 py-1.5 rounded-lg w-full focus:border-indigo-500 outline-none"
                      />
                    </motion.div>
                  )}

                  {/* Absolute Floating Calendar Browser Popup */}
                  <AnimatePresence>
                    {showCalBrowser && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 right-0 top-full mt-2 bg-slate-950/95 backdrop-blur-md border border-slate-800 rounded-2xl shadow-2xl p-4 space-y-3 z-50"
                      >
                        <div className="flex items-center justify-between pb-1 border-b border-slate-900">
                          <span className="text-[11px] font-black text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                            <CalendarDays size={14} className="text-indigo-400" />
                            Calendar Browser
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const today = new Date();
                                const yyyy = today.getFullYear();
                                const mm = String(today.getMonth() + 1).padStart(2, '0');
                                const dd = String(today.getDate()).padStart(2, '0');
                                setSelectedDate(`${yyyy}-${mm}-${dd}`);
                                setShowCalBrowser(false);
                              }}
                              className="text-[9px] font-black uppercase bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-200 px-2 py-1 rounded-lg transition-all cursor-pointer"
                            >
                              Today
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowCalBrowser(false)}
                              className="text-[9px] font-black uppercase bg-slate-900 hover:bg-rose-950 hover:border-rose-800 border border-slate-800 text-slate-400 hover:text-rose-200 px-2 py-1 rounded-lg transition-all cursor-pointer"
                            >
                              Close
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              if (calMonth === 0) {
                                setCalMonth(11);
                                setCalYear(prev => prev - 1);
                              } else {
                                setCalMonth(prev => prev - 1);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-300 hover:bg-slate-900 rounded-lg border border-slate-900 transition-colors cursor-pointer"
                          >
                            <ArrowLeft size={14} />
                          </button>
                          <span className="text-[10px] font-black text-indigo-400 font-mono tracking-wider uppercase bg-indigo-500/10 px-2 py-1 rounded-md border border-indigo-500/20">
                            {monthNames[calMonth]} {calYear}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              if (calMonth === 11) {
                                setCalMonth(0);
                                setCalYear(prev => prev + 1);
                              } else {
                                setCalMonth(prev => prev + 1);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-300 hover:bg-slate-900 rounded-lg border border-slate-900 transition-colors cursor-pointer"
                          >
                            <ArrowRight size={14} />
                          </button>
                        </div>

                        {/* Weekday initials */}
                        <div className="grid grid-cols-7 gap-1 text-center text-[8.5px] font-black text-slate-500 tracking-wider font-mono">
                          {["SU", "MO", "TU", "WE", "TH", "FR", "SA"].map((day, idx) => (
                            <div key={`weekday-header-${idx}`}>{day}</div>
                          ))}
                        </div>

                        {/* Days list */}
                        <div className="grid grid-cols-7 gap-1 text-center">
                          {calendarDays.map((cell, idx) => {
                            const { isClassDay, suspendedReason, hasLogs, isVacantDay } = getCalDayAttributes(cell.dateStr);
                            const isSelected = cell.dateStr === selectedDate;
                            const isTodayDate = cell.dateStr === (() => {
                              const t = new Date();
                              const y = t.getFullYear();
                              const m = String(t.getMonth() + 1).padStart(2, '0');
                              const d = String(t.getDate()).padStart(2, '0');
                              return `${y}-${m}-${d}`;
                            })();

                            let btnClass = "relative h-7 text-[10px] font-bold rounded-lg flex flex-col items-center justify-center transition-all cursor-pointer ";
                            
                            if (!cell.isCurrentMonth) {
                              btnClass += "text-slate-700 hover:text-slate-500 ";
                            } else if (isSelected) {
                              btnClass += "bg-indigo-600 text-white font-black shadow-lg shadow-indigo-500/30 ";
                            } else {
                              if (isVacantDay) {
                                btnClass += "text-purple-400/80 hover:bg-slate-900 ";
                              } else if (!isClassDay) {
                                btnClass += "text-slate-500 hover:text-slate-300 hover:bg-slate-900/40 ";
                              } else {
                                btnClass += "text-slate-300 hover:text-white hover:bg-slate-900 ";
                              }
                            }

                            if (isTodayDate && !isSelected) {
                              btnClass += "border border-indigo-500/50 ";
                            }

                            let suspendedDotColor = "";
                            if (suspendedReason === 'holiday') suspendedDotColor = "bg-amber-400";
                            else if (suspendedReason === 'special_day') suspendedDotColor = "bg-indigo-400";
                            else if (suspendedReason === 'typhoon_calamity') suspendedDotColor = "bg-blue-400";
                            else if (suspendedReason === 'examination_day') suspendedDotColor = "bg-emerald-400";
                            else if (suspendedReason === 'vacant_day') suspendedDotColor = "bg-purple-400";
                            else if (suspendedReason === 'no_classes') suspendedDotColor = "bg-rose-400";

                            return (
                              <button
                                key={`${cell.dateStr}-${idx}`}
                                type="button"
                                onClick={() => {
                                  setSelectedDate(cell.dateStr);
                                }}
                                className={btnClass}
                                title={`${cell.dateStr}${suspendedReason ? ` - Suspended: ${suspendedReason.replace('_', ' ').toUpperCase()}` : ''}${hasLogs ? ' (Attendance logged)' : ''}`}
                              >
                                <span className="relative z-10">{cell.day}</span>
                                <div className="absolute bottom-0.5 flex gap-0.5 items-center justify-center w-full">
                                  {hasLogs && (
                                    <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : 'bg-emerald-400'}`} />
                                  )}
                                  {suspendedReason && (
                                    <span className={`w-1 h-1 rounded-full ${isSelected ? 'bg-white' : suspendedDotColor}`} />
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Legend */}
                        <div className="pt-2 flex flex-wrap gap-x-3 gap-y-0.5 justify-center text-[8px] text-slate-500 border-t border-slate-900 font-semibold uppercase tracking-wider font-mono">
                          <span className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Logged
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> Holiday
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-400" /> Suspended
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {isNotClassDay && !suspendedReason && !isRangeMode && (
                <div className={`flex items-center gap-2 px-3 py-1.5 border rounded-xl animate-pulse ${
                  selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) 
                    ? 'bg-purple-500/10 border-purple-500/20' 
                    : 'bg-rose-500/10 border-rose-500/20'
                }`}>
                  <Coffee size={12} className={selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) ? 'text-purple-500' : 'text-rose-500'} />
                  <span className={`text-[9px] font-black uppercase tracking-widest ${
                    selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) 
                      ? 'text-purple-400' 
                      : 'text-rose-400'
                  }`}>
                    {selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) ? 'Vacant Day' : 'Not a scheduled class day'}
                  </span>
                </div>
              )}

              {selectedClassroom?.suspendedDays?.[selectedDate] === 'examination_day' && (
                <div className="flex items-center gap-2 px-3 py-1.5 border rounded-xl animate-pulse bg-amber-500/10 border-amber-500/20">
                  <BookOpen size={12} className="text-amber-500" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-amber-400">
                    Examination Day
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-900">
                <span className="text-[9px] uppercase font-black text-slate-500">
                  {isRangeMode ? 'Apply Range:' : 'Day Status:'}
                </span>
                <div className="flex gap-1">
                  {[
                    { id: 'holiday', icon: Palmtree, color: 'text-amber-400', bg: 'bg-amber-400/10' },
                    { id: 'special_day', icon: Star, color: 'text-indigo-400', bg: 'bg-indigo-400/10' },
                    { id: 'typhoon_calamity', icon: Umbrella, color: 'text-blue-400', bg: 'bg-blue-400/10' },
                    { id: 'examination_day', icon: FileText, color: 'text-emerald-400', bg: 'bg-emerald-400/10' },
                    { id: 'vacant_day', icon: Coffee, color: 'text-purple-400', bg: 'bg-purple-400/10' },
                    { id: 'no_classes', icon: Ban, color: 'text-rose-400', bg: 'bg-rose-400/10' }
                  ].map(btn => (
                    <button
                      key={btn.id}
                      onClick={() => {
                        const reason = (suspendedReason === btn.id ? null : btn.id) as SuspendedDayReason | null;
                        if (isRangeMode) {
                          handleBatchSuspend(reason);
                        } else {
                          handleToggleSuspendedDay(reason);
                        }
                      }}
                      className={`p-1.5 rounded-lg border transition-all ${
                        !isRangeMode && suspendedReason === btn.id 
                          ? `${btn.bg} border-${btn.color.split('-')[1]}-500/50 ${btn.color}` 
                          : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                      }`}
                      title={btn.id.replace('_', ' ').toUpperCase()}
                    >
                      <btn.icon size={14} />
                    </button>
                  ))}
                  {isRangeMode && (
                    <button
                      onClick={() => handleBatchSuspend(null)}
                      className="p-1.5 rounded-lg border bg-slate-900 border-slate-800 text-slate-500 hover:text-rose-400"
                      title="REMOVE ALL SUSPENSIONS IN RANGE"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Multi-Actions */}
            <div className="bg-slate-950 border border-slate-800/80 p-4 rounded-2xl flex flex-col gap-2">
              <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 font-mono">Mass Attendance Sorters:</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  id="btn_all_present"
                  onClick={() => handleMarkAllStatus('P')}
                  disabled={!!suspendedReason || isNotClassDay}
                  className={`flex-1 ${suspendedReason || isNotClassDay ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} bg-emerald-700/20 text-emerald-400 hover:bg-emerald-700/30 border border-emerald-800/60 font-black text-[10.5px] py-1 px-2 rounded-lg transition-colors`}
                >
                  All Present
                </button>
                <button
                  type="button"
                  id="btn_all_absent"
                  onClick={() => handleMarkAllStatus('A')}
                  disabled={!!suspendedReason || isNotClassDay}
                  className={`flex-1 ${suspendedReason || isNotClassDay ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} bg-rose-700/20 text-rose-400 hover:bg-rose-700/30 border border-rose-800/60 font-black text-[10.5px] py-1 px-2 rounded-lg transition-colors`}
                >
                  All Absent
                </button>
              </div>
            </div>

            {/* Quick Sorter summary feedback */}
            <div className="bg-slate-950 border border-slate-800/80 p-4 rounded-2xl">
              <div className="flex justify-between items-baseline mb-1">
                <span className="text-[10px] uppercase font-black tracking-wider text-slate-400 font-mono">Present Rate Today:</span>
                <span className="text-sm font-black font-mono text-emerald-400">{dailyStats.rate.toFixed(0)}%</span>
              </div>
              <div className="flex gap-2 items-center text-[10px] font-sans font-bold">
                <span className="bg-emerald-950/50 text-emerald-400 px-2 py-0.5 rounded border border-emerald-900/30">P: {dailyStats.P}</span>
                <span className="bg-rose-950/50 text-rose-400 px-2 py-0.5 rounded border border-rose-900/30">A: {dailyStats.A}</span>
                <span className="bg-amber-950/50 text-amber-400 px-2 py-0.5 rounded border border-amber-900/30">T: {dailyStats.T}</span>
                <span className="bg-blue-950/50 text-blue-400 px-2 py-0.5 rounded border border-blue-900/30">E: {dailyStats.E}</span>
                {dailyStats.missing > 0 && (
                  <span className="bg-slate-800 text-slate-400 px-2 py-0.5 rounded">Unchecked: {dailyStats.missing}</span>
                )}
              </div>
            </div>
          </div>

          {/* Student Check list */}
          <div className="bg-slate-950 border border-slate-800/85 rounded-2xl overflow-hidden shadow-xs relative">
            {suspendedReason && (
              <div className="absolute inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-6 text-center">
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-slate-900 border border-slate-700 p-8 rounded-3xl shadow-2xl max-w-sm space-y-4"
                >
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
                    suspendedReason === 'examination_day' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                    suspendedReason === 'vacant_day' ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' :
                    'bg-rose-500/10 text-rose-500 border-rose-500/20'
                  }`}>
                    {suspendedReason === 'examination_day' ? (
                      <FileText size={32} className="text-emerald-500" />
                    ) : suspendedReason === 'vacant_day' ? (
                      <Coffee size={32} className="text-purple-500" />
                    ) : (
                      <Ban size={32} />
                    )}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-black text-white uppercase tracking-tight">Logging Suspended</h3>
                    <p className="text-xs text-slate-400">
                      Attendance recording is disabled for this date due to <span className="text-rose-400 font-bold uppercase tracking-widest">{suspendedReason.replace('_', ' ')}</span>.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <button 
                      onClick={() => handleToggleSuspendedDay(null)}
                      className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-black uppercase tracking-widest py-2.5 rounded-xl border border-slate-700 transition-all cursor-pointer"
                    >
                      Remove Suspension
                    </button>
                    <button 
                      onClick={() => setShowCalBrowser(true)}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-indigo-400 text-[10px] font-black uppercase tracking-widest py-2.5 rounded-xl border border-slate-800 hover:border-indigo-500/35 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CalendarDays size={14} />
                      <span>Browse Other Dates</span>
                    </button>
                  </div>
                </motion.div>
              </div>
            )}
            {!suspendedReason && isNotClassDay && (
              <div className="absolute inset-0 z-50 bg-slate-950/40 backdrop-blur-[2px] flex items-center justify-center p-6 text-center">
                <motion.div 
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-slate-900 border border-slate-700 p-8 rounded-3xl shadow-2xl max-w-sm space-y-4"
                >
                  <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
                    selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) 
                      ? 'bg-purple-500/10 text-purple-500 border-purple-500/20' 
                      : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                  }`}>
                    {selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) ? <Coffee size={32} /> : <Clock size={32} />}
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-black text-white uppercase tracking-tight">
                      {selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) ? 'Vacant Day' : 'No Class Scheduled'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {selectedClassroom?.vacantDays?.includes(new Date(selectedDate).getDay()) ? 'This date is marked as a vacant day.' : 'This date is not part of your weekly class schedule. Logging is restricted.'}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2">
                    <span className="text-[9px] text-slate-500 font-black uppercase">To enable logging:</span>
                    <button 
                      onClick={() => {
                        const date = new Date(selectedDate);
                        toggleClassDay(date.getDay());
                      }}
                      className="w-full bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest py-2.5 rounded-xl border border-indigo-400 transition-all cursor-pointer"
                    >
                      Add Day to Schedule
                    </button>
                    <div className="h-px bg-slate-800 my-1" />
                    <button 
                      onClick={() => setShowCalBrowser(true)}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-indigo-400 text-[10px] font-black uppercase tracking-widest py-2.5 rounded-xl border border-slate-800 hover:border-indigo-500/35 transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CalendarDays size={14} />
                      <span>Browse Other Dates</span>
                    </button>
                  </div>
                </motion.div>
              </div>
            )}

            {/* MIGO Wait Your Turn Board - Categorized */}
            {(migoQueue.length > 0 || migoActive.length > 0) && (
              <div className="space-y-4 mt-4">
                {/* Mode Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Bathroom Mode (Admitted) */}
                  <div className="bg-slate-950 border border-rose-500/20 rounded-2xl p-4 shadow-xl">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[10px] font-black text-rose-400 uppercase tracking-[0.2em] flex items-center gap-2">
                        <LogOut size={14} />
                        Admitted Mode (Bathroom 3m)
                      </h3>
                      <span className="text-[8px] font-black px-1.5 py-0.5 bg-rose-500/10 text-rose-400 rounded-lg border border-rose-500/20">2M/2F Policy</span>
                    </div>
                    <div className="space-y-2">
                      {/* Active in this mode */}
                      <div className="flex flex-wrap gap-2">
                        {migoActive.filter(a => a.reason === 'Bathroom').map(active => (
                          <MigoActiveItem key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))}
                      </div>
                      {/* Queue in this mode */}
                      {migoQueue.filter(q => q.reason === 'Bathroom').length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                          {migoQueue.filter(q => q.reason === 'Bathroom').map((req, idx) => (
                            <MigoQueueItem key={req.id} req={req} idx={idx} onAdmit={handleAdmitFromQueue} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Snack Mode (Canteen) */}
                  <div className="bg-slate-950 border border-amber-500/20 rounded-2xl p-4 shadow-xl">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[10px] font-black text-amber-400 uppercase tracking-[0.2em] flex items-center gap-2">
                        <Gamepad2 size={14} />
                        Canteen Mode (Snack 15m)
                      </h3>
                      <span className="text-[8px] font-black px-1.5 py-0.5 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">Max 5 Policy</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {migoActive.filter(a => a.reason === 'Snack').map(active => (
                          <MigoActiveItem key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))}
                      </div>
                      {migoQueue.filter(q => q.reason === 'Snack').length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                          {migoQueue.filter(q => q.reason === 'Snack').map((req, idx) => (
                            <MigoQueueItem key={req.id} req={req} idx={idx} onAdmit={handleAdmitFromQueue} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Teacher Call (Permitted) */}
                  <div className="bg-slate-950 border border-indigo-500/20 rounded-2xl p-4 shadow-xl">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.2em] flex items-center gap-2">
                        <User size={14} />
                        Permitted Mode (Teacher Call)
                      </h3>
                      <span className="text-[8px] font-black px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20">Teacher Call</span>
                    </div>
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {migoActive.filter(a => a.reason === 'Teacher Call').map(active => (
                          <MigoActiveItem key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))}
                      </div>
                      {migoQueue.filter(q => q.reason === 'Teacher Call').length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/5">
                          {migoQueue.filter(q => q.reason === 'Teacher Call').map((req, idx) => (
                            <MigoQueueItem key={req.id} req={req} idx={idx} onAdmit={handleAdmitFromQueue} />
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Filter bar and action buttons */}
            <div className="p-4 bg-slate-900/60 border-b border-slate-800/85 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1 max-w-xl">
                  <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                    <input
                      type="checkbox"
                      id="attShowEnrolledToggle"
                      checked={attShowEnrolledOnly}
                      onChange={(e) => setAttShowEnrolledOnly(e.target.checked)}
                      className="accent-indigo-600 rounded cursor-pointer w-3.5 h-3.5"
                    />
                    <label htmlFor="attShowEnrolledToggle" className="text-[11px] font-bold text-slate-300 cursor-pointer select-none">
                      Enrolled Only ({selectedClassroom?.students.filter(s => s.isEnrolled !== false).length || 0})
                    </label>
                  </div>
                  <div className="relative flex-1 min-w-[200px]">
                    <span className="absolute left-3 top-2.5 text-slate-500">
                      <Search size={14} />
                    </span>
                    <input
                      type="text"
                      placeholder="Search student names in active roster..."
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl py-1.5 pl-9 pr-4 text-xs text-white placeholder-slate-500 focus:outline-indigo-500/50 outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    id="btn_toggle_sort_daily"
                    onClick={() => {
                      setStudentSortOrder(prev => {
                        if (prev === 'default') return 'asc';
                        if (prev === 'asc') return 'desc';
                        if (prev === 'desc') return 'gender-asc';
                        if (prev === 'gender-asc') return 'gender-desc';
                        return 'default';
                      });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 border transition-all cursor-pointer select-none whitespace-nowrap ${
                      studentSortOrder !== 'default'
                        ? 'bg-indigo-650 hover:bg-indigo-600 border-indigo-500 text-white font-black'
                        : 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                    title="Toggle alphabetical student name and sex/gender sorting"
                  >
                    <ArrowUpDown size={13} />
                    <span>
                      {studentSortOrder === 'default' && 'Sort'}
                      {studentSortOrder === 'asc' && 'Sorted A-Z'}
                      {studentSortOrder === 'desc' && 'Sorted Z-A'}
                      {studentSortOrder === 'gender-asc' && 'Sorted: Male first'}
                      {studentSortOrder === 'gender-desc' && 'Sorted: Female first'}
                    </span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    id="btn_checklist_all_present"
                    onClick={() => handleMarkAllStatus('P')}
                    disabled={!!suspendedReason || isNotClassDay}
                    className={`${suspendedReason || isNotClassDay ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} bg-emerald-650/20 text-emerald-400 hover:bg-emerald-600/30 border border-emerald-500/30 px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-sm shadow-emerald-950/20`}
                  >
                    <Check size={14} className="stroke-[3px]" />
                    <span>All Present</span>
                  </button>
                  <button
                    type="button"
                    id="btn_save_today_attendance"
                    onClick={handleSaveTodayAttendance}
                    disabled={isSavingDaily || !!suspendedReason || isNotClassDay}
                    className={`${(isSavingDaily || suspendedReason || isNotClassDay) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'} bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400 border-b-2 px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-sm shadow-indigo-950/20`}
                  >
                    {isSavingDaily ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    <span>{isSavingDaily ? 'Saving...' : 'Save Today Attendance'}</span>
                  </button>
                  <button
                    type="button"
                    id="btn_download_daily_logs"
                    onClick={handleExportDailyLogs}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 border-b-2 px-3.5 py-1.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-sm shadow-emerald-950/20 cursor-pointer"
                    title="Download daily attendance logs report"
                  >
                    <Download size={14} />
                    <span>Download Daily Logs</span>
                  </button>
                </div>
                <div className="text-[11px] font-bold text-slate-400">
                  Displaying {filteredStudents.length} of {activeRoster.length} students
                </div>
              </div>
            </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto custom-scrollbar bg-white rounded-lg border border-slate-300 shadow-sm">
                <table className="w-full border-collapse text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-200 border-b border-slate-300">
                    <tr>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-r border-slate-300">No.</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-r border-slate-300">Learner Name</th>
                      <th className="px-4 py-2.5 text-center text-[10px] font-bold text-slate-600 uppercase tracking-widest border-r border-slate-300">Sex</th>
                      <th className="px-4 py-2.5 text-center text-[10px] font-bold text-slate-600 uppercase tracking-widest border-r border-slate-300">Attendance Status</th>
                      <th className="px-4 py-2.5 text-center text-[10px] font-bold text-slate-600 uppercase tracking-widest">MIGO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="px-6 py-12 text-center">
                          <p className="text-sm font-bold text-slate-600 uppercase tracking-widest">No matching records</p>
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((student, idx) => {
                        const stateStatus = student.attendanceDaily?.[selectedDate];
                        return (
                          <tr 
                            key={student.id} 
                            className={`hover:bg-slate-50 transition-colors group ${idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/30'}`}
                          >
                            <td className="px-4 py-2 border-r border-slate-200 text-center font-mono text-[10px] text-slate-400">{idx + 1}</td>
                            <td className="px-4 py-2 border-r border-slate-200">
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-800 uppercase tracking-tight">{student.name}</span>
                                <span className="text-[9px] text-slate-400 font-mono">ID: {student.id}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2 text-center border-r border-slate-200">
                              <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${ 
                                (student.gender || '').trim().toLowerCase().startsWith('m') 
                                  ? 'bg-sky-50 text-sky-600 border border-sky-100' 
                                  : (student.gender || '').trim().toLowerCase().startsWith('f')
                                    ? 'bg-rose-50 text-rose-600 border border-rose-100'
                                    : 'bg-slate-50 text-slate-400 border border-slate-200'
                              }`}>
                                {(() => {
                                  const g = (student.gender || '').trim().toLowerCase();
                                  if (g.startsWith('m')) return 'M';
                                  if (g.startsWith('f')) return 'F';
                                  return '?';
                                })()}
                              </span>
                            </td>
                            <td className="px-4 py-2">
                              <div className="flex items-center justify-center gap-2">
                                {[
                                  { id: 'P', label: 'P', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', title: 'Present' },
                                  { id: 'A', label: 'A', color: 'bg-rose-100 text-rose-700 border-rose-200', title: 'Absent' },
                                  { id: 'T', label: 'T', color: 'bg-amber-100 text-amber-700 border-amber-200', title: 'Tardy/Late' },
                                  { id: 'E', label: 'E', color: 'bg-sky-100 text-sky-700 border-sky-200', title: 'Excused' },
                                  { id: 'L', label: 'L', color: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200', title: 'Left School/Went Home' }
                                ].map((s) => (
                                  <button
                                    key={s.id}
                                    onClick={() => handleUpdateStudentDateStatus(student.id, s.id as any)}
                                    className={`px-3 py-1 rounded border text-[10px] font-black uppercase transition-all cursor-pointer ${
                                      stateStatus === s.id 
                                        ? `${s.color} shadow-sm ring-1 ring-offset-1 ring-slate-200` 
                                        : 'bg-white text-slate-400 border-slate-200 hover:bg-slate-50'
                                    }`}
                                    title={s.title}
                                  >
                                    {s.id}
                                  </button>
                                ))}
                                {stateStatus && (
                                  <button
                                    onClick={() => {
                                      const updated = classrooms.map(c => {
                                        if (c.id === selectedClassroom?.id) {
                                          const updatedStudents = c.students.map(s => {
                                            if (s.id === student.id) {
                                              const dummy = { ...s.attendanceDaily };
                                              delete dummy[selectedDate];
                                              return { ...s, attendanceDaily: dummy };
                                            }
                                            return s;
                                          });
                                          return { ...c, students: updatedStudents };
                                        }
                                        return c;
                                      });
                                      onUpdateClassrooms(updated);
                                    }}
                                    className="p-1 text-slate-300 hover:text-rose-500 transition-colors"
                                  >
                                    <X size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-2 border-l border-slate-100 text-center">
                               <div className="flex items-center justify-center gap-1 group/migo">
                                 <button
                                   onClick={() => handleRequestMIGO(student, 'Bathroom')}
                                   className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-300 hover:text-rose-500 transition-all flex items-center gap-1"
                                   title="Bathroom Break (3 min)"
                                 >
                                   <LogOut size={14} />
                                   <span className="text-[8px] font-black uppercase">BT</span>
                                 </button>
                                 <button
                                   onClick={() => handleRequestMIGO(student, 'Snack')}
                                   className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-300 hover:text-amber-500 transition-all flex items-center gap-1"
                                   title="Snack Break (15 min)"
                                 >
                                   <Gamepad2 size={14} />
                                   <span className="text-[8px] font-black uppercase">SN</span>
                                 </button>
                                 <button
                                   onClick={() => handleRequestMIGO(student, 'Teacher Call')}
                                   className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-300 hover:text-indigo-500 transition-all flex items-center gap-1"
                                   title="Teacher Call (Open)"
                                 >
                                   <User size={14} />
                                   <span className="text-[8px] font-black uppercase">TC</span>
                                 </button>
                               </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

      {/* THREE TERM Monthly Summary Cards */}
      {viewMode === 'terms' && (
        <div className="space-y-6">
          <div className="bg-slate-950 border border-slate-800/80 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <Info size={14} className="text-amber-400" />
              <span>
                Use input fields to record numerical task scores, or click <strong className="text-emerald-400">"Sync from Daily Logs"</strong> to calculate totals automatically.
              </span>
            </div>
            <div className="text-[10px] text-slate-400 self-end md:self-auto uppercase tracking-wider font-mono font-bold font-sans">
              SY BEGIN: {syBeginning} • SY CLOSE: {syClosing}
            </div>
          </div>

          {/* Display Rows Limits Selector */}
          <div className="flex items-center justify-between p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs">
            <div className="text-slate-400 font-bold flex items-center gap-1.5 uppercase tracking-wide text-[10px]">
              <ArrowUpDown size={12} className="text-slate-400" />
              <span>Gradesheet View Options:</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 shrink-0">
              <span className="text-[10px] text-slate-400 font-medium font-sans">Display Rows:</span>
              <select
                className="bg-transparent border-none outline-none font-bold text-slate-300 cursor-pointer pr-1 text-[11px] focus:ring-0"
                value={maxRosterDisplayRows}
                onChange={(e) => setMaxRosterDisplayRows(e.target.value as 'all' | '5')}
              >
                <option value="5">Compact (5 Students)</option>
                <option value="all">Show All Rows</option>
              </select>
            </div>
          </div>

          {/* LEDGER GRID */}
          <div 
            style={{ maxHeight: maxRosterDisplayRows === '5' ? '300px' : '600px' }}
            className="overflow-auto border border-slate-800 rounded-2xl custom-gradebook-scrollbar relative"
          >
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                {/* Core Header row */}
                <tr className="bg-slate-900 border-b border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-400">
                  <th 
                    rowSpan={2} 
                    style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                    className="py-4 px-4 text-left border-r border-slate-800 sticky left-0 top-0 z-40 bg-slate-900 shadow-[2px_2px_5px_rgba(0,0,0,0.5)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span>Student name</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStudentSortOrder(prev => {
                            if (prev === 'default') return 'asc';
                            if (prev === 'asc') return 'desc';
                            if (prev === 'desc') return 'gender-asc';
                            if (prev === 'gender-asc') return 'gender-desc';
                            return 'default';
                          });
                        }}
                        className={`p-1 rounded transition-colors cursor-pointer select-none ${
                          studentSortOrder !== 'default' 
                            ? 'bg-indigo-600 text-white font-extrabold' 
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                        }`}
                        title={`Sort by Student Name: current (${
                          studentSortOrder === 'default' ? 'Default' : 
                          studentSortOrder === 'asc' ? 'A-Z' : 
                          studentSortOrder === 'desc' ? 'Z-A' :
                          studentSortOrder === 'gender-asc' ? 'Male first then Female' :
                          'Female first then Male'
                        })`}
                      >
                        <ArrowUpDown size={12} className="shrink-0" />
                      </button>
                    </div>
                  </th>
                  
                  {/* Term 1 */}
                  <th colSpan={term1Months.length} className="text-center py-2 border-r border-slate-800 bg-emerald-500/10 text-emerald-400 sticky top-0 z-30">
                    TERM 1 Calendar Summary Days
                  </th>

                  {/* Term 2 */}
                  <th colSpan={term2Months.length} className="text-center py-2 border-r border-slate-800 bg-amber-500/10 text-amber-400 sticky top-0 z-30">
                    TERM 2 Calendar Summary Days
                  </th>

                  {/* Term 3 */}
                  <th colSpan={term3Months.length} className="text-center py-2 border-r border-slate-800 bg-indigo-500/10 text-indigo-400 sticky top-0 z-30">
                    TERM 3 Calendar Summary Days
                  </th>

                  {/* Grand total summing block */}
                  <th colSpan={5} className="text-center py-2 bg-slate-950 text-white sticky top-0 right-0 z-40 border-l border-slate-800 w-[320px] min-w-[320px] max-w-[320px] shadow-[-2px_0px_5px_rgba(0,0,0,0.5)]">
                    ANNUAL SUMMING METRICS
                  </th>
                </tr>

                {/* Sub Month headers */}
                <tr className="bg-slate-900 border-b border-slate-800 text-[9px] font-bold text-slate-400">
                  {/* T1 Months */}
                  {term1Months.map((m, idx) => (
                    <th key={`t1-head-${m}-${idx}`} className="p-2 border-r border-slate-800 text-center min-w-[150px] bg-emerald-500/5 sticky top-[33px] z-30">
                      <div className="text-slate-100 text-[10px] font-black uppercase tracking-widest">{m}</div>
                      <div className="grid grid-cols-4 gap-1 mt-1 font-mono text-[7px] text-emerald-500/60 text-center uppercase">
                        <span title="School Days">Days</span>
                        <span title="Days Present">Pre</span>
                        <span title="Days Absent">Abs</span>
                        <span title="Days Tardy">Tar</span>
                      </div>
                    </th>
                  ))}

                  {/* T2 Months */}
                  {term2Months.map((m, idx) => (
                    <th key={`t2-head-${m}-${idx}`} className="p-2 border-r border-slate-800 text-center min-w-[150px] bg-amber-500/5 sticky top-[33px] z-30">
                      <div className="text-slate-100 text-[10px] font-black uppercase tracking-widest">{m}</div>
                      <div className="grid grid-cols-4 gap-1 mt-1 font-mono text-[7px] text-amber-500/60 text-center uppercase">
                        <span title="School Days">Days</span>
                        <span title="Days Present">Pre</span>
                        <span title="Days Absent">Abs</span>
                        <span title="Days Tardy">Tar</span>
                      </div>
                    </th>
                  ))}

                  {/* T3 Months */}
                  {term3Months.map((m, idx) => (
                    <th key={`t3-head-${m}-${idx}`} className="p-2 border-r border-slate-800 text-center min-w-[150px] bg-indigo-500/5 sticky top-[33px] z-30">
                      <div className="text-slate-100 text-[10px] font-black uppercase tracking-widest">{m}</div>
                      <div className="grid grid-cols-4 gap-1 mt-1 font-mono text-[7px] text-indigo-500/60 text-center uppercase">
                        <span title="School Days">Days</span>
                        <span title="Days Present">Pre</span>
                        <span title="Days Absent">Abs</span>
                        <span title="Days Tardy">Tar</span>
                      </div>
                    </th>
                  ))}

                  {/* Annual Sums Headers */}
                  <th className="py-2 px-2 text-center border-r border-slate-800 w-[60px] min-w-[60px] max-w-[60px] bg-slate-900 font-black text-[9px] sticky top-[33px] right-[260px] z-30 shadow-[-2px_0px_5px_rgba(0,0,0,0.2)] border-l uppercase">Days</th>
                  <th className="py-2 px-2 text-center border-r border-slate-800 w-[60px] min-w-[60px] max-w-[60px] bg-emerald-500/10 font-black text-[9px] text-emerald-400 sticky top-[33px] right-[200px] z-30 uppercase">Pre</th>
                  <th className="py-2 px-2 text-center border-r border-slate-800 w-[60px] min-w-[60px] max-w-[60px] bg-rose-500/10 font-black text-[9px] text-rose-400 sticky top-[33px] right-[140px] z-30 uppercase">Abs</th>
                  <th className="py-2 px-2 text-center border-r border-slate-800 w-[60px] min-w-[60px] max-w-[60px] bg-amber-500/10 font-black text-[9px] text-amber-400 sticky top-[33px] right-[80px] z-30 uppercase">Tar</th>
                  <th className="py-2 px-3 text-center w-[80px] min-w-[80px] max-w-[80px] bg-indigo-500/10 font-black text-[9px] text-indigo-300 sticky top-[33px] right-0 z-30 border-l border-slate-800 shadow-[2px_0px_5px_rgba(0,0,0,0.3)] uppercase">Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-[11px] font-medium text-slate-300">
                {activeRoster.length === 0 ? (
                  <tr>
                    <td colSpan={term1Months.length + term2Months.length + term3Months.length + 6} className="py-12 text-center text-slate-500 font-bold">
                      Roster has no loaded students. Create classrooms or bulk import first.
                    </td>
                  </tr>
                ) : (
                  activeRoster.map((student, idx) => {
                    const months = [...term1Months, ...term2Months, ...term3Months];
                    
                    let totSch = 0;
                    let totPre = 0;
                    let totAbs = 0;
                    let totTar = 0;

                    months.forEach(m => {
                      const rec = student.attendanceSummary?.[m] || { present: 0, absent: 0, tardy: 0, totalDays: 0 };
                      totSch += rec.totalDays;
                      totPre += rec.present;
                      totAbs += rec.absent;
                      totTar += rec.tardy;
                    });

                    const annualRate = totSch > 0 ? (totPre / totSch) * 100 : 100;

                    return (
                      <tr key={student.id} className="hover:bg-slate-900/25">
                        <td 
                          style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                          className="py-2 px-4 border-r border-slate-800 font-bold block-ellipsis sticky left-0 z-20 bg-slate-950/90 text-slate-100 shadow-[2px_0px_5px_rgba(0,0,0,0.5)]"
                        >
                          <div className="flex items-center justify-between gap-1.5 w-full">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-[9px] text-slate-500 w-3">{idx + 1}</span>
                              <span className="truncate">{student.name}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleStudentGender(student.id)}
                              title="Click to toggle student gender/sex"
                              className={`text-[8.5px] font-black px-1 py-0.2 rounded shrink-0 leading-none cursor-pointer hover:scale-105 transition-transform ${
                                (student.gender || '').trim().toLowerCase().startsWith('f')
                                  ? 'bg-pink-500/20 text-pink-300 border border-pink-500/10 hover:bg-pink-500/30' 
                                  : (student.gender || '').trim().toLowerCase().startsWith('m')
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/10 hover:bg-sky-500/30'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/25 hover:bg-amber-500/40 animate-pulse'
                              }`}
                            >
                              {(() => {
                                const g = (student.gender || '').trim().toLowerCase();
                                if (g.startsWith('f')) return 'F';
                                if (g.startsWith('m')) return 'M';
                                return '?';
                              })()}
                            </button>
                          </div>
                        </td>

                        {/* Months Loop */}
                        {months.map((m, mIdx) => {
                          const record = student.attendanceSummary?.[m] || { present: 0, absent: 0, tardy: 0, totalDays: 0 };
                          return (
                            <td key={`${m}-${mIdx}`} className="p-1.5 border-r border-slate-800 text-center font-mono bg-slate-950/20">
                              <div className="grid grid-cols-4 gap-1 font-bold">
                                {/* School Days (SCH) */}
                                <input
                                  type="number"
                                  min="0"
                                  value={record.totalDays}
                                  onChange={(e) => handleUpdateSummaryMetric(student.id, m, 'totalDays', parseInt(e.target.value) || 0)}
                                  className="w-full text-center py-0.5 rounded border border-slate-800 bg-slate-900 text-slate-100 text-[10px] outline-none hover:border-slate-700"
                                />
                                
                                {/* Present (PRE) */}
                                <input
                                  type="number"
                                  min="0"
                                  max={record.totalDays}
                                  value={record.present}
                                  onChange={(e) => handleUpdateSummaryMetric(student.id, m, 'present', parseInt(e.target.value) || 0)}
                                  className="w-full text-center py-0.5 rounded border border-slate-800 bg-slate-900 text-emerald-400 text-[10px] outline-none hover:border-slate-700"
                                />

                                {/* Absent (ABS) */}
                                <input
                                  type="number"
                                  min="0"
                                  max={record.totalDays}
                                  value={record.absent}
                                  onChange={(e) => handleUpdateSummaryMetric(student.id, m, 'absent', parseInt(e.target.value) || 0)}
                                  className="w-full text-center py-0.5 rounded border border-slate-800 bg-slate-900 text-rose-400 text-[10px] outline-none hover:border-slate-700"
                                />

                                {/* Tardy (TAR) */}
                                <input
                                  type="number"
                                  min="0"
                                  value={record.tardy}
                                  onChange={(e) => handleUpdateSummaryMetric(student.id, m, 'tardy', parseInt(e.target.value) || 0)}
                                  className="w-full text-center py-0.5 rounded border border-slate-800 bg-slate-900 text-amber-400 text-[10px] outline-none hover:border-slate-700"
                                />
                              </div>
                            </td>
                          );
                        })}

                        {/* Annual summing values */}
                        <td className="py-2 px-2 text-center border-r border-slate-800 bg-slate-900 font-extrabold font-mono sticky right-[260px] z-20 w-[60px] min-w-[60px] max-w-[60px] shadow-[-2px_0px_5px_rgba(0,0,0,0.3)] border-l text-slate-400">
                          {totSch}
                        </td>
                        <td className="py-2 px-2 text-center border-r border-slate-800 bg-emerald-500/5 font-extrabold font-mono text-emerald-400 sticky right-[200px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                          {totPre}
                        </td>
                        <td className="py-2 px-2 text-center border-r border-slate-800 bg-rose-500/5 font-extrabold font-mono text-rose-400 sticky right-[140px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                          {totAbs}
                        </td>
                        <td className="py-2 px-2 text-center border-r border-slate-800 bg-amber-500/5 font-extrabold font-mono text-amber-400 sticky right-[80px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                          {totTar}
                        </td>
                        <td className="py-2 px-3 text-center bg-indigo-500/5 border-l border-slate-800 font-black font-mono text-indigo-300 sticky right-0 z-20 w-[80px] min-w-[80px] max-w-[80px] shadow-[2px_0px_5px_rgba(0,0,0,0.3)]">
                          <span className={`px-1 py-0.5 rounded text-[10px] font-black block text-center ${
                            annualRate >= 95 
                              ? 'bg-emerald-950/90 border border-emerald-900/50 text-emerald-400' 
                              : annualRate >= 90
                                ? 'bg-amber-950/90 border border-amber-900/50 text-amber-400'
                                : 'bg-rose-950/90 border border-rose-900/50 text-rose-400'
                          }`}>
                            {annualRate.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>

              {activeRoster.length > 0 && (
                <tfoot className="bg-slate-900 border-t-2 border-slate-700 text-[10px] font-black text-white">
                  <tr>
                    <td 
                      style={{ width: `${nameColumnWidth}px`, minWidth: `${nameColumnWidth}px`, maxWidth: `${nameColumnWidth}px` }}
                      className="py-3 px-4 border-r border-slate-800 sticky left-0 z-20 bg-slate-900 text-slate-300 font-extrabold shadow-[2px_0px_5px_rgba(0,0,0,0.5)]"
                    >
                      Monthly Summation
                    </td>

                    {/* Months Loop */}
                    {[...term1Months, ...term2Months, ...term3Months].map((m, mIdx) => {
                      const monthTot = monthlyTotals.months[m] || { sch: 0, pre: 0, abs: 0, tar: 0 };
                      return (
                        <td key={`foot-${m}-${mIdx}`} className="p-2 border-r border-slate-800 text-center font-mono bg-slate-900/90 text-slate-200">
                          <div className="grid grid-cols-4 gap-1 font-extrabold text-[10px] text-center">
                            <span title="Monthly Total School Days" className="text-slate-400 font-bold">{monthTot.sch}</span>
                            <span title="Monthly Total Present" className="text-emerald-400">{monthTot.pre}</span>
                            <span title="Monthly Total Absent" className="text-rose-400">{monthTot.abs}</span>
                            <span title="Monthly Total Tardy" className="text-amber-400">{monthTot.tar}</span>
                          </div>
                        </td>
                      );
                    })}

                    {/* Annual Sum totals */}
                    <td className="py-3 px-2 text-center border-r border-slate-800 bg-slate-900 font-extrabold font-mono sticky right-[260px] z-20 w-[60px] min-w-[60px] max-w-[60px] shadow-[-2px_0px_5px_rgba(0,0,0,0.3)] border-l">
                      {monthlyTotals.annualSch}
                    </td>
                    <td className="py-3 px-2 text-center border-r border-slate-800 bg-emerald-500/10 font-extrabold font-mono text-emerald-400 sticky right-[200px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                      {monthlyTotals.annualPre}
                    </td>
                    <td className="py-3 px-2 text-center border-r border-slate-800 bg-rose-500/10 font-extrabold font-mono text-rose-400 sticky right-[140px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                      {monthlyTotals.annualAbs}
                    </td>
                    <td className="py-3 px-2 text-center border-r border-slate-800 bg-amber-500/10 font-extrabold font-mono text-amber-400 sticky right-[80px] z-20 w-[60px] min-w-[60px] max-w-[60px]">
                      {monthlyTotals.annualTar}
                    </td>
                    <td className="py-3 px-3 text-center bg-indigo-500/10 border-slate-800 font-extrabold font-mono text-indigo-300 sticky right-0 z-20 w-[80px] min-w-[80px] max-w-[80px] border-l shadow-[2px_0px_5px_rgba(0,0,0,0.3)]">
                      <span className={`px-1 py-0.5 rounded text-[10px] font-black block text-center ${
                        monthlyTotals.annualRate >= 95 
                          ? 'bg-emerald-950/90 border border-emerald-900/50 text-emerald-400' 
                          : monthlyTotals.annualRate >= 90
                            ? 'bg-amber-950/90 border border-amber-900/50 text-amber-400'
                            : 'bg-rose-950/90 border border-rose-900/50 text-rose-400'
                      }`}>
                        {monthlyTotals.annualRate.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {/* VIEW: ANALYTICS & WARNING PANEL */}
      {viewMode === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            {/* Metric 1 */}
            <div className="bg-slate-950 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
              <span className="text-[10px] uppercase font-black tracking-widest text-slate-400 font-mono">Overall Average Attendance</span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-emerald-400 font-mono">{termsOverallStats.overall.rate.toFixed(1)}%</span>
                <span className="text-xs text-slate-500 font-bold">satisfaction</span>
              </div>
              <p className="text-[10px] text-slate-500 block leading-normal mt-2.5">
                Computed across all three terms with school calendar events and holidays taken into account.
              </p>
            </div>

            {/* Metric 2 */}
            <div className="bg-slate-950 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
              <span className="text-[10px] uppercase font-black tracking-widest text-emerald-400 font-mono">Term 1 Performance</span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-100 font-mono">{termsOverallStats.term1.rate.toFixed(1)}%</span>
                <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-900/30 px-1.5 py-0.5 rounded font-bold font-mono">T1</span>
              </div>
              <p className="text-[10px] text-slate-500 block leading-normal mt-2.5">
                Total present: <strong>{termsOverallStats.term1.present}</strong> out of {termsOverallStats.term1.total} enrollment hours.
              </p>
            </div>

            {/* Metric 3 */}
            <div className="bg-slate-950 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
              <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 font-mono">Term 2 Performance</span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-100 font-mono">{termsOverallStats.term2.rate.toFixed(1)}%</span>
                <span className="text-[10px] bg-amber-950 text-amber-400 border border-amber-900/30 px-1.5 py-0.5 rounded font-bold font-mono">T2</span>
              </div>
              <p className="text-[10px] text-slate-500 block leading-normal mt-2.5">
                Total present: <strong>{termsOverallStats.term2.present}</strong> out of {termsOverallStats.term2.total} enrollment hours.
              </p>
            </div>

            {/* Metric 4 */}
            <div className="bg-slate-950 border border-slate-800 p-5 rounded-2xl flex flex-col justify-between">
              <span className="text-[10px] uppercase font-black tracking-widest text-indigo-400 font-mono">Term 3 Performance</span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-slate-100 font-mono">{termsOverallStats.term3.rate.toFixed(1)}%</span>
                <span className="text-[10px] bg-indigo-950 text-indigo-400 border border-indigo-900/30 px-1.5 py-0.5 rounded font-bold font-mono">T3</span>
              </div>
              <p className="text-[10px] text-slate-500 block leading-normal mt-2.5">
                Total present: <strong>{termsOverallStats.term3.present}</strong> out of {termsOverallStats.term3.total} enrollment hours.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Warning alerts lists */}
            <div className="lg:col-span-2 bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-rose-400 font-black text-sm">
                <AlertCircle size={18} />
                <span>Critical Absenteeism Alerts (&lt;90% present rate or &ge;5 absences)</span>
              </div>

              <div className="divide-y divide-slate-900 border border-slate-900 rounded-xl overflow-hidden text-xs">
                {atRiskStudents.length === 0 ? (
                  <div className="p-8 text-center text-emerald-400/80 font-bold">
                    No students currently flag critical attendance conditions.
                  </div>
                ) : (
                  atRiskStudents.map((stud) => {
                    return (
                      <div key={stud.studentId} className="p-3 bg-slate-900/10 flex hover:bg-slate-900/20 justify-between items-center transition-colors">
                        <div>
                          <h4 className="font-black text-slate-200">{stud.name}</h4>
                          <span className="text-[10px] text-slate-500 font-mono">ID: {stud.studentId}</span>
                          {stud.absentDates.length > 0 && (
                            <div className="text-[9px] text-rose-500/70 font-mono mt-1 break-all">
                              Absences: {stud.absentDates.join(', ')}
                            </div>
                          )}
                        </div>
                        <div className="text-right flex items-center gap-3 font-mono">
                          <div className="text-[10px]">
                            <span className="text-slate-400">Total:</span>{' '}
                            <strong className="text-rose-400 font-black text-xs">{stud.grandAbsent}</strong>
                          </div>
                          <div className={`px-2 py-0.5 rounded font-black ${
                            stud.rate < 85 ? 'bg-red-950 text-red-400' : 'bg-rose-950 text-rose-450 text-rose-400'
                          }`}>
                            {stud.rate.toFixed(1)}% Rec
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* General context */}
            <div className="lg:col-span-1 bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="space-y-2">
                  <h4 className="font-black text-slate-200 text-xs uppercase tracking-wider font-mono">
                    DepEd / MATATAG Policy Guideline
                  </h4>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    Under standard public school guidelines, a student who incurs absences exceeding 20% of the prescribed number of school days in a given school year is subject to administrative drop/failure, unless excused with valid medical or disaster credentials.
                  </p>
                </div>
                
                <div className="space-y-2 pt-2 border-t border-slate-900">
                  <h4 className="font-black text-indigo-400 text-[10px] uppercase tracking-wider font-mono">
                    Order No. 009, s. 2026 Guidelines
                  </h4>
                  <div className="space-y-2">
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      <strong className="text-slate-300">Continuous Formative Pacing:</strong> SA1 and SA2 serve as primary written works and performance task checkpoints to monitor progress before major exams.
                    </p>
                    <div className="p-2.5 bg-indigo-950/30 border border-indigo-900/30 rounded-xl text-[10px] text-indigo-300 leading-normal">
                      <strong className="text-indigo-200">The ARAL Program Window:</strong> Weeks immediately following SA2 are heavily used for target interventions and remediation via the Academic Recovery and Accessible Learning (ARAL) initiative.
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-indigo-950/20 border border-indigo-900/20 rounded-xl text-[10px] text-slate-400 leading-normal">
                  Our **Three-Term tracking chassis** aligns directly with the term rating period cards formatted inside the official School Form SF9 report template.
                </div>
              </div>
              <div className="text-[10.5px] font-sans font-bold text-slate-500">
                Current School Year: <strong className="text-slate-300 font-black">{selectedClassroom.schoolYear || 'N/A'}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewMode === 'seating' && selectedClassroom && (
        <SeatPlanMaker 
          classroom={selectedClassroom} 
          onUpdateLayout={handleUpdateSeatingLayout}
          selectedDate={selectedDate}
          attendanceData={(() => {
            const data: Record<string, 'present' | 'absent' | 'tardy' | 'excused'> = {};
            selectedClassroom.students.forEach(s => {
              const status = s.attendanceDaily?.[selectedDate];
              if (status === 'P') data[s.id] = 'present';
              else if (status === 'A') data[s.id] = 'absent';
              else if (status === 'T') data[s.id] = 'tardy';
              else if (status === 'E') data[s.id] = 'excused';
              else if (status === 'L') data[s.id] = 'present'; // Left school is fundamentally present
            });
            return data;
          })()}
          onMarkAttendance={handleUpdateStudentDateStatus as any}
          suspendedReason={suspendedReason || (isNotClassDay ? 'no_classes' : undefined) as any}
        />
      )}

      {viewMode === 'qr' && selectedClassroom && (
        <div className="flex-1 flex flex-col min-h-0 bg-slate-950 p-6 rounded-3xl border border-slate-900/40">
          {/* Sub Navigation Bar */}
          <div className="flex items-center justify-between border-b border-slate-900 pb-4 mb-6">
            <div className="flex items-center gap-6">
              <button
                onClick={() => setActiveQrSubMode('scanner')}
                className={`text-xs font-black uppercase tracking-widest pb-3 relative transition-all cursor-pointer ${
                  activeQrSubMode === 'scanner' 
                    ? 'text-indigo-400 border-b-2 border-indigo-500' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Live QR Scan Terminal
              </button>
              <button
                onClick={() => setActiveQrSubMode('badges')}
                className={`text-xs font-black uppercase tracking-widest pb-3 relative transition-all cursor-pointer ${
                  activeQrSubMode === 'badges' 
                    ? 'text-indigo-400 border-b-2 border-indigo-500' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                QR ID Cards ({selectedClassroom.students.length})
              </button>
              <button
                onClick={() => setActiveQrSubMode('sms')}
                className={`text-xs font-black uppercase tracking-widest pb-3 relative transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeQrSubMode === 'sms' 
                    ? 'text-indigo-400 border-b-2 border-indigo-500' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${(smsEnabled || fbEnabled) ? 'bg-emerald-500 shadow-md shadow-emerald-500/50 animate-pulse' : 'bg-slate-600'}`}></span>
                Parent Alerts (SMS & Messenger)
              </button>
            </div>

            <div className="text-right">
              <span className="text-[10px] bg-slate-900 border border-slate-800 text-slate-400 px-3 py-1 rounded-full font-bold">
                Date: {selectedDate}
              </span>
            </div>
          </div>

          {activeQrSubMode === 'scanner' && (
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
              {/* Left Column: Live camera or hardware terminal */}
              <div className="lg:col-span-7 flex flex-col bg-slate-900/40 border border-slate-900 rounded-3xl p-6 relative">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-slate-900/40">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
                      {scannerInputMode === 'camera' ? <Camera size={18} /> : <QrCode size={18} />}
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white uppercase tracking-wider">Attendance Scanner Terminal</h3>
                      <p className="text-[10px] text-slate-500 font-bold">Choose your scanning method below</p>
                    </div>
                  </div>
                  
                  {/* Method Toggle */}
                  <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-900">
                    <button
                      type="button"
                      onClick={() => setScannerInputMode('camera')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                        scannerInputMode === 'camera'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <Camera size={12} />
                      Camera
                    </button>
                    <button
                      type="button"
                      onClick={() => setScannerInputMode('hardware')}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                        scannerInputMode === 'hardware'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      <QrCode size={12} />
                      Eyoyo Hardware Scanner
                    </button>
                  </div>
                </div>

                {/* Conditional scanning screen */}
                {scannerInputMode === 'camera' ? (
                  /* Webcam Window */
                  <div className="flex-1 min-h-[300px] rounded-2xl bg-slate-950 border border-slate-900 overflow-hidden relative flex items-center justify-center">
                    <video
                      ref={videoRef}
                      className="w-full h-full object-cover scale-x-[-1]"
                    />
                    {/* Scanning Scanner Frame Overlay */}
                    <div className="absolute inset-0 pointer-events-none border-2 border-transparent flex items-center justify-center">
                      <div className="w-64 h-64 border-2 border-indigo-500/60 rounded-3xl relative animate-pulse flex items-center justify-center">
                        {/* Cool retro scanning laser line */}
                        <div className="absolute left-0 right-0 h-0.5 bg-indigo-500 shadow-[0_0_12px_#6366f1] top-1/2 animate-[bounce_3s_infinite]" />
                        
                        {/* Corners */}
                        <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-indigo-500 rounded-tl-xl" />
                        <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-indigo-500 rounded-tr-xl" />
                        <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-indigo-500 rounded-bl-xl" />
                        <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-indigo-500 rounded-br-xl" />
                      </div>
                    </div>

                    {!scanning && (
                      <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-6 text-center z-10 space-y-3">
                        <Camera className="w-10 h-10 text-indigo-400 animate-pulse" />
                        <p className="text-xs font-bold text-slate-300">Camera Inactive or Waiting for Permission</p>
                        <p className="text-[10px] text-slate-500 max-w-xs">Click below to allow and activate the camera feed for attendance scanning.</p>
                        <button
                          type="button"
                          onClick={() => startCamera(selectedCameraId)}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow flex items-center gap-2 cursor-pointer"
                        >
                          <Camera size={14} />
                          <span>Allow & Start Camera</span>
                        </button>
                      </div>
                    )}

                    {/* Absolute bottom instructions */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-slate-950/90 border border-slate-800/80 backdrop-blur-md px-4 py-2 rounded-full text-[10px] font-black uppercase tracking-widest text-indigo-400">
                      Align student QR code inside the frame
                    </div>

                    {/* Camera selector */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-slate-950/90 border border-slate-800 px-2.5 py-1.5 rounded-xl text-[10px] text-slate-300">
                      <span className="font-bold text-slate-500 text-[9px] uppercase">Cam:</span>
                      <select
                        value={selectedCameraId}
                        onChange={(e) => setSelectedCameraId(e.target.value)}
                        className="bg-transparent border-none text-[10px] font-bold text-slate-300 outline-none cursor-pointer max-w-[120px]"
                      >
                        {cameras.length === 0 ? (
                          <option value="" className="bg-slate-950">Default Camera</option>
                        ) : (
                          cameras.map((cam) => (
                            <option key={cam.deviceId} value={cam.deviceId} className="bg-slate-950">
                              {cam.label || `Camera ${cameras.indexOf(cam) + 1}`}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                  </div>
                ) : (
                  /* Hardware Wedge Terminal Mode */
                  <div className="flex-1 min-h-[300px] rounded-2xl bg-slate-950 border border-slate-900 p-6 flex flex-col items-center justify-center relative overflow-hidden">
                    {/* Background Tech Accent Rings */}
                    <div className="absolute -inset-10 opacity-[0.03] pointer-events-none flex items-center justify-center">
                      <div className="w-[450px] h-[450px] rounded-full border border-indigo-500 animate-[spin_60s_linear_infinite]" />
                      <div className="w-[300px] h-[300px] rounded-full border border-indigo-500 absolute animate-[spin_30s_linear_infinite_reverse]" />
                    </div>

                    <div className="max-w-md w-full text-center space-y-6 relative z-10">
                      <div className="flex flex-col items-center gap-3">
                        {/* Animated Hardware Scanner Status Visual */}
                        <div className="w-20 h-20 rounded-full bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 relative">
                          <QrCode size={36} className="animate-pulse" />
                          <div className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 border-2 border-slate-950 rounded-full flex items-center justify-center">
                            <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                          </div>
                        </div>
                        <h4 className="text-sm font-black text-white uppercase tracking-widest">Hardware Wedge Active</h4>
                        <p className="text-xs text-slate-400 leading-relaxed">
                          Your <strong className="text-indigo-400">Eyoyo Scanner</strong> acts as a physical keyboard. We capture its keystrokes automatically on scan.
                        </p>
                      </div>

                      {/* Hardware Scanner Text Form Field */}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = hardwareInputVal.trim();
                          if (val) {
                            handleQrDecoded(val);
                            setHardwareInputVal('');
                          }
                        }}
                        className="space-y-4"
                      >
                        <div className="relative">
                          <input
                            ref={hardwareInputRef}
                            type="text"
                            value={hardwareInputVal}
                            onChange={(e) => setHardwareInputVal(e.target.value)}
                            placeholder="Ready for scan..."
                            autoComplete="off"
                            className="w-full bg-slate-900/60 border border-indigo-500/40 hover:border-indigo-500/70 focus:border-indigo-500 text-center text-white text-lg font-mono tracking-widest font-bold py-3.5 px-6 rounded-2xl outline-none transition-all placeholder-slate-600 focus:shadow-[0_0_15px_rgba(99,102,241,0.15)]"
                          />
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span className="text-[9px] text-slate-500 font-mono font-black uppercase">LIVE</span>
                          </div>
                        </div>

                        {/* Refocus indicator status bar */}
                        <div className="text-[10px] text-slate-500 font-semibold bg-slate-900/50 border border-slate-900 py-2 px-4 rounded-xl inline-flex items-center justify-center gap-2">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping" />
                          <span>Input is focused automatically. Click anywhere to reset cursor focus.</span>
                        </div>
                      </form>

                      {/* Eyoyo/Hardware Device Compliance Badge */}
                      <div className="pt-4 border-t border-slate-900 flex items-center justify-center gap-6">
                        <div className="flex flex-col items-center">
                          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Wedge Protocol</span>
                          <span className="text-[10px] text-indigo-300 font-bold">Keyboard HID compliant</span>
                        </div>
                        <div className="w-px h-6 bg-slate-900" />
                        <div className="flex flex-col items-center">
                          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">OS Ready</span>
                          <span className="text-[10px] text-emerald-400 font-bold">Linux, Windows & Mac</span>
                        </div>
                        <div className="w-px h-6 bg-slate-900" />
                        <div className="flex flex-col items-center">
                          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Configuration</span>
                          <span className="text-[10px] text-amber-400 font-bold">Plug & Play (Driverless)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Mark as selection */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 bg-slate-950/40 p-4 rounded-2xl border border-slate-900">
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Auto-Mark Checked As:</span>
                    <p className="text-xs text-slate-400">Scanned QR code automatically logs attendance status.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {(['P', 'T', 'E'] as const).map((status) => (
                      <button
                        key={status}
                        onClick={() => setDefaultScanMarkStatus(status)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          defaultScanMarkStatus === status
                            ? status === 'P'
                              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20'
                              : status === 'T'
                              ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20'
                              : 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800'
                        }`}
                      >
                        {status === 'P' ? '✓ Present' : status === 'T' ? '⚠ Tardy' : 'ℹ Excused'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Scan feedback & live Logs */}
              <div className="lg:col-span-5 flex flex-col gap-6 min-h-0">
                {/* Visual scanning status feedback card */}
                <div className={`p-6 rounded-3xl border transition-all duration-300 flex flex-col justify-center min-h-[160px] relative overflow-hidden ${
                  activeScanStatus === 'success'
                    ? 'bg-emerald-950/20 border-emerald-500/30'
                    : activeScanStatus === 'error'
                    ? 'bg-rose-950/20 border-rose-500/30'
                    : 'bg-slate-900/20 border-slate-900'
                }`}>
                  {activeScanStatus === 'success' ? (
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="flex flex-col gap-4 w-full"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                          <Check size={32} />
                        </div>
                        <div className="space-y-1 min-w-0 flex-1">
                          <span className="text-[9px] bg-emerald-950 text-emerald-400 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-emerald-800/40">
                            Checked-In successfully
                          </span>
                          <h4 className="text-lg font-black text-white truncate">{scannedStudent?.name}</h4>
                          <p className="text-xs text-slate-400 font-mono">ID / LRN: {scannedStudent?.lrn || scannedStudent?.id}</p>
                        </div>
                      </div>

                      {/* Parent SMS notification live feed */}
                      {smsEnabled && (
                        <div className="mt-2 pt-3 border-t border-slate-900/60 flex flex-col gap-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-bold flex items-center gap-1.5">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping"></span>
                              Parent SMS Alert:
                            </span>
                            {lastSmsStatus?.status === 'sending' && (
                              <span className="text-amber-400 font-bold flex items-center gap-1">
                                <span className="w-2.5 h-2.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></span>
                                Sending to {lastSmsStatus.recipient}...
                              </span>
                            )}
                            {lastSmsStatus?.status === 'sent' && (
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <Check size={12} /> Delivered to {lastSmsStatus.recipient}
                              </span>
                            )}
                            {lastSmsStatus?.status === 'simulated' && (
                              <span className="text-sky-400 font-bold flex items-center gap-1" title="Simulated local SMS notification logs successfully">
                                <Check size={12} /> [Simulated] Sent to {lastSmsStatus.recipient}
                              </span>
                            )}
                            {lastSmsStatus?.status === 'failed' && (
                              <span className="text-rose-400 font-bold flex items-center gap-1" title={lastSmsStatus.error}>
                                <X size={12} /> Failed: {lastSmsStatus.error}
                              </span>
                            )}
                          </div>

                          {/* Inline contact number updater if missing */}
                          {(!scannedStudent?.contactNumber?.trim() || lastSmsStatus?.status === 'failed') && (
                            <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-900 flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-amber-500 font-bold font-mono">Set Contact:</span>
                              <input
                                type="text"
                                placeholder="e.g. 09171234567"
                                defaultValue={scannedStudent?.contactNumber || ''}
                                id="quick_phone_input"
                                className="bg-slate-950 border border-slate-850 rounded-lg px-2 py-1 text-xs text-slate-200 outline-none focus:border-indigo-500 flex-1 font-mono font-semibold"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const val = (e.currentTarget as HTMLInputElement).value.trim();
                                    if (val) {
                                      handleUpdateStudentContact(scannedStudent.id, val);
                                      // retry sending SMS
                                      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                      const tempStudent = { ...scannedStudent, contactNumber: val };
                                      triggerStudentSmsNotification(tempStudent, defaultScanMarkStatus, timeStr);
                                    }
                                  }
                                }}
                              />
                              <button
                                onClick={() => {
                                  const el = document.getElementById('quick_phone_input') as HTMLInputElement;
                                  const val = el?.value?.trim();
                                  if (val) {
                                    handleUpdateStudentContact(scannedStudent.id, val);
                                    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                    const tempStudent = { ...scannedStudent, contactNumber: val };
                                    triggerStudentSmsNotification(tempStudent, defaultScanMarkStatus, timeStr);
                                  }
                                }}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer"
                              >
                                Save & Alert
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Parent Facebook Messenger notification live feed */}
                      {fbEnabled && (
                        <div className="mt-2 pt-3 border-t border-slate-900/60 flex flex-col gap-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-bold flex items-center gap-1.5">
                              <span className="inline-block w-1.5 h-1.5 rounded-full bg-sky-500 animate-ping"></span>
                              Parent FB Alert:
                            </span>
                            {lastFbStatus?.status === 'sending' && (
                              <span className="text-amber-400 font-bold flex items-center gap-1">
                                <span className="w-2.5 h-2.5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin"></span>
                                Dispatching...
                              </span>
                            )}
                            {lastFbStatus?.status === 'copied' && (
                              <span className="text-emerald-400 font-bold flex items-center gap-1.5" title="Arrival alert copied to clipboard! Redirecting to parent direct chat.">
                                <Check size={12} className="text-emerald-400" /> Copied & Direct Chat Opened
                              </span>
                            )}
                            {lastFbStatus?.status === 'simulated' && (
                              <span className="text-sky-400 font-bold flex items-center gap-1">
                                <Check size={12} /> [Simulated] Sent to {lastFbStatus.recipient}
                              </span>
                            )}
                            {lastFbStatus?.status === 'sent' && (
                              <span className="text-emerald-400 font-bold flex items-center gap-1">
                                <Check size={12} /> Webhook Dispatched
                              </span>
                            )}
                            {lastFbStatus?.status === 'failed' && (
                              <span className="text-rose-400 font-bold flex items-center gap-1" title={lastFbStatus.error}>
                                <X size={12} /> Failed: {lastFbStatus.error}
                              </span>
                            )}
                          </div>

                          {/* Inline Messenger username updater if missing */}
                          {(!scannedStudent?.messengerLink?.trim() || lastFbStatus?.status === 'failed') && (
                            <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-900 flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-sky-500 font-bold font-mono">Set FB Parent:</span>
                              <input
                                type="text"
                                placeholder="e.g. john.doe.31"
                                defaultValue={scannedStudent?.messengerLink || ''}
                                id="quick_fb_input"
                                className="bg-slate-950 border border-slate-850 rounded-lg px-2 py-1 text-xs text-slate-200 outline-none focus:border-indigo-500 flex-1 font-mono font-semibold"
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    const val = (e.currentTarget as HTMLInputElement).value.trim();
                                    if (val) {
                                      handleUpdateStudentMessengerLink(scannedStudent.id, val);
                                      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                      const tempStudent = { ...scannedStudent, messengerLink: val };
                                      triggerStudentMessengerNotification(tempStudent, defaultScanMarkStatus, timeStr);
                                    }
                                  }
                                }}
                              />
                              <button
                                onClick={() => {
                                  const el = document.getElementById('quick_fb_input') as HTMLInputElement;
                                  const val = el?.value?.trim();
                                  if (val) {
                                    handleUpdateStudentMessengerLink(scannedStudent.id, val);
                                    const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                                    const tempStudent = { ...scannedStudent, messengerLink: val };
                                    triggerStudentMessengerNotification(tempStudent, defaultScanMarkStatus, timeStr);
                                  }
                                }}
                                className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-white rounded-lg text-[10px] font-black uppercase transition-all cursor-pointer"
                              >
                                Connect & Alert
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  ) : activeScanStatus === 'error' ? (
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="flex items-center gap-4"
                    >
                      <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                        <X size={32} />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <span className="text-[9px] bg-rose-950 text-rose-400 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider border border-rose-800/40">
                          Failed Scan
                        </span>
                        <h4 className="text-lg font-black text-white truncate">Unknown Student ID</h4>
                        <p className="text-xs text-rose-400 font-mono">{scannedStudent?.id || 'No ID data detected'}</p>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex items-center gap-4 text-slate-400">
                      <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 shrink-0">
                        <QrCode size={32} />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-300">Terminal Awaiting Scan</h4>
                        <p className="text-xs text-slate-500">Hold a printed student ID card in front of your camera to auto check-in.</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live session log */}
                <div className="flex-1 flex flex-col bg-slate-900/20 border border-slate-900 rounded-3xl p-6 min-h-[250px] overflow-hidden">
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-900">
                    <h3 className="text-xs font-black text-white uppercase tracking-wider">Session Scan Logs</h3>
                    <div className="flex items-center gap-3">
                      {scanLogs.length > 0 && (
                        <button
                          type="button"
                          onClick={handleExportSessionScanLogs}
                          className="flex items-center gap-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border border-indigo-500/30 cursor-pointer transition-all"
                          title="Export active session scan logs to Excel"
                        >
                          <Download size={11} />
                          <span>Export Scans</span>
                        </button>
                      )}
                      <span className="text-[10px] font-mono font-bold text-slate-500">
                        Total: {scanLogs.length} scans
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                    {scanLogs.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 space-y-2">
                        <Clock size={24} />
                        <p className="text-xs font-semibold">No scans registered in this session yet.</p>
                      </div>
                    ) : (
                      scanLogs.map((log, index) => (
                        <div
                          key={`${log.id}-${index}`}
                          className="flex items-center justify-between p-3 bg-slate-900/60 border border-slate-800/40 rounded-2xl text-xs hover:border-slate-800 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="text-[10px] text-slate-500 font-mono font-bold">{log.time}</span>
                            <div className="min-w-0">
                              <p className="font-black text-white truncate">{log.name}</p>
                              <p className="text-[10px] text-slate-500 font-mono truncate">{log.id}</p>
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                            log.status === 'P'
                              ? 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40'
                              : log.status === 'T'
                              ? 'bg-amber-950/40 text-amber-400 border border-amber-900/40'
                              : 'bg-blue-950/40 text-blue-400 border border-blue-900/40'
                          }`}>
                            {log.status === 'P' ? 'Present' : log.status === 'T' ? 'Tardy' : 'Excused'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeQrSubMode === 'badges' && (
            <div id="print-student-qr-badges-wrap" className="flex-1 flex flex-col min-h-0">
              <style dangerouslySetInnerHTML={{ __html: `
                @media print {
                  body {
                    background-color: white !important;
                    color: black !important;
                  }
                  /* Hide all elements by default */
                  body > div, header, nav, aside, footer, .print\\:hidden, button, select, [role="tabpanel"] > :not(#print-student-qr-badges-wrap) {
                    display: none !important;
                  }
                  #print-student-qr-badges-wrap {
                    display: block !important;
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    background: white !important;
                    padding: 0 !important;
                    margin: 0 !important;
                  }
                  #print-student-qr-badges {
                    display: grid !important;
                    grid-template-columns: ${batchCardLayout === 'portrait' ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)'} !important;
                    gap: 12px !important;
                    padding: 0 !important;
                    margin: 0 !important;
                    width: 100% !important;
                  }
                  .print-badge-card {
                    background: white !important;
                    color: #0f172a !important;
                    border: ${batchCardLayout === 'portrait' ? '1.5px solid #000000' : '2px solid #cbd5e1'} !important;
                    border-radius: 8px !important;
                    box-shadow: none !important;
                    page-break-inside: avoid !important;
                    display: flex !important;
                    flex-direction: column !important;
                    align-items: center !important;
                    justify-content: space-between !important;
                    box-sizing: border-box !important;
                    text-align: center !important;
                    position: relative !important;
                    overflow: hidden !important;
                    ${batchCardLayout === 'portrait' ? `
                      width: 2.0in !important;
                      height: 3.5in !important;
                      padding: 10px !important;
                    ` : `
                      width: 3.3in !important;
                      height: 3.3in !important;
                      padding: 18px !important;
                    `}
                  }
                  .print-header-stripe {
                    position: absolute !important;
                    top: 0 !important;
                    left: 0 !important;
                    right: 0 !important;
                    height: 4px !important;
                    background-color: #4f46e5 !important;
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                  }
                  .print-dept {
                    font-size: 6px !important;
                    font-weight: 800 !important;
                    text-transform: uppercase !important;
                    color: #4338ca !important;
                    margin: 0 !important;
                    line-height: 1.1 !important;
                  }
                  .print-school {
                    font-size: 8px !important;
                    font-weight: 900 !important;
                    text-transform: uppercase !important;
                    color: #0f172a !important;
                    margin: 1px 0 !important;
                    line-height: 1.1 !important;
                  }
                  .print-school-id {
                    font-size: 6px !important;
                    color: #64748b !important;
                    margin: 0 0 3px 0 !important;
                    font-family: monospace !important;
                  }
                  .print-photo {
                    width: ${batchCardLayout === 'portrait' ? '0.75in' : '0.9in'} !important;
                    height: ${batchCardLayout === 'portrait' ? '0.75in' : '0.9in'} !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 4px !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                    overflow: hidden !important;
                    background-color: #f8fafc !important;
                    margin-bottom: 2px !important;
                  }
                  .print-photo img {
                    width: 100% !important;
                    height: 100% !important;
                    object-fit: cover !important;
                  }
                  .print-name {
                    font-size: ${batchCardLayout === 'portrait' ? '8px' : '10px'} !important;
                    font-weight: 900 !important;
                    color: #0f172a !important;
                    margin: 0 !important;
                    text-transform: uppercase !important;
                    line-height: 1.1 !important;
                  }
                  .print-lrn {
                    font-size: ${batchCardLayout === 'portrait' ? '7px' : '8px'} !important;
                    font-weight: bold !important;
                    color: #4f46e5 !important;
                    margin: 1px 0 !important;
                  }
                  .print-qr-wrap {
                    width: ${batchCardLayout === 'portrait' ? '1.4in' : '1.3in'} !important;
                    height: ${batchCardLayout === 'portrait' ? '1.4in' : '1.3in'} !important;
                    background-color: #ffffff !important;
                    padding: 2px !important;
                    border: 1px solid #cbd5e1 !important;
                    border-radius: 4px !important;
                    box-sizing: border-box !important;
                    display: flex !important;
                    align-items: center !important;
                    justify-content: center !important;
                  }
                  .print-qr-wrap svg {
                    width: 100% !important;
                    height: 100% !important;
                  }
                }
              `}} />

              {/* Design selector / customization bar */}
              <div className="flex flex-col xl:flex-row gap-6 mb-6 bg-slate-900/40 p-6 rounded-3xl border border-slate-800 print:hidden">
                <div className="flex-1 space-y-3">
                  <div>
                    <h3 className="text-base font-black text-white">Student QR Attendance Cards (Batch)</h3>
                    <p className="text-xs text-slate-500 leading-relaxed max-w-xl">
                      Generate premium visual identity cards for your class. You can customize the details below, print them or save as PDF, or export them to Microsoft Word.
                    </p>
                  </div>
                  
                  {/* Customization inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold text-indigo-400 uppercase tracking-wider block mb-1">ID Card Design Layout</span>
                      <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-850">
                        <button
                          type="button"
                          onClick={() => setBatchCardLayout('portrait')}
                          className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                            batchCardLayout === 'portrait'
                              ? 'bg-indigo-600 text-white shadow'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Portrait ID (2"x3.5")
                        </button>
                        <button
                          type="button"
                          onClick={() => setBatchCardLayout('square')}
                          className={`flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                            batchCardLayout === 'square'
                              ? 'bg-indigo-600 text-white shadow'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Square (2"x2")
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1">School Name</span>
                      <input 
                        type="text"
                        value={batchSchoolName}
                        onChange={e => {
                          setBatchSchoolName(e.target.value);
                          localStorage.setItem('print_school_name', e.target.value);
                        }}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white font-bold focus:border-indigo-500 outline-none"
                        placeholder="e.g. Republic Central High School"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-wider block mb-1">School ID</span>
                      <input 
                        type="text"
                        value={batchSchoolId}
                        onChange={e => {
                          setBatchSchoolId(e.target.value);
                          localStorage.setItem('print_school_id', e.target.value);
                        }}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-white font-mono font-bold focus:border-indigo-500 outline-none"
                        placeholder="e.g. 301234"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 shrink-0 self-end xl:self-center w-full xl:w-auto">
                  <button
                    onClick={handleExportToWord}
                    className="flex-1 sm:flex-initial px-5 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-slate-600 rounded-2xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                    title="Generate and download a beautifully formatted Microsoft Word (.doc) document containing your students' QR ID Cards"
                  >
                    <FileText size={14} className="text-indigo-400" />
                    Export Word
                  </button>
                  <button
                    onClick={handleBatchPrint}
                    className="flex-1 sm:flex-initial px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20"
                  >
                    <Printer size={14} />
                    Print / Save PDF
                  </button>
                </div>
              </div>

              {/* ID Cards Roster Grid */}
              <div className="flex-1 overflow-y-auto pr-1">
                {batchCardLayout === 'portrait' ? (
                  /* Portrait ID cards (3-column visual layout) */
                  <div id="print-student-qr-badges" className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 print:grid-cols-3 print:gap-3 print:p-0">
                    {selectedClassroom.students.map((student) => (
                      <div
                        key={student.id}
                        className="bg-white text-slate-900 border-2 border-slate-900 rounded-xl p-2.5 shadow-xl flex flex-col items-center justify-between font-sans relative overflow-hidden break-inside-avoid print-badge-card"
                        style={{ aspectRatio: "2/3.5", width: "100%", maxWidth: "165px" }}
                      >
                        {/* Decorative header stripe */}
                        <div className="absolute top-0 inset-x-0 h-1 bg-indigo-600 print-header-stripe" />
                        
                        {/* Header details */}
                        <div className="w-full text-center mt-1">
                          <h5 className="text-[6px] font-extrabold uppercase tracking-widest text-indigo-700 leading-none print-dept">
                            DEPARTMENT OF EDUCATION
                          </h5>
                          <h4 className="text-[8px] font-black text-slate-900 uppercase tracking-tight leading-tight mt-1 truncate print-school" title={batchSchoolName}>
                            {batchSchoolName}
                          </h4>
                          <p className="text-[6px] font-bold text-slate-500 leading-none mt-0.5 font-mono print-school-id">
                            SCHOOL ID: {batchSchoolId}
                          </p>
                        </div>

                        {/* Photo frame */}
                        <div className="w-[64px] h-[64px] bg-slate-50 border border-slate-200 rounded flex items-center justify-center overflow-hidden shrink-0 print-photo">
                          {student.avatar ? (
                            <img src={student.avatar} alt="Photo" className="w-full h-full object-cover" />
                          ) : (
                            <div className="flex flex-col items-center text-slate-350 p-1 text-center">
                              <User size={14} className="text-slate-300" />
                              <span className="text-[5px] font-bold uppercase leading-none mt-0.5">Photo</span>
                            </div>
                          )}
                        </div>

                        {/* Student details */}
                        <div className="w-full text-center my-1.5">
                          <h4 className="text-[8px] font-black text-slate-900 leading-tight uppercase truncate print-name">
                            {student.name}
                          </h4>
                          <p className="text-[6px] text-slate-500 font-mono leading-none mt-0.5">
                            ID: {student.id}
                          </p>
                          <p className="text-[7px] font-extrabold text-indigo-600 leading-none mt-0.5 print-lrn">
                            LRN: {student.lrn || 'N/A'}
                          </p>
                        </div>

                        {/* QR Code */}
                        <div className="bg-white p-1 border border-slate-200 rounded flex items-center justify-center shrink-0 print-qr-wrap" style={{ width: "95px", height: "95px" }}>
                          <QRCodeSVG
                            id={`student-qr-${student.id}`}
                            value={student.id}
                            size={90}
                            level="M"
                            bgColor="#ffffff"
                            fgColor="#000000"
                            className="w-full h-full"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  /* Square Attendance Passes (standard grid) */
                  <div id="print-student-qr-badges" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 print:grid-cols-2 print:gap-4 print:p-0">
                    {selectedClassroom.students.map((student) => (
                      <div
                        key={student.id}
                        className="bg-white text-slate-900 border-2 border-slate-300 rounded-3xl p-5 flex items-center justify-between gap-4 shadow-xl hover:border-indigo-500/20 transition-all break-inside-avoid print-badge-card"
                      >
                        <div className="space-y-2 min-w-0 flex-1 text-left">
                          <span className="text-[8px] font-black uppercase tracking-widest text-indigo-600 border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 rounded-full inline-block">
                            Attendance Pass
                          </span>
                          <div>
                            <h4 className="text-sm font-black text-slate-900 truncate leading-tight print-name">{student.name}</h4>
                            <p className="text-[10px] text-slate-500 font-mono mt-0.5 truncate">ID/LRN: {student.lrn || student.id}</p>
                          </div>
                          <div className="pt-2 text-[10px] text-slate-500 space-y-0.5 font-semibold">
                            <p className="truncate"><span className="text-slate-400">Class:</span> {selectedClassroom.name}</p>
                            <p className="truncate"><span className="text-slate-400">Subject:</span> {selectedClassroom.subject}</p>
                          </div>
                        </div>

                        {/* QR Code Container */}
                        <div className="p-2 bg-white rounded-2xl shrink-0 border border-slate-200 flex items-center justify-center print-qr-wrap" style={{ width: "85px", height: "85px" }}>
                          <QRCodeSVG
                            id={`student-qr-${student.id}`}
                            value={student.id}
                            size={76}
                            level="M"
                            bgColor="#ffffff"
                            fgColor="#000000"
                            className="w-full h-full"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeQrSubMode === 'sms' && (
            <div className="flex-1 flex flex-col gap-6 min-h-0 overflow-y-auto">
              {/* Channel Selector Sub-tabs */}
              <div className="flex items-center gap-3 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800/40 w-fit">
                <button
                  type="button"
                  onClick={() => setAlertType('sms')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                    alertType === 'sms'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <MessageSquare size={14} />
                  Cellular SMS Channel
                  <span className={`w-1.5 h-1.5 rounded-full ${smsEnabled ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                </button>
                <button
                  type="button"
                  onClick={() => setAlertType('messenger')}
                  className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer flex items-center gap-2 ${
                    alertType === 'messenger'
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Facebook size={14} />
                  Facebook Messenger
                  <span className={`w-1.5 h-1.5 rounded-full ${fbEnabled ? 'bg-emerald-400' : 'bg-slate-500'}`}></span>
                </button>
              </div>

              {/* Two Column Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
                {alertType === 'sms' ? (
                  <>
                    {/* Left Side: SMS Settings & Template */}
                    <div className="lg:col-span-6 flex flex-col gap-6">
                      {/* Automation Controller */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-sm font-black text-white uppercase tracking-wider">SMS Service Status</h4>
                            <p className="text-[11px] text-slate-400">Enable or disable automated alerts on student check-in</p>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={smsEnabled} 
                              onChange={(e) => setSmsEnabled(e.target.checked)}
                              className="sr-only peer" 
                            />
                            <div className="w-11 h-6 bg-slate-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-slate-300 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600 peer-checked:after:bg-white animate-all"></div>
                          </label>
                        </div>

                        {smsEnabled && (
                          <div className="space-y-4 pt-3 border-t border-slate-900">
                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Sending Channel</span>
                              <div className="grid grid-cols-2 gap-3">
                                <button
                                  type="button"
                                  onClick={() => setSmsGatewayMode('simulated')}
                                  className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                                    smsGatewayMode === 'simulated' 
                                      ? 'bg-indigo-650/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-600/10' 
                                      : 'bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                                  }`}
                                >
                                  Simulated (Free Test)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSmsGatewayMode('real')}
                                  className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                                    smsGatewayMode === 'real' 
                                      ? 'bg-indigo-650/20 border-indigo-500 text-indigo-300 shadow-md shadow-indigo-600/10' 
                                      : 'bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                                  }`}
                                >
                                  Real SMS Gateway
                                </button>
                              </div>
                            </div>

                            {/* Real gateway configs */}
                            {smsGatewayMode === 'real' && (
                              <div className="space-y-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-900/60">
                                <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Gateway Endpoint URL</label>
                                  <input
                                    type="text"
                                    value={smsApiUrl}
                                    onChange={(e) => setSmsApiUrl(e.target.value)}
                                    placeholder="e.g. https://api.semaphore.co/api/v4/messages"
                                    className="w-full bg-slate-950 border border-slate-880 rounded-xl px-3.5 py-2 text-xs text-slate-250 outline-none focus:border-indigo-500 font-mono"
                                  />
                                  <p className="text-[9px] text-slate-500 mt-1">Semaphore is native-supported. Custom URL will send a JSON POST payload.</p>
                                </div>
                                <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">API Authentication Key</label>
                                  <input
                                    type="password"
                                    value={smsApiKey}
                                    onChange={(e) => setSmsApiKey(e.target.value)}
                                    placeholder="Enter your API secret key"
                                    className="w-full bg-slate-950 border border-slate-880 rounded-xl px-3.5 py-2 text-xs text-slate-250 outline-none focus:border-indigo-500 font-mono"
                                  />
                                </div>
                                {smsApiUrl.includes('semaphore') && (
                                  <div>
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Registered Sender Name (Optional)</label>
                                    <input
                                      type="text"
                                      value={smsSenderName}
                                      onChange={(e) => setSmsSenderName(e.target.value)}
                                      placeholder="Default is SEMAPHORE"
                                      className="w-full bg-slate-950 border border-slate-880 rounded-xl px-3.5 py-2 text-xs text-slate-250 outline-none focus:border-indigo-500 font-mono uppercase"
                                    />
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Trigger statuses */}
                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Automate when marked as:</span>
                              <div className="flex items-center gap-4">
                                {(['P', 'T', 'E'] as const).map((status) => {
                                  const isChecked = smsTriggerStatuses.includes(status);
                                  return (
                                    <label key={status} className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => {
                                          if (isChecked) {
                                            setSmsTriggerStatuses(prev => prev.filter(s => s !== status));
                                          } else {
                                            setSmsTriggerStatuses(prev => [...prev, status]);
                                          }
                                        }}
                                        className="rounded border-slate-800 bg-slate-950 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900 w-4 h-4"
                                      />
                                      {status === 'P' ? 'Present (Recommended)' : status === 'T' ? 'Tardy' : 'Excused'}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Template Message Editor & Smartphone Preview */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4">
                        <div>
                          <h4 className="text-sm font-black text-white uppercase tracking-wider">SMS Text Template</h4>
                          <p className="text-[11px] text-slate-400">Design the alert sent to parent cells. Click variables to insert them.</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {[
                            { tag: '[Student]', desc: 'Student Name' },
                            { tag: '[Status]', desc: 'Check-In Status' },
                            { tag: '[Subject]', desc: 'Subject' },
                            { tag: '[Date]', desc: 'Date' },
                            { tag: '[Time]', desc: 'Check-In Time' }
                          ].map((item) => (
                            <button
                              key={item.tag}
                              type="button"
                              onClick={() => {
                                setSmsTemplate(prev => prev + ' ' + item.tag);
                              }}
                              className="px-2.5 py-1.5 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-[10px] font-mono font-bold text-indigo-400 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                              title={item.desc}
                            >
                              + {item.tag}
                            </button>
                          ))}
                        </div>

                        <textarea
                          value={smsTemplate}
                          onChange={(e) => setSmsTemplate(e.target.value)}
                          rows={4}
                          placeholder="Compose SMS template here..."
                          className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-250 outline-none focus:border-indigo-500 font-sans leading-relaxed resize-none"
                        />

                        {/* Smartphone bubble preview */}
                        <div className="pt-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">SMS Smartphone Bubble Preview</span>
                          <div className="border border-slate-900 bg-slate-950 rounded-2xl p-4 flex gap-3 relative overflow-hidden">
                            <div className="w-8 h-8 rounded-full bg-indigo-950 border border-indigo-900/40 text-[10px] font-bold text-indigo-400 flex items-center justify-center shrink-0">
                              ATT
                            </div>
                            <div className="flex-1 space-y-1 min-w-0">
                              <span className="text-[10px] font-black text-slate-400 block font-mono">DEPED ALERTS</span>
                              <div className="bg-indigo-650 text-white px-4 py-3 rounded-2xl rounded-tl-none text-xs leading-relaxed inline-block max-w-full break-words shadow-md shadow-indigo-950/20">
                                {smsTemplate
                                  .replace(/\[Student\]/g, 'Lara Croft')
                                  .replace(/\[Subject\]/g, selectedClassroom.subject || 'Creative Science')
                                  .replace(/\[Date\]/g, selectedDate)
                                  .replace(/\[Time\]/g, '08:14 AM')
                                  .replace(/\[Status\]/g, 'Present')}
                              </div>
                              <span className="text-[9px] text-slate-600 block pl-1 font-mono font-bold">Just now &bull; SMS Gateway</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Side: Student Contact Manager & Logs */}
                    <div className="lg:col-span-6 flex flex-col gap-6">
                      {/* Parents/Guardian Contact Quick Manager */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 flex flex-col max-h-[380px] min-h-[300px]">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-900">
                          <div>
                            <h4 className="text-sm font-black text-white uppercase tracking-wider">Guardian SMS Contacts ({selectedClassroom.students.length})</h4>
                            <p className="text-[11px] text-slate-400">Manage cellphone numbers for direct parent notification</p>
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                          {selectedClassroom.students.map((student) => {
                            const guardian = student.guardianName || student.fatherName || student.motherMaidenName || 'Parent/Guardian';
                            return (
                              <div 
                                key={student.id}
                                className="p-3 bg-slate-950/40 border border-slate-900/60 rounded-2xl flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="min-w-0">
                                  <h5 className="font-black text-white truncate">{student.name}</h5>
                                  <p className="text-[10px] text-slate-400 truncate">{guardian}</p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    placeholder="No phone number"
                                    defaultValue={student.contactNumber || ''}
                                    onBlur={(e) => {
                                      const val = e.target.value.trim();
                                      if (val !== (student.contactNumber || '')) {
                                        handleUpdateStudentContact(student.id, val);
                                      }
                                    }}
                                    className="bg-slate-950 border border-slate-900 rounded-lg px-2 py-1.5 font-mono text-xs text-slate-300 outline-none focus:border-indigo-500 w-[120px] text-center"
                                  />
                                  {student.contactNumber?.trim() ? (
                                    <span className="w-5 h-5 rounded-full bg-emerald-950 text-emerald-400 flex items-center justify-center border border-emerald-900/40" title="Contact configured">
                                      <Check size={10} />
                                    </span>
                                  ) : (
                                    <span className="w-5 h-5 rounded-full bg-amber-950 text-amber-500 flex items-center justify-center border border-amber-900/40" title="Missing phone number - SMS cannot deliver">
                                      <X size={10} />
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* SMS Logs Terminal */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 flex flex-col flex-1 min-h-[300px] overflow-hidden">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-900">
                          <div className="flex items-center gap-2">
                            <Clock size={16} className="text-slate-500" />
                            <h4 className="text-sm font-black text-white uppercase tracking-wider">SMS Sent Log history</h4>
                          </div>
                          {smsLogs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Clear all SMS logs?")) {
                                  setSmsLogs([]);
                                }
                              }}
                              className="text-[10px] font-bold text-rose-450 hover:text-rose-450 cursor-pointer text-slate-500 font-mono uppercase"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                          {smsLogs.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-600 space-y-2">
                              <MessageSquare size={24} />
                              <p className="text-xs font-semibold">No SMS notification activities logged yet.</p>
                              <p className="text-[10px] text-slate-500 max-w-[200px]">Logs will appear here when student check-ins trigger alerts.</p>
                            </div>
                          ) : (
                            smsLogs.map((log) => (
                              <div 
                                key={log.id}
                                className="p-3 bg-slate-950/20 border border-slate-900 rounded-2xl flex flex-col gap-1.5 text-xs hover:border-slate-800 transition-colors"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-slate-200">{log.studentName}</span>
                                  <span className="text-[9px] text-slate-500 font-mono">{log.time}</span>
                                </div>
                                <p className="text-[10px] text-slate-400 font-mono select-all font-semibold font-mono">To: {log.contact}</p>
                                <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-900/40 text-[11px] text-slate-300 leading-relaxed font-sans">
                                  {log.message}
                                </div>
                                <div className="flex items-center justify-between text-[10px] mt-1">
                                  <span className="text-slate-500 font-mono font-bold">Status:</span>
                                  {log.status === 'simulated' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-sky-950/40 text-sky-400 border border-sky-900/40 font-bold uppercase tracking-wider text-[9px]">
                                      Simulated (Test ok)
                                    </span>
                                  ) : log.status === 'sent' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 font-bold uppercase tracking-wider text-[9px]">
                                      Delivered
                                    </span>
                                  ) : log.status === 'sending' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-950/40 text-amber-400 border border-amber-900/40 font-bold uppercase tracking-wider text-[9px] animate-pulse">
                                      Sending
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-rose-950/40 text-rose-450 border border-rose-900/40 font-bold uppercase tracking-wider text-[9px] flex items-center gap-1" title={log.error}>
                                      <AlertCircle size={10} /> Error: {log.error || 'Failed'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Left Side: FB Messenger Settings & Template */}
                    <div className="lg:col-span-6 flex flex-col gap-6">
                      {/* FB Status Switcher */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                              <Facebook size={16} className="text-sky-400" />
                              Messenger Alerts Status
                            </h4>
                            <p className="text-[11px] text-slate-400">Enable automated Facebook Messenger dispatches on scan</p>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={fbEnabled} 
                              onChange={(e) => setFbEnabled(e.target.checked)}
                              className="sr-only peer" 
                            />
                            <div className="w-11 h-6 bg-slate-800 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-slate-300 after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-sky-650 peer-checked:after:bg-white animate-all"></div>
                          </label>
                        </div>

                        {fbEnabled && (
                          <div className="space-y-4 pt-3 border-t border-slate-900">
                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Dispatch Mechanism</span>
                              <div className="grid grid-cols-3 gap-2">
                                <button
                                  type="button"
                                  onClick={() => setFbGatewayMode('clipboard_link')}
                                  className={`px-2 py-2.5 rounded-xl text-[10px] font-bold transition-all border text-center leading-snug flex flex-col items-center justify-center gap-1 ${
                                    fbGatewayMode === 'clipboard_link' 
                                      ? 'bg-sky-950/40 border-sky-500 text-sky-400 shadow-md shadow-sky-600/10' 
                                      : 'bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                                  }`}
                                >
                                  <Copy size={12} />
                                  <span>Auto-Copy Link</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFbGatewayMode('simulated')}
                                  className={`px-2 py-2.5 rounded-xl text-[10px] font-bold transition-all border text-center leading-snug flex flex-col items-center justify-center gap-1 ${
                                    fbGatewayMode === 'simulated' 
                                      ? 'bg-sky-950/40 border-sky-500 text-sky-400 shadow-md shadow-sky-600/10' 
                                      : 'bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                                  }`}
                                >
                                  <Send size={12} />
                                  <span>Simulated Test</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setFbGatewayMode('real_webhook')}
                                  className={`px-2 py-2.5 rounded-xl text-[10px] font-bold transition-all border text-center leading-snug flex flex-col items-center justify-center gap-1 ${
                                    fbGatewayMode === 'real_webhook' 
                                      ? 'bg-sky-950/40 border-sky-500 text-sky-400 shadow-md shadow-sky-600/10' 
                                      : 'bg-slate-950/40 border-slate-900 text-slate-400 hover:text-slate-200 hover:border-slate-800'
                                  }`}
                                >
                                  <ExternalLink size={12} />
                                  <span>Web API Hook</span>
                                </button>
                              </div>
                              <p className="text-[9px] text-slate-500 mt-2">
                                {fbGatewayMode === 'clipboard_link' && "Recommended: Copies the arrival notification automatically & launches parent's m.me chat link."}
                                {fbGatewayMode === 'simulated' && "Test delivery logic using localized UI logs and simulated interactive toast components."}
                                {fbGatewayMode === 'real_webhook' && "Advanced: Sends a POST JSON payload to your custom server API or automation handler."}
                              </p>
                            </div>

                            {/* Real webhook API configs */}
                            {fbGatewayMode === 'real_webhook' && (
                              <div className="space-y-3 bg-slate-950/40 p-4 rounded-2xl border border-slate-900/60">
                                <div>
                                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">Webhook Dispatch Endpoint</label>
                                  <input
                                    type="text"
                                    value={fbWebhookUrl}
                                    onChange={(e) => setFbWebhookUrl(e.target.value)}
                                    placeholder="e.g. https://make.com/webhooks/..."
                                    className="w-full bg-slate-950 border border-slate-880 rounded-xl px-3.5 py-2 text-xs text-slate-250 outline-none focus:border-indigo-500 font-mono"
                                  />
                                </div>
                              </div>
                            )}

                            {/* Trigger statuses */}
                            <div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Automate when marked as:</span>
                              <div className="flex items-center gap-4">
                                {(['P', 'T', 'E'] as const).map((status) => {
                                  const isChecked = fbTriggerStatuses.includes(status);
                                  return (
                                    <label key={status} className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-300">
                                      <input
                                        type="checkbox"
                                        checked={isChecked}
                                        onChange={() => {
                                          if (isChecked) {
                                            setFbTriggerStatuses(prev => prev.filter(s => s !== status));
                                          } else {
                                            setFbTriggerStatuses(prev => [...prev, status]);
                                          }
                                        }}
                                        className="rounded border-slate-800 bg-slate-950 text-indigo-600 focus:ring-indigo-500 focus:ring-offset-slate-900 w-4 h-4"
                                      />
                                      {status === 'P' ? 'Present (Recommended)' : status === 'T' ? 'Tardy' : 'Excused'}
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Template Editor */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 space-y-4">
                        <div>
                          <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-1">
                            <Facebook size={14} className="text-sky-400" />
                            Messenger Text Template
                          </h4>
                          <p className="text-[11px] text-slate-400">Design custom message sent to parents. Click tag helpers to insert them.</p>
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {[
                            { tag: '[Student]', desc: 'Student Name' },
                            { tag: '[Status]', desc: 'Check-In Status' },
                            { tag: '[Subject]', desc: 'Subject' },
                            { tag: '[Date]', desc: 'Date' },
                            { tag: '[Time]', desc: 'Check-In Time' }
                          ].map((item) => (
                            <button
                              key={item.tag}
                              type="button"
                              onClick={() => {
                                setFbTemplate(prev => prev + ' ' + item.tag);
                              }}
                              className="px-2.5 py-1.5 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-[10px] font-mono font-bold text-sky-400 rounded-lg transition-all cursor-pointer flex items-center gap-1"
                              title={item.desc}
                            >
                              + {item.tag}
                            </button>
                          ))}
                        </div>

                        <textarea
                          value={fbTemplate}
                          onChange={(e) => setFbTemplate(e.target.value)}
                          rows={4}
                          placeholder="Compose Facebook Messenger message here..."
                          className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-4 text-xs text-slate-250 outline-none focus:border-indigo-500 font-sans leading-relaxed resize-none"
                        />

                        {/* Smartphone bubble preview */}
                        <div className="pt-2">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Messenger Smartphone Bubble Preview</span>
                          <div className="border border-slate-900 bg-slate-950 rounded-2xl p-4 flex gap-3 relative overflow-hidden">
                            <div className="w-8 h-8 rounded-full bg-sky-950 border border-sky-900/40 text-[10px] font-bold text-sky-400 flex items-center justify-center shrink-0">
                              <Facebook size={16} />
                            </div>
                            <div className="flex-1 space-y-1 min-w-0">
                              <span className="text-[10px] font-black text-slate-400 block font-mono">MESSENGER CHAT</span>
                              <div className="bg-sky-650 text-white px-4 py-3 rounded-2xl rounded-tl-none text-xs leading-relaxed inline-block max-w-full break-words shadow-md shadow-sky-950/20">
                                {fbTemplate
                                  .replace(/\[Student\]/g, 'Lara Croft')
                                  .replace(/\[Subject\]/g, selectedClassroom.subject || 'Creative Science')
                                  .replace(/\[Date\]/g, selectedDate)
                                  .replace(/\[Time\]/g, '08:14 AM')
                                  .replace(/\[Status\]/g, 'Present')}
                              </div>
                              <span className="text-[9px] text-slate-600 block pl-1 font-mono font-bold">Just now &bull; Messenger Dispatch</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Right Side: Student Contact Manager & Logs */}
                    <div className="lg:col-span-6 flex flex-col gap-6">
                      {/* Parents/Guardian Contact Quick Manager */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 flex flex-col max-h-[380px] min-h-[300px]">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-900">
                          <div>
                            <h4 className="text-sm font-black text-white uppercase tracking-wider">Guardian Messenger Accounts ({selectedClassroom.students.length})</h4>
                            <p className="text-[11px] text-slate-400">Manage usernames or profile links for direct parent notification</p>
                          </div>
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                          {selectedClassroom.students.map((student) => {
                            const guardian = student.guardianName || student.fatherName || student.motherMaidenName || 'Parent/Guardian';
                            return (
                              <div 
                                key={student.id}
                                className="p-3 bg-slate-950/40 border border-slate-900/60 rounded-2xl flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="min-w-0">
                                  <h5 className="font-black text-white truncate">{student.name}</h5>
                                  <p className="text-[10px] text-slate-400 truncate">{guardian}</p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <input
                                    type="text"
                                    placeholder="Username / Link"
                                    defaultValue={student.messengerLink || ''}
                                    onBlur={(e) => {
                                      const val = e.target.value.trim();
                                      if (val !== (student.messengerLink || '')) {
                                        handleUpdateStudentMessengerLink(student.id, val);
                                      }
                                    }}
                                    className="bg-slate-950 border border-slate-900 rounded-lg px-2 py-1.5 font-mono text-xs text-slate-300 outline-none focus:border-indigo-500 w-[120px] text-center"
                                  />
                                  {student.messengerLink?.trim() ? (
                                    <span className="w-5 h-5 rounded-full bg-emerald-950 text-emerald-400 flex items-center justify-center border border-emerald-900/40" title="Messenger Link configured">
                                      <Check size={10} />
                                    </span>
                                  ) : (
                                    <span className="w-5 h-5 rounded-full bg-amber-950 text-amber-500 flex items-center justify-center border border-amber-900/40" title="Missing Username - Messenger cannot deliver">
                                      <X size={10} />
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Messenger Logs Terminal */}
                      <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-6 flex flex-col flex-1 min-h-[300px] overflow-hidden">
                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-900">
                          <div className="flex items-center gap-2">
                            <Clock size={16} className="text-slate-500" />
                            <h4 className="text-sm font-black text-white uppercase tracking-wider">Messenger Dispatch Logs</h4>
                          </div>
                          {fbLogs.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm("Clear all Messenger logs?")) {
                                  setFbLogs([]);
                                }
                              }}
                              className="text-[10px] font-bold text-rose-450 hover:text-rose-400 cursor-pointer text-slate-500 font-mono uppercase"
                            >
                              Clear
                            </button>
                          )}
                        </div>

                        <div className="flex-1 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                          {fbLogs.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-600 space-y-2">
                              <Facebook size={24} />
                              <p className="text-xs font-semibold">No Messenger activities logged yet.</p>
                              <p className="text-[10px] text-slate-500 max-w-[200px]">Logs will appear here when student scan check-ins trigger Messenger dispatches.</p>
                            </div>
                          ) : (
                            fbLogs.map((log) => (
                              <div 
                                key={log.id}
                                className="p-3 bg-slate-950/20 border border-slate-900 rounded-2xl flex flex-col gap-1.5 text-xs hover:border-slate-800 transition-colors"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-slate-200">{log.studentName}</span>
                                  <span className="text-[9px] text-slate-500 font-mono">{log.time}</span>
                                </div>
                                <p className="text-[10px] text-slate-400 font-mono select-all font-semibold font-mono font-bold">Recipient ID: {log.recipient}</p>
                                <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-900/40 text-[11px] text-slate-300 leading-relaxed font-sans">
                                  {log.message}
                                </div>
                                <div className="flex items-center justify-between text-[10px] mt-1">
                                  <span className="text-slate-500 font-mono font-bold">Status:</span>
                                  {log.status === 'simulated' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-sky-950/40 text-sky-400 border border-sky-900/40 font-bold uppercase tracking-wider text-[9px]">
                                      Simulated (Test ok)
                                    </span>
                                  ) : log.status === 'copied' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 font-bold uppercase tracking-wider text-[9px]">
                                      Copied & Opened
                                    </span>
                                  ) : log.status === 'sent' ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-950/40 text-emerald-400 border border-emerald-900/40 font-bold uppercase tracking-wider text-[9px]">
                                      Dispatched Webhook
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-rose-950/40 text-rose-450 border border-rose-900/40 font-bold uppercase tracking-wider text-[9px] flex items-center gap-1" title={log.error}>
                                      <AlertCircle size={10} /> Error: {log.error || 'Failed'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating simulated SMS & Facebook Messenger toasters */}
      <div className="fixed bottom-6 right-6 z-[999] flex flex-col gap-3 max-w-sm pointer-events-none">
        <AnimatePresence>
          {smsToasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
              className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 flex gap-3 pointer-events-auto overflow-hidden text-xs relative max-w-full"
            >
              <div className="w-8 h-8 rounded-full bg-emerald-950 border border-emerald-900/40 text-[10px] font-bold text-emerald-400 flex items-center justify-center shrink-0">
                SMS
              </div>
              <div className="flex-1 space-y-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-mono">Simulated Delivery Alert</span>
                  <button 
                    onClick={() => setSmsToasts(prev => prev.filter(t => t.id !== toast.id))}
                    className="text-slate-500 hover:text-slate-300 pointer-events-auto"
                  >
                    <X size={12} />
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 font-mono">To Parent of: <strong className="text-white">{toast.studentName}</strong> ({toast.contact})</p>
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-850 text-slate-300 leading-relaxed text-[11px] break-words">
                  {toast.message}
                </div>
              </div>
            </motion.div>
          ))}

          {fbToasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 50, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
              className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-4 flex gap-3 pointer-events-auto overflow-hidden text-xs relative max-w-full"
            >
              <div className="w-8 h-8 rounded-full bg-sky-950 border border-sky-900/40 text-[10px] font-bold text-sky-400 flex items-center justify-center shrink-0">
                Messenger
              </div>
              <div className="flex-1 space-y-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider font-mono">
                    {toast.status === 'copied' ? 'Clipboard Action' : 'Simulated Messenger'}
                  </span>
                  <button 
                    onClick={() => setFbToasts(prev => prev.filter(t => t.id !== toast.id))}
                    className="text-slate-500 hover:text-slate-300 pointer-events-auto"
                  >
                    <X size={12} />
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 font-mono">To Parent of: <strong className="text-white">{toast.studentName}</strong> ({toast.recipient})</p>
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-850 text-slate-300 leading-relaxed text-[11px] break-words">
                  {toast.message}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Reset Attendance Confirmation Modal */}
      <AnimatePresence>
        {showResetConfirm && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="p-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-12 h-12 rounded-full bg-rose-500/20 flex items-center justify-center text-rose-500 shrink-0">
                    <AlertCircle size={28} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-100">Reset Attendance?</h3>
                    <p className="text-sm text-slate-400">Class: {selectedClassroom?.name}</p>
                  </div>
                </div>
                
                <p className="text-sm text-slate-300 leading-relaxed mb-6">
                  This will permanently erase <strong className="text-rose-400">ALL</strong> daily logs and monthly summaries for this classroom. This action cannot be reversed.
                </p>
                
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setShowResetConfirm(false)}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={performResetAttendance}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer shadow-lg shadow-rose-900/20"
                  >
                    Reset Everything
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
        {/* May I Go Out (MIGO) Side Panel */}
        {showMigoPanel && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-end p-4 pointer-events-none">
            <div 
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] pointer-events-auto"
              onClick={() => setShowMigoPanel(false)}
            />
            <motion.div
              initial={{ opacity: 0, x: 400 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 400 }}
              className="w-full max-w-md h-[90vh] bg-slate-950 border border-slate-800 rounded-2xl shadow-[0_0_50px_-12px_rgba(244,63,94,0.3)] pointer-events-auto overflow-hidden flex flex-col relative z-10"
            >
              <div className="p-4 bg-rose-950/40 border-b border-rose-900/30 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-rose-500 rounded-xl text-white shadow-lg shadow-rose-500/20">
                    <LogOut size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-tight italic">Wait Your Turn System</h3>
                    <p className="text-[10px] text-rose-400/80 font-bold uppercase tracking-widest">Admitted (BT) • Canteen (SN) • Permitted (TC)</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowMigoPanel(false)}
                  className="p-2 hover:bg-white/10 rounded-xl text-slate-400 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-8 custom-scrollbar">
                {/* Categorized Active Section */}
                <div className="space-y-6">
                  {/* Bathroom Mode */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-rose-500/20 pb-2">
                      <h4 className="text-[11px] font-black text-rose-400 uppercase tracking-widest flex items-center gap-2">
                        <LogOut size={14} />
                        Bathroom break 3 minute (Admitted Mode)
                      </h4>
                      <span className="text-[9px] font-black px-1.5 py-0.5 bg-rose-500/10 text-rose-400 rounded border border-rose-500/20">2M/2F Policy</span>
                    </div>
                    <div className="space-y-2">
                      {migoActive.filter(a => a.reason === 'Bathroom').length === 0 ? (
                        <div className="text-[10px] text-slate-600 font-bold uppercase italic py-2">None out for bathroom</div>
                      ) : (
                        migoActive.filter(a => a.reason === 'Bathroom').map(active => (
                          <MigoActiveSideRow key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))
                      )}
                    </div>
                  </div>

                  {/* Snack Mode */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
                      <h4 className="text-[11px] font-black text-amber-400 uppercase tracking-widest flex items-center gap-2">
                        <Gamepad2 size={14} />
                        snack break 15 minute (Canteen Mode)
                      </h4>
                      <span className="text-[9px] font-black px-1.5 py-0.5 bg-amber-500/10 text-amber-400 rounded border border-amber-500/20">15m Policy</span>
                    </div>
                    <div className="space-y-2">
                      {migoActive.filter(a => a.reason === 'Snack').length === 0 ? (
                        <div className="text-[10px] text-slate-600 font-bold uppercase italic py-2">None in canteen</div>
                      ) : (
                        migoActive.filter(a => a.reason === 'Snack').map(active => (
                          <MigoActiveSideRow key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))
                      )}
                    </div>
                  </div>

                  {/* Teacher Call Mode */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-indigo-500/20 pb-2">
                      <h4 className="text-[11px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                        <User size={14} />
                        Teacher call open time (Permitted Mode)
                      </h4>
                      <span className="text-[9px] font-black px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 rounded border border-indigo-500/20">Return Policy</span>
                    </div>
                    <div className="space-y-2">
                      {migoActive.filter(a => a.reason === 'Teacher Call').length === 0 ? (
                        <div className="text-[10px] text-slate-600 font-bold uppercase italic py-2">No active teacher calls</div>
                      ) : (
                        migoActive.filter(a => a.reason === 'Teacher Call').map(active => (
                          <MigoActiveSideRow key={active.studentId} active={active} currentTime={currentTime} onReturn={handleReturnFromBreak} />
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Categorized Queue Section */}
                <div className="pt-8 border-t border-slate-900 space-y-6">
                  <h4 className="text-[12px] font-black text-white uppercase tracking-[0.4em] text-center mb-6">
                    MIGO Ticket Queue
                  </h4>
                  
                  {['Bathroom', 'Snack', 'Teacher Call'].map(mode => {
                    const queue = migoQueue.filter(q => q.reason === mode);
                    if (queue.length === 0) return null;
                    return (
                      <div key={mode} className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h5 className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{mode} Waiting List</h5>
                          <span className="text-[9px] font-black text-amber-500">{queue.length} Student{queue.length > 1 ? 's' : ''}</span>
                        </div>
                        <div className="space-y-2">
                          {queue.map((req, idx) => (
                            <div key={req.id} className="p-3 bg-slate-900/50 border border-slate-800 rounded-xl flex items-center justify-between group/q shadow-sm hover:border-amber-500/30 transition-all">
                              <div className="flex items-center gap-3">
                                <div className="relative">
                                  <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center font-black text-xs text-slate-400 group-hover/q:text-amber-400 transition-colors">
                                    {idx + 1}
                                  </div>
                                  <div className="absolute -top-2 -left-2 bg-amber-500 text-slate-950 text-[7px] font-black px-1.5 py-0.5 rounded-lg border border-amber-600 shadow-xl">
                                    #{req.ticketNumber}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-xs font-black text-white">{req.studentName}</div>
                                  <div className="text-[9px] text-slate-500 font-bold uppercase">{req.gender} • {req.requestedAt}</div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleCancelQueue(req.id)}
                                  className="p-2 hover:bg-rose-500/10 text-slate-500 hover:text-rose-400 rounded-lg transition-colors"
                                >
                                  <X size={14} />
                                </button>
                                <button
                                  onClick={() => handleAdmitFromQueue(req.id)}
                                  className="px-3 py-1.5 bg-indigo-600 text-white text-[10px] font-black uppercase rounded-lg hover:bg-indigo-500 transition-all"
                                >
                                  Admit
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  
                  {migoQueue.length === 0 && (
                    <div className="p-8 border border-dashed border-slate-800 rounded-2xl text-center">
                      <div className="text-[10px] text-slate-600 font-black uppercase tracking-widest">No pending requests</div>
                    </div>
                  )}
                </div>

                {/* History Logs */}
                <div className="space-y-3">
                  <h4 className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                    <ListChecks size={14} />
                    MIGO Transaction Logs
                  </h4>
                  <div className="bg-slate-900/50 border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-[10px]">
                      <thead className="bg-slate-900 border-b border-slate-800">
                        <tr>
                          <th className="px-3 py-2 text-slate-400 font-black uppercase whitespace-nowrap">Ticket</th>
                          <th className="px-3 py-2 text-slate-400 font-black uppercase w-full">Student</th>
                          <th className="px-3 py-2 text-slate-400 font-black uppercase">Out/In</th>
                          <th className="px-3 py-2 text-slate-400 font-black uppercase text-right">Dur</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {migoLogs.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-4 text-center text-slate-600 font-bold italic">No records found</td>
                          </tr>
                        ) : (
                          migoLogs.map(log => (
                            <tr key={log.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-3 py-2 align-top">
                                <span className="bg-slate-800 text-slate-400 text-[8px] font-black px-1.5 py-0.5 rounded-md border border-slate-700">
                                  #{log.ticketNumber}
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <div className="font-bold text-slate-200">{log.studentName}</div>
                                <div className="text-[8px] text-slate-500 uppercase font-bold">{log.reason} • {log.gender}</div>
                              </td>
                              <td className="px-3 py-2 whitespace-nowrap">
                                <div className="text-slate-400 font-mono flex flex-col leading-tight">
                                  <span>{log.timeOut}</span>
                                  {log.timeIn ? (
                                    <span className="text-emerald-400">{log.timeIn}</span>
                                  ) : (
                                    <span className="text-amber-500 animate-pulse font-bold">OUT</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-2 text-slate-400 font-mono text-right align-middle">{log.duration}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-slate-900 border-t border-slate-800 flex items-center justify-between">
                <div className="text-[9px] text-slate-500 font-black uppercase tracking-widest">
                  Total Breaks Logged: {migoLogs.length}
                </div>
                <button
                  onClick={() => setMigoLogs([])}
                  className="text-[9px] font-black text-rose-500 uppercase tracking-widest hover:underline"
                >
                  Clear Logs
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
