import React, { useMemo, useState, useEffect } from 'react';
import { 
  Activity, 
  Shield, 
  Clock, 
  Award, 
  DollarSign, 
  AlertTriangle, 
  CheckCircle2, 
  Search, 
  Plus, 
  Trash2, 
  Printer, 
  X, 
  ChevronRight, 
  BookOpen, 
  Users, 
  Briefcase,
  HelpCircle,
  Save,
  FileText
} from 'lucide-react';
import { db, collection, onSnapshot, doc, setDoc } from '../lib/firebase';
import { UserProfile } from '../types';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface ClassTile {
  id: string;
  label: string;
  color: string;
  type: 'graded' | 'additional';
  teacherId: string;
  teacherIds?: string[];
}

interface ScheduleCell {
  id: string;
  content: string;
  color: string;
}

interface ClassSection {
  id: string;
  level: string;
  grade: string;
  section: string;
  adviserId: string;
  coAdviserId: string;
  tiles: ClassTile[];
  gridData: Record<string, ScheduleCell>;
  startTime: string;
  globalTimeMode: number;
}

interface Props {
  teachers: UserProfile[];
  level?: string;
  scheduleData?: any;
}

interface TRA {
  id: string;
  description: string;
  minutes: number;
}

interface TeacherWorkloadConfig {
  remediationMinutes: number;
  tras: TRA[];
  overloadCompensation: 'pay' | 'vsc';
  hourlyRate: number;
}

const STANDARD_TRAS = [
  { id: 'planning', name: 'Domain 1: Curriculum Planning (DLL/DLP Prep)' },
  { id: 'delivery', name: 'Domain 2: Curriculum Delivery (Materials/Intervention)' },
  { id: 'assessment', name: 'Domain 3: Assessment (TOS/Checking/Recording)' },
  { id: 'homeroom', name: 'Domain 4: Homeroom Guidance & Records Mgt.' },
  { id: 'coord-subject', name: 'Subject Area / Grade Level Coordinator' },
  { id: 'coord-remediation', name: 'Remediation / Learning Recovery Teacher' },
  { id: 'coord-coach', name: 'School Sports / Journalism Coach / Co-Curricular' },
  { id: 'custom', name: 'Other Authorized Teaching-Related Assignment...' },
];

function getDeployedLevelGroup(lvl: string | undefined): 'Kinder' | 'Elementary' | 'JHS' | 'SHS' | null {
  if (!lvl) return null;
  const lower = lvl.toLowerCase();
  if (lower.includes('kinder')) return 'Kinder';
  if (lower.includes('primary') || lower.includes('intermediate') || lower.includes('elementary') || lower.includes('elem')) return 'Elementary';
  if (lower.includes('jhs') || lower.includes('junior')) return 'JHS';
  if (lower.includes('shs') || lower.includes('senior')) return 'SHS';
  return null;
}

