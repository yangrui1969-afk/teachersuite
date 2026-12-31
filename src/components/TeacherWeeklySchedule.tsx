import React, { useState, useMemo } from "react";
import { 
  CalendarDays, 
  User, 
  Clock, 
  Search,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  MapPin,
  Users,
  Sparkles
} from "lucide-react";

interface Teacher {
  uid: string;
  displayName: string;
  email: string;
  role: "teacher" | "admin" | "staff";
  deployedLevels: string[];
}

interface Tile {
  id: string;
  label: string;
  color: string;
  type: 'graded' | 'additional' | 'special';
  teacherId?: string;
  teacherIds?: string[];
}

interface GridCell {
  id: string;
  content: string;
  color: string;
}

interface ClassData {
  id: string;
  level: string;
  grade: string;
  section: string;
  tiles: Tile[];
  gridData: { [key: string]: GridCell };
  startTime: string;
  globalTimeMode: number;
}

interface ScheduleRow {
  id: string;
  type: "subject" | "special";
  specialLabel?: string;
  duration: number;
}

interface TeacherWeeklyScheduleProps {
  teachers: Teacher[];
  classes: ClassData[];
  scheduleRows: ScheduleRow[];
  timeSlots: string[];
  initialTeacherId?: string | null;
}

const DAYS_OF_WEEK = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

