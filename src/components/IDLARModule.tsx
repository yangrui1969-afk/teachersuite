import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, 
  Calendar, 
  Clock, 
  CheckCircle, 
  Plus, 
  Trash2, 
  Printer, 
  Download, 
  Paperclip, 
  Sparkles, 
  User, 
  Building,
  Upload,
  Check,
  AlertCircle,
  Save,
  Wand2,
  Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { safeStorage } from '../utils/storage';

interface LogEntry {
  id: string;
  date: string;
  timeIn: string;
  timeOut: string;
  arrangement: 'Work-From-Home (WFH)' | 'Modular Distance Learning' | 'Online / Asynchronous Classes' | 'On-Site / In-Person' | 'Blended Learning';
  accomplishments: string;
  movs: string;
  attachmentDataUrl?: string;
  attachmentName?: string;
}

interface IDLARModuleProps {
  defaultTeacherName?: string;
  defaultSchoolName?: string;
  defaultSchoolId?: string;
  schoolYears: string[];
}

const IDLAR_STORAGE_KEY = 'tm_idlar_draft';

interface SavedIdlarDraft {
  teacherName?: string;
  position?: string;
  department?: string;
  schoolName?: string;
  schoolId?: string;
  selectedSchoolYear?: string;
  reportWeek?: string;
  logs?: LogEntry[];
  supervisorName?: string;
  supervisorTitle?: string;
  savedAt?: string;
}

const loadInitialIdlarDraft = (): SavedIdlarDraft | null => {
  const raw = safeStorage.getItem(IDLAR_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SavedIdlarDraft;
  } catch {
    return null;
  }
};

