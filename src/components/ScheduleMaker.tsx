import React, { useState, useMemo, useEffect, Fragment } from "react";
import {
  onSnapshot,
  doc,
  collection,
  setDoc,
  query,
  where,
  getDocs,
  deleteDoc,
  db
} from "../lib/firebase";

// Icon imports - guessing based on usage and common icon libraries (e.g., Lucide)
import {
  LayoutDashboard,
  AlertTriangle,
  CheckCircle,
  BookOpen,
  Users,
  Search,
  Lightbulb,
  Grid,
  X,
  Plus,
  Edit,
  Trash2,
  PanelLeft,
  AlertCircle,
  School,
  Minimize2,
  PanelRight,
  RotateCcw,
  Clock,
  Unlock,
  Maximize2,
  Eye,
  Save,
  CalendarDays,
} from "lucide-react"; // Assuming these are Lucide icons
import TeacherWeeklySchedule from "./TeacherWeeklySchedule";

// --- Type Definitions ---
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
  specialLabel?: string;
  duration?: number;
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
  adviserId: string;
  coAdviserId?: string;
  tiles: Tile[];
  gridData: { [key: string]: GridCell };
  startTime: string;
  globalTimeMode: number; // in minutes
}

interface ScheduleRow {
  id: string;
  type: "subject" | "special";
  specialLabel?: string;
  duration: number; // in minutes
}

interface AssignedTileSummary {
  classId: string;
  grade: string;
  section: string;
  subjectLabel: string;
  tileId: string;
  sessions: number;
}

interface TeacherSummary {
  teacherId: string;
  displayName: string;
  email: string;
  levels: string[];
  assignedTiles: AssignedTileSummary[];
  uniqueSubjects: Set<string>;
  uniqueSections: Set<string>;
  totalSessions: number;
  totalMinutes: number;
}

interface SubjectSectionDetail {
  classId: string;
  grade: string;
  section: string;
  level: string;
  isAssigned: boolean;
  teacherNames: string[];
}

interface SubjectSummary {
  subjectLabel: string;
  totalSectionsNeeding: number;
  sectionsList: SubjectSectionDetail[];
  assignedTeachers: Set<string>;
  totalSessions: number;
}

interface ConflictAlert {
  type: "subject" | "teacher";
  msg: string;
}

interface LiveViewClass {
  className: string;
  subject: string;
  teacher: string;
}

// --- Helper Functions ---

function getSchoolLevel(s: string | undefined): string {
  if (!s) return "Other";
  const x = s.toLowerCase();
  if (x.includes("kinder")) return "Kinder";
  if (x.includes("primary") || x.includes("intermediate") || x.includes("elementary") || x.includes("elem"))
    return "Elementary";
  if (x.includes("jhs") || x.includes("junior")) return "JHS";
  if (x.includes("shs") || x.includes("senior")) return "SHS";
  return "Other";
}

interface DepEdTeacherLoad {
  classroomMinutes: number;
  advisoryMinutes: number;
  remediationMinutes: number;
  traMinutes: number;
  totalTeachingMinutes: number;
  status: 'Underload' | 'Full Load' | 'Overload';
  excessMinutes: number;
  unservedMinutes: number;
  advisoryClasses: string[];
  classDetails: { className: string; subject: string; sessions: number; minutesPerSession: number; totalMinutes: number }[];
}

function calculateDepEdLoads(
  teachers: Teacher[],
  classes: ClassData[],
  workloadConfigs: Record<string, any>
): Record<string, DepEdTeacherLoad> {
  const data: Record<string, DepEdTeacherLoad> = {};

  teachers.forEach((t) => {
    const config = workloadConfigs[t.uid] || {};
    const remediationMinutes = config.remediationMinutes || 0;
    const tras = config.tras || [];
    const traMinutes = tras.reduce((acc: number, curr: any) => acc + (curr.minutes || 0), 0);

    data[t.uid] = {
      classroomMinutes: 0,
      advisoryMinutes: 0,
      remediationMinutes,
      traMinutes,
      totalTeachingMinutes: 0,
      status: "Underload",
      excessMinutes: 0,
      unservedMinutes: 0,
      advisoryClasses: [],
      classDetails: [],
    };
  });

  classes.forEach((c) => {
    let minutesPerSession = c.globalTimeMode;
    if (!minutesPerSession) {
      const cGroup = getSchoolLevel(c.level);
      if (cGroup === "SHS") {
        minutesPerSession = 90;
      } else if (cGroup === "Kinder") {
        minutesPerSession = 60;
      } else if (cGroup === "Elementary") {
        const lvlLower = (c.level || "").toLowerCase();
        if (lvlLower.includes("primary")) {
          minutesPerSession = 40;
        } else {
          minutesPerSession = 45;
        }
      } else {
        minutesPerSession = 45;
      }
    }

    const label = `${c.grade} - ${c.section}`;

    // Advising duty: adviser gets 300 minutes (5 hours) per week fixed credit
    if (c.adviserId && data[c.adviserId]) {
      if (!data[c.adviserId].advisoryClasses.includes(label)) {
        data[c.adviserId].advisoryClasses.push(label);
        data[c.adviserId].advisoryMinutes += 300;
      }
    }

    if (c.coAdviserId && data[c.coAdviserId]) {
      const coLabel = `${c.grade} - ${c.section} (Co-Adviser)`;
      if (!data[c.coAdviserId].advisoryClasses.includes(coLabel)) {
        data[c.coAdviserId].advisoryClasses.push(coLabel);
      }
    }

    c.tiles?.forEach((tile) => {
      const teacherIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
      teacherIds.forEach((tId) => {
        if (!tId || !data[tId]) return;

        let sessionCount = 0;
        Object.values(c.gridData || {}).forEach((cell) => {
          if (cell.content && tile.label && cell.content.trim().toLowerCase() === tile.label.trim().toLowerCase()) {
            sessionCount++;
          }
        });

        if (sessionCount > 0) {
          const totalMins = sessionCount * minutesPerSession;
          const isHomeroom = tile.label && tile.label.toLowerCase().includes("homeroom");

          if (isHomeroom) {
            data[tId].advisoryMinutes += totalMins;
            const hrLabel = `${c.grade} - ${c.section} (Homeroom)`;
            if (!data[tId].advisoryClasses.includes(hrLabel)) {
              data[tId].advisoryClasses.push(hrLabel);
            }
          } else {
            data[tId].classroomMinutes += totalMins;
            data[tId].classDetails.push({
              className: label,
              subject: tile.label,
              sessions: sessionCount,
              minutesPerSession,
              totalMinutes: totalMins,
            });
          }
        }
      });
    });
  });

  teachers.forEach((t) => {
    const tData = data[t.uid];
    if (!tData) return;

    tData.totalTeachingMinutes = tData.classroomMinutes + tData.advisoryMinutes + tData.remediationMinutes;
    const targetMinutes = 1800; // 30 hours per week target

    if (tData.totalTeachingMinutes < targetMinutes) {
      tData.status = "Underload";
      tData.unservedMinutes = targetMinutes - tData.totalTeachingMinutes;
      tData.excessMinutes = 0;
    } else if (tData.totalTeachingMinutes === targetMinutes) {
      tData.status = "Full Load";
      tData.unservedMinutes = 0;
      tData.excessMinutes = 0;
    } else {
      tData.status = "Overload";
      tData.unservedMinutes = 0;
      tData.excessMinutes = tData.totalTeachingMinutes - targetMinutes;
    }
  });

  return data;
}

// --- ScheduleMakerRatioAnalysis Component ---
interface ScheduleMakerRatioAnalysisProps {
  teachers: Teacher[];
  classes: ClassData[];
  schoolTypes: string[];
  workloadConfigs?: Record<string, any>;
}

