import React, { useState, useEffect, useRef, useMemo } from 'react';
import jsQR from 'jsqr';
import { Classroom, Student } from '../types';
import { 
  QrCode, 
  Search, 
  CheckCircle, 
  AlertTriangle, 
  Clock, 
  Users, 
  Camera, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Trash2, 
  Calendar, 
  User, 
  Building,
  ArrowRight,
  Info,
  HelpCircle,
  FileSpreadsheet,
  Download,
  ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  isAutoCameraEnabled, 
  setAutoCameraEnabled, 
  requestCameraStream,
  testAndRequestCameraPermission 
} from '../utils/cameraPermissions';

interface QrAttendanceModuleProps {
  classrooms: Classroom[];
  selectedClassroom: Classroom | null;
  onUpdateClassrooms: (newClasses: Classroom[]) => void;
  onSelectClassroom: (classroom: Classroom | null) => void;
}

interface ScanLog {
  id: string;
  studentId: string;
  studentName: string;
  studentLrn: string;
  avatar?: string;
  gender: string;
  classroomName: string;
  classroomId: string;
  timestamp: Date;
  status: 'P' | 'T' | 'E' | 'L';
}

export default function QrAttendanceModule({
  classrooms,
  selectedClassroom,
  onUpdateClassrooms,
  onSelectClassroom
}: QrAttendanceModuleProps) {
  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  });

  const [scanMode, setScanMode] = useState<'school' | 'classroom'>('school');
  const [targetClassroomId, setTargetClassroomId] = useState<string>(selectedClassroom?.id || 'all');
  const [defaultScanStatus, setDefaultScanStatus] = useState<'P' | 'T'>('P');
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [scannerInput, setScannerInput] = useState('');
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);
  const [cameraActive, setCameraActive] = useState<boolean>(() => isAutoCameraEnabled());
  const [autoCameraAllowed, setAutoCameraAllowedState] = useState<boolean>(() => isAutoCameraEnabled());
  const [cameraPermissionError, setCameraPermissionError] = useState<string | null>(null);
  const [recentScanError, setRecentScanError] = useState<string | null>(null);
  const [successAnimationStudent, setSuccessAnimationStudent] = useState<Student | null>(null);

  // Time-Based Automated Rules (Before 7:00 AM -> Present, After 7:01 AM -> Late, After 4:00 PM -> Left School)
  const [enableTimeBasedRules, setEnableTimeBasedRules] = useState(true);
  const [useSimulatorTime, setUseSimulatorTime] = useState(false);
  const [simulatorTime, setSimulatorTime] = useState('06:45'); // Default morning time

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Focus input automatically for seamless barcode gun wedge scanner support
  useEffect(() => {
    const interval = setInterval(() => {
      if (inputRef.current) {
        const activeEl = document.activeElement;
        const isEditingOtherInput = activeEl && (
          activeEl.tagName === 'INPUT' || 
          activeEl.tagName === 'SELECT' || 
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.getAttribute('contenteditable') === 'true'
        );
        if (!isEditingOtherInput && activeEl !== inputRef.current) {
          inputRef.current.focus();
        }
      }
    }, 1500);
    return () => clearInterval(interval);
  }, []);

  // Sync state with selected classroom prop changes
  useEffect(() => {
    if (selectedClassroom) {
      setTargetClassroomId(selectedClassroom.id);
      setScanMode('classroom');
    }
  }, [selectedClassroom]);

  // Web Audio synth for success / failure feedback
  const playFeedbackSound = (type: 'success' | 'error' | 'already') => {
    if (!isAudioEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      
      if (type === 'success') {
        // High crisp pleasant electronic beep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(950, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
        osc.start();
        osc.stop(ctx.currentTime + 0.15);
      } else if (type === 'already') {
        // Double sweet notify chime
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        const gain2 = ctx.createGain();

        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);

        osc1.frequency.setValueAtTime(700, ctx.currentTime);
        gain1.gain.setValueAtTime(0.05, ctx.currentTime);
        gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
        osc1.start();
        osc1.stop(ctx.currentTime + 0.12);

        osc2.frequency.setValueAtTime(1100, ctx.currentTime + 0.08);
        gain2.gain.setValueAtTime(0.05, ctx.currentTime + 0.08);
        gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
        osc2.start(ctx.currentTime + 0.08);
        osc2.stop(ctx.currentTime + 0.22);
      } else {
        // Double low error buzz
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      }
    } catch (e) {
      console.warn('Audio feed failed', e);
    }
  };

  // Turn on/off actual Camera media stream viewport
  useEffect(() => {
    let animationFrameId: number;

    if (cameraActive) {
      setCameraPermissionError(null);
      requestCameraStream('environment')
        .then(stream => {
          streamRef.current = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.setAttribute("playsinline", "true");
            videoRef.current.play().catch(e => console.warn("Auto-play blocked:", e));
            
            // Setup scanning loop
            const scanFrame = () => {
              if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
                const canvas = document.createElement('canvas');
                canvas.width = videoRef.current.videoWidth;
                canvas.height = videoRef.current.videoHeight;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                  ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const code = jsQR(imageData.data, imageData.width, imageData.height);
                  if (code) {
                    handleRegisterScan(code.data);
                  }
                }
              }
              animationFrameId = requestAnimationFrame(scanFrame);
            };
            scanFrame();
          }
        })
        .catch(err => {
          console.error("Camera access failed", err);
          setCameraActive(false);
          const isDenied = err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError';
          if (isDenied) {
            setCameraPermissionError("Camera access blocked by browser site permissions. Please click the camera/lock icon in your browser address bar and select 'Allow', then click 'Allow & Start Camera'.");
          } else {
            setCameraPermissionError(err.message || "Camera access denied or device unavailable. Please ensure permissions are granted.");
          }
        });
    } else {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    }

    return () => {
      cancelAnimationFrame(animationFrameId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraActive]);

  // Main logic to register a QR scan code
  const handleRegisterScan = (scannedCode: string) => {
    console.log("Scanned code:", scannedCode);
    const trimmedCode = scannedCode.trim();
    if (!trimmedCode) return;

    setRecentScanError(null);

    // Search engine to locate the student
    let foundStudent: Student | null = null;
    let studentClassroom: Classroom | null = null;

    if (scanMode === 'classroom' && targetClassroomId !== 'all') {
      const currentClass = classrooms.find(c => c.id === targetClassroomId);
      if (currentClass) {
        const student = currentClass.students.find(s => s.id === trimmedCode || s.lrn === trimmedCode);
        if (student) {
          foundStudent = student;
          studentClassroom = currentClass;
        }
      }
    } else {
      // Global school-wide scan (Search across ALL classrooms)
      for (const cls of classrooms) {
        const student = cls.students.find(s => s.id === trimmedCode || s.lrn === trimmedCode);
        if (student) {
          foundStudent = student;
          studentClassroom = cls;
          break;
        }
      }
    }

    if (!foundStudent || !studentClassroom) {
      playFeedbackSound('error');
      setRecentScanError(`No record found matching Code/ID: "${trimmedCode}"`);
      return;
    }

    // Determine attendance status to set based on scanning time rules
    let finalStatus: 'P' | 'T' | 'L' = defaultScanStatus;
    let scanTime = new Date();

    if (useSimulatorTime) {
      const [hours, minutes] = simulatorTime.split(':').map(Number);
      // Construct a Date using selectedDate string so that it matches the selected date
      const parts = selectedDate.split('-');
      if (parts.length === 3) {
        scanTime = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), hours, minutes, 0, 0);
      } else {
        scanTime = new Date();
        scanTime.setHours(hours, minutes, 0, 0);
      }
    }

    if (enableTimeBasedRules) {
      const hours = scanTime.getHours();
      const minutes = scanTime.getMinutes();
      if (hours >= 16) {
        // scan after 4:00 pm (16:00) to mark left school and went home
        finalStatus = 'L';
      } else if (hours < 7 || (hours === 7 && minutes === 0)) {
        // coming in before 7:00 am on time and present
        finalStatus = 'P';
      } else {
        // after 7:01 am mark present but late
        finalStatus = 'T';
      }
    }

    const currentAttendance = foundStudent.attendanceDaily || {};
    const alreadyLogged = currentAttendance[selectedDate] === finalStatus;

    if (alreadyLogged) {
      playFeedbackSound('already');
      setSuccessAnimationStudent(foundStudent);
      setTimeout(() => setSuccessAnimationStudent(null), 2000);
      return;
    }

    // Update Classroom rosters
    const updatedClassrooms = classrooms.map(cls => {
      if (cls.id === studentClassroom!.id) {
        const updatedStudents = cls.students.map(s => {
          if (s.id === foundStudent!.id) {
            return {
              ...s,
              attendanceDaily: {
                ...(s.attendanceDaily || {}),
                [selectedDate]: finalStatus
              }
            };
          }
          return s;
        });
        return { ...cls, students: updatedStudents };
      }
      return cls;
    });

    onUpdateClassrooms(updatedClassrooms);

    // Add to scan logs feed
    const newLog: ScanLog = {
      id: Math.random().toString(36).substring(2, 9),
      studentId: foundStudent.id,
      studentName: foundStudent.name,
      studentLrn: foundStudent.lrn || 'N/A',
      avatar: foundStudent.avatar,
      gender: foundStudent.gender || 'Male',
      classroomName: studentClassroom.name,
      classroomId: studentClassroom.id,
      timestamp: scanTime,
      status: finalStatus
    };

    setScanLogs(prev => [newLog, ...prev]);
    playFeedbackSound('success');
    setSuccessAnimationStudent(foundStudent);
    setTimeout(() => setSuccessAnimationStudent(null), 2500);
  };

  const handleKeyboardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannerInput.trim()) return;
    handleRegisterScan(scannerInput);
    setScannerInput('');
  };

  // Helper mock scan utility for testing/demonstration if physical scanner or webcam isn't active
  const triggerMockScanRandomStudent = () => {
    // Collect all students
    let allStudents: { student: Student; classroom: Classroom }[] = [];
    classrooms.forEach(cls => {
      cls.students.forEach(s => {
        allStudents.push({ student: s, classroom: cls });
      });
    });

    if (allStudents.length === 0) {
      setRecentScanError("Please build or import a classroom student list first.");
      playFeedbackSound('error');
      return;
    }

    // Select random student
    const randIdx = Math.floor(Math.random() * allStudents.length);
    const item = allStudents[randIdx];
    handleRegisterScan(item.student.id);
  };

  // Calculate stats for current selected mode / date
  const stats = useMemo(() => {
    let totalRoster = 0;
    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let excusedCount = 0;
    let leftCount = 0;

    const targetClasses = (scanMode === 'classroom' && targetClassroomId !== 'all')
      ? classrooms.filter(c => c.id === targetClassroomId)
      : classrooms;

    targetClasses.forEach(cls => {
      cls.students.forEach(s => {
        totalRoster++;
        const log = s.attendanceDaily?.[selectedDate];
        if (log === 'P') presentCount++;
        else if (log === 'T') lateCount++;
        else if (log === 'E') excusedCount++;
        else if (log === 'L') leftCount++;
        else absentCount++; // Default is absent if no check
      });
    });

    const scannedTotal = presentCount + lateCount + leftCount;
    const rate = totalRoster > 0 ? Math.round((scannedTotal / totalRoster) * 100) : 0;

    return {
      totalRoster,
      presentCount,
      lateCount,
      absentCount,
      excusedCount,
      leftCount,
      scannedTotal,
      rate
    };
  }, [classrooms, scanMode, targetClassroomId, selectedDate]);

  // Remove log entry & revert attendance state for a student on that specific date
  const handleRemoveLog = (log: ScanLog) => {
    const updatedClassrooms = classrooms.map(cls => {
      if (cls.id === log.classroomId) {
        const updatedStudents = cls.students.map(s => {
          if (s.id === log.studentId) {
            const nextDaily = { ...(s.attendanceDaily || {}) };
            delete nextDaily[selectedDate];
            return {
              ...s,
              attendanceDaily: nextDaily
            };
          }
          return s;
        });
        return { ...cls, students: updatedStudents };
      }
      return cls;
    });

    onUpdateClassrooms(updatedClassrooms);
    setScanLogs(prev => prev.filter(l => l.id !== log.id));
  };

  // Reset entire day's logs for target view
  const handleResetDayLogs = () => {
    if (!window.confirm("Are you sure you want to clear ALL logged check-ins for this specific date? This action cannot be undone.")) return;

    const targetClasses = (scanMode === 'classroom' && targetClassroomId !== 'all')
      ? classrooms.filter(c => c.id === targetClassroomId)
      : classrooms;

    const updatedClassrooms = classrooms.map(cls => {
      const belongs = targetClasses.some(tc => tc.id === cls.id);
      if (belongs) {
        const updatedStudents = cls.students.map(s => {
          const nextDaily = { ...(s.attendanceDaily || {}) };
          delete nextDaily[selectedDate];
          return { ...s, attendanceDaily: nextDaily };
        });
        return { ...cls, students: updatedStudents };
      }
      return cls;
    });

    onUpdateClassrooms(updatedClassrooms);
    setScanLogs([]);
  };

  return (
    <div className="space-y-6">
      {/* Title Header Workspace Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-600/15 rounded-xl text-indigo-400">
              <QrCode size={20} className="animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white leading-tight uppercase tracking-tight">
                School-Wide QR Attendance Hub
              </h2>
              <p className="text-xs text-slate-400">
                Liaise fast card-scans using lasers, QR guns, or desktop webcams natively
              </p>
            </div>
          </div>
        </div>

        {/* Configurations bar */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Quick Date picker */}
          <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 border border-slate-800 rounded-xl text-slate-300 font-mono text-xs">
            <Calendar size={13} className="text-indigo-400" />
            <input 
              type="date" 
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="bg-transparent outline-none border-none text-white font-bold cursor-pointer font-sans"
            />
          </div>

          {/* Audio Chime feedback toggler */}
          <button
            onClick={() => setIsAudioEnabled(!isAudioEnabled)}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
              isAudioEnabled 
                ? 'bg-indigo-600/10 border-indigo-500/20 text-indigo-400 hover:bg-indigo-600/15' 
                : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-300'
            }`}
            title={isAudioEnabled ? "Mute Scanners Feedback Sound" : "Enable Scanners Feedback Sound"}
          >
            {isAudioEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>

          {/* Quick Clear logs button */}
          <button
            onClick={handleResetDayLogs}
            className="px-4 py-2 bg-rose-950 hover:bg-rose-900 border border-rose-900/30 text-rose-300 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Trash2 size={13} />
            <span>Reset Logs</span>
          </button>
        </div>
      </div>

      {/* Grid Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        
        {/* SCANNER CONTROLS & CAMERA FEED VIEWPORT */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Scan Engine config box */}
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
            <h3 className="text-xs font-mono font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5 pb-2 border-b border-slate-800/60">
              <Sparkles size={13} />
              <span>1. Scan Scope Settings</span>
            </h3>

            {/* Selector between full school or specific classroom */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1 rounded-xl">
              <button
                onClick={() => { setScanMode('school'); setTargetClassroomId('all'); }}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  scanMode === 'school' 
                    ? 'bg-indigo-600 text-white shadow' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                School-Wide
              </button>
              <button
                onClick={() => setScanMode('classroom')}
                className={`py-2 px-3 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  scanMode === 'classroom' 
                    ? 'bg-indigo-600 text-white shadow' 
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Classroom Limit
              </button>
            </div>

            {/* Target selection */}
            {scanMode === 'classroom' && (
              <div className="space-y-1.5 animate-in slide-in-from-top-1 duration-150">
                <label className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                  Target Classroom Section
                </label>
                <select
                  value={targetClassroomId}
                  onChange={e => {
                    setTargetClassroomId(e.target.value);
                    const match = classrooms.find(c => c.id === e.target.value) || null;
                    onSelectClassroom(match);
                  }}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 text-white font-bold text-xs rounded-xl px-3 py-2.5 outline-none cursor-pointer"
                >
                  <option value="all">All Available Classrooms</option>
                  {classrooms.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.gradeLevel} - {c.section})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Scan Status mapping */}
            <div className="space-y-3 p-3 bg-slate-950/40 border border-slate-800/80 rounded-xl">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                  Mark Registered Scans as:
                </label>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => setDefaultScanStatus('P')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-tight transition-all cursor-pointer ${
                      defaultScanStatus === 'P'
                        ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-slate-950 text-slate-500 hover:text-slate-400 border border-transparent'
                    }`}
                  >
                    Present
                  </button>
                  <button
                    onClick={() => setDefaultScanStatus('T')}
                    className={`px-2.5 py-1 rounded-md text-[10px] font-black uppercase tracking-tight transition-all cursor-pointer ${
                      defaultScanStatus === 'T'
                        ? 'bg-amber-600/20 text-amber-400 border border-amber-500/30'
                        : 'bg-slate-950 text-slate-500 hover:text-slate-400 border border-transparent'
                    }`}
                  >
                    Late
                  </button>
                </div>
              </div>

              {/* Time-Based Automated Rules */}
              <div className="border-t border-slate-800/50 pt-2.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-black text-indigo-400 uppercase tracking-tight block">
                      Automated Time-Based Rules
                    </span>
                    <span className="text-[9px] text-slate-500 font-medium block">
                      Auto-status by clock triggers
                    </span>
                  </div>
                  <button
                    onClick={() => setEnableTimeBasedRules(!enableTimeBasedRules)}
                    className={`w-9 h-5 rounded-full relative transition-all cursor-pointer ${
                      enableTimeBasedRules ? 'bg-indigo-600' : 'bg-slate-800'
                    }`}
                    title="Toggle Automated Time-Based Status Assignment"
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${
                      enableTimeBasedRules ? 'left-4.5' : 'left-0.5'
                    }`} />
                  </button>
                </div>

                {enableTimeBasedRules && (
                  <div className="bg-slate-950 p-2.5 rounded-lg border border-slate-850/60 text-[10px] space-y-1.5 text-slate-400 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between text-slate-300 font-bold">
                      <span>⏰ Rule Thresholds:</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">🌅 Before 7:00 AM</span>
                      <span className="bg-emerald-500/10 text-emerald-400 font-black px-1.5 py-0.5 rounded text-[9px] border border-emerald-500/20">PRESENT (P)</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">⏱️ 7:01 AM onwards</span>
                      <span className="bg-amber-500/10 text-amber-400 font-black px-1.5 py-0.5 rounded text-[9px] border border-amber-500/20">LATE (T)</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1">🏠 After 4:00 PM</span>
                      <span className="bg-fuchsia-500/10 text-fuchsia-400 font-black px-1.5 py-0.5 rounded text-[9px] border border-fuchsia-500/20">WENT HOME (L)</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Time Simulator Control */}
              <div className="border-t border-slate-800/50 pt-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-black text-slate-400 uppercase tracking-tight block">
                      Simulate Scan Time
                    </span>
                    <span className="text-[9px] text-slate-500 font-medium block font-sans">
                      Override real system clock to test rules
                    </span>
                  </div>
                  <button
                    onClick={() => setUseSimulatorTime(!useSimulatorTime)}
                    className={`w-9 h-5 rounded-full relative transition-all cursor-pointer ${
                      useSimulatorTime ? 'bg-fuchsia-600' : 'bg-slate-800'
                    }`}
                    title="Enable/Disable Custom Simulated Time"
                  >
                    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all ${
                      useSimulatorTime ? 'left-4.5' : 'left-0.5'
                    }`} />
                  </button>
                </div>

                {useSimulatorTime && (
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-300 animate-in slide-in-from-top-1 duration-150">
                    <Clock size={13} className="text-fuchsia-400" />
                    <span>Set Simulated Time:</span>
                    <input 
                      type="time" 
                      value={simulatorTime}
                      onChange={e => setSimulatorTime(e.target.value)}
                      className="bg-slate-950 border border-slate-805 rounded px-2 py-1 text-white font-black ml-auto cursor-pointer focus:border-fuchsia-500 outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ACTIVE SCAN INPUT BARCODE INTERFACE */}
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800/60">
              <h3 className="text-xs font-mono font-black uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                <Camera size={13} />
                <span>2. Terminal & Viewfinder</span>
              </h3>
              <label className="flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer select-none hover:text-slate-200 transition-colors">
                <input 
                  type="checkbox" 
                  checked={autoCameraAllowed} 
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoCameraAllowedState(checked);
                    setAutoCameraEnabled(checked);
                    if (checked && !cameraActive) {
                      setCameraActive(true);
                    }
                  }}
                  className="rounded border-slate-700 text-indigo-600 focus:ring-0 cursor-pointer"
                />
                <span>Auto-allow on start</span>
              </label>
            </div>

            {/* Custom live viewfinder with stream overlay */}
            <div className="relative aspect-video w-full bg-black rounded-xl border border-slate-850 overflow-hidden flex flex-col items-center justify-center group shadow-inner">
              {cameraActive ? (
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  className="w-full h-full object-cover scale-x-[-1]"
                />
              ) : (
                <div className="flex flex-col items-center text-center p-6 space-y-2">
                  <div className="p-3 bg-slate-950 rounded-full text-slate-700 group-hover:text-slate-500 transition-colors border border-slate-850">
                    <QrCode size={32} />
                  </div>
                  <p className="text-xs font-bold text-slate-300">Camera Viewfinder Paused</p>
                  <p className="text-[10px] text-slate-500 max-w-xs leading-relaxed">
                    Camera streaming is currently inactive. Click below to automatically allow and start your camera feed.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCameraActive(true);
                      setAutoCameraEnabled(true);
                      setAutoCameraAllowedState(true);
                    }}
                    className="mt-2 py-1.5 px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera size={13} />
                    <span>Automatically Start Camera</span>
                  </button>
                </div>
              )}

              {/* Scanner targeting overlay reticle */}
              {cameraActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 bg-indigo-950/5 pointer-events-none">
                  {/* Neon targeting laser bracket overlay */}
                  <div className="w-48 h-48 border-2 border-dashed border-indigo-400/50 rounded-2xl relative animate-pulse">
                    <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-indigo-400 rounded-tl-lg" />
                    <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-indigo-400 rounded-tr-lg" />
                    <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-indigo-400 rounded-bl-lg" />
                    <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-indigo-400 rounded-br-lg" />
                    {/* Laser scanning moving red horizontal line */}
                    <div className="absolute inset-x-0 h-0.5 bg-rose-500 shadow-md shadow-rose-500/80 animate-[bounce_2s_infinite]" style={{ top: "45%" }} />
                  </div>
                  <span className="text-[9px] font-mono font-bold uppercase tracking-widest text-indigo-400 bg-slate-950/90 py-1 px-2.5 rounded-md border border-indigo-500/20 mt-4 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Webcam Live & Auto-Allowed
                  </span>
                </div>
              )}

              {/* Toggler button for real camera stream */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !cameraActive;
                    setCameraActive(next);
                    setAutoCameraEnabled(next);
                    setAutoCameraAllowedState(next);
                  }}
                  className={`py-1.5 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow border ${
                    cameraActive 
                      ? 'bg-rose-600/90 border-rose-500 text-white hover:bg-rose-500' 
                      : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                  }`}
                >
                  <Camera size={12} />
                  <span>{cameraActive ? 'Mute Camera' : 'Allow & Start Camera'}</span>
                </button>
              </div>
            </div>

            {cameraPermissionError && (
              <div className="p-3 bg-rose-950/40 border border-rose-900/30 text-rose-300 rounded-xl text-[10px] flex flex-col gap-2">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle size={13} className="shrink-0 text-rose-400 mt-0.5" />
                  <span>{cameraPermissionError}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await testAndRequestCameraPermission();
                      if (res.success) {
                        setCameraPermissionError(null);
                        setCameraActive(true);
                        setAutoCameraEnabled(true);
                        setAutoCameraAllowedState(true);
                      } else {
                        setCameraPermissionError(res.errorMessage || "Camera permission denied.");
                      }
                    }}
                    className="px-3 py-1 bg-rose-700 hover:bg-rose-600 text-white font-bold rounded-lg text-[10px] transition-colors cursor-pointer w-fit"
                  >
                    Retry Permission Request
                  </button>
                </div>
              </div>
            )}

            {/* PHYSICAL WEDGED LASER INPUT BARCODE BAR */}
            <form onSubmit={handleKeyboardSubmit} className="space-y-2">
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold text-slate-400 uppercase flex justify-between items-center">
                  <span>Wedge Input Terminal (Always Auto-Focused)</span>
                  <span className="text-indigo-400 animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    Lasers Ready
                  </span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                    <QrCode size={16} className="text-indigo-500 animate-pulse" />
                  </div>
                  <input
                    ref={inputRef}
                    type="text"
                    value={scannerInput}
                    onChange={e => setScannerInput(e.target.value)}
                    placeholder="Wedge-scanner LRN or ID scanned..."
                    className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 font-mono text-xs font-bold text-white rounded-xl pl-10 pr-24 py-3 outline-none"
                  />
                  <div className="absolute inset-y-1 right-1.5 flex gap-1">
                    {/* Trigger mock scan button */}
                    <button
                      type="button"
                      onClick={triggerMockScanRandomStudent}
                      className="px-2.5 bg-slate-900 hover:bg-slate-800 text-indigo-400 border border-slate-800 rounded-lg text-[10px] font-black uppercase tracking-tight transition-all cursor-pointer"
                      title="Trigger Simulated Scan of a Random Student Card"
                    >
                      Mock Chime
                    </button>
                    <button
                      type="submit"
                      className="px-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-black uppercase tracking-tight transition-all cursor-pointer"
                    >
                      Register
                    </button>
                  </div>
                </div>
              </div>
            </form>

            {recentScanError && (
              <div className="p-3 bg-rose-950/40 border border-rose-900/20 text-rose-300 rounded-xl text-xs flex gap-1.5 animate-bounce">
                <AlertTriangle size={14} className="shrink-0 text-rose-400 mt-0.5" />
                <span>{recentScanError}</span>
              </div>
            )}

            {/* REAL-TIME CHIME ANIMATION CARD POPUP FOR LATEST SCANNED */}
            <AnimatePresence>
              {successAnimationStudent && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -5 }}
                  className="bg-slate-950 border-2 border-emerald-500/30 p-4 rounded-xl flex items-center gap-3 shadow-xl"
                >
                  <div className="w-12 h-12 bg-emerald-600/10 border border-emerald-500/20 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                    {successAnimationStudent.avatar ? (
                      <img src={successAnimationStudent.avatar} alt="Scanned Student" className="w-full h-full object-cover" />
                    ) : (
                      <User size={20} className="text-emerald-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-mono text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle size={11} />
                      <span>Registration Chime Success</span>
                    </p>
                    <h4 className="text-xs font-black text-white truncate uppercase">
                      {successAnimationStudent.name}
                    </h4>
                    <p className="text-[9px] text-slate-400 font-mono">
                      LRN: {successAnimationStudent.lrn || 'N/A'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-[10px] bg-emerald-500/15 text-emerald-400 font-black px-2.5 py-1 rounded-md border border-emerald-500/20">
                      SUCCESS
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* LOGS FEED AND STATS BOARD */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* DAILY STATS BLOCK CHIPS */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center space-y-1">
              <p className="text-[9px] font-mono font-black text-slate-500 uppercase tracking-widest">
                CLASS ROSTER
              </p>
              <h4 className="text-xl font-black text-slate-100 font-mono">
                {stats.totalRoster}
              </h4>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center space-y-1">
              <p className="text-[9px] font-mono font-black text-emerald-500 uppercase tracking-widest">
                PRESENT
              </p>
              <h4 className="text-xl font-black text-emerald-400 font-mono">
                {stats.presentCount}
              </h4>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center space-y-1">
              <p className="text-[9px] font-mono font-black text-amber-500 uppercase tracking-widest">
                LATE
              </p>
              <h4 className="text-xl font-black text-amber-400 font-mono">
                {stats.lateCount}
              </h4>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center space-y-1">
              <p className="text-[9px] font-mono font-black text-fuchsia-500 uppercase tracking-widest">
                WENT HOME
              </p>
              <h4 className="text-xl font-black text-fuchsia-400 font-mono">
                {stats.leftCount}
              </h4>
            </div>

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl text-center space-y-1 col-span-2 sm:col-span-1">
              <p className="text-[9px] font-mono font-black text-indigo-400 uppercase tracking-widest">
                ATTENDANCE
              </p>
              <h4 className="text-xl font-black text-indigo-300 font-mono">
                {stats.rate}%
              </h4>
            </div>
          </div>

          {/* ATTENDANCE SCANNED REGISTER LOGS FEED */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[415px]">
            {/* Header section */}
            <div className="p-4 bg-slate-900 border-b border-slate-800/60 flex items-center justify-between shrink-0">
              <h3 className="text-xs font-mono font-black uppercase tracking-wider text-slate-350 flex items-center gap-1.5">
                <Users size={14} className="text-indigo-400" />
                <span>Attendance scanned chimes register ({scanLogs.length})</span>
              </h3>
              
              {/* Optional export button */}
              <button
                onClick={() => {
                  if (scanLogs.length === 0) {
                    alert("No logs to export. Register check-ins first.");
                    return;
                  }
                  let csv = "ID,Student Name,LRN,Classroom,Timestamp,Status\n";
                  scanLogs.forEach(l => {
                    const time = l.timestamp.toLocaleTimeString();
                    csv += `"${l.studentId}","${l.studentName}","${l.studentLrn}","${l.classroomName}","${time}","${l.status === 'P' ? 'PRESENT' : 'LATE'}"\n`;
                  });
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `QR_Attendance_Logs_${selectedDate}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="py-1.5 px-2.5 bg-slate-950 hover:bg-slate-850 text-slate-300 rounded-lg text-[10px] font-bold border border-slate-800 flex items-center gap-1 cursor-pointer transition-all"
              >
                <Download size={11} />
                <span>Export CSV</span>
              </button>
            </div>

            {/* Scrollable logs list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {scanLogs.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 space-y-2">
                  <div className="p-3 bg-slate-950 rounded-full text-slate-700 border border-slate-850">
                    <QrCode size={24} />
                  </div>
                  <p className="text-xs font-bold text-slate-400">Scan student cards to see logs here</p>
                  <p className="text-[10px] text-slate-500 max-w-xs leading-relaxed">
                    Check-in logs registers live as cards are parsed. Connect a 2"x2" laser QR scan gun and click in the focused input to begin.
                  </p>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {scanLogs.map((log) => (
                    <motion.div
                      key={log.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      className="bg-slate-950/70 border border-slate-850 hover:border-slate-800 p-3 rounded-xl flex items-center gap-3 transition-colors"
                    >
                      {/* Avatar preview */}
                      <div className="w-10 h-10 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-center overflow-hidden shrink-0">
                        {log.avatar ? (
                          <img src={log.avatar} alt={log.studentName} className="w-full h-full object-cover" />
                        ) : (
                          <User size={16} className="text-slate-600" />
                        )}
                      </div>

                      {/* Name/Lrn/Class Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline gap-1.5">
                          <h4 className="text-xs font-extrabold text-slate-200 truncate uppercase">
                            {log.studentName}
                          </h4>
                          <span className="text-[9px] text-slate-500 font-mono truncate shrink-0">
                            {log.classroomName}
                          </span>
                        </div>
                        <p className="text-[9px] text-slate-500 font-mono">
                          LRN: {log.studentLrn} • <span className="text-indigo-400 font-bold">{log.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                        </p>
                      </div>

                      {/* Status indicator badge */}
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider ${
                          log.status === 'P'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : log.status === 'T'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                              : log.status === 'L'
                                ? 'bg-fuchsia-500/10 text-fuchsia-400 border border-fuchsia-500/20'
                                : 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                        }`}>
                          {log.status === 'P' ? 'Present' : log.status === 'T' ? 'Late' : log.status === 'L' ? 'Went Home' : 'Excused'}
                        </span>

                        {/* Revert register attendance */}
                        <button
                          onClick={() => handleRemoveLog(log)}
                          className="p-1 text-slate-650 hover:text-rose-400 hover:bg-rose-950/20 rounded transition-all cursor-pointer"
                          title="Revert check-in registration log"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* QUICK INSTRUCTIONS FOOTER GUIDE PANEL */}
      <div className="p-5 bg-slate-900/60 border border-slate-800 rounded-2xl flex flex-col md:flex-row gap-4 items-start md:items-center">
        <HelpCircle size={32} className="text-indigo-400 shrink-0 mt-0.5 md:mt-0" />
        <div className="space-y-1">
          <h4 className="text-xs font-black text-slate-200 uppercase tracking-tight">
            Comprehensive Laser / Wedge QR Code Gun Scanner Support
          </h4>
          <p className="text-xs text-slate-450 leading-relaxed">
            Most physical scanners act as a Keyboard Wedge. The input text field on this page remains autofocused automatically so you can scan sequentially without clicking or touching your computer. For webcams, click the "Initiate Camera" button to toggle the live viewfinder, then target the 2"x2" pass cards accordingly.
          </p>
        </div>
      </div>
    </div>
  );
}