export default function LoadComputationMatrix({ teachers, level }: Props) {
  const [allClasses, setAllClasses] = useState<ClassSection[]>([]);
  const [scheduleSettings, setScheduleSettings] = useState<any>(null);
  const [workloadConfigs, setWorkloadConfigs] = useState<Record<string, TeacherWorkloadConfig>>({});
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState<string>('');
  
  // TRA Form States
  const [selectedTraId, setSelectedTraId] = useState<string>('lis');
  const [customTraName, setCustomTraName] = useState<string>('');
  const [traMinutes, setTraMinutes] = useState<number>(60);
  
  // Print Modal State
  const [isPrintModalOpen, setIsPrintModalOpen] = useState<boolean>(false);
  const [printTeacherId, setPrintTeacherId] = useState<string>('');

  useEffect(() => {
    const unsubscribeSchedules = onSnapshot(collection(db, 'schedules'), (snap) => {
      const data = snap.docs.map(doc => {
        const cls = { id: doc.id, ...doc.data() } as ClassSection;
        if (cls.tiles) {
          cls.tiles = cls.tiles.map(tile => {
            if (tile.label && tile.label.toUpperCase().includes('ESP')) {
              return { ...tile, type: 'graded' };
            }
            return tile;
          });
        }
        return cls;
      });
      setAllClasses(data);
    });
    
    const unsubscribeSettings = onSnapshot(doc(db, 'settings', 'schedule'), (snap) => {
      if (snap.exists()) {
        setScheduleSettings(snap.data());
      }
    });

    const unsubscribeWorkloads = onSnapshot(collection(db, 'workloads'), (snap) => {
      const configs: Record<string, TeacherWorkloadConfig> = {};
      snap.docs.forEach(doc => {
        configs[doc.id] = doc.data() as TeacherWorkloadConfig;
      });
      setWorkloadConfigs(configs);
    });
    
    return () => {
      unsubscribeSchedules();
      unsubscribeSettings();
      unsubscribeWorkloads();
    };
  }, []);

  const filteredClasses = useMemo(() => {
    let classesToProcess = [...allClasses];
    
    if (scheduleSettings && scheduleSettings.templates) {
      const templateClasses = scheduleSettings.templates.map((t: any) => ({
        id: t.id || `${t.gradeSection}_${t.subject}`,
        level: t.level || 'JHS',
        grade: t.gradeSection,
        section: t.gradeSection,
        adviserId: t.teacherId || '',
        coAdviserId: '',
        tiles: t.tiles || [],
        gridData: t.gridData || {},
        globalTimeMode: t.globalTimeMode || 60,
        startTime: t.startTime || '07:30'
      }));
      classesToProcess = [...classesToProcess, ...templateClasses];
    }
    
    if (!level) return classesToProcess;
    const targetGroup = getDeployedLevelGroup(level);
    if (!targetGroup) return classesToProcess;
    return classesToProcess.filter(c => getDeployedLevelGroup(c.level) === targetGroup);
  }, [allClasses, scheduleSettings, level]);

  const filteredTeachers = useMemo(() => {
    const list = teachers.filter(t => {
      if (t.role !== 'teacher') return false;
      if (level) {
        const targetGroup = getDeployedLevelGroup(level);
        if (targetGroup) {
          const hasMatch = t.deployedLevels?.some(dl => getDeployedLevelGroup(dl) === targetGroup);
          if (!hasMatch) return false;
        }
      }
      return true;
    });

    if (!searchTerm) return list;
    return list.filter(t => 
      (t.displayName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.email || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [teachers, level, searchTerm]);

  // Set default selected teacher when directory updates
  useEffect(() => {
    if (filteredTeachers.length > 0 && !selectedTeacherId) {
      setSelectedTeacherId(filteredTeachers[0].uid);
    }
  }, [filteredTeachers, selectedTeacherId]);

  // Comprehensive Teacher Load Calculation
  const teacherLoadData = useMemo(() => {
    const data: Record<string, {
      classroomMinutes: number;
      classDetails: { className: string; subject: string; sessions: number; minutesPerSession: number; totalMinutes: number }[];
      advisoryClasses: string[];
      advisoryMinutes: number;
      remediationMinutes: number;
      traMinutes: number;
      tras: TRA[];
      totalTeachingMinutes: number;
      status: 'Underload' | 'Full Load' | 'Overload';
      excessMinutes: number;
      unservedMinutes: number;
      overloadCompensation: 'pay' | 'vsc';
      hourlyRate: number;
    }> = {};

    // 1. Initialize for all teachers
    teachers.forEach(t => {
      const config = workloadConfigs[t.uid] || {
        remediationMinutes: 0,
        tras: [],
        overloadCompensation: 'pay',
        hourlyRate: 180
      };

      data[t.uid] = {
        classroomMinutes: 0,
        classDetails: [],
        advisoryClasses: [],
        advisoryMinutes: 0,
        remediationMinutes: config.remediationMinutes || 0,
        traMinutes: (config.tras || []).reduce((acc, curr) => acc + curr.minutes, 0),
        tras: config.tras || [],
        totalTeachingMinutes: 0,
        status: 'Underload',
        excessMinutes: 0,
        unservedMinutes: 0,
        overloadCompensation: config.overloadCompensation || 'pay',
        hourlyRate: config.hourlyRate || 180
      };
    });

    // 2. Parse all schedules
    filteredClasses.forEach(c => {
      let minutesPerSession = c.globalTimeMode;
      if (!minutesPerSession) {
        const cGroup = getDeployedLevelGroup(c.level);
        if (cGroup === 'SHS') {
          minutesPerSession = 60;
        } else if (cGroup === 'Kinder') {
          minutesPerSession = 60;
        } else if (cGroup === 'Elementary') {
          const lvlLower = (c.level || '').toLowerCase();
          if (lvlLower.includes('primary')) {
            minutesPerSession = 40;
          } else {
            minutesPerSession = 45;
          }
        } else {
          minutesPerSession = 45; // Default JHS
        }
      }
      
      // Class Advising Duty identification
      if (c.adviserId && data[c.adviserId]) {
        const label = `${c.grade} - ${c.section}`;
        if (!data[c.adviserId].advisoryClasses.includes(label)) {
          data[c.adviserId].advisoryClasses.push(label);
          // Add 300 minutes (5 hours) per week fixed credit
          data[c.adviserId].advisoryMinutes += 300; 
        }
      }

      // Check co-adviser for JHS
      if (c.coAdviserId && data[c.coAdviserId]) {
        const label = `${c.grade} - ${c.section} (Co-Adviser)`;
        if (!data[c.coAdviserId].advisoryClasses.includes(label)) {
          data[c.coAdviserId].advisoryClasses.push(label);
        }
      }

      c.tiles?.forEach(tile => {
        const teacherIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
        teacherIds.forEach(tId => {
          if (!tId || !data[tId]) return;

          let sessionCount = 0;
          Object.values(c.gridData || {}).forEach(cell => {
            const match = cell.content && tile.label && cell.content.trim().toLowerCase() === tile.label.trim().toLowerCase();
            if (match) {
              sessionCount++;
            }
          });

          if (sessionCount > 0) {
            const totalMins = sessionCount * minutesPerSession;
            const isHomeroom = tile.label && tile.label.toLowerCase().includes('homeroom');

            if (isHomeroom) {
              // Homeroom be considered as Ancillary (Adviser)
              data[tId].advisoryMinutes += totalMins;
              const advisoryLabel = `${c.grade} - ${c.section} (Homeroom)`;
              if (!data[tId].advisoryClasses.includes(advisoryLabel)) {
                data[tId].advisoryClasses.push(advisoryLabel);
              }
            } else {
              data[tId].classroomMinutes += totalMins;
              data[tId].classDetails.push({
                className: `${c.grade} - ${c.section}`,
                subject: tile.label,
                sessions: sessionCount,
                minutesPerSession,
                totalMinutes: totalMins
              });
            }
          }
        });
      });
    });

    // 3. Compute final aggregates, status, and variances
    teachers.forEach(t => {
      const tData = data[t.uid];
      if (!tData) return;

      // Base teaching load = actual teaching + advising credit + remediation minutes
      tData.totalTeachingMinutes = tData.classroomMinutes + tData.advisoryMinutes + tData.remediationMinutes;

      const targetMinutes = 1800; // 30 hours per week (6 hours per day)
      
      if (tData.totalTeachingMinutes < targetMinutes) {
        tData.status = 'Underload';
        tData.unservedMinutes = targetMinutes - tData.totalTeachingMinutes;
        tData.excessMinutes = 0;
      } else if (tData.totalTeachingMinutes === targetMinutes) {
        tData.status = 'Full Load';
        tData.unservedMinutes = 0;
        tData.excessMinutes = 0;
      } else {
        tData.status = 'Overload';
        tData.unservedMinutes = 0;
        tData.excessMinutes = tData.totalTeachingMinutes - targetMinutes;
      }
    });

    return data;
  }, [filteredClasses, teachers, workloadConfigs]);

  const selectedTeacherData = useMemo(() => {
    return teacherLoadData[selectedTeacherId] || null;
  }, [teacherLoadData, selectedTeacherId]);

  const selectedTeacherProfile = useMemo(() => {
    return teachers.find(t => t.uid === selectedTeacherId) || null;
  }, [teachers, selectedTeacherId]);

  // Update workload parameters
  const updateWorkloadConfig = async (teacherId: string, updates: Partial<TeacherWorkloadConfig>) => {
    const currentConfig = workloadConfigs[teacherId] || {
      remediationMinutes: 0,
      tras: [],
      overloadCompensation: 'pay',
      hourlyRate: 180
    };
    
    const newConfig = { ...currentConfig, ...updates };
    setWorkloadConfigs(prev => ({
      ...prev,
      [teacherId]: newConfig
    }));

    try {
      await setDoc(doc(db, 'workloads', teacherId), newConfig);
    } catch (err) {
      console.error("Error writing workload config to Firestore:", err);
    }
  };

  // Add TRA
  const handleAddTra = () => {
    if (!selectedTeacherId) return;
    
    let description = '';
    if (selectedTraId === 'custom') {
      if (!customTraName.trim()) return;
      description = customTraName.trim();
    } else {
      const match = STANDARD_TRAS.find(item => item.id === selectedTraId);
      description = match ? match.name : 'Teaching-Related Assignment';
    }

    const currentTras = selectedTeacherData?.tras || [];
    const newTra: TRA = {
      id: `tra_${Date.now()}`,
      description,
      minutes: Number(traMinutes)
    };

    updateWorkloadConfig(selectedTeacherId, {
      tras: [...currentTras, newTra]
    });

    setCustomTraName('');
    setTraMinutes(60);
  };

  // Remove TRA
  const handleRemoveTra = (traId: string) => {
    if (!selectedTeacherId) return;
    const currentTras = selectedTeacherData?.tras || [];
    const updatedTras = currentTras.filter(item => item.id !== traId);
    updateWorkloadConfig(selectedTeacherId, {
      tras: updatedTras
    });
  };

  const handleExportAuditPDF = () => {
    if (!selectedTeacherId || !selectedTeacherData || !selectedTeacherProfile) return;

    const doc = new jsPDF();
    const p = selectedTeacherProfile;
    const d = selectedTeacherData;

    // Header
    doc.setFontSize(10);
    doc.text('Republic of the Philippines', 105, 15, { align: 'center' });
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('DEPARTMENT OF EDUCATION', 105, 22, { align: 'center' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`Schools Division Office - ${level || 'JHS'} Department`, 105, 27, { align: 'center' });
    
    doc.setLineWidth(0.5);
    doc.line(20, 32, 190, 32);

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text("TEACHER'S WORKLOAD AUDIT REPORT", 105, 42, { align: 'center' });
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text('CONFORMING TO DEPED ORDER NO. 005, S. 2024', 105, 47, { align: 'center' });

    // Teacher Info
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('TEACHER INFORMATION', 20, 60);
    doc.setFont('helvetica', 'normal');
    
    autoTable(doc, {
      startY: 65,
      body: [
        ['Name:', p.displayName || 'N/A', 'Employee ID:', p.employeeNumber || 'N/A', 'Faculty ID:', p.facultyId || 'N/A'],
        ['Email:', p.email || 'N/A', 'Department:', level || 'JHS'],
        ['Status:', d.status, 'Total Load:', `${d.totalTeachingMinutes} mins/week`],
      ],
      theme: 'plain',
      styles: { fontSize: 9, cellPadding: 2 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 30 }, 2: { fontStyle: 'bold', cellWidth: 30 } }
    });

    // Scheduled Classes
    const lastY = (doc as any).lastAutoTable?.finalY || 65;
    doc.setFont('helvetica', 'bold');
    doc.text('I. SCHEDULED INSTRUCTIONAL CLASSES', 20, lastY + 10);
    
    autoTable(doc, {
      startY: lastY + 15,
      head: [['Class / Section', 'Subject', 'Sessions', 'Mins/Session', 'Total']],
      body: d.classDetails.map(c => [
        c.className,
        c.subject,
        c.sessions,
        c.minutesPerSession,
        `${c.totalMinutes}m`
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [220, 220, 220], textColor: 0, fontStyle: 'bold' }
    });

    // Workload Summary
    const lastY2 = (doc as any).lastAutoTable?.finalY || lastY + 20;
    doc.setFont('helvetica', 'bold');
    doc.text('II. WORKLOAD SUMMARY (MINUTES/WEEK)', 20, lastY2 + 10);
    
    autoTable(doc, {
      startY: lastY2 + 15,
      head: [['Component', 'Duration', 'Description']],
      body: [
        ['Classroom Teaching', `${d.classroomMinutes}m`, 'Direct instruction as per school program'],
        ['Advising Credit', `${d.advisoryMinutes}m`, d.advisoryMinutes > 0 ? `Adviser of: ${d.advisoryClasses.join(', ')}` : 'No advisory assignment'],
        ['Remediation/Enhancement', `${d.remediationMinutes}m`, 'Integrated specialized learning support'],
        ['TOTAL WORKLOAD', `${d.totalTeachingMinutes}m`, d.status],
      ],
      styles: { fontSize: 8 },
      headStyles: { fillColor: [220, 220, 220], textColor: 0, fontStyle: 'bold' }
    });

    // TRAs
    if (d.tras.length > 0) {
      const lastY3 = (doc as any).lastAutoTable?.finalY || lastY2 + 20;
      doc.setFont('helvetica', 'bold');
      doc.text('III. TEACHING-RELATED ASSIGNMENTS (TRAs)', 20, lastY3 + 10);
      
      autoTable(doc, {
        startY: lastY3 + 15,
        head: [['Assignment Description', 'Weekly Minutes']],
        body: d.tras.map(t => [t.description, `${t.minutes}m`]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [220, 220, 220], textColor: 0, fontStyle: 'bold' }
      });
    }

    // Signatures
    let finalY = (doc as any).lastAutoTable?.finalY || 200;
    
    // Check if we need a new page for signatures (A4 height is ~297mm)
    if (finalY > 240) {
      doc.addPage();
      finalY = 20;
    }

    doc.setFontSize(8);
    const sigY = finalY + 15;
    doc.text('Certified Correct:', 20, sigY);
    doc.line(20, sigY + 15, 80, sigY + 15);
    doc.text(p.displayName || '', 50, sigY + 19, { align: 'center' });
    doc.text('Teacher', 50, sigY + 23, { align: 'center' });

    doc.text('Verified By:', 120, sigY);
    doc.line(120, sigY + 15, 180, sigY + 15);
    doc.text('School Principal / Head', 150, sigY + 19, { align: 'center' });

    doc.save(`${p.displayName?.replace(/\s+/g, '_')}_Workload_Audit.pdf`);
  };

  const formatMinutesToHours = (minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (mins === 0) return `${hours} hrs`;
    return `${hours}h ${mins}m`;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24">
      {/* 1. Legal & Policy Mandates Header */}
      <div id="policy-header" className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl -mr-20 -mt-20"></div>
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl -ml-20 -mb-20"></div>

        <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border-b border-slate-800 pb-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full text-xs font-semibold tracking-wide">
              <Shield size={14} /> Official DepEd Policy Engine
            </div>
            <h1 className="text-3xl font-black text-slate-100 tracking-tight flex items-center gap-3">
              <Activity className="text-blue-500" size={32} /> Workload Audit (DO 005, s. 2024)
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
              Streamlined monitoring of the 6+2 hour daily requirement. Automated auditing of instructional loads, 
              approved ancillary domains, and teaching-related assignments strictly incidental to normal duties.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs font-mono font-bold border border-slate-700/60 shadow-sm">
              RA 4670 (Magna Carta)
            </span>
            <span className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs font-mono font-bold border border-slate-700/60 shadow-sm">
              DO 005, s. 2024
            </span>
            <span className="px-3 py-1.5 bg-slate-800 text-slate-300 rounded-lg text-xs font-mono font-bold border border-slate-700/60 shadow-sm">
              DM 053, s. 2024
            </span>
          </div>
        </div>

        {/* Workload Splits Rules Row */}
        <div className="relative grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl">
                <BookOpen size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-200">Classroom Teaching</h3>
                <p className="text-[11px] text-slate-500">6 hours/day (1,800 mins/week)</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Standard instructional limit. Includes actual class teaching, fixed Class Advising Duty credit (+300 mins/week), and scheduled remedial classes.
            </p>
          </div>

          <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl">
                <Briefcase size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-200">Ancillary Tasks</h3>
                <p className="text-[11px] text-emerald-500/80">2 hours/day (600 mins/week)</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Fixed daily duration for grading, checking, and prep. Can be completed off-site. No accomplishment report required under DO 005.
            </p>
          </div>

          <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800/80 space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-purple-500/10 text-purple-400 rounded-xl">
                <Clock size={20} />
              </div>
              <div>
                <h3 className="text-sm font-black text-slate-200">Workload Variance</h3>
                <p className="text-[11px] text-purple-400/80">Underload vs Overload</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Underloaded teachers must perform proportionate TRAs. Overloads earn minimum 25% premium pay or Vacation Service Credits.
            </p>
          </div>
        </div>
      </div>

      {/* 2. Main Workspace (Directory + Diagnostic Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Directory Column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-black text-slate-200 tracking-tight flex items-center gap-2">
                <Users size={18} className="text-blue-500" /> Personnel Directory
              </h2>
              <span className="px-2.5 py-1 bg-slate-800 border border-slate-700/50 text-slate-400 rounded-full font-mono text-[10px] font-bold">
                {filteredTeachers.length} Active
              </span>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
              <input
                type="text"
                placeholder="Search teacher..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-slate-950/60 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20 transition-all font-medium"
              />
            </div>

            {/* Teacher Items List */}
            <div className="space-y-1.5 max-h-[750px] lg:max-h-[800px] xl:max-h-[850px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
              {filteredTeachers.map(t => {
                const tData = teacherLoadData[t.uid];
                const totalMinutes = tData?.totalTeachingMinutes || 0;
                const status = tData?.status || 'Underload';
                const isSelected = t.uid === selectedTeacherId;

                let statusColor = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
                if (status === 'Full Load') statusColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
                if (status === 'Overload') statusColor = 'text-rose-500 bg-rose-500/10 border-rose-500/20';

                return (
                  <button
                    key={t.uid}
                    onClick={() => setSelectedTeacherId(t.uid)}
                    className={`w-full text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-3 group relative ${
                      isSelected 
                        ? 'bg-blue-600/10 border-blue-500/50 shadow-md shadow-blue-500/5' 
                        : 'bg-slate-950/30 border-slate-800/60 hover:bg-slate-800/40 hover:border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {/* Initials avatar */}
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-[10px] transition-colors ${
                        isSelected ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-300 group-hover:bg-slate-700'
                      }`}>
                        {(t.displayName || 'U').split(' ').map(n => n[0]).slice(0, 2).join('')}
                      </div>
                      <div className="space-y-0.5">
                        <h4 className={`text-xs font-black transition-colors leading-tight ${isSelected ? 'text-blue-400' : 'text-slate-200'}`}>
                          {t.displayName || 'Unknown Teacher'}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[9.5px] text-slate-500 font-mono font-medium">
                          <span>{formatMinutesToHours(totalMinutes)} weekly</span>
                          <span>•</span>
                          <span>{tData?.classroomMinutes ? `${tData.classDetails.reduce((a,c) => a + c.sessions, 0)} sessions` : 'No classes'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      <span className={`px-1.5 py-0.5 border rounded text-[9px] font-extrabold tracking-wide ${statusColor}`}>
                        {status}
                      </span>
                      <ChevronRight size={12} className={`text-slate-600 transition-transform ${isSelected ? 'translate-x-1 text-blue-500' : 'group-hover:translate-x-0.5'}`} />
                    </div>
                  </button>
                );
              })}

              {filteredTeachers.length === 0 && (
                <div className="text-center py-8 text-slate-500 text-xs font-bold bg-slate-950/20 border border-slate-800/50 rounded-2xl">
                  No teachers found
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Diagnostic Panel Column */}
        <div className="lg:col-span-8 space-y-6">
          {selectedTeacherProfile && selectedTeacherData ? (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl shadow-xl overflow-hidden animate-fade-in">
              
              {/* Profile Card Header */}
              <div className="bg-slate-950/40 p-6 border-b border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center font-black text-white text-lg shadow-inner">
                    {(selectedTeacherProfile.displayName || 'U').split(' ').map(n => n[0]).slice(0, 2).join('')}
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-xl font-black text-white tracking-tight leading-none">
                      {selectedTeacherProfile.displayName}
                    </h2>
                    <p className="text-xs text-slate-400 font-medium">
                      {selectedTeacherProfile.email}
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <span className="px-2 py-0.5 bg-slate-800 border border-slate-700/60 rounded-md text-[9px] font-bold text-slate-300 font-mono">
                        ID: {selectedTeacherProfile.employeeNumber || 'N/A'} | Faculty ID: {selectedTeacherProfile.facultyId || 'N/A'}
                      </span>
                      <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-md text-[9px] font-bold text-blue-400 uppercase font-mono">
                        {level || 'JHS'} DEPLOYED
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportAuditPDF}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/30 text-xs font-bold text-white rounded-xl transition-all shadow-sm active:scale-95"
                  >
                    <FileText size={14} /> Export Audit PDF
                  </button>
                  <button
                    onClick={() => {
                      setPrintTeacherId(selectedTeacherId);
                      setIsPrintModalOpen(true);
                    }}
                    className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-xs font-bold text-slate-200 rounded-xl transition-all shadow-sm active:scale-95"
                  >
                    <Printer size={14} /> Print DO 005-A Form
                  </button>
                </div>
              </div>

              {/* Sub-panels container */}
              <div className="p-6 sm:p-8 space-y-8">
                
                {/* Visual Gauge of Workload Progress */}
                <div className="bg-slate-950/40 p-5 rounded-2xl border border-slate-800/80 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-slate-200">Weekly Workload Progress</h3>
                      <p className="text-[11px] text-slate-500">Goal: 1,800 minutes (30 hours) classroom teaching load baseline</p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-black text-slate-100 font-mono">
                        {selectedTeacherData.totalTeachingMinutes}
                      </span>
                      <span className="text-xs text-slate-500 font-mono"> / 1,800 mins</span>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5">
                    <div className="w-full bg-slate-800 rounded-full h-3.5 overflow-hidden p-[2px] border border-slate-700/30">
                      <div 
                        className={`h-full rounded-full transition-all duration-500 ${
                          selectedTeacherData.status === 'Underload' 
                            ? 'bg-amber-500' 
                            : selectedTeacherData.status === 'Full Load' 
                            ? 'bg-emerald-500' 
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${Math.min(100, (selectedTeacherData.totalTeachingMinutes / 1800) * 100)}%` }}
                      ></div>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono font-bold uppercase tracking-wider">
                      <span>0 mins</span>
                      <span className="text-slate-400">Baseline Target (1,800 mins)</span>
                      <span>2,400 mins (Cap)</span>
                    </div>
                  </div>

                  {/* Quick status message */}
                  <div className={`p-3 rounded-xl border flex items-start gap-3 text-xs leading-relaxed ${
                    selectedTeacherData.status === 'Underload'
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-300'
                      : selectedTeacherData.status === 'Full Load'
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                      : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
                  }`}>
                    {selectedTeacherData.status === 'Underload' && (
                      <>
                        <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={16} />
                        <div>
                          <span className="font-extrabold block">Underload Detected</span>
                          This teacher is underloaded by <span className="font-extrabold font-mono text-white">{selectedTeacherData.unservedMinutes} minutes</span> ({formatMinutesToHours(selectedTeacherData.unservedMinutes)}). Under DO 005, you must assign Teaching-Related Assignments (TRAs) strictly proportionate to this remaining unserved duration.
                        </div>
                      </>
                    )}
                    {selectedTeacherData.status === 'Full Load' && (
                      <>
                        <CheckCircle2 className="text-emerald-500 flex-shrink-0 mt-0.5" size={16} />
                        <div>
                          <span className="font-extrabold block">Full Load Achieved</span>
                          Excellent! This teacher's scheduled workload perfectly matches the standard 1,800-minute DepEd baseline. No further corrective action or TRAs are required.
                        </div>
                      </>
                    )}
                    {selectedTeacherData.status === 'Overload' && (
                      <>
                        <AlertTriangle className="text-rose-500 flex-shrink-0 mt-0.5" size={16} />
                        <div>
                          <span className="font-extrabold block">Overload Status (Instructional Excess)</span>
                          This teacher has rendered <span className="font-extrabold font-mono text-white">{selectedTeacherData.excessMinutes} minutes</span> ({formatMinutesToHours(selectedTeacherData.excessMinutes)}) in excess of the standard baseline. 
                          {selectedTeacherData.totalTeachingMinutes > 2400 ? (
                            <span className="text-rose-400 block font-black mt-1 uppercase tracking-wide">
                              CRITICAL EXCEEDED ABSOLUTE CAP (8 HOURS/DAY MAX INSTRUCTIONAL LIMIT!)
                            </span>
                          ) : (
                            <span className="block mt-1">This overload is eligible for extra compensation in the form of Overload Pay (25% premium) or Vacation Service Credits (VSC).</span>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Subsections split */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  
                  {/* Left Column: Components of Teaching Load */}
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <BookOpen size={14} className="text-blue-500" /> Teaching Load Components
                      </h3>
                      
                      {/* Component 1: Classroom teaching from program */}
                      <div className="bg-slate-950/30 border border-slate-800/80 p-4 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="text-xs font-black text-slate-200">1. Scheduled Classes</span>
                          <span className="text-xs font-mono font-bold text-slate-400">{selectedTeacherData.classroomMinutes} mins/wk</span>
                        </div>
                        {selectedTeacherData.classDetails.length > 0 ? (
                          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                            {selectedTeacherData.classDetails.map((cDetail, index) => (
                              <div key={index} className="flex items-center justify-between p-2 bg-slate-900/60 rounded-xl border border-slate-800 text-[11px]">
                                <div className="space-y-0.5">
                                  <span className="font-extrabold text-slate-300 block">{cDetail.className}</span>
                                  <span className="text-slate-500">{cDetail.subject}</span>
                                </div>
                                <div className="text-right font-mono font-bold text-slate-400">
                                  <span>{cDetail.sessions} sessions × {cDetail.minutesPerSession}m</span>
                                  <span className="block text-slate-200 text-xs font-black">{cDetail.totalMinutes}m</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-4 text-slate-600 text-xs font-semibold">
                            No classes assigned in current schedule.
                          </div>
                        )}
                      </div>

                      {/* Component 2: Advising Credit */}
                      <div className="bg-slate-950/30 border border-slate-800/80 p-4 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-200 flex items-center gap-2">
                            2. Advising Credit
                          </span>
                          <span className="text-xs font-mono font-bold text-slate-400">+{selectedTeacherData.advisoryMinutes} mins/wk</span>
                        </div>
                        {selectedTeacherData.advisoryMinutes > 0 ? (
                          <div className="p-2 bg-emerald-500/5 border border-emerald-500/10 rounded-xl text-[11px] text-emerald-300/90 leading-normal">
                            <span className="font-extrabold block">Assigned Advisor of:</span>
                            {selectedTeacherData.advisoryClasses.join(', ')}
                            <p className="text-[10px] text-slate-500 mt-1">Automatic fixed 5-hour (300 mins) weekly workload credit rendered under DO 005.</p>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 leading-normal">
                            Not assigned as an advisory class head. Receives 0 credit.
                          </p>
                        )}
                      </div>

                      {/* Component 3: Remediation & Enhancement Classes */}
                      <div className="bg-slate-950/30 border border-slate-800/80 p-4 rounded-2xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black text-slate-200">3. Remediation / Enhancement</span>
                          <span className="text-xs font-mono font-bold text-blue-400">{selectedTeacherData.remediationMinutes} mins/wk</span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-normal">
                          Duly integrated remediation classes or specialized tutorials. Specify weekly minutes.
                        </p>
                        
                        <div className="flex items-center gap-3">
                          <input
                            type="range"
                            min="0"
                            max="600"
                            step="15"
                            value={selectedTeacherData.remediationMinutes}
                            onChange={(e) => updateWorkloadConfig(selectedTeacherId, { remediationMinutes: Number(e.target.value) })}
                            className="w-full h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
                          />
                          <input
                            type="number"
                            min="0"
                            max="600"
                            value={selectedTeacherData.remediationMinutes}
                            onChange={(e) => updateWorkloadConfig(selectedTeacherId, { remediationMinutes: Number(e.target.value) })}
                            className="w-16 p-1.5 bg-slate-950 border border-slate-850 text-center font-mono text-xs text-white rounded-lg outline-none"
                          />
                        </div>
                      </div>

                    </div>
                  </div>

                  {/* Right Column: Variance Corrective Action Plans & Compensation */}
                  <div className="space-y-6">
                    <div className="space-y-3">
                      <h3 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <Briefcase size={14} className="text-blue-500" /> Action & Compensation Plans
                      </h3>

                      {/* CASE A: Underload TRA Assignments */}
                      {selectedTeacherData.status === 'Underload' && (
                        <div className="bg-amber-500/5 border border-amber-500/20 p-4 rounded-2xl space-y-4">
                          <div className="space-y-1">
                            <span className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                              TRA Proportional Assignment
                            </span>
                            <p className="text-[10px] text-slate-400 leading-normal">
                              Assign Teaching-Related Assignments (TRAs) to safely absorb the unserved baseline of <span className="font-extrabold text-white">{selectedTeacherData.unservedMinutes} mins</span>.
                            </p>
                          </div>

                          {/* Prohibited Tasks Warning */}
                          <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl space-y-2">
                            <div className="flex items-center gap-2 text-[10px] font-black text-rose-400 uppercase tracking-widest">
                              <AlertTriangle size={12} /> Prohibited (DO 005, s. 2024)
                            </div>
                            <p className="text-[9px] text-slate-400 leading-relaxed italic">
                              Administrative tasks (Personnel Admin, Property Custodianship, Financial Mgt, MOOE, Canteen, DRRM, Feeding) must NOT be assigned as teacher ancillary tasks.
                            </p>
                          </div>

                          {/* Balance Progress tracker */}
                          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-slate-400">TRA Minutes Assigned:</span>
                              <span className="font-black text-slate-200 font-mono">
                                {selectedTeacherData.traMinutes} / {selectedTeacherData.unservedMinutes}m
                              </span>
                            </div>
                            <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                              <div 
                                className={`h-full rounded-full transition-all duration-300 ${
                                  selectedTeacherData.traMinutes === selectedTeacherData.unservedMinutes 
                                    ? 'bg-emerald-500' 
                                    : selectedTeacherData.traMinutes > selectedTeacherData.unservedMinutes 
                                    ? 'bg-rose-500' 
                                    : 'bg-amber-500'
                                }`}
                                style={{ width: `${Math.min(100, (selectedTeacherData.traMinutes / selectedTeacherData.unservedMinutes) * 100)}%` }}
                              ></div>
                            </div>
                            <div className="text-[9px] text-right font-extrabold tracking-wide">
                              {selectedTeacherData.traMinutes === selectedTeacherData.unservedMinutes && (
                                <span className="text-emerald-400">Strictly Balanced! ✓</span>
                              )}
                              {selectedTeacherData.traMinutes < selectedTeacherData.unservedMinutes && (
                                <span className="text-amber-400">Remaining Unassigned: {selectedTeacherData.unservedMinutes - selectedTeacherData.traMinutes} mins</span>
                              )}
                              {selectedTeacherData.traMinutes > selectedTeacherData.unservedMinutes && (
                                <span className="text-rose-400">Over-assigned by: {selectedTeacherData.traMinutes - selectedTeacherData.unservedMinutes} mins</span>
                              )}
                            </div>
                          </div>

                          {/* TRA List */}
                          {selectedTeacherData.tras.length > 0 && (
                            <div className="space-y-1.5 max-h-[140px] overflow-y-auto pr-1">
                              {selectedTeacherData.tras.map((tra) => (
                                <div key={tra.id} className="flex items-center justify-between p-2 bg-slate-950/40 rounded-xl border border-slate-850 text-[10px]">
                                  <div className="space-y-0.5 max-w-[70%]">
                                    <span className="font-extrabold text-slate-300 block leading-tight">{tra.description}</span>
                                    <span className="text-slate-500 font-mono">{tra.minutes} minutes/week</span>
                                  </div>
                                  <button
                                    onClick={() => handleRemoveTra(tra.id)}
                                    className="p-1.5 bg-slate-900 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-900/40 text-slate-500 hover:text-rose-400 rounded-lg transition-colors"
                                    title="Remove TRA"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Add TRA quick-form */}
                          <div className="bg-slate-950/30 p-3 rounded-xl border border-slate-850 space-y-3">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wide">Select Duty</label>
                              <select
                                value={selectedTraId}
                                onChange={(e) => setSelectedTraId(e.target.value)}
                                className="w-full p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 outline-none"
                              >
                                {STANDARD_TRAS.map(item => (
                                  <option key={item.id} value={item.id}>{item.name}</option>
                                ))}
                              </select>
                            </div>

                            {selectedTraId === 'custom' && (
                              <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wide font-mono">Custom Assignment Name</label>
                                <input
                                  type="text"
                                  placeholder="E.g., LAC Coordinator..."
                                  value={customTraName}
                                  onChange={(e) => setCustomTraName(e.target.value)}
                                  className="w-full p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs text-slate-300 outline-none"
                                />
                              </div>
                            )}

                            <div className="flex items-center gap-4">
                              <div className="flex-1 space-y-1">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wide font-mono">Weekly Minutes</label>
                                <input
                                  type="number"
                                  min="15"
                                  max="600"
                                  step="15"
                                  value={traMinutes}
                                  onChange={(e) => setTraMinutes(Number(e.target.value))}
                                  className="w-full p-2 bg-slate-950 border border-slate-800 rounded-lg text-xs font-mono text-slate-300 outline-none"
                                />
                              </div>
                              <div className="pt-5">
                                <button
                                  type="button"
                                  onClick={handleAddTra}
                                  className="flex items-center gap-1.5 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition-all shadow active:scale-95"
                                >
                                  <Plus size={14} /> Add Duty
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* CASE B: Overload Compensation details */}
                      {selectedTeacherData.status === 'Overload' && (
                        <div className="bg-rose-500/5 border border-rose-500/20 p-4 rounded-2xl space-y-4">
                          <span className="text-xs font-black text-rose-400 flex items-center gap-1.5">
                            Overload Policy Compensation
                          </span>
                          
                          <div className="flex items-center p-[2px] bg-slate-950 border border-slate-800 rounded-xl">
                            <button
                              onClick={() => updateWorkloadConfig(selectedTeacherId, { overloadCompensation: 'pay' })}
                              className={`flex-1 py-1.5 text-center text-xs font-bold rounded-lg transition-all ${
                                selectedTeacherData.overloadCompensation === 'pay'
                                  ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400 font-extrabold shadow-sm'
                                  : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              Overload Pay (25% Premium)
                            </button>
                            <button
                              onClick={() => updateWorkloadConfig(selectedTeacherId, { overloadCompensation: 'vsc' })}
                              className={`flex-1 py-1.5 text-center text-xs font-bold rounded-lg transition-all ${
                                selectedTeacherData.overloadCompensation === 'vsc'
                                  ? 'bg-purple-500/10 border border-purple-500/20 text-purple-400 font-extrabold shadow-sm'
                                  : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              Vacation Service Credits
                            </button>
                          </div>

                          {selectedTeacherData.overloadCompensation === 'pay' ? (
                            <div className="space-y-3">
                              <div className="flex items-center justify-between gap-4">
                                <div className="space-y-0.5">
                                  <span className="text-[10px] font-bold text-slate-400">Regular Hourly Rate:</span>
                                  <p className="text-[9px] text-slate-500">Configurable basic salary pay rate</p>
                                </div>
                                <div className="relative w-28">
                                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-500">₱</span>
                                  <input
                                    type="number"
                                    min="50"
                                    max="1000"
                                    value={selectedTeacherData.hourlyRate}
                                    onChange={(e) => updateWorkloadConfig(selectedTeacherId, { hourlyRate: Number(e.target.value) })}
                                    className="w-full pl-6 pr-2.5 py-1.5 bg-slate-950 border border-slate-800 text-right font-mono text-xs text-white rounded-lg outline-none"
                                  />
                                </div>
                              </div>

                              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-400">Estimated Weekly Premium Pay:</span>
                                <span className="text-sm font-black text-emerald-400 font-mono">
                                  {formatCurrency((selectedTeacherData.excessMinutes / 60) * selectedTeacherData.hourlyRate * 1.25)}
                                </span>
                              </div>
                              <p className="text-[9px] text-slate-500 leading-normal">
                                Calculated at 1.25 × Hourly Rate ({formatCurrency(selectedTeacherData.hourlyRate * 1.25)}/hr overload rate) for rendered instructional minutes in excess of the 30-hour baseline.
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-2">
                              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-850 flex items-center justify-between">
                                <span className="text-[11px] font-bold text-slate-400">VSC Rendered Weekly:</span>
                                <span className="text-sm font-black text-purple-400 font-mono">
                                  {(selectedTeacherData.excessMinutes / 60).toFixed(2)} hours
                                </span>
                              </div>
                              <p className="text-[9px] text-slate-500 leading-normal text-justify">
                                Accumulates service credits equivalent to approved instructional overload hours rendered beyond limits. credits can be utilized for approved absences or leave extensions in subsequent calendar periods.
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* CASE C: Balanced */}
                      {selectedTeacherData.status === 'Full Load' && (
                        <div className="bg-emerald-500/5 border border-emerald-500/10 p-4 rounded-2xl flex items-start gap-3">
                          <CheckCircle2 className="text-emerald-500 flex-shrink-0 mt-0.5" size={16} />
                          <div className="space-y-1">
                            <span className="text-xs font-black text-emerald-400 block">Balanced System Compliance</span>
                            <p className="text-[10px] text-slate-400 leading-normal">
                              This teacher is in full compliance with the 1,800-minute instructional weekly baseline specified under DepEd directives. No corrective actions are required!
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Fixed 2 Hours Ancillary tasks reference */}
                      <div className="bg-slate-950/20 border border-slate-850 p-4 rounded-2xl space-y-1.5">
                        <span className="text-xs font-black text-slate-300 flex items-center gap-1.5">
                          Fixed Ancillary Baseline (DO 005)
                        </span>
                        <div className="flex items-center justify-between font-mono text-[11px] font-bold text-slate-400">
                          <span>Weekly Ancillary Duration:</span>
                          <span className="text-slate-200">600 mins (10.0 hrs)</span>
                        </div>
                        <p className="text-[10px] text-slate-500 leading-normal text-justify">
                          Composed of lesson preparation, test design, paper grading, and incidentals. Performs flexibly inside or outside the school campus without requiring accomplishment logs.
                        </p>
                      </div>

                    </div>
                  </div>

                </div>

              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center shadow-xl flex flex-col items-center justify-center space-y-4">
              <Users size={48} className="text-slate-600 animate-pulse" />
              <div className="space-y-1">
                <h3 className="text-base font-black text-slate-300">No Teacher Selected</h3>
                <p className="text-xs text-slate-500 max-w-sm">
                  Please select a teaching professional from the directory on the left to review their detailed diagnostics under DO 005 guidelines.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. PRINT PREVIEW MODAL (DEPED FORM DO 005) */}
      {isPrintModalOpen && printTeacherId && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-4xl rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
            {/* Header / Actions toolbar */}
            <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-slate-200 font-extrabold text-sm">
                <FileText className="text-blue-500" size={18} /> Official Report Print Preview (DO 005 Compliance)
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold transition-all shadow"
                >
                  <Printer size={12} /> Send to Printer / PDF
                </button>
                <button
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-400 hover:text-slate-200 rounded-lg transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Print Area Content */}
            <div className="overflow-y-auto p-6 sm:p-10 bg-white text-slate-900 print:bg-white print:text-black" id="print-area">
              <style>{`
                @media print {
                  body * {
                    visibility: hidden;
                  }
                  #print-area, #print-area * {
                    visibility: visible;
                  }
                  #print-area {
                    position: absolute;
                    left: 0;
                    top: 0;
                    width: 100%;
                    padding: 0;
                    margin: 0;
                    background-color: white !important;
                    color: black !important;
                  }
                  .print-hidden {
                    display: none !important;
                  }
                }
              `}</style>
              
              {/* Official DepEd Header */}
              <div className="text-center space-y-1 pb-6 border-b-2 border-double border-slate-900">
                <p className="text-xs uppercase tracking-wide font-medium">Republic of the Philippines</p>
                <h2 className="text-base font-black uppercase tracking-wider">Department of Education</h2>
                <p className="text-[11px] text-slate-600 font-medium font-serif italic">Schools Division Office - {level || 'JHS'} Department</p>
                <div className="pt-3">
                  <h1 className="text-sm font-black uppercase tracking-widest border border-slate-900 px-4 py-1.5 inline-block font-sans">
                    TEACHER'S WORKLOAD AND COMPENSATIVE ANALYSIS REPORT
                  </h1>
                </div>
                <p className="text-[10px] text-slate-500 pt-1 font-mono">CONFORMING TO DEPED ORDER NO. 005, S. 2024 & DEPED MEMORANDUM NO. 053, S. 2024</p>
              </div>

              {/* Teacher Identity Block */}
              {(() => {
                const p = teachers.find(t => t.uid === printTeacherId);
                const d = teacherLoadData[printTeacherId];
                if (!p || !d) return null;

                return (
                  <div className="space-y-6 pt-6">
                    <div className="grid grid-cols-2 gap-x-8 gap-y-3 text-xs border-b border-slate-300 pb-4">
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wide block">Employee Name</span>
                        <span className="font-black text-slate-900 text-sm">{p.displayName}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wide block">DepEd School Email</span>
                        <span className="font-mono text-slate-800">{p.email || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wide block">Employee ID / Number</span>
                        <span className="font-mono text-slate-800">{p.employeeNumber || 'N/A'}</span>
                        <span className="font-mono text-slate-500 text-[10px] block mt-1">Faculty ID: {p.facultyId || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-500 uppercase text-[10px] tracking-wide block">Curriculum level</span>
                        <span className="font-bold text-slate-850 font-sans">{level || 'JHS'} Department</span>
                      </div>
                    </div>

                    {/* Table I: Actual Classroom Teaching */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-black uppercase tracking-wider border-l-2 border-slate-900 pl-2">
                        I. Actual Scheduled Classroom Teaching Load
                      </h3>
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-50">
                            <th className="p-2 text-left font-black uppercase text-[10px]">Grade & Section</th>
                            <th className="p-2 text-left font-black uppercase text-[10px]">Subject Taught</th>
                            <th className="p-2 text-center font-black uppercase text-[10px]">Weekly Sessions</th>
                            <th className="p-2 text-right font-black uppercase text-[10px]">Duration / Session</th>
                            <th className="p-2 text-right font-black uppercase text-[10px]">Weekly Contact Minutes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {d.classDetails.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/50">
                              <td className="p-2 font-bold text-slate-850">{item.className}</td>
                              <td className="p-2 text-slate-700">{item.subject}</td>
                              <td className="p-2 text-center font-mono font-medium">{item.sessions} sessions</td>
                              <td className="p-2 text-right font-mono font-medium">{item.minutesPerSession} mins</td>
                              <td className="p-2 text-right font-mono font-black text-slate-900">{item.totalMinutes} mins</td>
                            </tr>
                          ))}
                          {d.classDetails.length === 0 && (
                            <tr>
                              <td colSpan={5} className="p-4 text-center text-slate-500 italic">No scheduled classroom teaching lessons assigned.</td>
                            </tr>
                          )}
                          <tr className="border-t border-slate-900 font-bold bg-slate-50">
                            <td colSpan={4} className="p-2 text-right uppercase text-[10px] font-black">Subtotal Classroom Contact Minutes:</td>
                            <td className="p-2 text-right font-mono font-black text-slate-900">{d.classroomMinutes} mins</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Table II: Co-Curricular & Special Workload Credits */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-black uppercase tracking-wider border-l-2 border-slate-900 pl-2">
                        II. Approved Co-Curricular & Special Credits
                      </h3>
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-900 bg-slate-50">
                            <th className="p-2 text-left font-black uppercase text-[10px]">Component Description</th>
                            <th className="p-2 text-left font-black uppercase text-[10px]">Authority Basis</th>
                            <th className="p-2 text-right font-black uppercase text-[10px]">Weekly Minutes Credit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {d.advisoryMinutes > 0 && (
                            <tr>
                              <td className="p-2 font-bold text-slate-850">Class Advising Duty Credit</td>
                              <td className="p-2 text-slate-600">DO 005, s. 2024 / Advisory Section: {d.advisoryClasses.join(', ')}</td>
                              <td className="p-2 text-right font-mono font-black text-slate-900">+300 mins</td>
                            </tr>
                          )}
                          {d.remediationMinutes > 0 && (
                            <tr>
                              <td className="p-2 font-bold text-slate-850">Remediation and/or Enhancement Classes</td>
                              <td className="p-2 text-slate-600">Duly integrated into Class Program</td>
                              <td className="p-2 text-right font-mono font-black text-slate-900">+{d.remediationMinutes} mins</td>
                            </tr>
                          )}
                          {d.advisoryMinutes === 0 && d.remediationMinutes === 0 && (
                            <tr>
                              <td colSpan={3} className="p-4 text-center text-slate-500 italic">No co-curricular or special teaching workload credits recorded.</td>
                            </tr>
                          )}
                          <tr className="border-t border-slate-900 font-bold bg-slate-50">
                            <td colSpan={2} className="p-2 text-right uppercase text-[10px] font-black">GRAND TOTAL WEEKLY TEACHING LOAD:</td>
                            <td className="p-2 text-right font-mono font-black text-slate-900 border-b-2 border-double border-slate-900">{d.totalTeachingMinutes} mins</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Table III: Variance Corrective Actions & Compensation */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-black uppercase tracking-wider border-l-2 border-slate-900 pl-2">
                        III. Workload Variance Audit & Corrective Action Plan
                      </h3>
                      <div className="border border-slate-300 p-4 rounded-lg bg-slate-50 space-y-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-600 uppercase text-[10px]">Calculated Load Status:</span>
                          <span className="px-2 py-0.5 bg-slate-900 text-white font-black rounded font-mono">{d.status}</span>
                        </div>

                        {d.status === 'Underload' && (
                          <div className="space-y-2">
                            <p className="text-[11px] text-slate-700 leading-normal">
                              <strong>Underload Corrective Action (Proportional TRAs)</strong>: Since the teacher's classroom teaching load ({d.totalTeachingMinutes} mins) falls below the 30-hour weekly baseline, they are assigned to the following Teaching-Related Assignments (TRAs) to fully cover the unserved baseline of {d.unservedMinutes} minutes:
                            </p>
                            <table className="w-full border-collapse text-[11px]">
                              <thead>
                                <tr className="border-b border-slate-400 text-slate-600">
                                  <th className="p-1.5 text-left font-black uppercase text-[9px]">Assigned Special Duty (TRA)</th>
                                  <th className="p-1.5 text-right font-black uppercase text-[9px]">Contact Minutes / Week</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-200">
                                {d.tras.map((tra, i) => (
                                  <tr key={i}>
                                    <td className="p-1.5 font-bold text-slate-800">{tra.description}</td>
                                    <td className="p-1.5 text-right font-mono font-extrabold text-slate-900">{tra.minutes} mins</td>
                                  </tr>
                                ))}
                                {d.tras.length === 0 && (
                                  <tr>
                                    <td colSpan={2} className="p-2 text-center text-rose-600 font-extrabold italic">WARNING: No Teaching-Related Assignments (TRAs) declared. Needs immediate principal assignment!</td>
                                  </tr>
                                )}
                                <tr className="border-t border-slate-400 font-bold">
                                  <td className="p-1.5 text-right uppercase text-[9px]">Total Assigned TRA Minutes:</td>
                                  <td className="p-1.5 text-right font-mono text-slate-900">{d.traMinutes} mins</td>
                                </tr>
                              </tbody>
                            </table>
                          </div>
                        )}

                        {d.status === 'Overload' && (
                          <div className="space-y-2">
                            <p className="text-[11px] text-slate-700 leading-normal">
                              <strong>Overload Compensation Schedule</strong>: This teacher renders a weekly instructional excess of {d.excessMinutes} minutes ({formatMinutesToHours(d.excessMinutes)}). 
                            </p>
                            <div className="grid grid-cols-2 gap-4 text-[11px] border-t border-slate-200 pt-2">
                              <div>
                                <span className="font-bold text-slate-500 block">Selected Compensation Method</span>
                                <span className="font-extrabold text-slate-900 uppercase font-sans">
                                  {d.overloadCompensation === 'pay' ? 'Teaching Overload Pay (25% Premium)' : 'Vacation Service Credits (VSC)'}
                                </span>
                              </div>
                              <div>
                                {d.overloadCompensation === 'pay' ? (
                                  <>
                                    <span className="font-bold text-slate-500 block">Weekly Estimated Pay</span>
                                    <span className="font-black text-emerald-700 font-mono text-sm">
                                      {formatCurrency((d.excessMinutes / 60) * d.hourlyRate * 1.25)}
                                    </span>
                                    <span className="text-[10px] text-slate-500 block">(At hourly rate: {formatCurrency(d.hourlyRate)} + 25%)</span>
                                  </>
                                ) : (
                                  <>
                                    <span className="font-bold text-slate-500 block">VSC Credits Earned Weekly</span>
                                    <span className="font-black text-purple-700 font-mono text-sm">
                                      {(d.excessMinutes / 60).toFixed(2)} hours/week
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {d.status === 'Full Load' && (
                          <p className="text-[11px] text-emerald-700 leading-normal">
                            ✓ <strong>Perfect System Equilibrium</strong>: Teacher's direct classroom teaching load perfectly aligns with the standard 1,800-minute directive. No corrective action plans or special overload compensations are active or required.
                          </p>
                        )}
                      </div>
                    </div>

                    {/* IV. Ancillary Tasks */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-black uppercase tracking-wider border-l-2 border-slate-900 pl-2">
                        IV. Ancillary Tasks Statement
                      </h3>
                      <div className="border border-slate-300 p-4 rounded-lg text-[11px] space-y-1.5 leading-relaxed text-justify">
                        <p>
                          Consistent with DepEd Order No. 005, s. 2024, the teacher is allocated a fixed duration of <strong>two (2) hours per day, or ten (10) hours per week (600 minutes)</strong> for ancillary tasks, which include lesson plan preparation, checking of learners' test papers, computation of grades, and other incidental teaching-related duties.
                        </p>
                        <p className="font-bold text-slate-800">
                          These ancillary tasks are performed with maximum professional flexibility inside or outside the school campus, and shall NOT be subjected to any required accomplishment reports or logs.
                        </p>
                      </div>
                    </div>

                    {/* Official Signatures Section */}
                    <div className="pt-12 grid grid-cols-3 gap-8 text-center text-xs">
                      <div className="space-y-12">
                        <div className="border-b border-slate-900 pb-1 font-bold text-slate-900">{p.displayName}</div>
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider leading-none">Teacher Signature</div>
                        <div className="text-[9px] text-slate-400 font-medium">Date Signed: ____________</div>
                      </div>

                      <div className="space-y-12">
                        <div className="border-b border-slate-900 pb-1 font-bold text-slate-900">________________________</div>
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider leading-none">School Principal / Head</div>
                        <div className="text-[9px] text-slate-400 font-medium">Date Signed: ____________</div>
                      </div>

                      <div className="space-y-12">
                        <div className="border-b border-slate-900 pb-1 font-bold text-slate-900">________________________</div>
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider leading-none">SDS / Authorized Rep</div>
                        <div className="text-[9px] text-slate-400 font-medium">Date Approved: ____________</div>
                      </div>
                    </div>

                  </div>
                );
              })()}

            </div>
          </div>
        </div>
      )}

    </div>
  );
}