function ScheduleMakerRatioAnalysis({
  teachers: s,
  classes: x,
  schoolTypes: u,
  workloadConfigs: workloadConfigsProp,
}: ScheduleMakerRatioAnalysisProps) {
  const [levelFilter, setLevelFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"teachers" | "subjects">(
    "teachers",
  );

  const filteredClasses = useMemo(() => {
    if (levelFilter === "All") return x;
    const o = getSchoolLevel(levelFilter);
    return x.filter((i) => getSchoolLevel(i.level) === o);
  }, [x, levelFilter]);

  const filteredTeachers = useMemo(() => {
    const o = s.filter((l) => l.role === "teacher");
    if (levelFilter === "All")
      return o.filter((l) => {
        var n, g;
        return (
          (n = l.displayName) == null
            ? void 0
            : n.toLowerCase().includes(searchQuery.toLowerCase())
        ) ||
          ((g = l.email) == null
            ? void 0
            : g.toLowerCase().includes(searchQuery.toLowerCase()));
      });
    const i = getSchoolLevel(levelFilter);
    return o.filter((l) => {
      var g, c, f;
      const r =
          (g = l.deployedLevels) == null
            ? void 0
            : g.some((S) => getSchoolLevel(S) === i),
        n =
          ((c = l.displayName) == null
            ? void 0
            : c.toLowerCase().includes(searchQuery.toLowerCase())) ||
          ((f = l.email) == null
            ? void 0
            : f.toLowerCase().includes(searchQuery.toLowerCase()));
      return r && n;
    });
  }, [s, levelFilter, searchQuery]);

  const teacherSummaries = useMemo(() => {
    const o: { [key: string]: TeacherSummary } = {};
    filteredTeachers.forEach((h) => {
      o[h.uid] = {
        teacherId: h.uid,
        displayName: h.displayName || "Unnamed Teacher",
        email: h.email,
        levels: h.deployedLevels || [],
        assignedTiles: [],
        uniqueSubjects: new Set(),
        uniqueSections: new Set(),
        totalSessions: 0,
        totalMinutes: 0,
      };
    });

    filteredClasses.forEach((h) => {
      let l = h.globalTimeMode;
      if (!l) {
        const n = getSchoolLevel(h.level);
        if (n === "SHS") {
          l = 90;
        } else if (n === "Kinder") {
          l = 60;
        } else if (
          n === "Elementary" &&
          (h.level || "").toLowerCase().includes("primary")
        ) {
          l = 40;
        } else {
          l = 45;
        }
      }
      const r = `${h.grade} - ${h.section}`;
      h.tiles.forEach((n) => {
        (n.teacherIds || (n.teacherId ? [n.teacherId] : [])).forEach((c) => {
          if (o[c]) {
            let f = 0;
            Object.values(h.gridData || {}).forEach((S) => {
              S.content &&
                S.content.trim().toLowerCase() === n.label.trim().toLowerCase() &&
                f++;
            });
            if (
              f > 0 &&
              !(n.label && n.label.toLowerCase().includes("homeroom"))
            ) {
              o[c].assignedTiles.push({
                classId: h.id,
                grade: h.grade,
                section: h.section,
                subjectLabel: n.label,
                tileId: n.id,
                sessions: f,
              });
              o[c].uniqueSubjects.add(n.label.trim());
              o[c].uniqueSections.add(r);
              o[c].totalSessions += f;
              o[c].totalMinutes += f * l;
            }
          }
        });
      });
    });
    return Object.values(o);
  }, [filteredTeachers, filteredClasses]);

  const subjectSummaries = useMemo(() => {
    const o: { [key: string]: SubjectSummary } = {};
    filteredClasses.forEach((i) => {
      i.tiles.forEach((h) => {
        const l = h.label.trim();
        if (!l) return;
        o[l] ||
          (o[l] = {
            subjectLabel: l,
            totalSectionsNeeding: 0,
            sectionsList: [],
            assignedTeachers: new Set(),
            totalSessions: 0,
          });
        const r = h.teacherIds || (h.teacherId ? [h.teacherId] : []),
          n = r
            .map((c) => {
              var f;
              return (f = s.find((S) => S.uid === c)) == null
                ? void 0
                : f.displayName;
            })
            .filter(Boolean);
        let g = 0;
        Object.values(i.gridData || {}).forEach((c) => {
          c.content &&
            c.content.trim().toLowerCase() === h.label.trim().toLowerCase() &&
            g++;
        });
        o[l].totalSectionsNeeding++;
        o[l].totalSessions += g;
        o[l].sectionsList.push({
          classId: i.id,
          grade: i.grade,
          section: i.section,
          level: i.level,
          isAssigned: r.length > 0,
          teacherNames: n,
        });
        r.forEach((c) => {
          o[l].assignedTeachers.add(c);
        });
      });
    });
    return Object.values(o).sort(
      (i, h) => h.totalSectionsNeeding - i.totalSectionsNeeding,
    );
  }, [filteredClasses, s]);

  const depEdLoads = useMemo(() => {
    return calculateDepEdLoads(filteredTeachers, filteredClasses, workloadConfigsProp || {});
  }, [filteredTeachers, filteredClasses, workloadConfigsProp]);

  const analytics = useMemo(() => {
    const o = filteredTeachers.length,
      i = teacherSummaries.filter((S) => S.assignedTiles.length > 0).length;
    let h = 0,
      l = 0,
      r = 0,
      n = 0;
    teacherSummaries.forEach((S) => {
      h += S.assignedTiles.length;
      l += S.uniqueSubjects.size;
      r += S.uniqueSections.size;
    });
    filteredClasses.forEach((S) => {
      S.tiles.forEach((w) => {
        (w.teacherIds || (w.teacherId ? [w.teacherId] : [])).length === 0 &&
          n++;
      });
    });
    const g = i > 0 ? l / i : 0,
      c = i > 0 ? r / i : 0,
      f = i > 0 ? h / i : 0;

    let underloadedCount = 0;
    let fullLoadCount = 0;
    let overloadedCount = 0;
    Object.values(depEdLoads).forEach((load) => {
      if (load.status === 'Underload') underloadedCount++;
      else if (load.status === 'Full Load') fullLoadCount++;
      else if (load.status === 'Overload') overloadedCount++;
    });

    return {
      totalTeachers: o,
      activeTeachersWithLoads: i,
      utilizationRate: o > 0 ? (i / o) * 100 : 0,
      avgSubjectsPerTeacher: g,
      avgSectionsPerTeacher: c,
      subjectTeacherRatio: f,
      totalUnassignedTiles: n,
      totalClasses: filteredClasses.length,
      underloadedCount,
      fullLoadCount,
      overloadedCount,
    };
  }, [filteredTeachers, teacherSummaries, filteredClasses, depEdLoads]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800/80 backdrop-blur-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
              <LayoutDashboard size={20} />
            </span>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Subject-to-Teacher Ratio Analysis
            </h1>
          </div>
          <p className="text-xs text-slate-400">
            Real-time planning metrics analyzing curriculum coverage, staff
            loading, and specialization ratios.
          </p>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-bold text-slate-500 uppercase mr-1 tracking-wider hidden sm:inline">
            Level:
          </span>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              onClick={() => setLevelFilter("All")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${levelFilter === "All" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              All Levels
            </button>
            {u.map((o) => (
              <button
                key={o}
                onClick={() => setLevelFilter(o)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${levelFilter === o ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-indigo-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <LayoutDashboard size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Subject-to-Teacher Ratio
          </p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {analytics.subjectTeacherRatio.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              loads / teacher
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px]">
            {analytics.subjectTeacherRatio > 4 ? (
              <span className="text-amber-400 font-medium flex items-center gap-1">
                <AlertTriangle size={12} /> High Preparation Load
              </span>
            ) : analytics.subjectTeacherRatio > 0 ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle size={12} /> Balanced Subject Load
              </span>
            ) : (
              <span className="text-slate-500">No active loads assigned</span>
            )}
            <span className="text-slate-600">| DepEd standard is ≤ 4</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-blue-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <BookOpen size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Avg Subjects Per Teacher
          </p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {analytics.avgSubjectsPerTeacher.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              unique subjects
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px] text-slate-400">
            <span className="font-bold text-blue-400">
              {analytics.avgSectionsPerTeacher.toFixed(1)}
            </span>
            <span>avg classes/sections per teacher</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-emerald-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <Users size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Teacher Utilization
          </p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {analytics.utilizationRate.toFixed(0)}%
            </span>
            <span className="text-xs text-slate-500 font-medium">
              ({analytics.activeTeachersWithLoads} of {analytics.totalTeachers})
            </span>
          </div>
          <div className="w-full bg-slate-950 h-1.5 rounded-full mt-4 overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${analytics.utilizationRate}%` }}
            ></div>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-red-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <AlertTriangle size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Unassigned Subjects
          </p>
          <div className="flex items-baseline gap-2 mt-2">
            <span
              className={`text-3xl font-black font-mono ${analytics.totalUnassignedTiles > 0 ? "text-rose-400" : "text-slate-300"}`}
            >
              {analytics.totalUnassignedTiles}
            </span>
            <span className="text-xs text-slate-500 font-medium">
              subject tiles
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px]">
            {analytics.totalUnassignedTiles > 0 ? (
              <span className="text-rose-400 font-medium flex items-center gap-1">
                <AlertTriangle size={12} /> Coverage gaps detected
              </span>
            ) : (
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle size={12} /> 100% Curriculum Staffed
              </span>
            )}
            <span className="text-slate-600">
              | across {analytics.totalClasses} classes
            </span>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
              DepEd Teacher Load Compliance Status (1800 mins / 30h Target)
            </h3>
            <p className="text-[11px] text-slate-400">
              Aggregated statistics checking if teachers are operating within the national standard teaching load.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold">
              ⏳ Underload: {analytics.underloadedCount}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
              ✅ Full Load: {analytics.fullLoadCount}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold">
              ⚠️ Overload: {analytics.overloadedCount}
            </span>
          </div>
        </div>
        
        {/* Compliance progress bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-500 font-bold font-mono">
            <span>Operating Capacity Profile</span>
            <span>{((analytics.fullLoadCount + analytics.overloadedCount) / (analytics.totalTeachers || 1) * 100).toFixed(0)}% Fully Utilized</span>
          </div>
          <div className="w-full bg-slate-950 h-3 rounded-full overflow-hidden flex">
            <div 
              style={{ width: `${(analytics.underloadedCount / (analytics.totalTeachers || 1)) * 100}%` }}
              className="bg-amber-500 h-full hover:opacity-80 transition-all duration-300"
              title={`Underloaded: ${analytics.underloadedCount}`}
            ></div>
            <div 
              style={{ width: `${(analytics.fullLoadCount / (analytics.totalTeachers || 1)) * 100}%` }}
              className="bg-emerald-500 h-full hover:opacity-80 transition-all duration-300"
              title={`Full Load: ${analytics.fullLoadCount}`}
            ></div>
            <div 
              style={{ width: `${(analytics.overloadedCount / (analytics.totalTeachers || 1)) * 100}%` }}
              className="bg-rose-500 h-full hover:opacity-80 transition-all duration-300"
              title={`Overloaded: ${analytics.overloadedCount}`}
            ></div>
          </div>
          <div className="flex gap-4 pt-1.5 text-[10px] text-slate-500 font-medium">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span> Underloaded (&lt; 30 hrs)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span> Fully Loaded (30 hrs)</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span> Overloaded (&gt; 30 hrs)</span>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
        <div className="border-b border-slate-800 bg-slate-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 w-fit">
            <button
              onClick={() => setActiveTab("teachers")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeTab === "teachers" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              <Users size={14} />
              Teacher-Centric Analysis
            </button>
            <button
              onClick={() => setActiveTab("subjects")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${activeTab === "subjects" ? "bg-slate-800 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"}`}
            >
              <BookOpen size={14} />
              Subject-Centric Ratios
            </button>
          </div>
          {activeTab === "teachers" && (
            <div className="relative w-full sm:w-64">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 pointer-events-none">
                <Search size={14} />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(o) => setSearchQuery(o.target.value)}
                placeholder="Search teacher name..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
              />
            </div>
          )}
        </div>

        {activeTab === "teachers" && (
          <div className="overflow-x-auto">
            {teacherSummaries.length === 0 ? (
              <div className="p-16 text-center text-slate-500">
                <Users className="mx-auto text-slate-700 mb-3" size={40} />
                <p className="text-sm font-bold">
                  No teachers found in this filter level
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Try selecting another school level above
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Teacher / Personnel</th>
                    <th className="py-4 px-6 text-center">Unique Subjects</th>
                    <th className="py-4 px-6 text-center">Sections Taught</th>
                    <th className="py-4 px-6">Assigned Subjects Breakdown</th>
                    <th className="py-4 px-6 text-right">DepEd Load Breakdown</th>
                    <th className="py-4 px-6 text-center">DepEd Workload Status</th>
                    <th className="py-4 px-6 text-center">Complexity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {teacherSummaries.map((o) => {
                    const i = o.uniqueSubjects.size,
                      h = o.uniqueSections.size;
                    let l = {
                      label: "Specialist",
                      color:
                        "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                    };
                    if (i === 0) {
                      l = {
                        label: "Unassigned",
                        color:
                          "bg-slate-800/40 text-slate-500 border-slate-800",
                      };
                    } else if (i === 2) {
                      l = {
                        label: "Dual Subject",
                        color:
                          "bg-blue-500/10 text-blue-400 border-blue-500/20",
                      };
                    } else if (i === 3) {
                      l = {
                        label: "Multisubject (High)",
                        color:
                          "bg-amber-500/10 text-amber-400 border-amber-500/20",
                      };
                    } else if (i > 3) {
                      l = {
                        label: "Extreme Complexity",
                        color:
                          "bg-rose-500/10 text-rose-400 border-rose-500/20",
                      };
                    }

                    const load = depEdLoads[o.teacherId] || {
                      classroomMinutes: 0,
                      advisoryMinutes: 0,
                      remediationMinutes: 0,
                      traMinutes: 0,
                      totalTeachingMinutes: 0,
                      status: "Underload",
                      excessMinutes: 0,
                      unservedMinutes: 0,
                      advisoryClasses: []
                    };

                    const totalHrs = load.totalTeachingMinutes / 60;
                    const classroomHrs = load.classroomMinutes / 60;
                    const advisoryHrs = load.advisoryMinutes / 60;
                    const remediationHrs = load.remediationMinutes / 60;
                    const traHrs = load.traMinutes / 60;

                    let statusBadge = {
                      label: `Underload (-${(load.unservedMinutes / 60).toFixed(1)} hrs)`,
                      style: "bg-amber-500/10 text-amber-400 border-amber-500/20"
                    };
                    if (load.status === 'Full Load') {
                      statusBadge = {
                        label: "Full Load (30.0 hrs)",
                        style: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      };
                    } else if (load.status === 'Overload') {
                      statusBadge = {
                        label: `Overload (+${(load.excessMinutes / 60).toFixed(1)} hrs)`,
                        style: "bg-rose-500/10 text-rose-400 border-rose-500/20"
                      };
                    }

                    return (
                      <tr
                        key={o.teacherId}
                        className="hover:bg-slate-800/30 transition-colors group"
                      >
                        <td className="py-4 px-6">
                          <div className="font-bold text-slate-200 group-hover:text-white transition-colors">
                            {o.displayName}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            {o.email}
                          </div>
                          {o.levels.length > 0 && (
                            <div className="flex gap-1 mt-1.5">
                              {o.levels.map((r) => (
                                <span
                                  key={r}
                                  className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[9px] text-slate-400 font-medium"
                                >
                                  {r}
                                </span>
                              ))}
                            </div>
                          )}
                          {load.advisoryClasses.length > 0 && (
                            <div className="mt-1.5 text-[10px] text-indigo-400 font-medium">
                              📋 Adviser: {load.advisoryClasses.join(", ")}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {i}
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {h}
                        </td>
                        <td className="py-4 px-6 max-w-xs sm:max-w-md">
                          {o.assignedTiles.length === 0 ? (
                            <span className="text-slate-600 italic text-xs">
                              No active assignments
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {o.assignedTiles.map((r, n) => (
                                <span
                                  key={`${r.tileId}-${n}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px]"
                                >
                                  <span className="font-medium text-indigo-400">
                                    {r.subjectLabel}
                                  </span>
                                  <span className="text-slate-600 text-[9px]">
                                    ({r.grade}-{r.section})
                                  </span>
                                  {r.sessions > 0 && (
                                    <span className="px-1 py-0.2 text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/5 rounded">
                                      {r.sessions}x
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-6 text-right">
                          <div className="space-y-0.5">
                            <span className="font-mono font-bold text-white text-sm">
                              {totalHrs.toFixed(1)} hrs
                            </span>
                            <div className="text-[10px] text-slate-500 font-medium flex flex-col items-end gap-0.5">
                              <span>Classroom: {classroomHrs.toFixed(1)}h</span>
                              {advisoryHrs > 0 && <span className="text-indigo-400 font-bold">Advisory: +{advisoryHrs.toFixed(1)}h</span>}
                              {remediationHrs > 0 && <span className="text-amber-400 font-bold">Remediation: +{remediationHrs.toFixed(1)}h</span>}
                              {traHrs > 0 && <span className="text-blue-400 font-bold">TRA: +{traHrs.toFixed(1)}h</span>}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span
                            className={`inline-block px-3 py-1.5 rounded-full text-[10px] font-bold border ${statusBadge.style}`}
                          >
                            {statusBadge.label}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <span
                            className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${l.color}`}
                          >
                            {l.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {activeTab === "subjects" && (
          <div className="overflow-x-auto">
            {subjectSummaries.length === 0 ? (
              <div className="p-16 text-center text-slate-500">
                <BookOpen className="mx-auto text-slate-700 mb-3" size={40} />
                <p className="text-sm font-bold">
                  No subject tiles configured in classes
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Add subjects to your classes in the grid view first
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Subject Area</th>
                    <th className="py-4 px-6 text-center">
                      Total Required Sections
                    </th>
                    <th className="py-4 px-6">Assigned Faculty</th>
                    <th className="py-4 px-6 text-center">Faculty Count</th>
                    <th className="py-4 px-6 text-center">
                      Ratio Index (Sections/Teacher)
                    </th>
                    <th className="py-4 px-6 text-right">
                      Plotted Weekly Sessions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {subjectSummaries.map((o) => {
                    const i = o.assignedTeachers.size,
                      h = o.totalSectionsNeeding,
                      l = i > 0 ? h / i : 0;
                    let r = {
                      label: "Optimal",
                      color:
                        "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
                    };
                    if (i === 0) {
                      r = {
                        label: "No Teachers Assigned",
                        color:
                          "text-rose-400 bg-rose-500/10 border-rose-500/20",
                      };
                    } else if (l > 5) {
                      r = {
                        label: "Understaffed (High Ratio)",
                        color:
                          "text-amber-400 bg-amber-500/10 border-amber-500/20",
                      };
                    } else if (l < 1.5) {
                      r = {
                        label: "Overstaffed (Low Ratio)",
                        color:
                          "text-blue-400 bg-blue-500/10 border-blue-500/20",
                      };
                    }
                    return (
                      <tr
                        key={o.subjectLabel}
                        className="hover:bg-slate-800/30 transition-colors group"
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
                            <span className="font-bold text-slate-200 group-hover:text-white transition-colors">
                              {o.subjectLabel}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {h}
                        </td>
                        <td className="py-4 px-6">
                          {i === 0 ? (
                            <span className="text-rose-400/80 font-medium italic text-xs flex items-center gap-1">
                              <AlertTriangle size={12} /> Needs assigned
                              personnel
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {Array.from(o.assignedTeachers).map((n) => {
                                const g = s.find((c) => c.uid === n);
                                return (
                                  <span
                                    key={n}
                                    className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] font-medium text-slate-300"
                                  >
                                    {(g == null ? void 0 : g.displayName) ||
                                      "Unknown Teacher"}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {i}
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex flex-col items-center justify-center">
                            {i > 0 ? (
                              <div className="flex items-baseline gap-1">
                                <span className="font-mono font-bold text-white text-sm">
                                  {l.toFixed(1)}
                                </span>
                                <span className="text-[10px] text-slate-500">
                                  sec / fac
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-600 text-xs font-mono">
                                —
                              </span>
                            )}
                            <span
                              className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold border mt-1 ${r.color}`}
                            >
                              {r.label}
                            </span>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right font-mono font-bold text-slate-300">
                          {o.totalSessions} sessions
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>

      <div className="bg-slate-900 border border-indigo-950/40 rounded-2xl p-5 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-[0.02] text-indigo-400 pointer-events-none">
          <Lightbulb size={120} />
        </div>
        <h2 className="font-bold text-sm text-indigo-300 flex items-center gap-1.5 uppercase tracking-wider mb-2">
          <Lightbulb size={14} className="text-indigo-400" /> DepEd Curriculum
          Compliance Guidance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-3 text-xs text-slate-400 leading-relaxed">
          <div className="space-y-1.5 border-r border-slate-800/80 pr-4">
            <span className="font-bold text-slate-300 block">
              Preparation Load Limits
            </span>
            <p>
              To guarantee optimal instruction, teachers should ideally be
              assigned to teach only{" "}
              <strong className="text-white">1 or 2 unique subject areas</strong>
              . Assigning 3 or more subjects creates high preparation
              complexity, leading to fragmented lesson design and reduced
              teaching quality.
            </p>
          </div>
          <div className="space-y-1.5 border-r border-slate-800/80 pr-4">
            <span className="font-bold text-slate-300 block">
              Section-to-Teacher Balance
            </span>
            <p>
              A subject-specific ratio above{" "}
              <strong className="text-white">5.0 sections per teacher</strong>{" "}
              implies extreme grading workloads (over 250 students). Keep
              subject ratios at 3.0 to 4.0 sections per teacher to allow
              thorough formative assessment and compliance with MATATAG
              guidelines.
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-300 block">
              Cohesive Level Deployments
            </span>
            <p>
              Avoid cross-level assignment anomalies (e.g., a teacher assigned
              to teach both Kindergarten and Grade 12 Senior High). This matrix
              flags cross-level anomalies to ensure pedagogical focus is
              centered within certified developmental clusters.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Constants ---
const DAYS_OF_WEEK = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
const TILE_COLORS = [
  "bg-blue-500",
  "bg-green-500",
  "bg-yellow-500",
  "bg-red-500",
  "bg-orange-500",
  "bg-purple-500",
  "bg-pink-500",
  "bg-indigo-500",
  "bg-teal-500",
  "bg-cyan-500",
];

const JHS_DEFAULT_TILES: Tile[] = [
  { id: "jhs1", label: "Mathematics", color: "bg-blue-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs2", label: "Science", color: "bg-green-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs3", label: "English", color: "bg-yellow-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs4", label: "Filipino", color: "bg-red-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  {
    id: "jhs5",
    label: "Araling Panlipunan",
    color: "bg-orange-500",
    type: 'additional' as 'graded' | 'additional' | 'special',
  },
  { id: "jhs6", label: "MAPEH", color: "bg-purple-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "jhs7", label: "TLE", color: "bg-pink-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "jhs8_1", label: "ESP 1", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs8_2", label: "ESP 2", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs8_3", label: "ESP 3", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs8_4", label: "ESP 4", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "jhs9", label: "Homeroom", color: "bg-teal-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "jhs_aral", label: "ARAL", color: "bg-emerald-600", type: 'additional' as 'graded' | 'additional' | 'special' },
].map((tile) => ({ ...tile, teacherId: "" }));

const SHS_DEFAULT_TILES: Tile[] = [
  {
    id: "shs1",
    label: "Oral Communication",
    color: "bg-blue-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  { id: "shs2", label: "Komunikasyon", color: "bg-red-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "shs3", label: "General Math", color: "bg-yellow-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  {
    id: "shs4",
    label: "Earth & Life Science",
    color: "bg-green-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  {
    id: "shs5",
    label: "Personal Development",
    color: "bg-orange-500",
    type: 'additional' as 'graded' | 'additional' | 'special',
  },
  { id: "shs6", label: "UCSP", color: "bg-purple-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  {
    id: "shs7",
    label: "PE & Health",
    color: "bg-pink-500",
    type: 'additional' as 'graded' | 'additional' | 'special',
  },
  { id: "shs8", label: "E-Tech", color: "bg-indigo-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  {
    id: "shs9",
    label: "Reading & Writing",
    color: "bg-teal-500",
    type: 'additional' as 'graded' | 'additional' | 'special',
  },
  { id: "shs_aral", label: "ARAL", color: "bg-emerald-600", type: 'additional' as 'graded' | 'additional' | 'special' },
].map((tile) => ({ ...tile, teacherId: "" }));

const KINDER_DEFAULT_TILES: Tile[] = [
  {
    id: "k1",
    label: "Blocks of Time",
    color: "bg-blue-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  { id: "k2", label: "Recess", color: "bg-yellow-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "k_aral", label: "ARAL", color: "bg-emerald-600", type: 'additional' as 'graded' | 'additional' | 'special' },
].map((tile) => ({ ...tile, teacherId: "" }));

const PRIMARY_DEFAULT_TILES: Tile[] = [
  {
    id: "p1",
    label: "Mother Tongue",
    color: "bg-blue-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  { id: "p2", label: "Filipino", color: "bg-red-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "p3", label: "English", color: "bg-yellow-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "p4", label: "Math", color: "bg-green-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  {
    id: "p5",
    label: "Araling Panlipunan",
    color: "bg-orange-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  { id: "p6", label: "MAPEH", color: "bg-purple-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "p7", label: "ESP 7", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "p_aral", label: "ARAL", color: "bg-emerald-600", type: 'additional' as 'graded' | 'additional' | 'special' },
].map((tile) => ({ ...tile, teacherId: "" }));

const INTERMEDIATE_DEFAULT_TILES: Tile[] = [
  { id: "i1", label: "Filipino", color: "bg-red-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "i2", label: "English", color: "bg-yellow-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "i3", label: "Math", color: "bg-green-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "i4", label: "Science", color: "bg-blue-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  {
    id: "i5",
    label: "Araling Panlipunan",
    color: "bg-orange-500",
    type: 'graded' as 'graded' | 'additional' | 'special',
  },
  { id: "i6", label: "EPP", color: "bg-pink-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "i7", label: "MAPEH", color: "bg-purple-500", type: 'additional' as 'graded' | 'additional' | 'special' },
  { id: "i8", label: "ESP", color: "bg-indigo-500", type: 'graded' as 'graded' | 'additional' | 'special' },
  { id: "i_aral", label: "ARAL", color: "bg-emerald-600", type: 'additional' as 'graded' | 'additional' | 'special' },
].map((tile) => ({ ...tile, teacherId: "" }));

const addMinutesToTime = (s: string | undefined, x: number): string => {
  if (!s) return "07:00";
  const [u, d] = s.split(":").map(Number);
  if (isNaN(u) || isNaN(d)) return "07:00";
  const m = new Date();
  m.setHours(u, d + x);
  return `${String(m.getHours()).padStart(2, "0")}:${String(
    m.getMinutes(),
  ).padStart(2, "0")}`;
};

const DEFAULT_SCHEDULE_ROWS: ScheduleRow[] = [
  { id: "r0", type: "special", specialLabel: "FLAG CEREMONY", duration: 15 },
  { id: "r1", type: "subject", duration: 60 },
  { id: "r2", type: "subject", duration: 60 },
  { id: "r3", type: "special", specialLabel: "RECESS", duration: 15 },
  { id: "r4", type: "subject", duration: 60 },
  { id: "r5", type: "subject", duration: 60 },
  { id: "r6", type: "special", specialLabel: "LUNCH BREAK", duration: 60 },
  { id: "r7", type: "subject", duration: 60 },  { id: "r8", type: "subject", duration: 60 },
  { id: "r9", type: "subject", duration: 60 },
  { id: "r10", type: "subject", duration: 60 },
];

const SHS_SCHEDULE_ROWS: ScheduleRow[] = [
  { id: "r0", type: "special", specialLabel: "FLAG CEREMONY", duration: 15 },
  { id: "r1", type: "subject", duration: 90 },
  { id: "r2", type: "subject", duration: 90 },
  { id: "r3", type: "special", specialLabel: "BREAK", duration: 30 },
  { id: "r4", type: "subject", duration: 90 },
  { id: "r5", type: "subject", duration: 90 },
  { id: "r6", type: "special", specialLabel: "LUNCH BREAK", duration: 60 },
  { id: "r7", type: "subject", duration: 90 },
  { id: "r8", type: "subject", duration: 90 },
];

function isTeacherDeployedToLevel(
  classLevel: string | undefined,
  teacherDeployedLevels: string[],
): boolean {
  if (!classLevel) return true; // If class level is not defined, assume teacher can teach
  if (!teacherDeployedLevels || teacherDeployedLevels.length === 0) return false;

  const u = classLevel.toLowerCase();
  if (u.includes("kinder")) return teacherDeployedLevels.includes("Kinder");
  if (
    u.includes("primary") ||
    u.includes("intermediate") ||
    u.includes("elementary") ||
    u.includes("grade 1") ||
    u.includes("grade 2") ||
    u.includes("grade 3") ||
    u.includes("grade 4") ||
    u.includes("grade 5") ||
    u.includes("grade 6")
  )
    return teacherDeployedLevels.includes("Elementary");
  if (
    u.includes("jhs") ||
    u.includes("junior") ||
    u.includes("grade 7") ||
    u.includes("grade 8") ||
    u.includes("grade 9") ||
    u.includes("grade 10")
  )
    return teacherDeployedLevels.includes("JHS");
  if (
    u.includes("shs") ||
    u.includes("senior") ||
    u.includes("grade 11") ||
    u.includes("grade 12")
  )
    return teacherDeployedLevels.includes("SHS");
  return false;
}

function generateTimeSlots(
  startTime: string,
  scheduleRows: ScheduleRow[],
): string[] {
  let [u, d] = startTime.split(":").map(Number);
  if (isNaN(u) || isNaN(d)) return scheduleRows.map(() => "");

  const addTime = (A: number, T: number, M: number) => {
      let v = T + M,
        L = A + Math.floor(v / 60);
      v = v % 60;
      return [L, v];
    },
    formatTime = (A: number, T: number) => {
      const M = A >= 12 ? "PM" : "AM",
        v = A % 12 || 12,
        L = T.toString().padStart(2, "0");
      return `${v}:${L} ${M}`;
    };

  return scheduleRows.map((A) => {
    const T = formatTime(u, d);
    const M = addTime(u, d, A.duration);
    u = M[0];
    d = M[1];
    const v = formatTime(u, d);
    return `${T} - ${v}`;
  });
}

const checkScheduleConflicts = (
  selectedTile: Tile,
  currentClass: ClassData,
  allClasses: ClassData[],
  allTeachers: Teacher[],
  targetRowIndex?: number,
  targetColIndex?: number,
  sourceCellId?: string, // Used to ignore the source cell when checking conflicts during drag/drop
): ConflictAlert | null => {
  const teacherIds =
      selectedTile.teacherIds ||
      (selectedTile.teacherId ? [selectedTile.teacherId] : []);
  const timeSlots = generateTimeSlots(currentClass.startTime, DEFAULT_SCHEDULE_ROWS);

  const cellsToCheck =
    targetRowIndex !== undefined && targetColIndex !== undefined
      ? [`${targetRowIndex}-${targetColIndex}`]
      : Object.keys(currentClass.gridData).filter(
          (cellId) => currentClass.gridData[cellId].content === selectedTile.label,
        );

  for (const cellId of cellsToCheck) {
    const [rowIndex, colIndex] = cellId.split("-").map(Number);
    const day = DAYS_OF_WEEK[colIndex];
    const timeSlot = timeSlots[rowIndex];

    // Check for subject conflict within the same class (if placing a new tile)
    if (
      targetRowIndex !== undefined &&
      targetColIndex !== undefined &&
      Object.entries(currentClass.gridData).some(([h, l]) => {
        if (sourceCellId && h === sourceCellId) return false; // Ignore the source cell itself
        const [r, n] = h.split("-").map(Number);
        return n === colIndex && l.content === selectedTile.label && r !== rowIndex;
      })
    ) {
      return {
        type: "subject",
        msg: `Schedule Conflict: ${selectedTile.label} is already scheduled on ${day} for this class.`,
      };
    }

    // Check for teacher conflicts across all classes
    for (const teacherId of teacherIds) {
      if (!teacherId) continue;

      const teacher = allTeachers.find((l) => l.uid === teacherId);

      for (const otherClass of allClasses) {
        const otherClassCellContent = (otherClass.gridData || {})[cellId];
        if (otherClassCellContent) {
          const otherClassTile = otherClass.tiles.find(
            (c) => c.label === otherClassCellContent.content,
          );
          if (
            otherClassTile &&
            (otherClassTile.teacherIds ||
              (otherClassTile.teacherId ? [otherClassTile.teacherId] : [])).includes(
                teacherId,
              )
          ) {
            const isSameClass = otherClass.id === currentClass.id;
            const isSameCell =
              targetRowIndex !== undefined &&
              targetColIndex !== undefined &&
              cellId === `${targetRowIndex}-${targetColIndex}`;
            const isSameSubject = otherClassCellContent.content === selectedTile.label;

            // If it's the same class and same cell, and the content is the same, it's not a conflict (e.g., re-stamping same tile)
            // If it's the same class and same cell, but different content, it's a conflict (overwriting)
            // If it's the same class but different cell, and same content, it's a subject conflict (handled above)
            // If it's a different class, it's always a teacher conflict
            if (!isSameClass || (!isSameCell && !isSameSubject) || (isSameCell && !isSameSubject)) {
              return {
                type: "teacher",
                msg: `Teacher Conflict: ${teacher?.displayName || "Teacher"} is already assigned to ${otherClass.grade}-${otherClass.section} at ${timeSlot} on ${day}.`,
              };
            }
          }
        }
      }
    }
  }
  return null;
};

const getRecommendedSessions = (tile: Tile, classLevel: string): number => {
  const subjectLabel = tile.label.toLowerCase();
  if (subjectLabel === "aral") {
    return 5;
  }
  const level = classLevel.toLowerCase();

  if (level.includes("kinder")) {
    return 5; // Blocks of Time, Recess
  }
  if (
    level.includes("primary") ||
    level.includes("intermediate") ||
    level.includes("elementary") ||
    level.includes("grade 1") ||
    level.includes("grade 2") ||
    level.includes("grade 3") ||
    level.includes("grade 4") ||
    level.includes("grade 5") ||
    level.includes("grade 6")
  ) {
    if (
      subjectLabel.includes("filipino") ||
      subjectLabel.includes("english") ||
      subjectLabel.includes("math") ||
      subjectLabel.includes("science") ||
      subjectLabel.includes("mother tongue") ||
      subjectLabel.includes("araling panlipunan")
    ) {
      return 5;
    }
    if (
      subjectLabel.includes("mapeh") ||
      subjectLabel.includes("epp") ||
      subjectLabel.includes("esp")
    ) {
      return 4;
    }
    return tile.type === "graded" ? 5 : 4;
  }
  if (
    level.includes("jhs") ||
    level.includes("junior") ||
    level.includes("grade 7") ||
    level.includes("grade 8") ||
    level.includes("grade 9") ||
    level.includes("grade 10")
  ) {
    if (
      subjectLabel.includes("math") ||
      subjectLabel.includes("science") ||
      subjectLabel.includes("english") ||
      subjectLabel.includes("filipino") ||
      subjectLabel.includes("araling panlipunan") ||
      subjectLabel.includes("mapeh") ||
      subjectLabel.includes("tle") ||
      subjectLabel.includes("esp")
    ) {
      return 4;
    }
    if (subjectLabel.includes("homeroom")) {
      return 5;
    }
    return tile.type === "graded" ? 4 : 3;
  }
  if (
    level.includes("shs") ||
    level.includes("senior") ||
    level.includes("grade 11") ||
    level.includes("grade 12")
  ) {
    return 5;
  }
  return tile.type === "graded" ? 4 : 2;
};

// --- ScheduleMakerRelationshipMatrix Component ---
interface ScheduleMakerRelationshipMatrixProps {
  allClasses: ClassData[];
  teachers: Teacher[];
  isLocked: boolean;
  handleSelectTeacher: (
    classData: ClassData,
    tileId: string,
    teacherIds: string[],
  ) => Promise<void>;
  schoolTypes: string[];
  activeClassId: string | null;
  workloadConfigs?: Record<string, any>;
}

function ScheduleMakerRelationshipMatrix({
  allClasses: s,
  teachers: x,
  isLocked: u,
  handleSelectTeacher: d,
  schoolTypes: m,
  activeClassId: E,
  workloadConfigs,
}: ScheduleMakerRelationshipMatrixProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [conflictAlert, setConflictAlert] = useState<ConflictAlert | null>(
    null,
  );

  const depEdLoads = useMemo(() => {
    return calculateDepEdLoads(x, s, workloadConfigs || {});
  }, [x, s, workloadConfigs]);

  const renderLevelMatrix = (level: string) => {
    const classesInLevel = (s || []).filter((r) => r.level === level);
    if (classesInLevel.length === 0) return null;

    const uniqueSubjectLabels = Array.from(
      new Set(classesInLevel.flatMap((r) => r.tiles.map((n) => n.label))),
    ).sort();

    const availableTeachers = [...x.filter((r) => isTeacherDeployedToLevel(level, r.deployedLevels))].sort(
      (r, n) => (r.displayName || "").localeCompare(n.displayName || ""),
    );

    const filteredClasses = classesInLevel.filter((r) => {
      var c;
      if (!searchQuery) return true;
      const n = searchQuery.toLowerCase();
      if (
        r.grade.toLowerCase().includes(n) ||
        r.section.toLowerCase().includes(n)
      )
        return true;
      const g = x.find((f) => f.uid === r.adviserId);
      if (
        (c = g == null ? void 0 : g.displayName) != null &&
        c.toLowerCase().includes(n)
      )
        return true;
      return r.tiles.some(
        (f) =>
          (f.teacherIds || (f.teacherId ? [f.teacherId] : [])).some((O) => {
            var H, W;
            return (W =
              (H = x.find((Y) => Y.uid === O)) == null
                ? void 0
                : H.displayName) == null
              ? void 0
              : W.toLowerCase().includes(n);
          }) || f.label.toLowerCase().includes(n),
      );
    });

    const handleTeacherAssignment = async (
      classData: ClassData,
      tileId: string,
      newTeacherIds: string[],
    ) => {
      const tileToUpdate = classData.tiles.find((f) => f.id === tileId);
      if (tileToUpdate && newTeacherIds.length > 0) {
        for (const teacherId of newTeacherIds) {
          if (!teacherId) continue;
          const tempTile = { ...tileToUpdate, teacherId: teacherId, teacherIds: [teacherId] }; // Simulate single teacher for conflict check
          const conflict = checkScheduleConflicts(
            tempTile,
            classData,
            s,
            x,
          );
          if (conflict && conflict.type === "teacher") {
            setConflictAlert(conflict);
            return;
          }
        }
      }
      d(classData, tileId, newTeacherIds);
    };

    return (
      <div key={level} className="space-y-4">
        <div className="flex items-center gap-3 px-2">
          <div className="w-1.5 h-6 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div>
          <h3 className="text-lg font-black text-slate-100 tracking-[0.1em] uppercase">
            {level} Level Matrix
          </h3>
        </div>
        <div className="overflow-auto max-h-[60vh] rounded-2xl border border-slate-800 bg-slate-950/40 custom-theme-scrollbar relative">
          <div className="min-w-max">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/95 backdrop-blur-md sticky top-0 z-20">
                  <th className="p-5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] w-[260px] sticky left-0 top-0 z-30 bg-slate-950 shadow-[6px_0_12px_rgba(0,0,0,0.5)]">
                    Class & Adviser
                  </th>
                  {uniqueSubjectLabels.map((r) => {
                    const n = classesInLevel
                      .flatMap((c) => c.tiles)
                      .find((c) => c.label === r);
                    const g = (n == null ? void 0 : n.color) || "bg-slate-700";
                    return (
                      <th
                        key={r}
                        className="p-5 text-[10px] font-black text-slate-300 w-[180px] text-center uppercase tracking-[0.15em] bg-slate-900/40 sticky top-0 z-20"
                      >
                        <span
                          className={`${g} px-3 py-1 rounded-full text-white shadow-sm ring-1 ring-white/10`}
                        >
                          {r}
                        </span>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {filteredClasses.map((r) => {
                  const n = x.find((g) => g.uid === r.adviserId);
                  return (
                    <tr
                      key={r.id}
                      className={`hover:bg-slate-800/30 transition-colors ${r.id === E ? "bg-blue-600/10" : ""}`}
                    >
                      <td className="p-5 sticky left-0 bg-slate-950/98 backdrop-blur-sm z-10 shadow-[6px_0_12px_rgba(0,0,0,0.5)] border-r border-slate-800/40">
                        <div className="font-bold text-slate-100 text-sm tracking-tight">
                          Grade {r.grade} - {r.section}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1 font-medium flex items-center gap-1.5">
                          <span className="opacity-60">👤</span>{" "}
                          {(n == null ? void 0 : n.displayName) ||
                            "Unassigned Adviser"}
                        </div>
                      </td>
                      {uniqueSubjectLabels.map((g) => {
                        const c = r.tiles.find((w) => w.label === g);
                        if (!c)
                          return (
                            <td
                              key={g}
                              className="p-5 text-center text-slate-800 text-xs italic opacity-30"
                            >
                              —
                            </td>
                          );
                        const f =
                            (g.toUpperCase() === "TLE" ||
                              g === "TLE 9" ||
                              g === "TLE 10") &&
                            (r.grade === "9" || r.grade === "10"),
                          S =
                            c.teacherIds || (c.teacherId ? [c.teacherId] : []),
                          isAral = g.toUpperCase() === "ARAL",
                          teachersForThisCell = isAral
                            ? [...x].sort((a, b) => (a.displayName || "").localeCompare(b.displayName || ""))
                            : availableTeachers;
                        return (
                          <td key={g} className="p-5 min-w-[200px]">
                            <div className="flex flex-col gap-2">
                              <select
                                value={S[0] || ""}
                                onChange={(w) => {
                                  const O = [...S];
                                  O[0] = w.target.value;
                                  handleTeacherAssignment(r, c.id, O);
                                }}
                                disabled={u}
                                className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500 font-bold transition-all disabled:opacity-50 cursor-pointer hover:bg-slate-800"
                              >
                                <option value="">
                                  {f ? "Teacher 1" : "Unassigned"}
                                </option>
                                {teachersForThisCell.map((w) => {
                                  const teacherLoad = depEdLoads[w.uid];
                                  const totalHrsStr = teacherLoad 
                                    ? `${(teacherLoad.totalTeachingMinutes / 60).toFixed(1)}h` 
                                    : '0.0h';
                                  const loadStatusStr = teacherLoad ? teacherLoad.status : 'Underload';
                                  const badgeLabel = loadStatusStr === 'Overload' 
                                    ? '⚠️ Over' 
                                    : loadStatusStr === 'Full Load' 
                                      ? '✅ Full' 
                                      : '⏳ Under';
                                  return (
                                    <option key={w.uid} value={w.uid}>
                                      {w.displayName} ({totalHrsStr} - {badgeLabel})
                                    </option>
                                  );
                                })}
                              </select>
                              {f && (
                                <select
                                  value={S[1] || ""}
                                  onChange={(w) => {
                                    const O = [...S];
                                    O[1] = w.target.value;
                                    handleTeacherAssignment(r, c.id, O);
                                  }}
                                  disabled={u}
                                  className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500 font-bold transition-all disabled:opacity-50 cursor-pointer hover:bg-slate-800"
                                >
                                  <option value="">Teacher 2</option>
                                  {teachersForThisCell.map((w) => {
                                    const teacherLoad = depEdLoads[w.uid];
                                    const totalHrsStr = teacherLoad 
                                      ? `${(teacherLoad.totalTeachingMinutes / 60).toFixed(1)}h` 
                                      : '0.0h';
                                    const loadStatusStr = teacherLoad ? teacherLoad.status : 'Underload';
                                    const badgeLabel = loadStatusStr === 'Overload' 
                                      ? '⚠️ Over' 
                                      : loadStatusStr === 'Full Load' 
                                        ? '✅ Full' 
                                        : '⏳ Under';
                                    return (
                                      <option key={w.uid} value={w.uid}>
                                        {w.displayName} ({totalHrsStr} - {badgeLabel})
                                      </option>
                                    );
                                  })}
                                </select>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-slate-900/40 border border-slate-800/80 rounded-3xl p-8 shadow-2xl space-y-10 animate-fade-in mx-4 min-h-[600px] flex flex-col">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 shrink-0">
        <div>
          <h2 className="text-2xl font-black text-slate-100 flex items-center gap-3 tracking-tight">
            <Grid className="text-blue-500" size={32} /> Relationship Matrix
          </h2>
          <p className="text-sm text-slate-400 mt-1.5 font-medium">
            Coordinate teacher assignments across all grade levels and sections.
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
            size={16}
          />
          <input
            type="text"
            placeholder="Search classes, subjects..."
            value={searchQuery}
            onChange={(z) => setSearchQuery(z.target.value)}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl pl-12 pr-4 py-3.5 text-sm text-slate-200 outline-none focus:ring-2 focus:ring-blue-500/40 transition-all placeholder:text-slate-600"
          />
        </div>
      </div>

      <div className="space-y-16 flex-1 overflow-visible relative">
        {conflictAlert && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-4 duration-300">
            <div className="bg-red-950 border border-red-500/50 text-red-200 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 backdrop-blur-md">
              <div className="bg-red-500 p-2 rounded-xl">
                <AlertCircle size={20} className="text-white" />
              </div>
              <div>
                <div className="text-sm font-bold uppercase tracking-wider text-red-400">
                  Schedule Intelligence
                </div>
                <div className="text-sm">{conflictAlert.msg}</div>
              </div>
              <button
                onClick={() => setConflictAlert(null)}
                className="ml-4 p-1.5 hover:bg-red-900/50 rounded-lg transition-colors"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
        {m.length > 0 ? (
          m.map(renderLevelMatrix)
        ) : (
          <div className="flex flex-col items-center justify-center py-32 text-slate-600">
            <School size={64} className="opacity-10 mb-4" />
            <div className="text-sm font-black uppercase tracking-[0.2em] italic opacity-30">
              No levels configured in school profile
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- ScheduleMakerCard Component ---
interface ScheduleMakerCardProps {
  classData: ClassData;
  updateClass: (classData: ClassData) => void;
  teachers: Teacher[];
  onEditClick: () => void;
  allClasses: ClassData[];
  updateClassGlobal: (classData: ClassData) => void; // This seems redundant with updateClass, but keeping for reconstruction accuracy
  setActiveClassId: (id: string | null) => void;
}

function ScheduleMakerCard({
  classData: s,
  updateClass: x,
  teachers: u,
  onEditClick: d,
  allClasses: m,
  updateClassGlobal: E,
  setActiveClassId: A,
}: ScheduleMakerCardProps) {
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectType, setNewSubjectType] = useState<"graded" | "additional">(
    "graded",
  );
  const [scheduleRows, setScheduleRows] = useState<ScheduleRow[]>(
    DEFAULT_SCHEDULE_ROWS,
  );
  const [timeSlots, setTimeSlots] = useState<string[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [showLiveView, setShowLiveView] = useState(true);
  const [selectedTileForStamp, setSelectedTileForStamp] =
    useState<Tile | null>(null);
  const [conflictAlert, setConflictAlert] = useState<ConflictAlert | null>(
    null,
  );
  const [activeLiveCell, setActiveLiveCell] = useState<string | null>(null);
  const [liveViewClasses, setLiveViewClasses] = useState<LiveViewClass[]>([]);

  const classesInSameLevel = m.filter((t) => t.level === s.level);
  const uniqueGradesInLevel = Array.from(
    new Set(classesInSameLevel.map((t) => t.grade)),
  ).sort((t, p) => t.localeCompare(p, undefined, { numeric: true }));
  const classesInSameGrade = classesInSameLevel.filter(
    (t) => t.grade === s.grade,
  ).sort((t, p) => (t.section || '').localeCompare(p.section || ''));

  useEffect(() => {
    const updateLiveView = () => {
      const now = new Date();
      const currentDay = now.getDay(); // 0 for Sunday, 1 for Monday, ..., 6 for Saturday

      if (currentDay === 0 || currentDay === 6) {
        setActiveLiveCell(null);
        setLiveViewClasses([]);
        return;
      }

      const currentDayIndex = currentDay - 1; // Adjust to 0-4 for M-F
      if (!timeSlots || timeSlots.length === 0) return;

      const currentMinutes = now.getHours() * 60 + now.getMinutes();

      const parseTime = (timeStr: string) => {
        const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
        if (!match) return 0;
        let hours = parseInt(match[1]);
        const minutes = parseInt(match[2]);
        const ampm = match[3].toUpperCase();
        if (ampm === "PM" && hours !== 12) hours += 12;
        if (ampm === "AM" && hours === 12) hours = 0;
        return hours * 60 + minutes;
      };

      const activeSlotIndex = timeSlots.findIndex((slot) => {
        const [start, end] = slot.split(" - ");
        if (!start || !end) return false;
        const startTimeMinutes = parseTime(start);
        const endTimeMinutes = parseTime(end);
        return currentMinutes >= startTimeMinutes && currentMinutes < endTimeMinutes;
      });

      if (activeSlotIndex !== -1) {
        const cellId = `${activeSlotIndex}-${currentDayIndex}`;
        setActiveLiveCell(cellId);

        const classesAtCurrentTime = m
          .map((q) => {
            const cellData = q.gridData[cellId];
            if (cellData) {
              const tile = q.tiles.find((ge) => ge.label === cellData.content);
              const teacherNames = (
                (tile == null ? void 0 : tile.teacherIds) ||
                (tile != null && tile.teacherId ? [tile.teacherId] : [])
              )
                .map((ge) => {
                  var Ie;
                  return (Ie = u.find((Ye) => Ye.uid === ge)) == null
                    ? void 0
                    : Ie.displayName;
                })
                .filter(Boolean)
                .join(" & ");
              return {
                className: `${q.grade}-${q.section}`,
                subject: cellData.content,
                teacher: teacherNames || "Unassigned",
              };
            }
            return null;
          })
          .filter(Boolean) as LiveViewClass[];
        setLiveViewClasses(classesAtCurrentTime);
      } else {
        setActiveLiveCell(null);
        setLiveViewClasses([]);
      }
    };

    updateLiveView();
    const intervalId = setInterval(updateLiveView, 10000); // Update every 10 seconds
    return () => clearInterval(intervalId);
  }, [timeSlots, m, u]);

  // Draggable panel state
  const [panelPosition, setPanelPosition] = useState({ x: 0, y: 0 });
  const [isDraggingPanel, setIsDraggingPanel] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const resetPanelPosition = () => {
      setPanelPosition({ x: 20, y: 110 });
    };
    resetPanelPosition();
    window.addEventListener("resize", resetPanelPosition);
    return () => window.removeEventListener("resize", resetPanelPosition);
  }, []);

  const handleMouseDownPanel = (e: React.MouseEvent) => {
    if (e.target instanceof HTMLElement && e.target.closest(".drag-handle")) {
      setIsDraggingPanel(true);
      setDragOffset({ x: e.clientX - panelPosition.x, y: e.clientY - panelPosition.y });
      e.preventDefault();
    }
  };

  useEffect(() => {
    const handleMouseMovePanel = (k: MouseEvent) => {
      if (!isDraggingPanel) return;
      const newX = Math.min(
        Math.max(10, k.clientX - dragOffset.x),
        window.innerWidth - 220,
      );
      const newY = Math.min(
        Math.max(10, k.clientY - dragOffset.y),
        window.innerHeight - 300,
      );
      setPanelPosition({ x: newX, y: newY });
    };

    const handleMouseUpPanel = () => {
      setIsDraggingPanel(false);
    };

    if (isDraggingPanel) {
      window.addEventListener("mousemove", handleMouseMovePanel);
      window.addEventListener("mouseup", handleMouseUpPanel);
    }
    return () => {
      window.removeEventListener("mousemove", handleMouseMovePanel);
      window.removeEventListener("mouseup", handleMouseUpPanel);
    };
  }, [isDraggingPanel, dragOffset]);

  useEffect(() => {
    setScheduleRows((t) =>
      t.map((p) =>
        p.type === "subject" ? { ...p, duration: s.globalTimeMode } : p,
      ),
    );
  }, [s.globalTimeMode]);

  useEffect(() => {
    setTimeSlots(generateTimeSlots(s.startTime, scheduleRows));
  }, [s.startTime, scheduleRows]);

  useEffect(() => {
    const isSHS = s.level?.toLowerCase().includes("shs") || s.level?.toLowerCase().includes("senior");
    if (isSHS && s.globalTimeMode !== 90) {
      x({ ...s, globalTimeMode: 90 });
    }
  }, [s.id, s.level, s.globalTimeMode]);

  useEffect(() => {
    const handleEscape = (p: KeyboardEvent) => {
      if (p.key === "Escape") setSelectedTileForStamp(null);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  const addCustomSubject = () => {
    if (!newSubjectName.trim()) return;

    const gradedCount = s.tiles.filter((C) => C.type === "graded").length;
    const additionalCount = s.tiles.filter((C) => C.type === "additional")
      .length;

    if (newSubjectType === "graded" && gradedCount >= 15) {
      alert("Maximum 15 Subject (Graded) tiles allowed.");
      return;
    }
    if (newSubjectType === "additional" && additionalCount >= 15) {
      alert("Maximum 15 Additional tiles allowed.");
      return;
    }

    const newTile: Tile = {
      id: `custom-${Date.now()}`,
      label: newSubjectName.trim(),
      color: TILE_COLORS[s.tiles.length % TILE_COLORS.length],
      type: newSubjectType,
      teacherId: "",
    };
    x({ ...s, tiles: [...s.tiles, newTile] });
    setNewSubjectName("");
  };

  const deleteSubjectTile = (tileId: string) => {
    if (isLocked) return;
    x({ ...s, tiles: s.tiles.filter((p) => p.id !== tileId) });
    if (selectedTileForStamp?.id === tileId) setSelectedTileForStamp(null);
  };

  const handleDragStart = (
    e: React.DragEvent,
    tile: Tile,
    sourceCellId?: string,
  ) => {
    if (isLocked) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({ tile: tile, sourceCellId: sourceCellId }),
    );
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (isLocked) return;
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, rowIndex: number, colIndex: number) => {
    if (isLocked) return;
    e.preventDefault();
    const data = e.dataTransfer.getData("application/json");
    if (data) {
      try {
        const { tile, sourceCellId } = JSON.parse(data);
        const targetCellId = `${rowIndex}-${colIndex}`;

        const conflict = checkScheduleConflicts(
          tile,
          s,
          m,
          u,
          rowIndex,
          colIndex,
          sourceCellId,
        );
        if (conflict) {
          setConflictAlert(conflict);
          return;
        }

        const updatedGridData = { ...s.gridData };
        if (sourceCellId && sourceCellId !== targetCellId) {
          delete updatedGridData[sourceCellId];
        }
        updatedGridData[targetCellId] = {
          id: targetCellId,
          content: tile.label,
          color: tile.color,
        };
        x({ ...s, gridData: updatedGridData });
      } catch (error) {
        console.error(error);
      }
    }
  };

  const handleDropOnTrash = (e: React.DragEvent) => {
    if (isLocked) return;
    e.preventDefault();
    const data = e.dataTransfer.getData("application/json");
    if (data) {
      try {
        const { sourceCellId } = JSON.parse(data);
        if (sourceCellId) {
          const updatedGridData = { ...s.gridData };
          delete updatedGridData[sourceCellId];
          x({ ...s, gridData: updatedGridData });
        }
      } catch (error) {
        console.error(error);
      }
    }
  };

  const handleCellClick = (rowIndex: number, colIndex: number) => {
    if (!isLocked && selectedTileForStamp) {
      const targetCellId = `${rowIndex}-${colIndex}`;
      const conflict = checkScheduleConflicts(
        selectedTileForStamp,
        s,
        m,
        u,
        rowIndex,
        colIndex,
      );
      if (conflict) {
        setConflictAlert(conflict);
        return;
      }

      const updatedGridData = { ...s.gridData };
      updatedGridData[targetCellId] = {
        id: targetCellId,
        content: selectedTileForStamp.label,
        color: selectedTileForStamp.color,
      };
      x({ ...s, gridData: updatedGridData });
    }
  };

  const clearCell = (rowIndex: number, colIndex: number) => {
    if (isLocked) return;
    const updatedGridData = { ...s.gridData };
    delete updatedGridData[`${rowIndex}-${colIndex}`];
    x({ ...s, gridData: updatedGridData });
  };

  const clearAllSubjectsFromGrid = () => {
    if (isLocked) return;
    if (
      window.confirm(
        "Are you sure you want to clear all subjects from the schedule?",
      )
    ) {
      x({ ...s, gridData: {} });
    }
  };

  const adviser = u.find((t) => t.uid === s.adviserId);
  const coAdviser = u.find((t) => t.uid === s.coAdviserId);

  return (
    <div
      className={`flex flex-col w-full relative ${isFullScreen ? "fixed inset-0 z-[150] bg-slate-950 p-8 overflow-y-auto w-screen h-screen" : "space-y-4"}`}
    >
      {isFullScreen && (
        <div className="max-w-7xl mx-auto mb-8 animate-fade-in w-full">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 shadow-2xl shadow-blue-500/5 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="bg-blue-600 p-3 rounded-2xl shadow-lg shadow-blue-500/20">
                <BookOpen size={24} className="text-white" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
                  Schedule Maker Card
                  <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 text-[10px] font-bold uppercase tracking-widest border border-slate-700">
                    {s.level}
                  </span>
                </h2>
                <p className="text-slate-400 text-xs font-medium">
                  Class Navigation Pane • Grade {s.grade} {s.section}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-3 flex-1 max-w-2xl px-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">
                  Grades:
                </span>
                {uniqueGradesInLevel.map((t) => (
                  <button
                    key={t}
                    onClick={() => {
                      const p = classesInSameLevel.find((k) => k.grade === t);
                      p && A(p.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${s.grade === t ? "bg-blue-600 text-white shadow-lg" : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"}`}
                  >
                    Grade {t}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mr-2">
                  Sections:
                </span>
                {classesInSameGrade.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => A(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${s.id === t.id ? "bg-emerald-600 text-white shadow-lg" : "bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200"}`}
                  >
                    {t.section}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setIsFullScreen(false)}
              className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 border border-slate-700 shadow-xl"
            >
              <Minimize2 size={18} />
              Toggle Off Full Display
            </button>
          </div>
        </div>
      )}

      {conflictAlert && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-red-950 border border-red-500/50 text-red-200 px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 backdrop-blur-md">
            <div className="bg-red-500 p-2 rounded-xl">
              <AlertCircle size={20} className="text-white" />
            </div>
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-red-400">
                Schedule Intelligence
              </div>
              <div className="text-sm">{conflictAlert.msg}</div>
            </div>
            <button
              onClick={() => setConflictAlert(null)}
              className="ml-4 p-1.5 hover:bg-red-900/50 rounded-lg transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      <div
        style={{ left: `${panelPosition.x}px`, top: `${panelPosition.y}px` }}
        onDragOver={handleDragOver}
        onDrop={handleDropOnTrash}
        className={`fixed ${isFullScreen ? "hidden" : "z-50"} bg-amber-950 border border-amber-700/80 rounded-2xl shadow-2xl p-4 w-[340px] select-none flex flex-col gap-3 transition-shadow ${isDraggingPanel ? "shadow-amber-500/20 border-amber-500/50" : ""} ${isLocked ? "opacity-70 pointer-events-none" : ""}`}
      >
        <div
          onMouseDown={handleMouseDownPanel}
          className="drag-handle flex items-center justify-between cursor-grab active:cursor-grabbing border-b border-amber-900 pb-2 bg-amber-950/40 p-1.5 -mx-2 -mt-2 rounded-t-xl"
        >
          <div className="flex items-center gap-1.5">
            <PanelRight size={14} className="text-slate-400" />
            <span className="text-xs font-bold text-slate-200 tracking-wider uppercase">
              Class Tiles (Grid)
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={clearAllSubjectsFromGrid}
              className="bg-red-950/40 hover:bg-red-900 border border-red-500/30 text-red-400 px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 shadow-sm"
              title="Remove ALL tiles from the schedule grid"
            >
              <RotateCcw size={10} /> Reset Grid
            </button>
            <div className="text-[10px] text-slate-500 font-bold bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800/60">
              G{s.grade} S-{s.section}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2 max-h-[360px] overflow-y-auto pr-1 custom-theme-scrollbar">
          {s.tiles
            .filter(
              (t) =>
                (t.teacherIds || (t.teacherId ? [t.teacherId] : [])).length > 0,
            )
            .map((t) => {
              const isSelectedForStamp = selectedTileForStamp?.id === t.id;
              const assignedTeachers = (
                t.teacherIds || (t.teacherId ? [t.teacherId] : [])
              )
                .map((I) => u.find((oe) => oe.uid === I))
                .filter(Boolean)
                .map((I) => I.displayName)
                .join(" & ");
              const recommendedSessions = getRecommendedSessions(t, s.level);
              const currentSessions = Object.values(s.gridData).filter(
                (I) => I.content === t.label,
              ).length;
              const isComplete =
                currentSessions >= recommendedSessions && recommendedSessions > 0;
              return (
                <div
                  key={t.id}
                  className={`bg-slate-800/80 border border-slate-700/50 rounded-xl p-3.5 flex flex-col gap-2 transition-all ${isSelectedForStamp ? "border-blue-500 ring-2 ring-blue-500 bg-blue-950/20 shadow-[0_0_20px_rgba(59,130,246,0.35)] scale-[1.01]" : "hover:border-slate-500 hover:bg-slate-800"} ${isComplete ? "opacity-40 grayscale-[0.5]" : "cursor-pointer"}`}
                  draggable={!isLocked && !isComplete}
                  onDragStart={(I) => handleDragStart(I, t)}
                  onClick={() => {
                    if (!isLocked && !isComplete)
                      setSelectedTileForStamp(isSelectedForStamp ? null : t);
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div
                        className={`w-3.5 h-3.5 rounded-full shrink-0 mt-1 ${t.color} shadow-sm`}
                      ></div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-black text-white uppercase tracking-tight leading-tight break-words">
                          {t.label}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
                          👤 {assignedTeachers || "No teacher"}
                        </span>
                      </div>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-1">
                      <div className="flex items-center gap-1.5 bg-slate-950/60 px-2.5 py-1 rounded-lg border border-slate-700/50">
                        <span
                          className={`text-xs font-mono font-black ${isComplete ? "text-emerald-400" : "text-blue-400"}`}
                        >
                          {currentSessions}
                        </span>
                        <span className="text-[10px] text-slate-500 font-bold">
                          /
                        </span>
                        <span className="text-xs text-slate-300 font-mono font-black">
                          {recommendedSessions}
                        </span>
                      </div>
                      {isComplete && (
                        <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest flex items-center gap-1">
                          <CheckCircle size={10} /> DONE
                        </span>
                      )}
                      {!isLocked && !isComplete && (
                        <button
                          onClick={(I) => {
                            I.stopPropagation();
                            deleteSubjectTile(t.id);
                          }}
                          className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-slate-700/50 transition-colors"
                          title="Delete Subject"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          {s.tiles.length === 0 && (
            <div className="text-slate-500 text-xs italic py-2 text-center">
              No tiles available. Create a custom subject below.
            </div>
          )}
          {s.tiles.length > 0 &&
            s.tiles.filter(
              (t) =>
                (t.teacherIds || (t.teacherId ? [t.teacherId] : [])).length > 0,
            ).length === 0 && (
              <div className="text-slate-500 text-xs italic py-2 text-center leading-normal">
                No assigned tiles. Please assign a teacher in the table below.
              </div>
            )}
        </div>
        <div className="border-t border-slate-800 pt-3 mt-1 flex flex-col gap-2 bg-slate-900/50 p-2 rounded-xl border border-slate-800/40">
          <div className="text-[10px] text-slate-400 font-bold tracking-wider uppercase flex items-center gap-1">
            <Plus size={11} className="text-emerald-400" /> Create Custom
            Subject
          </div>
          <input
            type="text"
            placeholder="Subject name..."
            value={newSubjectName}
            onChange={(t) => setNewSubjectName(t.target.value)}
            disabled={isLocked}
            className="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500 w-full disabled:opacity-50"
            maxLength={20}
          />
          <div className="flex gap-1.5">
            <select
              value={newSubjectType}
              onChange={(t) =>
                setNewSubjectType(t.target.value as "graded" | "additional")
              }
              disabled={isLocked}
              className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500 flex-1 disabled:opacity-50"
            >
              <option value="graded">Graded</option>
              <option value="additional">Additional</option>
            </select>
            <button
              onClick={addCustomSubject}
              disabled={isLocked}
              className="bg-emerald-600 hover:bg-emerald-500 text-white px-2.5 py-1.5 rounded-lg transition-all shadow-sm flex items-center justify-center gap-1 font-semibold text-xs disabled:opacity-50"
              title="Add Custom Subject Tile"
            >
              Add
            </button>
          </div>
          <button
            onClick={() => {
              const t = typeof window !== "undefined" ? window.innerWidth - 250 : 1000;
              setPanelPosition({ x: Math.max(t, 300), y: 52 });
            }}
            className="bg-slate-800 hover:bg-slate-700 border border-slate-750 text-slate-400 hover:text-slate-300 py-1.5 rounded-lg text-[10px] font-semibold transition-all mt-1 w-full"
            title="Reset position of Class Tiles floating panel"
          >
            Reset Panel Position
          </button>
        </div>
        <div className="text-[9px] text-slate-500 leading-tight border-t border-slate-800 pt-1.5 text-center">
          Drag tiles or click to toggle{" "}
          <strong className="text-slate-300">Tap-to-Stamp</strong> mode.
        </div>
      </div>

      {!isFullScreen && (
        <div className="sticky top-[68px] z-50 bg-slate-950 pb-3 space-y-3 shrink-0 sticky-toolbar">
          <div className="bg-slate-800 border border-slate-700/60 p-3 rounded-2xl shadow-2xl flex flex-col gap-3">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-slate-700/40 pb-2">
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <h1 className="text-lg md:text-xl font-bold text-slate-100 tracking-tight">
                    Grade {s.grade} Section {s.section}
                  </h1>
                  <button
                    onClick={d}
                    className="bg-slate-700 hover:bg-slate-600 text-slate-300 p-1.5 rounded-lg transition-all"
                    title="Edit Matrix Details"
                  >
                    <Edit size={13} />
                  </button>
                </div>
                <div className="text-xs text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                  <span className="flex items-center gap-1">
                    <Users size={13} className="text-slate-500" /> Adviser:{" "}
                    <strong className="text-slate-200">
                      {adviser?.displayName || "Unassigned"}
                    </strong>
                  </span>
                  {(s.level === "JHS" ||
                    s.level.includes("Primary") ||
                    s.level.includes("Intermediate")) &&
                    s.coAdviserId && (
                      <span className="flex items-center gap-1">
                        Co-Adviser:{" "}
                        <strong className="text-slate-200">
                          {coAdviser?.displayName || "Unassigned"}
                        </strong>
                      </span>
                    )}
                </div>
              </div>
              {showLiveView && liveViewClasses.length > 0 && (
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-2 flex flex-col gap-1.5 max-w-[400px]">
                  <div className="flex items-center gap-2 text-[10px] font-black text-emerald-400 uppercase tracking-widest">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                    Active Tiles View (Live)
                  </div>
                  <div className="flex gap-2 overflow-x-auto custom-theme-scrollbar pb-0.5">
                    {liveViewClasses.map((t, p) => (
                      <div
                        key={p}
                        className="bg-slate-900/80 border border-slate-700/50 rounded-lg px-2 py-1 flex flex-col min-w-[100px] shrink-0"
                      >
                        <div className="text-[9px] font-bold text-blue-400">
                          {t.className}
                        </div>
                        <div className="text-[10px] font-black text-slate-100 truncate">
                          {t.subject}
                        </div>
                        <div className="text-[8px] text-slate-500 truncate">
                          {t.teacher}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${isLocked ? "bg-red-500" : "bg-emerald-500"} animate-pulse`}
                ></span>
                <span className="text-xs text-slate-400 font-medium">
                  {isLocked ? "Read-Only Mode" : "Editable Mode"}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3 justify-start">
              <div className="flex items-center gap-2 bg-slate-900/60 p-1.5 rounded-xl border border-slate-700/80 mr-1 shrink-0">
                <div className="text-[10px] text-slate-400 font-bold tracking-wider uppercase flex items-center gap-1 px-1.5">
                  <Clock size={12} className="text-blue-400" />{" "}
                  <span className="hidden sm:inline">Time:</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => x({ ...s, startTime: addMinutesToTime(s.startTime, -30) })}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold hover:bg-slate-700 transition-colors"
                  >
                    -30
                  </button>
                  <button
                    onClick={() => x({ ...s, startTime: addMinutesToTime(s.startTime, -15) })}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold hover:bg-slate-700 transition-colors"
                  >
                    -15
                  </button>
                  <button
                    onClick={() => x({ ...s, startTime: "07:00" })}
                    className="px-3 h-8 flex items-center justify-center rounded-full bg-blue-600/20 border border-blue-500/50 text-blue-300 text-[10px] font-bold hover:bg-blue-600/30 transition-colors"
                  >
                    DEFAULT
                  </button>
                  <button
                    onClick={() => x({ ...s, startTime: addMinutesToTime(s.startTime, 15) })}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold hover:bg-slate-700 transition-colors"
                  >
                    +15
                  </button>
                  <button
                    onClick={() => x({ ...s, startTime: addMinutesToTime(s.startTime, 30) })}
                    className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-bold hover:bg-slate-700 transition-colors"
                  >
                    +30
                  </button>
                </div>
                <input
                  type="time"
                  value={s.startTime}
                  disabled={isLocked}
                  onChange={(t) => x({ ...s, startTime: t.target.value })}
                  className="bg-slate-950 border border-slate-700 rounded-full px-3 py-1.5 text-slate-200 outline-none focus:border-blue-500 font-mono text-xs w-[120px] h-[34px] disabled:opacity-50"
                  title="Start Time"
                />
                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-bold tracking-wider uppercase px-2">
                  TIME MODE:
                  <select
                    value={s.globalTimeMode}
                    disabled={isLocked}
                    onChange={(t) =>
                      x({ ...s, globalTimeMode: Number(t.target.value) })
                    }
                    className="bg-slate-950 border border-slate-700 rounded-full px-3 py-1.5 text-slate-200 outline-none focus:border-blue-500 font-mono text-xs h-[34px] disabled:opacity-50"
                    title="Global Time Mode"
                  >
                    <option value={90}>90 MINS (SHS)</option>
                    <option value={60}>1 HOUR</option>
                    <option value={45}>45 MINS</option>
                    <option value={30}>30 MINS</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setIsLocked(!isLocked)}
                  className={`h-[36px] px-3 rounded-lg flex items-center gap-1.5 text-xs font-bold transition-all shadow-sm ${isLocked ? "bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30" : "bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-650"}`}
                  title="Lock/Unlock Matrix"
                >
                  {isLocked ? (
                    <Fragment>
                      <AlertCircle size={13} /> Locked
                    </Fragment>
                  ) : (
                    <Fragment>
                      <Unlock size={13} /> Unlocked
                    </Fragment>
                  )}
                </button>
                <button
                  onClick={() => setIsFullScreen(!isFullScreen)}
                  className={`h-[36px] px-3 rounded-lg transition-all flex items-center gap-1.5 text-xs font-bold shadow-sm ${isFullScreen ? "bg-blue-600 text-white border border-blue-500" : "bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-650"}`}
                  title="Toggle Full Display View"
                >
                  {isFullScreen ? (
                    <Fragment>
                      <Minimize2 size={13} /> Exit Full Display
                    </Fragment>
                  ) : (
                    <Fragment>
                      <Maximize2 size={13} /> Full Display View
                    </Fragment>
                  )}
                </button>
                <button
                  onClick={() => setShowLiveView(!showLiveView)}
                  className={`h-[36px] px-3 rounded-lg transition-all flex items-center gap-1.5 text-xs font-bold shadow-sm ${showLiveView ? "bg-emerald-600/20 border border-emerald-500/30 text-emerald-400" : "bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-650"}`}
                  title="Toggle Active Tiles View"
                >
                  {showLiveView ? (
                    <Fragment>
                      <Eye size={13} /> Active Tile ON
                    </Fragment>
                  ) : (
                    <Fragment>
                      <Eye size={13} /> Active Tile OFF
                    </Fragment>
                  )}
                </button>
                <button
                  onClick={() => {
                    if (
                      confirm(
                        "Are you sure you want to reset the entire grid? This will remove ALL scheduled tiles for this class.",
                      )
                    ) {
                      x({ ...s, gridData: {} });
                    }
                  }}
                  disabled={isLocked}
                  className="h-[36px] px-3 rounded-lg bg-slate-700 hover:bg-red-500/20 text-slate-300 hover:text-red-400 border border-slate-650 hover:border-red-500/30 transition-all flex items-center gap-1.5 text-xs font-bold shadow-sm disabled:opacity-50"
                  title="Reset Entire Grid"
                >
                  <RotateCcw size={13} /> Reset Matrix
                </button>
                <button
                  onClick={async () => {
                    try {
                      await setDoc(doc(db, "schedules", s.id), s);
                      alert(
                        "Emergency Save: Matrix synchronized to cloud successfully!",
                      );
                    } catch (t) {
                      console.error(t);
                      alert("Error saving schedule");
                    }
                  }}
                  className="h-[36px] px-4 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white transition-all flex items-center gap-1.5 text-xs font-bold shadow-md hover:shadow-lg hover:-translate-y-0.5 transform"
                  title="Emergency Save to Cloud"
                >
                  <Save size={14} /> EMERGENCY SAVE
                </button>
              </div>
            </div>
          </div>
          {selectedTileForStamp && (
            <div className="flex items-center justify-between bg-blue-500/10 border border-blue-500/30 rounded-xl px-4 py-2.5 animate-fade-in shadow-inner">
              <div className="flex items-center gap-2 text-xs text-blue-400 font-semibold">
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
                <span>
                  Tap-to-Stamp Active: Click any cell in the grid below to stamp{" "}
                  <strong className="text-white">
                    {selectedTileForStamp.label}
                  </strong>
                </span>
              </div>
              <button
                onClick={() => setSelectedTileForStamp(null)}
                className="text-xs text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg transition-all font-semibold"
              >
                Cancel (Esc)
              </button>
            </div>
          )}
        </div>
      )}

      <div className="bg-slate-900/50 rounded-2xl p-0.5">
        <div
          className={`overflow-auto transition-all duration-300 rounded-2xl shadow-xl border border-slate-700/80 bg-slate-800 custom-theme-scrollbar ${isFullScreen ? "h-[calc(100vh-250px)] max-h-none" : "max-h-[70vh]"}`}
        >
          <div className={`${isFullScreen ? "max-w-7xl mx-auto pb-20" : "min-w-[950px]"}`}>
            <div
              className={`flex border-b-2 border-slate-300 bg-slate-900 sticky top-0 ${isFullScreen ? "z-[110]" : "z-30"}`}
            >
              <div
                className={`w-[200px] shrink-0 border-r-2 border-slate-300 p-4 text-center text-sm font-black text-slate-100 uppercase tracking-tight font-mono flex flex-col justify-center items-center sticky left-0 top-0 bg-slate-950 shadow-[6px_0_15px_rgba(0,0,0,0.5)] ${isFullScreen ? "z-[120]" : "z-40"}`}
              >
                Time Slot
              </div>
              {DAYS_OF_WEEK.map((t) => (
                <div
                  key={t}
                  className={`flex-1 border-r-2 last:border-r-0 border-slate-300 p-4 text-center text-sm font-black text-white uppercase tracking-[0.2em] bg-slate-950/95 backdrop-blur-md flex items-center justify-center gap-2 shadow-md ${isFullScreen ? "z-[110]" : "z-30"}`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-[0_0_12px_rgba(59,130,246,0.7)]"></span>
                  {t}
                </div>
              ))}
            </div>
            <div className="flex flex-col">
              {scheduleRows.map((t, p) => (
                <div
                  key={t.id}
                  className="flex border-b-2 border-slate-300 last:border-b-0 hover:bg-slate-800/60 transition-colors group/row"
                >
                  <div
                    className={`w-[200px] shrink-0 border-r-2 border-slate-300 p-4 bg-slate-950 sticky left-0 ${isFullScreen ? "z-[105]" : "z-10"} flex flex-col justify-center items-center shadow-[6px_0_15px_rgba(0,0,0,0.5)]`}
                  >
                    <span className="text-white font-mono text-sm font-black tracking-tight text-center">
                      {timeSlots[p]}
                    </span>
                    <div className="mt-2 flex items-center gap-1.5">
                      <span className="text-[10px] text-white font-black bg-blue-600 border-2 border-blue-400 px-2.5 py-0.5 rounded-full shadow-lg tracking-widest">
                        {t.duration}M
                      </span>
                    </div>
                  </div>
                  {t.type === "special" ? (
                    <div className="flex-1 p-0 bg-slate-950 flex items-center justify-center border-b-2 border-slate-300">
                      <div className="w-full h-full flex items-center justify-center py-6 px-4 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-y border-white/5">
                        <span className="text-white font-black tracking-[2.5em] text-sm sm:text-base uppercase bg-slate-900/40 px-12 py-5 rounded-xl border-4 border-slate-200 shadow-[0_0_50px_rgba(0,0,0,0.8),_inset_0_0_20px_rgba(255,255,255,0.05)] w-full text-center whitespace-nowrap overflow-hidden transition-all hover:scale-[1.01] hover:border-white hover:tracking-[2.6em] duration-500">
                          {t.specialLabel}
                        </span>
                      </div>
                    </div>
                  ) : (
                    DAYS_OF_WEEK.map((k, C) => {
                      const cellId = `${p}-${C}`;
                      const cellData = s.gridData[cellId];
                      const tile = cellData
                        ? s.tiles.find((I) => I.label === cellData.content)
                        : null;
                      let assignedTeacherNames = "";
                      if (tile) {
                        assignedTeacherNames = (
                          tile.teacherIds || (tile.teacherId ? [tile.teacherId] : [])
                        )
                          .map((J) => u.find((D) => D.uid === J))
                          .filter(Boolean)
                          .map((J) => J.displayName)
                          .join(" & ");
                      }
                      return (
                        <div
                          key={C}
                          className={`flex-1 border-r-2 last:border-r-0 border-slate-300 p-3 relative min-h-[110px] transition-all ${isLocked ? "" : "hover:bg-blue-500/40 hover:z-20 cursor-pointer shadow-[inset_0_0_40px_rgba(59,130,246,0.2)]"} ${selectedTileForStamp ? "hover:bg-blue-400/30" : ""} ${showLiveView && activeLiveCell === cellId ? "bg-blue-600/30 ring-6 ring-blue-400 ring-inset shadow-[0_0_50px_rgba(59,130,246,0.5)] z-10" : ""}`}
                          onDragOver={handleDragOver}
                          onDrop={(I) => handleDrop(I, p, C)}
                          onClick={() => handleCellClick(p, C)}
                        >
                          {!cellData && !isLocked && (
                            <div className="absolute inset-0 opacity-0 hover:opacity-100 flex items-center justify-center transition-opacity pointer-events-none bg-blue-500/5">
                              <Plus size={28} className="text-blue-400 drop-shadow-lg" />
                            </div>
                          )}
                          {cellData && (
                            <div
                              draggable={!isLocked}
                              onDragStart={(I) =>
                                handleDragStart(
                                  I,
                                  tile || {
                                    id: cellData.content,
                                    label: cellData.content,
                                    color: cellData.color,
                                    type: 'graded' as 'graded' | 'additional' | 'special',
                                    teacherId: "",
                                  },
                                  cellId,
                                )
                              }
                              className={`${cellData.color} w-full h-full min-h-[55px] rounded-xl flex flex-col items-center justify-center text-white font-semibold text-xs shadow-md ${isLocked ? "" : "cursor-grab active:cursor-grabbing hover:brightness-110 hover:-translate-y-0.5"} group/tile relative p-2 text-center leading-tight transition-all duration-200 border border-white/10 overflow-hidden`}
                            >
                              <div className="flex flex-col items-center justify-center w-full h-full">
                                <span className="block w-full break-words line-clamp-2 px-1 font-bold">
                                  {cellData.content}
                                </span>
                                {assignedTeacherNames && (
                                  <span className="text-[9px] text-white/80 mt-1 block truncate max-w-full px-1.5 bg-black/15 rounded-md py-0.5">
                                    {assignedTeacherNames}
                                  </span>
                                )}
                              </div>
                              {!isLocked && (
                                <button
                                  onClick={(I) => {
                                    I.stopPropagation();
                                    clearCell(p, C);
                                  }}
                                  className="absolute top-1 right-1 opacity-0 group-hover/tile:opacity-100 hover:bg-black/40 bg-black/20 rounded-md p-1 transition-opacity"
                                  title="Clear Cell"
                                >
                                  <X size={10} />
                                </button>
                              )}
                            </div>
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
    </div>
  );
}

// --- Main ScheduleMaker Component ---
const TIME_SLOTS = generateTimeSlots("07:00", DEFAULT_SCHEDULE_ROWS);
const SHS_TIME_SLOTS = generateTimeSlots("07:00", SHS_SCHEDULE_ROWS);

function ScheduleMaker() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<ClassData[]>([]);
  const [workloadConfigs, setWorkloadConfigs] = useState<Record<string, any>>({});
  const [activeClassId, setActiveClassId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingClassId, setEditingClassId] = useState<string | null>(null);

  const [newClassLevel, setNewClassLevel] = useState("");
  const [newClassGrade, setNewClassGrade] = useState("");
  const [newClassSection, setNewClassSection] = useState("");
  const [newClassAdviser, setNewClassAdviser] = useState("");
  const [newClassCoAdviser, setNewClassCoAdviser] = useState("");

  const [schoolTypes, setSchoolTypes] = useState<string[]>([]);
  const [selectedSchoolType, setSelectedSchoolType] = useState("");
  const [activeView, setActiveView] = useState<
    "grid" | "matrix" | "ratio" | "weekly"
  >("grid");
  const [activeWeeklyScheduleType, setActiveWeeklyScheduleType] = useState<"JHS" | "SHS">("JHS");
  const [showSidebar, setShowSidebar] = useState(true);

  // Sync weekly schedule type with selected school type
  useEffect(() => {
    if (activeView === "weekly") {
      const isSHS = selectedSchoolType.toLowerCase().includes("shs") || 
                    selectedSchoolType.toLowerCase().includes("senior");
      setActiveWeeklyScheduleType(isSHS ? "SHS" : "JHS");
    }
  }, [activeView, selectedSchoolType]);

  // Fetch teacher workloads
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "workloads"),
      (snapshot) => {
        const configs: Record<string, any> = {};
        snapshot.docs.forEach((doc) => {
          configs[doc.id] = doc.data();
        });
        setWorkloadConfigs(configs);
      },
      (error) => {
        console.error("Error fetching workloads:", error);
      }
    );
    return () => unsubscribe();
  }, []);

  // Fetch school types from settings
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "settings", "school_profile"),
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          const types = data?.schoolTypes || [];
          setSchoolTypes(types);
          if (types.length > 0 && !selectedSchoolType) {
            setSelectedSchoolType(types[0]);
          }
        }
      },
    );
    return () => unsubscribe();
  }, [selectedSchoolType]);

  // Fetch classes (schedules)
  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, "schedules"),
      (snapshot) => {
        const fetchedClasses = snapshot.docs.map((doc) => {
          const data = doc.data() as ClassData;
          // Ensure ESP subjects are always graded, as per original logic
          if (data.tiles) {
            let updatedTiles = data.tiles.map((tile) =>
              tile.label && tile.label.toUpperCase().includes("ESP")
                ? { ...tile, type: 'graded' as 'graded' | 'additional' | 'special' }
                : tile,
            );
            const hasAral = updatedTiles.some(
              (tile) => tile.label && tile.label.toUpperCase() === "ARAL"
            );
            if (!hasAral) {
              const aralTile: Tile = {
                id: `aral-${data.id || doc.id}`,
                label: "ARAL",
                color: "bg-emerald-600",
                type: 'additional' as 'graded' | 'additional' | 'special',
                teacherId: "",
                teacherIds: []
              };
              updatedTiles.push(aralTile);
            }
            data.tiles = updatedTiles;
          }
          return data;
        });
        setClasses(fetchedClasses);
      },
      (error) => {
        console.error("Error fetching schedules:", error);
      },
    );
    return () => unsubscribe();
  }, []);

  // Fetch teachers
  useEffect(() => {
    const fetchTeachers = async () => {
      try {
        const q = query(collection(db, "users"), where("personnelType", "==", "teaching"));
        const querySnapshot = await getDocs(q);
        const fetchedTeachers = querySnapshot.docs.map((doc) => doc.data() as Teacher);
        setTeachers(fetchedTeachers);
      } catch (error) {
        console.error("Error fetching teachers:", error);
      }
    };
    fetchTeachers();
  }, []);

  const openCreateModal = () => {
    setModalMode("create");
    setNewClassLevel(selectedSchoolType || (schoolTypes.length > 0 ? schoolTypes[0] : ""));
    setNewClassGrade("");
    setNewClassSection("");
    setNewClassAdviser("");
    setNewClassCoAdviser("");
    setShowModal(true);
  };

  const openEditModal = (classData: ClassData) => {
    setModalMode("edit");
    setEditingClassId(classData.id);
    setNewClassLevel(classData.level);
    setNewClassGrade(classData.grade);
    setNewClassSection(classData.section);
    setNewClassAdviser(classData.adviserId);
    setNewClassCoAdviser(classData.coAdviserId || "");
    setShowModal(true);
  };

  const handleSaveClass = async () => {
    if (!newClassGrade || !newClassSection || !newClassAdviser) {
      alert("Grade, Section, and Adviser are required.");
      return;
    }

    if (modalMode === "create") {
      let defaultTiles: Tile[] = SHS_DEFAULT_TILES; // Default to SHS if level not matched
      const levelLower = newClassLevel.toLowerCase();

      if (levelLower.includes("kinder")) {
        defaultTiles = KINDER_DEFAULT_TILES;
      } else if (levelLower.includes("primary")) {
        defaultTiles = PRIMARY_DEFAULT_TILES;
      } else if (levelLower.includes("intermediate")) {
        defaultTiles = INTERMEDIATE_DEFAULT_TILES;
      } else if (levelLower.includes("jhs") || levelLower.includes("junior")) {
        defaultTiles = JHS_DEFAULT_TILES;
      } else if (levelLower.includes("shs") || levelLower.includes("senior")) {
        defaultTiles = SHS_DEFAULT_TILES;
      }

      const tilesWithColors = defaultTiles.map((tile, index) => ({
        ...tile,
        id: `${tile.id}-${Date.now()}-${index}`, // Ensure unique IDs
        color: TILE_COLORS[index % TILE_COLORS.length],
      }));

      const newClass: ClassData = {
        id: `class-${Date.now()}`,
        level: newClassLevel,
        grade: newClassGrade,
        section: newClassSection,
        adviserId: newClassAdviser,
        coAdviserId:
          newClassLevel.includes("JHS") ||
          newClassLevel.includes("Primary") ||
          newClassLevel.includes("Intermediate")
            ? newClassCoAdviser
            : "",
        tiles: tilesWithColors,
        gridData: {},
        startTime: "07:00",
        globalTimeMode: levelLower.includes("shs") || levelLower.includes("senior") ? 90 : 60,
      };
      await setDoc(doc(db, "schedules", newClass.id), newClass);
      setClasses([...classes, newClass]);
      setActiveClassId(newClass.id);
    } else if (modalMode === "edit" && editingClassId) {
      const classToUpdate = classes.find((j) => j.id === editingClassId);
      if (classToUpdate) {
        const updatedClass: ClassData = {
          ...classToUpdate,
          level: newClassLevel,
          grade: newClassGrade,
          section: newClassSection,
          adviserId: newClassAdviser,
          coAdviserId:
            newClassLevel.includes("JHS") ||
            newClassLevel.includes("Primary") ||
            newClassLevel.includes("Intermediate")
              ? newClassCoAdviser
              : "",
        };
        await setDoc(doc(db, "schedules", editingClassId), updatedClass);
        setClasses((P) => P.map((R) => (R.id === editingClassId ? updatedClass : R)));
      }
    }
    setShowModal(false);
  };

  const updateClassData = async (classData: ClassData) => {
    setClasses((j) => j.map((P) => (P.id === classData.id ? classData : P)));
    setDoc(doc(db, "schedules", classData.id), classData).catch((j) =>
      console.error("Error saving schedule:", j),
    );
  };

  const deleteClass = async (classId: string) => {
    if (confirm("Are you sure you want to delete this class schedule?")) {
      await deleteDoc(doc(db, "schedules", classId));
      setClasses((j) => j.filter((P) => P.id !== classId));
      if (activeClassId === classId) setActiveClassId(null);
    }
  };

  const currentClass = classes.find((a) => a.id === activeClassId);
  const classesForSelectedSchoolType = classes.filter(
    (a) => a.level === selectedSchoolType,
  );

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 flex flex-col space-y-6">
      <div className="bg-slate-900 border-b border-slate-800 p-3 flex items-center justify-between gap-4 overflow-x-auto shrink-0 shadow-lg z-[60] sticky top-0 rounded-b-2xl">
        <div className="flex gap-2.5">
          {schoolTypes.map((a) => (
            <button
              key={a}
              onClick={() => {
                setSelectedSchoolType(a);
                setActiveClassId(null);
                setActiveView("grid");
              }}
              className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap ${selectedSchoolType === a && activeView === "grid" ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20" : "bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800"}`}
            >
              {a}
            </button>
          ))}
          <button
            onClick={() => setActiveView("matrix")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeView === "matrix" ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/20" : "bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800"}`}
          >
            <Grid size={16} /> PLOTTING MATRIX
          </button>
          <button
            onClick={() => setActiveView("ratio")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeView === "ratio" ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/20" : "bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800"}`}
          >
            <LayoutDashboard size={16} /> SUBJECT-TO-TEACHER RATIO
          </button>

          <button
            onClick={() => setActiveView("weekly")}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 ${activeView === "weekly" ? "bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-500/20" : "bg-slate-800/60 text-slate-400 hover:text-slate-200 hover:bg-slate-800"}`}
          >
            <CalendarDays size={16} /> CONSOLIDATED WEEKLY SCHEDULE
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-0 items-start">
        {activeView === "grid" && showSidebar && (
          <div className="lg:col-span-1 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl flex flex-col space-y-4 sticky top-[68px] max-h-[calc(100vh-80px)] overflow-y-auto custom-theme-scrollbar">
            <div className="border-b border-slate-800 pb-3.5">
              <div className="flex justify-between items-center">
                <h2 className="font-bold text-base text-slate-100 flex items-center gap-2">
                  <BookOpen size={18} className="text-blue-500" /> Schedule
                  Maker
                </h2>
                <button
                  onClick={() => setShowSidebar(false)}
                  className="text-slate-500 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Manage Class Schedules
              </p>
            </div>
            <button
              onClick={openCreateModal}
              className="w-full bg-blue-600 hover:bg-blue-500 text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-lg hover:shadow-blue-500/10 hover:-translate-y-0.5 transform"
            >
              <Plus size={16} /> New Class Matrix
            </button>
            <div className="space-y-2.5">
              {classesForSelectedSchoolType.map((a) => (
                <div
                  key={a.id}
                  onClick={() => setActiveClassId(a.id)}
                  onDoubleClick={() => openEditModal(a)}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${activeClassId === a.id ? "bg-blue-600/15 border-blue-500/50 shadow-md ring-1 ring-blue-500/30" : "bg-slate-800/40 border-slate-800/80 hover:bg-slate-800/70 hover:border-slate-700"}`}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-bold text-slate-200 text-sm">
                        G{a.grade} - {a.section}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(j) => {
                          j.stopPropagation();
                          openEditModal(a);
                        }}
                        className="text-slate-400 hover:text-blue-400 p-1.5 rounded-lg hover:bg-slate-800 transition-all"
                        title="Edit Matrix Details"
                      >
                        <Edit size={13} />
                      </button>
                      <button
                        onClick={(j) => {
                          j.stopPropagation();
                          deleteClass(a.id);
                        }}
                        className="text-slate-400 hover:text-red-400 p-1.5 rounded-lg hover:bg-slate-800 transition-all"
                        title="Delete Class Matrix"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {classesForSelectedSchoolType.length === 0 && !showModal && (
                <div className="text-center py-8 px-4 text-slate-500 text-sm border border-dashed border-slate-800 rounded-2xl bg-slate-900/20">
                  <BookOpen size={28} className="mx-auto mb-2 opacity-20" />
                  <span>No classes created yet.</span>
                </div>
              )}
            </div>
          </div>
        )}
        {activeView === "grid" && !showSidebar && (
          <button
            onClick={() => setShowSidebar(true)}
            className="fixed left-4 top-20 bg-blue-600 text-white p-2 rounded-full shadow-lg z-50"
          >
            <PanelLeft size={20} />
          </button>
        )}
        <div
          className={`${activeView === "grid" && showSidebar ? "lg:col-span-3" : "lg:col-span-4"} w-full min-w-0`}
        >
          {activeView === "matrix" ? (
            <ScheduleMakerRelationshipMatrix
              allClasses={classes}
              teachers={teachers}
              isLocked={false} // This component doesn't have a lock state, so hardcode for now
              handleSelectTeacher={async (a, j, P) => {
                const R = P.filter(Boolean);
                const U = a.tiles.map((ae) =>
                  ae.id === j
                    ? { ...ae, teacherId: R[0] || "", teacherIds: R }
                    : ae,
                );
                const B = { ...a, tiles: U };
                updateClassData(B);
                await setDoc(doc(db, "schedules", a.id), B);
              }}
              schoolTypes={schoolTypes}
              activeClassId={activeClassId}
              workloadConfigs={workloadConfigs}
            />
          ) : activeView === "ratio" ? (
            <ScheduleMakerRatioAnalysis
              teachers={teachers}
              classes={classes}
              schoolTypes={schoolTypes}
              workloadConfigs={workloadConfigs}
            />
          ) : activeView === "weekly" ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between px-6 py-4 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center text-blue-400">
                    <Clock size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-tight">Active Schedule Grid</h3>
                    <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Select time slot template</p>
                  </div>
                </div>
                <div className="flex p-1 bg-slate-950 border border-slate-800 rounded-xl">
                  <button
                    onClick={() => setActiveWeeklyScheduleType("JHS")}
                    className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeWeeklyScheduleType === "JHS" ? "bg-blue-600 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"}`}
                  >
                    JHS Grid (60m)
                  </button>
                  <button
                    onClick={() => setActiveWeeklyScheduleType("SHS")}
                    className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeWeeklyScheduleType === "SHS" ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"}`}
                  >
                    SHS Grid (90m)
                  </button>
                </div>
              </div>
              
              <TeacherWeeklySchedule
                teachers={teachers}
                classes={classes}
                scheduleRows={activeWeeklyScheduleType === "JHS" ? DEFAULT_SCHEDULE_ROWS : SHS_SCHEDULE_ROWS}
                timeSlots={activeWeeklyScheduleType === "JHS" ? TIME_SLOTS : SHS_TIME_SLOTS}
              />
            </div>
          ) : showModal ? (
            <div className="flex items-center justify-center p-4 bg-slate-900/40 rounded-2xl border border-slate-800/50 backdrop-blur-sm">
              <div className="bg-slate-900 p-6 rounded-2xl border border-slate-800 shadow-2xl w-full max-w-md">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white">
                    {modalMode === "create"
                      ? "Add New Class Matrix"
                      : "Edit Class Matrix"}
                  </h2>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-slate-400 hover:text-white bg-slate-800/50 hover:bg-slate-800 p-1.5 rounded-full transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-5">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      Level
                    </label>
                    <select
                      value={newClassLevel}
                      onChange={(a) => setNewClassLevel(a.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-blue-500 shadow-inner"
                    >
                      {schoolTypes.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        Grade
                      </label>
                      <input
                        type="text"
                        value={newClassGrade}
                        onChange={(a) => setNewClassGrade(a.target.value)}
                        placeholder="e.g. 7"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-blue-500 shadow-inner"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        Section
                      </label>
                      <input
                        type="text"
                        value={newClassSection}
                        onChange={(a) => setNewClassSection(a.target.value)}
                        placeholder="e.g. Rizal"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-blue-500 shadow-inner"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1.5">
                      Adviser
                    </label>
                    <select
                      value={newClassAdviser}
                      onChange={(a) => setNewClassAdviser(a.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-blue-500 shadow-inner"
                    >
                      <option value="">Select Adviser</option>
                      {teachers
                        .filter((a) =>
                          isTeacherDeployedToLevel(newClassLevel, a.deployedLevels),
                        )
                        .map((a) => (
                          <option key={a.uid} value={a.uid}>
                            {a.displayName}
                          </option>
                        ))}
                    </select>
                  </div>
                  {(newClassLevel.includes("JHS") ||
                    newClassLevel.includes("Primary") ||
                    newClassLevel.includes("Intermediate")) && (
                    <div>
                      <label className="block text-sm font-medium text-slate-300 mb-1.5">
                        Co-Adviser
                      </label>
                      <select
                        value={newClassCoAdviser}
                        onChange={(a) => setNewClassCoAdviser(a.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 outline-none focus:border-blue-500 shadow-inner"
                      >
                        <option value="">Select Co-Adviser (Optional)</option>
                        {teachers
                          .filter((a) =>
                            isTeacherDeployedToLevel(newClassLevel, a.deployedLevels),
                          )
                          .map((a) => (
                            <option key={a.uid} value={a.uid}>
                              {a.displayName}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                  <div className="pt-4 flex justify-end gap-3 border-t border-slate-700 mt-6">
                    <button
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2 text-slate-400 hover:text-white hover:bg-slate-700 font-medium rounded-lg transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleSaveClass}
                      className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg font-medium transition-colors shadow-md"
                    >
                      {modalMode === "create" ? "Create Matrix" : "Save Changes"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : currentClass ? (
            <ScheduleMakerCard
              classData={currentClass}
              updateClass={updateClassData}
              teachers={teachers}
              onEditClick={() => openEditModal(currentClass)}
              allClasses={classes}
              updateClassGlobal={updateClassData}
              setActiveClassId={setActiveClassId}
            />
          ) : (
            <div className="flex items-center justify-center text-slate-500 bg-slate-900/20 rounded-2xl border border-slate-800/80 p-12 min-h-[400px]">
              <div className="text-center max-w-sm">
                <BookOpen
                  size={48}
                  className="mx-auto mb-4 text-blue-500/60 opacity-80"
                />
                <p className="font-bold text-lg text-slate-200">
                  No Class Matrix Selected
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  Select an active class from the sidebar, or click{" "}
                  <strong className="text-blue-400 font-semibold">
                    New Class Matrix
                  </strong>{" "}
                  to begin configuring your schedules.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ScheduleMaker;