export default function IDLARModule({
  defaultTeacherName = safeStorage.getItem('print_teacher_name') || 'Juan Dela Cruz',
  defaultSchoolName = safeStorage.getItem('print_school_name') || 'Republic Central High School',
  defaultSchoolId = safeStorage.getItem('print_school_id') || '301234',
  schoolYears
}: IDLARModuleProps) {
  const initialDraft = useRef<SavedIdlarDraft | null>(loadInitialIdlarDraft()).current;

  const [teacherName, setTeacherName] = useState(initialDraft?.teacherName || defaultTeacherName);
  const [position, setPosition] = useState(initialDraft?.position || 'Teacher III');
  const [department, setDepartment] = useState(initialDraft?.department || 'Junior High School Mathematics');
  const [schoolName, setSchoolName] = useState(initialDraft?.schoolName || defaultSchoolName);
  const [schoolId, setSchoolId] = useState(initialDraft?.schoolId || defaultSchoolId);
  const [selectedSchoolYear, setSelectedSchoolYear] = useState(initialDraft?.selectedSchoolYear || schoolYears[0] || 'SY 2026-2027');
  const [reportWeek, setReportWeek] = useState(initialDraft?.reportWeek || 'Week 1 (January 5 - January 9, 2026)');

  const [logs, setLogs] = useState<LogEntry[]>(
    initialDraft?.logs && Array.isArray(initialDraft.logs) && initialDraft.logs.length > 0
      ? initialDraft.logs
      : [
          {
            id: '1',
            date: new Date().toISOString().split('T')[0],
            timeIn: '08:00 AM',
            timeOut: '12:00 PM',
            arrangement: 'Work-From-Home (WFH)',
            accomplishments: '• Conducted online monitoring of student progress for Module 3 in Mathematics 8.\n• Answered student queries via Messenger group chat regarding difficult problem sets.',
            movs: '• Screenshots of group chat interactions.\n• Log of student queries and replies.'
          },
          {
            id: '2',
            date: new Date().toISOString().split('T')[0],
            timeIn: '01:00 PM',
            timeOut: '05:00 PM',
            arrangement: 'Work-From-Home (WFH)',
            accomplishments: '• Checked and evaluated submitted activity sheets for Grade 8 sections.\n• Recorded formative assessment scores into class record sheet.',
            movs: '• Photos/scans of checked student outputs.\n• Updated digital class record file.'
          }
        ]
  );

  const [supervisorName, setSupervisorName] = useState(initialDraft?.supervisorName || 'Maria S. Santos, Ph.D.');
  const [supervisorTitle, setSupervisorTitle] = useState(initialDraft?.supervisorTitle || 'Principal IV');
  const [notice, setNotice] = useState<string | null>(null);
  const [quickSaveActive, setQuickSaveActive] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initialDraft?.savedAt || null);

  // Gemini AI Log Automation States
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiDaysCount, setAiDaysCount] = useState<number>(5);
  const [aiStartDate, setAiStartDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [aiArrangement, setAiArrangement] = useState<string>('Auto-Mix');
  const [aiInsertMode, setAiInsertMode] = useState<'append' | 'replace'>('append');
  const [isGeneratingAiLogs, setIsGeneratingAiLogs] = useState(false);
  const [refiningLogId, setRefiningLogId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const fileInputRefs = useRef<{ [key: string]: HTMLInputElement | null }>({});

  const showNotification = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3000);
  };

  const persistIdlarDraft = (manual = false) => {
    const savedAt = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const payload: SavedIdlarDraft = {
      teacherName,
      position,
      department,
      schoolName,
      schoolId,
      selectedSchoolYear,
      reportWeek,
      logs,
      supervisorName,
      supervisorTitle,
      savedAt
    };

    try {
      localStorage.setItem(IDLAR_STORAGE_KEY, JSON.stringify(payload));
      setLastSavedAt(savedAt);
      if (manual) {
        setQuickSaveActive(true);
        setTimeout(() => setQuickSaveActive(false), 2200);
        showNotification(`IDLAR saved securely to browser storage at ${savedAt}.`);
      }
    } catch {
      // Fallback if large base64 attachments exceed localStorage quota
      try {
        const strippedPayload: SavedIdlarDraft = {
          ...payload,
          logs: logs.map(({ attachmentDataUrl, ...rest }) => rest)
        };
        localStorage.setItem(IDLAR_STORAGE_KEY, JSON.stringify(strippedPayload));
        setLastSavedAt(savedAt);
        if (manual) {
          setQuickSaveActive(true);
          setTimeout(() => setQuickSaveActive(false), 2200);
          showNotification("IDLAR text & metadata saved (large attachments excluded from browser quota—use Export Backup to save files).");
        }
      } catch (err) {
        console.error("Failed to save IDLAR draft:", err);
        if (manual) {
          showNotification("Could not save IDLAR to browser storage. Please use Export Backup.");
        }
      }
    }
  };

  const handleQuickSave = () => {
    persistIdlarDraft(true);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      persistIdlarDraft(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [teacherName, position, department, schoolName, schoolId, selectedSchoolYear, reportWeek, logs, supervisorName, supervisorTitle]);

  const handleAddLog = () => {
    const today = new Date().toISOString().split('T')[0];
    const newEntry: LogEntry = {
      id: `log-${Date.now()}`,
      date: today,
      timeIn: '08:00 AM',
      timeOut: '05:00 PM',
      arrangement: 'Work-From-Home (WFH)',
      accomplishments: '• Prepared Daily Lesson Log (DLL) and instructional activity sheets.\n• Evaluated formative quiz results.',
      movs: '• Attached Lesson Plan document.\n• Tabulated score summary.'
    };
    setLogs([...logs, newEntry]);
    showNotification("New log entry added.");
  };

  const handleRemoveLog = (id: string) => {
    setLogs(logs.filter(l => l.id !== id));
    showNotification("Log entry removed.");
  };

  const handleUpdateLog = (id: string, field: keyof LogEntry, value: string) => {
    setLogs(logs.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  const handleAttachFile = (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 3 * 1024 * 1024) {
      alert("File size exceeds 3MB limit. Please attach a compressed image or document.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      setLogs(logs.map(l => l.id === id ? { ...l, attachmentDataUrl: dataUrl, attachmentName: file.name } : l));
      showNotification(`Attached "${file.name}" successfully.`);
    };
    reader.readAsDataURL(file);
  };

  const handleQuickTemplate = (type: 'wfh' | 'modular' | 'assessment') => {
    const today = new Date().toISOString().split('T')[0];
    let templateAccomplishments = '';
    let templateMovs = '';
    let arrangement: LogEntry['arrangement'] = 'Work-From-Home (WFH)';

    if (type === 'wfh') {
      arrangement = 'Work-From-Home (WFH)';
      templateAccomplishments = '• Facilitated synchronous/asynchronous online learning session via video conference.\n• Distributed learning materials and uploaded activity sheets to portal.';
      templateMovs = '• Screenshots of online session attendance.\n• Upload confirmation receipts.';
    } else if (type === 'modular') {
      arrangement = 'Modular Distance Learning';
      templateAccomplishments = '• Supervised distribution and retrieval of printed self-learning modules (SLMs) with parents/guardians.\n• Provided instructional guidance on module instructions.';
      templateMovs = '• Signed module distribution logbook.\n• Parent acknowledgment forms.';
    } else {
      arrangement = 'Work-From-Home (WFH)';
      templateAccomplishments = '• Evaluated student performance outputs, performance tasks, and summative tests.\n• Encoded validated scores into performance monitoring matrix.';
      templateMovs = '• Checked student output samples.\n• Encoded digital spreadsheet record.';
    }

    const newEntry: LogEntry = {
      id: `log-${Date.now()}`,
      date: today,
      timeIn: '08:00 AM',
      timeOut: '05:00 PM',
      arrangement,
      accomplishments: templateAccomplishments,
      movs: templateMovs
    };
    setLogs([...logs, newEntry]);
    showNotification("Template entry added successfully.");
  };

  const handleGenerateAiLogs = async () => {
    setIsGeneratingAiLogs(true);
    setAiError(null);
    try {
      const response = await fetch('/api/generate-idlar-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'batch',
          teacherName,
          position,
          department,
          schoolName,
          reportWeek,
          arrangement: aiArrangement,
          daysCount: aiDaysCount,
          startDate: aiStartDate,
          focusPrompt: aiPrompt.trim()
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to generate IDLAR logs with Gemini AI.');
      }

      const generated: LogEntry[] = (Array.isArray(data?.logs) ? data.logs : []).map((item: any, idx: number) => ({
        id: `ai-log-${Date.now()}-${idx}`,
        date: item.date || aiStartDate,
        timeIn: item.timeIn || '08:00 AM',
        timeOut: item.timeOut || '05:00 PM',
        arrangement: item.arrangement || 'Work-From-Home (WFH)',
        accomplishments: item.accomplishments || '',
        movs: item.movs || ''
      }));

      if (generated.length === 0) {
        throw new Error('Gemini AI returned no log entries.');
      }

      setLogs(prev => (aiInsertMode === 'replace' ? generated : [...prev, ...generated]));
      showNotification(`Gemini AI automated ${generated.length} IDLAR log entr${generated.length === 1 ? 'y' : 'ies'}.`);
    } catch (err: any) {
      const msg = err?.message || 'Could not automate IDLAR logs with Gemini AI.';
      setAiError(msg);
    } finally {
      setIsGeneratingAiLogs(false);
    }
  };

  const handleRefineLogWithAi = async (log: LogEntry) => {
    setRefiningLogId(log.id);
    setAiError(null);
    try {
      const response = await fetch('/api/generate-idlar-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'refine',
          teacherName,
          position,
          department,
          schoolName,
          reportWeek,
          arrangement: log.arrangement,
          startDate: log.date,
          existingNotes: log.accomplishments,
          existingMovs: log.movs,
          focusPrompt: aiPrompt.trim(),
          attachment: log.attachmentDataUrl
            ? {
                name: log.attachmentName,
                dataUrl: log.attachmentDataUrl
              }
            : undefined
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Failed to auto-write log entry with Gemini AI.');
      }

      const refined = Array.isArray(data?.logs) ? data.logs[0] : null;
      if (!refined) {
        throw new Error('Gemini AI did not return an updated log entry.');
      }

      setLogs(prev =>
        prev.map(item =>
          item.id === log.id
            ? {
                ...item,
                accomplishments: refined.accomplishments || item.accomplishments,
                movs: refined.movs || item.movs,
                timeIn: refined.timeIn || item.timeIn,
                timeOut: refined.timeOut || item.timeOut
              }
            : item
        )
      );
      showNotification(
        log.attachmentName
          ? `Gemini AI drafted log entry from notes & "${log.attachmentName}".`
          : 'Gemini AI polished accomplishments & MOVs for this log entry.'
      );
    } catch (err: any) {
      const msg = err?.message || 'Failed to auto-write entry with Gemini AI.';
      setAiError(msg);
    } finally {
      setRefiningLogId(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
      teacherName, position, department, schoolName, schoolId, selectedSchoolYear, reportWeek, logs, supervisorName, supervisorTitle
    }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `IDLAR_${teacherName.replace(/\s+/g, '_')}_${reportWeek.replace(/[^a-zA-Z0-9]/g, '_')}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showNotification("IDLAR JSON exported successfully.");
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-slate-800 p-6 rounded-3xl shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-indigo-600 text-white rounded-2xl shadow-lg shadow-indigo-600/30 flex items-center justify-center">
            <FileText size={28} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-black text-white tracking-tight">Individual Daily Log & Accomplishment Report (IDLAR)</h2>
              <span className="bg-indigo-950 border border-indigo-800 text-indigo-300 text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full">
                DepEd Standard
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 font-medium">
              Document instructional delivery, alternative work arrangements (WFH/Modular), and accomplishments with attached MOVs.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-stretch md:self-auto flex-wrap">
          <button
            type="button"
            id="btn-idlar-quick-save"
            onClick={handleQuickSave}
            className={`flex-1 md:flex-none py-2.5 px-4 font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
              quickSaveActive
                ? 'bg-emerald-600 text-white animate-pulse'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
            title={lastSavedAt ? `Last saved at ${lastSavedAt}` : 'Save IDLAR draft and logs to browser storage'}
          >
            {quickSaveActive ? (
              <>
                <CheckCircle size={15} className="animate-bounce" />
                <span>Saved Securely!</span>
              </>
            ) : (
              <>
                <Save size={15} />
                <span>Quick Save</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 md:flex-none py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Printer size={15} />
            <span>Print / PDF Report</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="flex-1 md:flex-none py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download size={15} />
            <span>Export Backup</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 px-4 py-3 rounded-2xl text-xs font-bold flex items-center gap-2 animate-fade-in no-print">
          <CheckCircle size={16} className="shrink-0 text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Configuration & Teacher Information Panel */}
      <div className="bg-white border border-slate-200 p-6 rounded-3xl shadow-sm space-y-6 no-print">
        <h3 className="text-xs font-mono font-black uppercase tracking-wider text-slate-500 flex items-center gap-1.5 pb-2 border-b border-slate-100">
          <User size={14} className="text-indigo-600" />
          <span>1. Personnel & School Setup</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Teacher Full Name</label>
            <input
              type="text"
              value={teacherName}
              onChange={e => setTeacherName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Position / Designation</label>
            <input
              type="text"
              value={position}
              onChange={e => setPosition(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Department / Grade Level</label>
            <input
              type="text"
              value={department}
              onChange={e => setDepartment(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">School Name</label>
            <input
              type="text"
              value={schoolName}
              onChange={e => setSchoolName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">School ID</label>
            <input
              type="text"
              value={schoolId}
              onChange={e => setSchoolId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500 font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">School Year</label>
            <select
              value={selectedSchoolYear}
              onChange={e => setSelectedSchoolYear(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500 cursor-pointer"
            >
              {schoolYears.map(sy => (
                <option key={sy} value={sy}>{sy}</option>
              ))}
            </select>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Reporting Period / Week Range</label>
            <input
              type="text"
              value={reportWeek}
              onChange={e => setReportWeek(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Immediate Supervisor Name</label>
            <input
              type="text"
              value={supervisorName}
              onChange={e => setSupervisorName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Supervisor Title / Designation</label>
            <input
              type="text"
              value={supervisorTitle}
              onChange={e => setSupervisorTitle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Gemini AI Log Automator */}
      <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-950 border border-indigo-800/70 p-6 rounded-3xl shadow-lg space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-indigo-800/50 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-300">
              <Wand2 size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Gemini AI Log Automator</h3>
                <span className="bg-indigo-600 text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-md">
                  AI Assisted
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Describe your week&apos;s classes, topics, or tasks to automatically draft DepEd-formatted accomplishments &amp; MOVs.
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-gemini-automate-idlar"
            onClick={handleGenerateAiLogs}
            disabled={isGeneratingAiLogs}
            className="py-2.5 px-5 bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            {isGeneratingAiLogs ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Generating Logs...</span>
              </>
            ) : (
              <>
                <Sparkles size={15} />
                <span>Automate Logs with Gemini</span>
              </>
            )}
          </button>
        </div>

        {aiError && (
          <div className="bg-rose-950/80 border border-rose-700 text-rose-200 px-4 py-3 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-400" />
            <span>{aiError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-1.5">
            <label className="text-[10px] font-mono font-bold text-indigo-300 uppercase">
              Weekly Focus / Topics / Tasks (Optional)
            </label>
            <textarea
              rows={2}
              value={aiPrompt}
              onChange={e => setAiPrompt(e.target.value)}
              placeholder="e.g., Grade 8 Math Linear Equations, prepared DLLs, checked Week 3 modules, conducted parent consultation & recorded quiz scores..."
              className="w-full bg-slate-950/70 border border-indigo-800/60 focus:border-indigo-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-400 outline-none leading-relaxed"
            />
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label className="text-[10px] font-mono font-bold text-indigo-300 uppercase">Days to Generate</label>
            <select
              value={aiDaysCount}
              onChange={e => setAiDaysCount(Number(e.target.value))}
              className="w-full bg-slate-950/70 border border-indigo-800/60 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none cursor-pointer"
            >
              <option value={1}>1 Day Log</option>
              <option value={2}>2 Days</option>
              <option value={3}>3 Days</option>
              <option value={5}>5 Days (Full Week)</option>
            </select>
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label className="text-[10px] font-mono font-bold text-indigo-300 uppercase">Start Date</label>
            <input
              type="date"
              value={aiStartDate}
              onChange={e => setAiStartDate(e.target.value)}
              className="w-full bg-slate-950/70 border border-indigo-800/60 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none"
            />
          </div>

          <div className="lg:col-span-2 space-y-1.5">
            <label className="text-[10px] font-mono font-bold text-indigo-300 uppercase">Mode &amp; Setup</label>
            <select
              value={aiArrangement}
              onChange={e => setAiArrangement(e.target.value)}
              className="w-full bg-slate-950/70 border border-indigo-800/60 rounded-xl px-2.5 py-2.5 text-xs font-bold text-white outline-none cursor-pointer mb-1.5"
            >
              <option value="Auto-Mix">Auto-Mix Arrangements</option>
              <option value="Work-From-Home (WFH)">Work-From-Home (WFH)</option>
              <option value="Modular Distance Learning">Modular Distance Learning</option>
              <option value="Online / Asynchronous Classes">Online / Asynchronous</option>
              <option value="On-Site / In-Person">On-Site / In-Person</option>
              <option value="Blended Learning">Blended Learning</option>
            </select>
            <div className="flex gap-1.5 text-[10px] font-bold">
              <button
                type="button"
                onClick={() => setAiInsertMode('append')}
                className={`flex-1 py-1 rounded-lg border cursor-pointer transition-colors ${
                  aiInsertMode === 'append'
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-slate-950/50 text-slate-300 border-slate-700 hover:border-indigo-500'
                }`}
              >
                Append
              </button>
              <button
                type="button"
                onClick={() => setAiInsertMode('replace')}
                className={`flex-1 py-1 rounded-lg border cursor-pointer transition-colors ${
                  aiInsertMode === 'replace'
                    ? 'bg-amber-600 text-white border-amber-500'
                    : 'bg-slate-950/50 text-slate-300 border-slate-700 hover:border-amber-500'
                }`}
              >
                Replace All
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Template Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3 bg-indigo-50 border border-indigo-100 p-4 rounded-2xl no-print">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="text-indigo-600" />
          <span className="text-xs font-black text-indigo-900 uppercase tracking-wider">Quick Add Accomplishment Templates:</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleQuickTemplate('wfh')}
            className="px-3 py-1.5 bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold text-xs rounded-lg border border-indigo-200 shadow-2xs transition-all cursor-pointer"
          >
            + Online / WFH Session
          </button>
          <button
            type="button"
            onClick={() => handleQuickTemplate('modular')}
            className="px-3 py-1.5 bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold text-xs rounded-lg border border-indigo-200 shadow-2xs transition-all cursor-pointer"
          >
            + Modular Distribution
          </button>
          <button
            type="button"
            onClick={() => handleQuickTemplate('assessment')}
            className="px-3 py-1.5 bg-white hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold text-xs rounded-lg border border-indigo-200 shadow-2xs transition-all cursor-pointer"
          >
            + Lesson Assessment & Scoring
          </button>
        </div>
      </div>

      {/* Daily Logs List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 no-print">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wider">2. Daily Logs & Accomplishments ({logs.length})</h3>
            {lastSavedAt && (
              <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                Saved {lastSavedAt}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleQuickSave}
              className={`py-2 px-3.5 font-bold text-xs rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer ${
                quickSaveActive
                  ? 'bg-emerald-600 text-white'
                  : 'bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200'
              }`}
            >
              {quickSaveActive ? <CheckCircle size={14} /> : <Save size={14} />}
              <span>{quickSaveActive ? 'Saved!' : 'Quick Save'}</span>
            </button>
            <button
              type="button"
              onClick={handleAddLog}
              className="py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              <span>Add Log Entry</span>
            </button>
          </div>
        </div>

        {logs.map((log, index) => (
          <div key={log.id} className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4 relative group">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center font-mono">
                  {index + 1}
                </span>
                <span className="text-xs font-black text-slate-800 uppercase tracking-wide">Log Entry #{index + 1}</span>
              </div>
              
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => handleRefineLogWithAi(log)}
                  disabled={refiningLogId === log.id}
                  className="py-1.5 px-3 bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white disabled:opacity-60 font-bold text-[11px] rounded-lg border border-indigo-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title={
                    log.attachmentName
                      ? 'Analyze attached proof & rough notes with Gemini AI to draft Accomplishments & MOVs'
                      : 'Expand & polish this entry with Gemini AI'
                  }
                >
                  {refiningLogId === log.id ? (
                    <>
                      <Loader2 size={13} className="animate-spin" />
                      <span>Drafting...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 size={13} />
                      <span>{log.attachmentName ? 'AI Draft from Proof' : 'AI Auto-Write'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveLog(log.id)}
                  className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                  title="Remove Entry"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Date</label>
                <input
                  type="date"
                  value={log.date}
                  onChange={e => handleUpdateLog(log.id, 'date', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Time-In / Time-Out</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={log.timeIn}
                    onChange={e => handleUpdateLog(log.id, 'timeIn', e.target.value)}
                    placeholder="8:00 AM"
                    className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 outline-none"
                  />
                  <input
                    type="text"
                    value={log.timeOut}
                    onChange={e => handleUpdateLog(log.id, 'timeOut', e.target.value)}
                    placeholder="5:00 PM"
                    className="w-1/2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-800 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Work Arrangement</label>
                <select
                  value={log.arrangement}
                  onChange={e => handleUpdateLog(log.id, 'arrangement', e.target.value as any)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none cursor-pointer"
                >
                  <option value="Work-From-Home (WFH)">Work-From-Home (WFH)</option>
                  <option value="Modular Distance Learning">Modular Distance Learning</option>
                  <option value="Online / Asynchronous Classes">Online / Asynchronous Classes</option>
                  <option value="On-Site / In-Person">On-Site / In-Person</option>
                  <option value="Blended Learning">Blended Learning</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Actual Accomplishments (Instructional Delivery & Assessment)</label>
                <textarea
                  rows={4}
                  value={log.accomplishments}
                  onChange={e => handleUpdateLog(log.id, 'accomplishments', e.target.value)}
                  placeholder="Detail instructional delivery, modules distributed, student queries answered, quizzes checked..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 outline-none leading-relaxed font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-slate-600 uppercase">Means of Verification (MOVs) & Attachments</label>
                <textarea
                  rows={3}
                  value={log.movs}
                  onChange={e => handleUpdateLog(log.id, 'movs', e.target.value)}
                  placeholder="List proofs such as screenshot links, attendance sheets, verified outputs..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-800 outline-none leading-relaxed font-medium"
                />

                <div className="flex items-center gap-3 pt-2">
                  <input
                    type="file"
                    ref={el => { fileInputRefs.current[log.id] = el; }}
                    onChange={e => handleAttachFile(log.id, e)}
                    className="hidden"
                    accept="image/*,.pdf,.doc,.docx"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRefs.current[log.id]?.click()}
                    className="py-1.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[11px] rounded-lg border border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer no-print"
                  >
                    <Paperclip size={13} className="text-indigo-600" />
                    <span>{log.attachmentName ? 'Change Attachment' : 'Attach Proof (MOV)'}</span>
                  </button>

                  {log.attachmentName && (
                    <span className="text-[11px] text-emerald-700 font-bold truncate max-w-xs flex items-center gap-1">
                      <Check size={12} /> {log.attachmentName}
                    </span>
                  )}
                </div>

                {log.attachmentDataUrl && (
                  <div className="mt-2 p-2 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                    <span className="text-[10px] font-mono text-slate-500 truncate">Attached File Preview Available</span>
                    <a
                      href={log.attachmentDataUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[10px] text-indigo-600 hover:underline font-bold"
                    >
                      View Attached Proof
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* PRINT-FRIENDLY IDLAR DOCUMENT PREVIEW */}
      <div className="bg-white text-slate-900 border border-slate-300 p-8 md:p-12 rounded-3xl shadow-xl space-y-6 print:border-none print:shadow-none print:p-0">
        {/* Document Header */}
        <div className="text-center space-y-1 pb-4 border-b-2 border-slate-900">
          <p className="text-xs uppercase tracking-widest font-bold text-slate-600">Republic of the Philippines</p>
          <p className="text-xs uppercase tracking-widest font-bold text-slate-600">Department of Education</p>
          <h1 className="text-lg font-black tracking-tight uppercase text-slate-900">{schoolName}</h1>
          <p className="text-[11px] font-mono text-slate-500">School ID: {schoolId} • {selectedSchoolYear}</p>
          <h2 className="text-sm font-black uppercase tracking-wider text-indigo-900 mt-3 pt-2">
            INDIVIDUAL DAILY LOG AND ACCOMPLISHMENT REPORT (IDLAR)
          </h2>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs py-2 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <span className="font-bold text-slate-500 block uppercase text-[9px]">Name of Teacher:</span>
            <span className="font-black text-slate-900">{teacherName}</span>
          </div>
          <div>
            <span className="font-bold text-slate-500 block uppercase text-[9px]">Position / Title:</span>
            <span className="font-black text-slate-900">{position}</span>
          </div>
          <div>
            <span className="font-bold text-slate-500 block uppercase text-[9px]">Department / Grade:</span>
            <span className="font-black text-slate-900">{department}</span>
          </div>
          <div>
            <span className="font-bold text-slate-500 block uppercase text-[9px]">Reporting Period:</span>
            <span className="font-black text-slate-900">{reportWeek}</span>
          </div>
        </div>

        {/* Table View */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-xs text-left">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-black text-center">
                <th className="border border-slate-400 p-2 w-28">Date & Time</th>
                <th className="border border-slate-400 p-2 w-36">Work Arrangement</th>
                <th className="border border-slate-400 p-2">Actual Accomplishments (Instructional Delivery & Assessment)</th>
                <th className="border border-slate-400 p-2 w-56">Means of Verification (MOVs)</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log, idx) => (
                <tr key={log.id} className="align-top">
                  <td className="border border-slate-400 p-2.5 font-mono text-[11px]">
                    <div className="font-bold">{log.date}</div>
                    <div className="text-slate-600 text-[10px] mt-0.5">{log.timeIn} - {log.timeOut}</div>
                  </td>
                  <td className="border border-slate-400 p-2.5 font-bold text-[11px]">
                    <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 inline-block">
                      {log.arrangement}
                    </span>
                  </td>
                  <td className="border border-slate-400 p-2.5 whitespace-pre-wrap leading-relaxed text-[11px]">
                    {log.accomplishments}
                    {log.attachmentName && (
                      <div className="mt-2 text-[10px] text-indigo-700 font-bold flex items-center gap-1">
                        <Paperclip size={11} /> Attached: {log.attachmentName}
                      </div>
                    )}
                  </td>
                  <td className="border border-slate-400 p-2.5 whitespace-pre-wrap leading-relaxed text-[11px]">
                    {log.movs}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-12 pt-12 text-xs">
          <div className="space-y-12">
            <p className="font-bold text-slate-600">Prepared and Submitted by:</p>
            <div className="space-y-1">
              <p className="font-black uppercase text-slate-900 border-b border-slate-900 pb-1 text-center">{teacherName}</p>
              <p className="text-[11px] text-slate-600 text-center">{position}</p>
            </div>
          </div>

          <div className="space-y-12">
            <p className="font-bold text-slate-600">Reviewed and Verified by:</p>
            <div className="space-y-1">
              <p className="font-black uppercase text-slate-900 border-b border-slate-900 pb-1 text-center">{supervisorName}</p>
              <p className="text-[11px] text-slate-600 text-center">{supervisorTitle}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