export default function TeacherWeeklySchedule({
  teachers,
  classes,
  scheduleRows,
  timeSlots,
  initialTeacherId
}: TeacherWeeklyScheduleProps) {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string | null>(initialTeacherId || (teachers.length > 0 ? teachers[0].uid : null));
  const [searchQuery, setSearchQuery] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update time every minute
  React.useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const selectedTeacher = useMemo(() => {
    return teachers.find(t => t.uid === selectedTeacherId) || null;
  }, [teachers, selectedTeacherId]);

  const filteredTeachers = useMemo(() => {
    return teachers.filter(t => 
      t.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [teachers, searchQuery]);

  // Helper to parse time string like "07:30 - 08:30"
  const isTimeInSlot = (timeSlot: string, now: Date) => {
    try {
      const [startStr, endStr] = timeSlot.split('-').map(s => s.trim());
      
      const parseTime = (str: string) => {
        const [time, modifier] = str.split(' ');
        let [hours, minutes] = time.split(':').map(Number);
        
        if (modifier === 'PM' && hours < 12) hours += 12;
        if (modifier === 'AM' && hours === 12) hours = 0;
        
        const d = new Date(now);
        d.setHours(hours, minutes, 0, 0);
        return d;
      };

      const startTime = parseTime(startStr);
      const endTime = parseTime(endStr);
      
      return now >= startTime && now < endTime;
    } catch (e) {
      return false;
    }
  };

  const currentDayIndex = useMemo(() => {
    const dayName = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][currentTime.getDay()];
    return DAYS_OF_WEEK.indexOf(dayName);
  }, [currentTime]);

  const activeSlotIndex = useMemo(() => {
    return scheduleRows.findIndex((_, idx) => isTimeInSlot(timeSlots[idx], currentTime));
  }, [scheduleRows, timeSlots, currentTime]);

  // Map of [rowIndex-colIndex]: { subject, class, grade, section, color }
  const teacherSchedule = useMemo(() => {
    if (!selectedTeacherId) return {};
    
    const schedule: { [key: string]: any } = {};
    
    classes.forEach(cls => {
      Object.entries(cls.gridData).forEach(([cellId, cell]) => {
        // Find the tile in this class that matches this cell's content
        const tile = cls.tiles.find(t => t.label === cell.content);
        if (tile) {
          const tIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
          if (tIds.includes(selectedTeacherId)) {
            // Teacher is assigned to this session
            schedule[cellId] = {
              subject: cell.content,
              className: `${cls.grade}-${cls.section}`,
              level: cls.level,
              color: cell.color,
              classId: cls.id
            };
          }
        }
      });
    });
    
    return schedule;
  }, [selectedTeacherId, classes]);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800/80 backdrop-blur-sm shadow-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-blue-500/10 text-blue-400 rounded-xl shadow-inner">
              <CalendarDays size={24} />
            </span>
            <div>
              <h1 className="text-xl font-black text-white tracking-tight">
                Teacher Weekly Schedule Matrix
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Consolidated 11x5 instructional load view for faculty planning.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full sm:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search teacher..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 transition-all placeholder:text-slate-600 shadow-inner"
            />
          </div>
          
          <select
            value={selectedTeacherId || ""}
            onChange={(e) => setSelectedTeacherId(e.target.value)}
            className="w-full sm:w-64 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 transition-all shadow-inner font-bold"
          >
            <option value="" disabled>Select a Teacher</option>
            {filteredTeachers.map(t => (
              <option key={t.uid} value={t.uid}>{t.displayName}</option>
            ))}
          </select>
        </div>
      </div>

      {selectedTeacher ? (
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden border-t-4 border-t-blue-600">
          <div className="p-6 border-b border-slate-800 bg-slate-900/40 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-lg">
                <User size={24} />
              </div>
              <div>
                <h2 className="text-lg font-black text-white uppercase tracking-tight">
                  {selectedTeacher.displayName}
                </h2>
                <div className="flex items-center gap-3 mt-0.5">
                  <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                    <Clock size={12} className="text-slate-500" /> Weekly Schedule
                  </span>
                  <span className="text-slate-700">•</span>
                  <span className="text-xs text-emerald-400 font-mono font-bold">
                    {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-slate-700">•</span>
                  <span className="text-xs text-slate-400 font-mono uppercase tracking-widest">
                    {selectedTeacher.email}
                  </span>
                </div>
              </div>
            </div>
            
            <div className="hidden md:flex items-center gap-4">
              <div className="text-right">
                <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Assigned Classes
                </div>
                <div className="text-lg font-black text-white font-mono">
                  {new Set(Object.values(teacherSchedule).map(s => s.className)).size}
                </div>
              </div>
              <div className="w-px h-8 bg-slate-800 mx-2"></div>
              <div className="text-right">
                <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  Total Sessions
                </div>
                <div className="text-lg font-black text-blue-400 font-mono">
                  {Object.keys(teacherSchedule).length}
                </div>
              </div>
            </div>
          </div>
          
          {/* Active Session Highlight Tile */}
          {activeSlotIndex !== -1 && currentDayIndex !== -1 && teacherSchedule[`${activeSlotIndex}-${currentDayIndex}`] && (
            <div className="mx-6 mb-6 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl flex items-center justify-between animate-pulse">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-white shadow-[0_0_15px_rgba(16,185,129,0.4)]">
                  <Sparkles size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black bg-emerald-500 text-white px-2 py-0.5 rounded-full uppercase tracking-widest">Live Now</span>
                    <h3 className="text-sm font-black text-white uppercase">
                      {teacherSchedule[`${activeSlotIndex}-${currentDayIndex}`].subject}
                    </h3>
                  </div>
                  <p className="text-xs text-emerald-400 font-bold mt-0.5">
                    {teacherSchedule[`${activeSlotIndex}-${currentDayIndex}`].className} • {timeSlots[activeSlotIndex]}
                  </p>
                </div>
              </div>
              <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-emerald-500/20 border border-emerald-500/30 rounded-xl text-emerald-400 text-[10px] font-black uppercase tracking-widest">
                Active Session
              </div>
            </div>
          )}

          <div className="overflow-x-auto custom-theme-scrollbar">
            <div className="min-w-[1000px]">
              {/* Grid Header */}
              <div className="flex bg-slate-950 border-b border-slate-800 sticky top-0 z-10 shadow-lg">
                <div className="w-48 p-4 text-center text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-800 flex items-center justify-center">
                  <Clock size={12} className="mr-1.5" /> Time Slot
                </div>
                {DAYS_OF_WEEK.map(day => (
                  <div key={day} className="flex-1 p-4 text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.2em] border-r border-slate-800 last:border-r-0 flex items-center justify-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></span>
                    {day}
                  </div>
                ))}
              </div>

              {/* Grid Body */}
              <div className="divide-y divide-slate-800/50">
                {scheduleRows.map((row, rowIndex) => (
                  <div key={row.id} className="flex group/row hover:bg-slate-800/30 transition-colors">
                    <div className="w-48 p-4 bg-slate-950/80 border-r border-slate-800 flex flex-col items-center justify-center shadow-inner">
                      <span className="text-[11px] font-mono font-black text-white tracking-tight text-center">
                        {timeSlots[rowIndex]}
                      </span>
                      <span className="mt-1.5 px-2 py-0.5 rounded-full bg-slate-800 text-[9px] font-black text-slate-500 uppercase tracking-widest border border-slate-700/50">
                        {row.duration}M
                      </span>
                    </div>

                    {row.type === "special" ? (
                      <div className="flex-1 p-4 bg-slate-900/40 flex items-center justify-center relative overflow-hidden group/special">
                        <div className="absolute inset-0 bg-slate-950/20 backdrop-blur-[1px]"></div>
                        <span className="relative z-10 text-[10px] font-black text-slate-500 uppercase tracking-[1.5em] text-center w-full transition-all group-hover/special:tracking-[1.6em] group-hover/special:text-slate-400 duration-500">
                          {row.specialLabel}
                        </span>
                      </div>
                    ) : (
                      DAYS_OF_WEEK.map((day, colIndex) => {
                        const cellId = `${rowIndex}-${colIndex}`;
                        const load = teacherSchedule[cellId];
                        const isActive = rowIndex === activeSlotIndex && colIndex === currentDayIndex;
                        
                        return (
                          <div 
                            key={colIndex} 
                            className={`flex-1 min-h-[90px] p-2 border-r border-slate-800 last:border-r-0 flex items-center justify-center transition-all group/cell relative ${isActive ? 'bg-emerald-500/5' : ''}`}
                          >
                            {isActive && (
                              <div className="absolute inset-0 border-2 border-emerald-500/50 rounded-lg z-20 pointer-events-none shadow-[inset_0_0_20px_rgba(16,185,129,0.1)]">
                                <div className="absolute -top-2 -right-2 bg-emerald-500 text-white text-[8px] font-black px-1.5 py-0.5 rounded shadow-lg z-30 flex items-center gap-1">
                                  <div className="w-1 h-1 rounded-full bg-white animate-ping"></div>
                                  LIVE
                                </div>
                              </div>
                            )}
                            {load ? (
                              <div className={`${load.color} w-full h-full rounded-2xl p-3 flex flex-col justify-center items-center text-center shadow-lg transform transition-all group-hover/cell:scale-[1.03] group-hover/cell:brightness-110 shadow-black/20 border border-white/10 ${isActive ? 'ring-2 ring-emerald-400 ring-offset-4 ring-offset-slate-900' : ''}`}>
                                <div className="text-[10px] font-black text-white uppercase tracking-tight leading-tight line-clamp-2">
                                  {load.subject}
                                </div>
                                <div className="mt-2 flex flex-col items-center gap-1">
                                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/20 text-white/90 text-[9px] font-black border border-white/5">
                                    <Users size={10} /> {load.className}
                                  </div>
                                  <div className="px-2 py-0.5 rounded-md bg-white/10 text-white/70 text-[8px] font-bold uppercase tracking-widest">
                                    {load.level}
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="w-full h-full rounded-2xl border-2 border-dashed border-slate-800/40 group-hover/cell:border-slate-700/60 transition-colors"></div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 rounded-3xl border border-slate-800 p-20 text-center shadow-2xl">
          <CalendarDays className="mx-auto text-slate-800 mb-6" size={64} />
          <h2 className="text-xl font-black text-slate-300 uppercase tracking-tight">
            No Teacher Selected
          </h2>
          <p className="text-slate-500 mt-2 max-w-sm mx-auto text-sm font-medium leading-relaxed">
            Please use the search or dropdown menu above to select a teacher and view their consolidated weekly instruction matrix.
          </p>
        </div>
      )}

      {/* Legend / Tips */}
      <div className="bg-slate-900/60 border border-blue-900/20 rounded-2xl p-5 backdrop-blur-sm">
        <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-[0.2em] mb-3 flex items-center gap-2">
          <BookOpen size={14} /> Matrix Legend & Load Guidance
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-400 shrink-0">
              <MapPin size={16} />
            </div>
            <div>
              <p className="text-[11px] font-black text-slate-200 uppercase tracking-tight">Consolidated View</p>
              <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                This matrix automatically scans all active class schedules to find where this teacher is assigned.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 shrink-0">
              <Users size={16} />
            </div>
            <div>
              <p className="text-[11px] font-black text-slate-200 uppercase tracking-tight">Preparation Complexity</p>
              <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                Ideally, teachers should have no more than 2 unique subjects to ensure high instructional quality.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 flex items-center justify-center text-purple-400 shrink-0">
              <Clock size={16} />
            </div>
            <div>
              <p className="text-[11px] font-black text-slate-200 uppercase tracking-tight">Time Synchronization</p>
              <p className="text-[10px] text-slate-400 mt-1 leading-relaxed">
                The matrix uses the global time slots defined in the main schedule settings for consistent plotting.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
