import React, { useState, useMemo } from 'react';
import { UserProfile } from '../types';
import { 
  Users, 
  BookOpen, 
  Scale, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle, 
  Search, 
  SlidersHorizontal,
  ChevronDown,
  Info,
  Layers,
  Sparkles,
  ClipboardList
} from 'lucide-react';
import { motion } from 'motion/react';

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
  classes: ClassSection[];
  schoolTypes: string[];
}

function getLevelGroup(lvl: string | undefined): 'Kinder' | 'Elementary' | 'JHS' | 'SHS' | 'Other' {
  if (!lvl) return 'Other';
  const lower = lvl.toLowerCase();
  if (lower.includes('kinder')) return 'Kinder';
  if (lower.includes('primary') || lower.includes('intermediate') || lower.includes('elementary') || lower.includes('elem')) return 'Elementary';
  if (lower.includes('jhs') || lower.includes('junior')) return 'JHS';
  if (lower.includes('shs') || lower.includes('senior')) return 'SHS';
  return 'Other';
}

export default function SubjectTeacherRatio({ teachers, classes, schoolTypes }: Props) {
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [complexityFilter, setComplexityFilter] = useState<string>('All');
  const [staffingFilter, setStaffingFilter] = useState<string>('All');
  const [activeAnalysisTab, setActiveAnalysisTab] = useState<'teachers' | 'subjects'>('teachers');

  // Filter classes based on school level
  const filteredClasses = useMemo(() => {
    if (selectedLevelFilter === 'All') return classes;
    const targetGroup = getLevelGroup(selectedLevelFilter);
    return classes.filter(c => getLevelGroup(c.level) === targetGroup);
  }, [classes, selectedLevelFilter]);

  // Filter teachers belonging to the level or all teachers
  const filteredTeachers = useMemo(() => {
    const teachingStaff = teachers.filter(t => t.role === 'teacher');
    if (selectedLevelFilter === 'All') {
      return teachingStaff.filter(t => {
        const matchesSearch = t.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          t.email?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesSearch;
      });
    }

    const targetGroup = getLevelGroup(selectedLevelFilter);
    return teachingStaff.filter(t => {
      const hasMatch = t.deployedLevels?.some(dl => getDeployedLevelGroup(dl) === targetGroup);
      const matchesSearch = t.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        t.email?.toLowerCase().includes(searchTerm.toLowerCase());
      return hasMatch && matchesSearch;
    });

    function getDeployedLevelGroup(lvl: string) {
      const lower = lvl.toLowerCase();
      if (lower.includes('kinder')) return 'Kinder';
      if (lower.includes('primary') || lower.includes('intermediate') || lower.includes('elementary') || lower.includes('elem')) return 'Elementary';
      if (lower.includes('jhs') || lower.includes('junior')) return 'JHS';
      if (lower.includes('shs') || lower.includes('senior')) return 'SHS';
      return null;
    }
  }, [teachers, selectedLevelFilter, searchTerm]);

  // 1. Calculate Teacher-centric metrics
  const teacherMetrics = useMemo(() => {
    const data: Record<string, {
      teacherId: string;
      displayName: string;
      email: string;
      levels: string[];
      assignedTiles: { classId: string; grade: string; section: string; subjectLabel: string; tileId: string; sessions: number }[];
      uniqueSubjects: Set<string>;
      uniqueSections: Set<string>;
      totalSessions: number;
      totalMinutes: number;
    }> = {};

    // Initialize filtered teachers
    filteredTeachers.forEach(t => {
      data[t.uid] = {
        teacherId: t.uid,
        displayName: t.displayName || 'Unnamed Teacher',
        email: t.email,
        levels: t.deployedLevels || [],
        assignedTiles: [],
        uniqueSubjects: new Set<string>(),
        uniqueSections: new Set<string>(),
        totalSessions: 0,
        totalMinutes: 0
      };
    });

    // Traverse all filtered classes and collect assignments
    const getLevelGroupHelper = (lvl: string | undefined): 'Kinder' | 'Elementary' | 'JHS' | 'SHS' | null => {
      if (!lvl) return null;
      const lower = lvl.toLowerCase();
      if (lower.includes('kinder')) return 'Kinder';
      if (lower.includes('primary') || lower.includes('intermediate') || lower.includes('elementary') || lower.includes('elem')) return 'Elementary';
      if (lower.includes('jhs') || lower.includes('junior')) return 'JHS';
      if (lower.includes('shs') || lower.includes('senior')) return 'SHS';
      return null;
    };

    filteredClasses.forEach(c => {
      let minutesPerSession = c.globalTimeMode;
      if (!minutesPerSession) {
        const cGroup = getLevelGroupHelper(c.level);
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
      const classLabel = `${c.grade} - ${c.section}`;

      c.tiles.forEach(tile => {
        const assignedIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
        
        assignedIds.forEach(tId => {
          if (data[tId]) {
            // Count sessions from gridData
            let sessions = 0;
            Object.values(c.gridData || {}).forEach(cell => {
              if (cell.content && cell.content.trim().toLowerCase() === tile.label.trim().toLowerCase()) {
                sessions++;
              }
            });

            if (sessions > 0) {
              const isHomeroom = tile.label && tile.label.toLowerCase().includes('homeroom');
              if (isHomeroom) {
                // Exclude Homeroom from standard classroom teaching load metrics as it is considered Ancillary (Adviser)
              } else {
                data[tId].assignedTiles.push({
                  classId: c.id,
                  grade: c.grade,
                  section: c.section,
                  subjectLabel: tile.label,
                  tileId: tile.id,
                  sessions
                });

                data[tId].uniqueSubjects.add(tile.label.trim());
                data[tId].uniqueSections.add(classLabel);
                data[tId].totalSessions += sessions;
                data[tId].totalMinutes += (sessions * minutesPerSession);
              }
            }
          }
        });
      });
    });

    const results = Object.values(data);

    // Apply complexity filter
    if (complexityFilter === 'All') return results;
    
    return results.filter(t => {
      const subjectCount = t.uniqueSubjects.size;
      if (complexityFilter === 'Specialist') return subjectCount === 1;
      if (complexityFilter === 'Dual') return subjectCount === 2;
      if (complexityFilter === 'High') return subjectCount === 3;
      if (complexityFilter === 'Extreme') return subjectCount > 3;
      if (complexityFilter === 'Unassigned') return subjectCount === 0;
      return true;
    });
  }, [filteredTeachers, filteredClasses, complexityFilter]);

  // 2. Calculate Subject-centric metrics
  const subjectMetrics = useMemo(() => {
    const data: Record<string, {
      subjectLabel: string;
      totalSectionsNeeding: number;
      sectionsList: { classId: string; grade: string; section: string; level: string; isAssigned: boolean; teacherNames: string[] }[];
      assignedTeachers: Set<string>;
      totalSessions: number;
    }> = {};

    filteredClasses.forEach(c => {
      c.tiles.forEach(tile => {
        const subjectName = tile.label.trim();
        if (!subjectName) return;

        if (!data[subjectName]) {
          data[subjectName] = {
            subjectLabel: subjectName,
            totalSectionsNeeding: 0,
            sectionsList: [],
            assignedTeachers: new Set<string>(),
            totalSessions: 0
          };
        }

        const assignedIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
        const teacherNames = assignedIds
          .map(id => teachers.find(t => t.uid === id)?.displayName)
          .filter(Boolean) as string[];

        // Count sessions in grid
        let sessions = 0;
        Object.values(c.gridData || {}).forEach(cell => {
          if (cell.content && cell.content.trim().toLowerCase() === tile.label.trim().toLowerCase()) {
            sessions++;
          }
        });

        data[subjectName].totalSectionsNeeding++;
        data[subjectName].totalSessions += sessions;
        data[subjectName].sectionsList.push({
          classId: c.id,
          grade: c.grade,
          section: c.section,
          level: c.level,
          isAssigned: assignedIds.length > 0,
          teacherNames
        });

        assignedIds.forEach(id => {
          data[subjectName].assignedTeachers.add(id);
        });
      });
    });

    const results = Object.values(data).sort((a, b) => b.totalSectionsNeeding - a.totalSectionsNeeding);
    
    let filtered = results;

    // Filter by Search Term
    if (searchTerm && activeAnalysisTab === 'subjects') {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(sm => sm.subjectLabel.toLowerCase().includes(term));
    }

    // Filter by Staffing Status
    if (staffingFilter !== 'All') {
      filtered = filtered.filter(sm => {
        const assignedFacultyCount = sm.assignedTeachers.size;
        const sectionCount = sm.totalSectionsNeeding;
        const ratio = assignedFacultyCount > 0 ? (sectionCount / assignedFacultyCount) : 0;

        if (staffingFilter === 'Unassigned') return assignedFacultyCount === 0;
        if (staffingFilter === 'Understaffed') return assignedFacultyCount > 0 && ratio > 5;
        if (staffingFilter === 'Optimal') return assignedFacultyCount > 0 && ratio >= 1.5 && ratio <= 5;
        if (staffingFilter === 'Overstaffed') return assignedFacultyCount > 0 && ratio < 1.5;
        return true;
      });
    }

    return filtered;
  }, [filteredClasses, teachers, searchTerm, staffingFilter, activeAnalysisTab]);

  // Global KPIs based on filtered context
  const summaryKPIs = useMemo(() => {
    const totalTeachers = filteredTeachers.length;
    const activeTeachersWithLoads = teacherMetrics.filter(t => t.assignedTiles.length > 0).length;
    
    let totalSubjectLoadsAssigned = 0; // Number of unique (teacher, class, subject) couplings
    let totalUniqueSubjectsTaughtSum = 0;
    let totalSectionsTaughtSum = 0;
    let totalUnassignedTiles = 0;

    teacherMetrics.forEach(t => {
      totalSubjectLoadsAssigned += t.assignedTiles.length;
      totalUniqueSubjectsTaughtSum += t.uniqueSubjects.size;
      totalSectionsTaughtSum += t.uniqueSections.size;
    });

    // Count unassigned tiles in the filtered classes
    filteredClasses.forEach(c => {
      c.tiles.forEach(tile => {
        const assignedIds = tile.teacherIds || (tile.teacherId ? [tile.teacherId] : []);
        if (assignedIds.length === 0) {
          totalUnassignedTiles++;
        }
      });
    });

    const avgSubjectsPerTeacher = activeTeachersWithLoads > 0 
      ? (totalUniqueSubjectsTaughtSum / activeTeachersWithLoads) 
      : 0;

    const avgSectionsPerTeacher = activeTeachersWithLoads > 0 
      ? (totalSectionsTaughtSum / activeTeachersWithLoads) 
      : 0;

    // Subject to Teacher Ratio (couplings to active teachers)
    const subjectTeacherRatio = activeTeachersWithLoads > 0 
      ? (totalSubjectLoadsAssigned / activeTeachersWithLoads) 
      : 0;

    return {
      totalTeachers,
      activeTeachersWithLoads,
      utilizationRate: totalTeachers > 0 ? (activeTeachersWithLoads / totalTeachers) * 100 : 0,
      avgSubjectsPerTeacher,
      avgSectionsPerTeacher,
      subjectTeacherRatio,
      totalUnassignedTiles,
      totalClasses: filteredClasses.length
    };
  }, [filteredTeachers, teacherMetrics, filteredClasses]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800/80 backdrop-blur-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg">
              <Scale size={20} />
            </span>
            <h1 className="text-xl font-bold text-white tracking-tight">Subject-to-Teacher Ratio Analysis</h1>
          </div>
          <p className="text-xs text-slate-400">
            Real-time planning metrics analyzing curriculum coverage, staff loading, and specialization ratios.
          </p>
        </div>

        {/* Level Filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <span className="text-xs font-bold text-slate-500 uppercase mr-1 tracking-wider hidden sm:inline">Level:</span>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
            <button
              onClick={() => setSelectedLevelFilter('All')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                selectedLevelFilter === 'All'
                  ? 'bg-slate-800 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All Levels
            </button>
            {schoolTypes.map(type => (
              <button
                key={type}
                onClick={() => setSelectedLevelFilter(type)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  selectedLevelFilter === type
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* KPI 1: Subject to Teacher Load Ratio */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-indigo-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <Scale size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Subject-to-Teacher Ratio</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {summaryKPIs.subjectTeacherRatio.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">loads / teacher</span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px]">
            {summaryKPIs.subjectTeacherRatio > 4 ? (
              <span className="text-amber-400 font-medium flex items-center gap-1">
                <AlertTriangle size={12} /> High Preparation Load
              </span>
            ) : summaryKPIs.subjectTeacherRatio > 0 ? (
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle size={12} /> Balanced Subject Load
              </span>
            ) : (
              <span className="text-slate-500">No active loads assigned</span>
            )}
            <span className="text-slate-600">| DepEd standard is &le; 4</span>
          </div>
        </div>

        {/* KPI 2: Avg Subjects Taught */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-blue-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <BookOpen size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Avg Subjects Per Teacher</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {summaryKPIs.avgSubjectsPerTeacher.toFixed(1)}
            </span>
            <span className="text-xs text-slate-500 font-medium">unique subjects</span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px] text-slate-400">
            <span className="font-bold text-blue-400">
              {summaryKPIs.avgSectionsPerTeacher.toFixed(1)}
            </span>
            <span>avg classes/sections per teacher</span>
          </div>
        </div>

        {/* KPI 3: Teacher Utilization */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-emerald-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <Users size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Teacher Utilization</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-black text-white font-mono">
              {summaryKPIs.utilizationRate.toFixed(0)}%
            </span>
            <span className="text-xs text-slate-500 font-medium">
              ({summaryKPIs.activeTeachersWithLoads} of {summaryKPIs.totalTeachers})
            </span>
          </div>
          {/* Custom progress bar */}
          <div className="w-full bg-slate-950 h-1.5 rounded-full mt-4 overflow-hidden">
            <div 
              className="bg-emerald-500 h-full rounded-full transition-all duration-500" 
              style={{ width: `${summaryKPIs.utilizationRate}%` }}
            />
          </div>
        </div>

        {/* KPI 4: Unassigned Coverage */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-5 shadow-lg relative overflow-hidden group hover:border-slate-700/80 transition-all">
          <div className="absolute top-0 right-0 p-6 opacity-[0.03] text-red-400 pointer-events-none group-hover:scale-110 transition-transform duration-300">
            <AlertTriangle size={90} />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Unassigned Subjects</p>
          <div className="flex items-baseline gap-2 mt-2">
            <span className={`text-3xl font-black font-mono ${summaryKPIs.totalUnassignedTiles > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
              {summaryKPIs.totalUnassignedTiles}
            </span>
            <span className="text-xs text-slate-500 font-medium">subject tiles</span>
          </div>
          <div className="flex items-center gap-1.5 mt-3 text-[11px]">
            {summaryKPIs.totalUnassignedTiles > 0 ? (
              <span className="text-rose-400 font-medium flex items-center gap-1">
                <AlertTriangle size={12} /> Coverage gaps detected
              </span>
            ) : (
              <span className="text-emerald-400 font-medium flex items-center gap-1">
                <CheckCircle size={12} /> 100% Curriculum Staffed
              </span>
            )}
            <span className="text-slate-600">| across {summaryKPIs.totalClasses} classes</span>
          </div>
        </div>

      </div>

      {/* MAIN ANALYSIS VIEW */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
        
        {/* Toggle between Teacher list or Subject list */}
        <div className="border-b border-slate-800 bg-slate-900/60 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 w-fit">
              <button
                onClick={() => {
                  setActiveAnalysisTab('teachers');
                  setSearchTerm('');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                  activeAnalysisTab === 'teachers'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Users size={14} />
                Teacher-Centric
              </button>
              <button
                onClick={() => {
                  setActiveAnalysisTab('subjects');
                  setSearchTerm('');
                }}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                  activeAnalysisTab === 'subjects'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BookOpen size={14} />
                Subject-Centric
              </button>
            </div>

            {/* Contextual Status/Complexity Filters */}
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={14} className="text-slate-500" />
              {activeAnalysisTab === 'teachers' ? (
                <select
                  value={complexityFilter}
                  onChange={(e) => setComplexityFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="All">All Complexities</option>
                  <option value="Specialist">Specialist (1 Subj)</option>
                  <option value="Dual">Dual Subject (2)</option>
                  <option value="High">High Complexity (3)</option>
                  <option value="Extreme">Extreme (&gt;3)</option>
                  <option value="Unassigned">Unassigned (0)</option>
                </select>
              ) : (
                <select
                  value={staffingFilter}
                  onChange={(e) => setStaffingFilter(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-indigo-500 transition-colors"
                >
                  <option value="All">All Staffing Status</option>
                  <option value="Unassigned">Unassigned Personnel</option>
                  <option value="Understaffed">Understaffed (High Ratio)</option>
                  <option value="Optimal">Optimal Staffing</option>
                  <option value="Overstaffed">Overstaffed (Low Ratio)</option>
                </select>
              )}
            </div>
          </div>

          {/* Search bar inside the view */}
          <div className="relative w-full md:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500 pointer-events-none">
              <Search size={14} />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={activeAnalysisTab === 'teachers' ? "Search teacher name..." : "Search subject area..."}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-200 outline-none focus:border-indigo-500 transition-colors placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* TAB CONTENT 1: TEACHER CENTRIC VIEW */}
        {activeAnalysisTab === 'teachers' && (
          <div className="overflow-x-auto">
            {teacherMetrics.length === 0 ? (
              <div className="p-16 text-center text-slate-500">
                <Users className="mx-auto text-slate-700 mb-3" size={40} />
                <p className="text-sm font-bold">No teachers found in this filter level</p>
                <p className="text-xs text-slate-600 mt-1">Try selecting another school level above</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Teacher / Personnel</th>
                    <th className="py-4 px-6 text-center">Unique Subjects</th>
                    <th className="py-4 px-6 text-center">Sections Taught</th>
                    <th className="py-4 px-6">Assigned Subjects Breakdown</th>
                    <th className="py-4 px-6 text-right">Weekly Load</th>
                    <th className="py-4 px-6 text-center">Complexity Index</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {teacherMetrics.map((t) => {
                    const subjectCount = t.uniqueSubjects.size;
                    const sectionCount = t.uniqueSections.size;
                    
                    // Determine Complexity Index based on DepEd recommendations
                    // Ideally, a teacher specializes in 1-2 subjects. 3+ is high complexity, 4+ is critical.
                    let complexity = { label: 'Specialist', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
                    if (subjectCount === 0) {
                      complexity = { label: 'Unassigned', color: 'bg-slate-800/40 text-slate-500 border-slate-800' };
                    } else if (subjectCount === 2) {
                      complexity = { label: 'Dual Subject', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20' };
                    } else if (subjectCount === 3) {
                      complexity = { label: 'Multisubject (High)', color: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
                    } else if (subjectCount > 3) {
                      complexity = { label: 'Extreme Complexity', color: 'bg-rose-500/10 text-rose-400 border-rose-500/20' };
                    }

                    return (
                      <tr key={t.teacherId} className="hover:bg-slate-800/30 transition-colors group">
                        {/* Name & Deployment Info */}
                        <td className="py-4 px-6">
                          <div className="font-bold text-slate-200 group-hover:text-white transition-colors">{t.displayName}</div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">{t.email}</div>
                          {t.levels.length > 0 && (
                            <div className="flex gap-1 mt-1.5">
                              {t.levels.map(lvl => (
                                <span key={lvl} className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 text-[9px] text-slate-400 font-medium">
                                  {lvl}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* Unique Subjects count */}
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {subjectCount}
                        </td>

                        {/* Sections count */}
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {sectionCount}
                        </td>

                        {/* Assigned subjects with section tag pill */}
                        <td className="py-4 px-6 max-w-xs sm:max-w-md">
                          {t.assignedTiles.length === 0 ? (
                            <span className="text-slate-600 italic text-xs">No active assignments</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {t.assignedTiles.map((tile, i) => (
                                <span 
                                  key={`${tile.tileId}-${i}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px]"
                                >
                                  <span className="font-medium text-indigo-400">{tile.subjectLabel}</span>
                                  <span className="text-slate-600 text-[9px]">({tile.grade}-{tile.section})</span>
                                  {tile.sessions > 0 && (
                                    <span className="px-1 py-0.2 text-[9px] font-mono font-bold text-emerald-400 bg-emerald-500/5 rounded">
                                      {tile.sessions}x
                                    </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* Weekly minutes and sessions */}
                        <td className="py-4 px-6 text-right">
                          {t.totalSessions > 0 ? (
                            <div>
                              <span className="font-mono font-bold text-white text-sm">
                                {(t.totalMinutes / 60).toFixed(1)} hrs
                              </span>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                {t.totalSessions} sessions / wk
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-600 font-mono text-xs">0 hrs</span>
                          )}
                        </td>

                        {/* Complexity rating badge */}
                        <td className="py-4 px-6 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${complexity.color}`}>
                            {complexity.label}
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

        {/* TAB CONTENT 2: SUBJECT CENTRIC RATIO VIEW */}
        {activeAnalysisTab === 'subjects' && (
          <div className="overflow-x-auto">
            {subjectMetrics.length === 0 ? (
              <div className="p-16 text-center text-slate-500">
                <BookOpen className="mx-auto text-slate-700 mb-3" size={40} />
                <p className="text-sm font-bold">No subject tiles configured in classes</p>
                <p className="text-xs text-slate-600 mt-1">Add subjects to your classes in the grid view first</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/40 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Subject Area</th>
                    <th className="py-4 px-6 text-center">Total Required Sections</th>
                    <th className="py-4 px-6">Assigned Faculty</th>
                    <th className="py-4 px-6 text-center">Faculty Count</th>
                    <th className="py-4 px-6 text-center">Ratio Index (Sections/Teacher)</th>
                    <th className="py-4 px-6 text-right">Plotted Weekly Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {subjectMetrics.map((sm) => {
                    const assignedFacultyCount = sm.assignedTeachers.size;
                    const sectionCount = sm.totalSectionsNeeding;
                    
                    // Sections to teacher ratio for this subject
                    const ratio = assignedFacultyCount > 0 
                      ? (sectionCount / assignedFacultyCount) 
                      : 0;

                    // Compute advice or status of the ratio
                    // High ratio means fewer teachers are managing too many sections of this subject
                    let ratioStatus = { label: 'Optimal', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' };
                    if (assignedFacultyCount === 0) {
                      ratioStatus = { label: 'No Teachers Assigned', color: 'text-rose-400 bg-rose-500/10 border-rose-500/20' };
                    } else if (ratio > 5) {
                      ratioStatus = { label: 'Understaffed (High Ratio)', color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' };
                    } else if (ratio < 1.5) {
                      ratioStatus = { label: 'Overstaffed (Low Ratio)', color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' };
                    }

                    return (
                      <tr key={sm.subjectLabel} className="hover:bg-slate-800/30 transition-colors group">
                        {/* Subject label */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0 shadow-[0_0_8px_rgba(99,102,241,0.5)]" />
                            <span className="font-bold text-slate-200 group-hover:text-white transition-colors">{sm.subjectLabel}</span>
                          </div>
                        </td>

                        {/* Total Sections Needing this Subject */}
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {sectionCount}
                        </td>

                        {/* List of assigned teachers */}
                        <td className="py-4 px-6">
                          {assignedFacultyCount === 0 ? (
                            <span className="text-rose-400/80 font-medium italic text-xs flex items-center gap-1">
                              <AlertTriangle size={12} /> Needs assigned personnel
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {Array.from(sm.assignedTeachers).map(id => {
                                const t = teachers.find(teach => teach.uid === id);
                                return (
                                  <span key={id} className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 text-[11px] font-medium text-slate-300">
                                    {t?.displayName || 'Unknown Teacher'}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        {/* Number of distinct teachers teaching this */}
                        <td className="py-4 px-6 text-center font-mono font-bold text-sm text-slate-300">
                          {assignedFacultyCount}
                        </td>

                        {/* Sections to Teacher Ratio Index */}
                        <td className="py-4 px-6">
                          <div className="flex flex-col items-center justify-center">
                            {assignedFacultyCount > 0 ? (
                              <div className="flex items-baseline gap-1">
                                <span className="font-mono font-bold text-white text-sm">
                                  {ratio.toFixed(1)}
                                </span>
                                <span className="text-[10px] text-slate-500">sec / fac</span>
                              </div>
                            ) : (
                              <span className="text-slate-600 text-xs font-mono">&mdash;</span>
                            )}
                            
                            <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold border mt-1 ${ratioStatus.color}`}>
                              {ratioStatus.label}
                            </span>
                          </div>
                        </td>

                        {/* Plotted weekly sessions in total */}
                        <td className="py-4 px-6 text-right font-mono font-bold text-slate-300">
                          {sm.totalSessions} sessions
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

      {/* REGULATORY COMPLIANCE INSIGHTS */}
      <div className="bg-slate-900 border border-indigo-950/40 rounded-2xl p-5 shadow-lg relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-[0.02] text-indigo-400 pointer-events-none">
          <Info size={120} />
        </div>
        <h2 className="font-bold text-sm text-indigo-300 flex items-center gap-1.5 uppercase tracking-wider mb-2">
          <Info size={14} className="text-indigo-400" /> DepEd Curriculum Compliance Guidance
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-3 text-xs text-slate-400 leading-relaxed">
          <div className="space-y-1.5 border-r border-slate-800/80 pr-4">
            <span className="font-bold text-slate-300 block">Preparation Load Limits</span>
            <p>
              To guarantee optimal instruction, teachers should ideally be assigned to teach only <strong>1 or 2 unique subject areas</strong>. Assigning 3 or more subjects creates high preparation complexity, leading to fragmented lesson design and reduced teaching quality.
            </p>
          </div>
          <div className="space-y-1.5 border-r border-slate-800/80 pr-4">
            <span className="font-bold text-slate-300 block">Section-to-Teacher Balance</span>
            <p>
              A subject-specific ratio above <strong>5.0 sections per teacher</strong> implies extreme grading workloads (over 250 students). Keep subject ratios at 3.0 to 4.0 sections per teacher to allow thorough formative assessment and compliance with MATATAG guidelines.
            </p>
          </div>
          <div className="space-y-1.5">
            <span className="font-bold text-slate-300 block">Cohesive Level Deployments</span>
            <p>
              Avoid cross-level assignment anomalies (e.g., a teacher assigned to teach both Kindergarten and Grade 12 Senior High). This matrix flags cross-level anomalies to ensure pedagogical focus is centered within certified developmental clusters.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
