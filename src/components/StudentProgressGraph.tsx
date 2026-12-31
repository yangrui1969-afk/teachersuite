import React, { useState, useMemo } from 'react';
import { Classroom, Student } from '../types';
import { 
  TrendingUp, 
  TrendingDown,
  User, 
  Users, 
  Award, 
  Calendar, 
  ChevronRight, 
  Info, 
  HelpCircle,
  FileSpreadsheet,
  PlusCircle,
  Sparkles,
  ArrowUpRight,
  TrendingUp as TrendingUpIcon,
  Activity,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';

interface StudentProgressGraphProps {
  classroom: Classroom;
  focusedStudentId: string | null;
  onSelectStudentId: (id: string | null) => void;
  // Callback to seed dummy records in the classroom gradesheet for demo purposes
  onSeedDemoGrades?: () => void;
  selectedTerm?: 'Term 1' | 'Term 2' | 'Term 3' | 'Consolidated';
}

export default function StudentProgressGraph({
  classroom,
  focusedStudentId,
  onSelectStudentId,
  onSeedDemoGrades,
  selectedTerm = 'Term 1'
}: StudentProgressGraphProps) {
  // Graph configuration view tab
  const [graphTab, setGraphTab] = useState<'all' | 'ww' | 'pt' | 'st'>('all');
  const [hoveredNode, setHoveredNode] = useState<{
    id: string;
    type: 'ww' | 'pt' | 'st';
    index: number;
    label: string;
    fullName?: string;
    termLabel?: string;
    studentPct: number | null;
    classPct: number;
    studentRaw: number | null;
    classRaw: number;
    maxScore: number;
    date: string;
    x: number;
    yStudent: number | null;
    yClass: number;
  } | null>(null);

  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const students = classroom.students || [];

  // Find currently active student or default to first student if focused is null
  const activeStudent = useMemo(() => {
    if (!focusedStudentId) return null;
    return students.find(s => s.id === focusedStudentId) || null;
  }, [students, focusedStudentId]);

  // Assessment task lists
  const wtKeys = useMemo(() => {
    if (selectedTerm === 'Consolidated') {
      const t1 = ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'];
      const t2 = ['T2_WT1', 'T2_WT2', 'T2_WT3', 'T2_WT4', 'T2_WT5'];
      const t3 = ['T3_WT1', 'T3_WT2', 'T3_WT3', 'T3_WT4', 'T3_WT5'];
      return [...t1, ...t2, ...t3];
    }
    const prefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
    return ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${prefix}${k}`);
  }, [selectedTerm]);

  const ptKeys = useMemo(() => {
    if (selectedTerm === 'Consolidated') {
      const t1 = ['PT1', 'PT2', 'PT3'];
      const t2 = ['T2_PT1', 'T2_PT2', 'T2_PT3'];
      const t3 = ['T3_PT1', 'T3_PT2', 'T3_PT3'];
      return [...t1, ...t2, ...t3];
    }
    const prefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
    return ['PT1', 'PT2', 'PT3'].map(k => `${prefix}${k}`);
  }, [selectedTerm]);

  const stKeys = useMemo(() => {
    if (selectedTerm === 'Consolidated') {
      const t1 = ['Summative1', 'Summative2', 'TermExam'];
      const t2 = ['T2_Summative1', 'T2_Summative2', 'T2_TermExam'];
      const t3 = ['T3_Summative1', 'T3_Summative2', 'T3_TermExam'];
      return [...t1, ...t2, ...t3];
    }
    const prefix = selectedTerm === 'Term 1' ? '' : selectedTerm === 'Term 2' ? 'T2_' : 'T3_';
    return ['Summative1', 'Summative2', 'TermExam'].map(k => `${prefix}${k}`);
  }, [selectedTerm]);

  // Calculate assessment details and averages
  const assessmentsData = useMemo(() => {
    const getTermLabel = (key: string) => {
      if (key.startsWith('T3_')) return 'T3';
      if (key.startsWith('T2_')) return 'T2';
      return 'T1';
    };

    // Written Works (WW)
    const wwItems = wtKeys.map((key, idx) => {
      const maxScore = classroom.writtenMaxScores?.[key] || 0;
      const date = classroom.writtenDatesGiven?.[key] || '';
      const termLabel = getTermLabel(key);
      const displayIndex = (idx % 5) + 1;
      
      // Calculate class average
      let sum = 0;
      let count = 0;
      students.forEach(s => {
        const score = s.writtenScores?.[key];
        if (score !== undefined && score !== null) {
          sum += score;
          count++;
        }
      });
      const classAvg = count > 0 ? sum / count : 0;
      const classPct = maxScore > 0 ? (classAvg / maxScore) * 100 : 0;

      // Selected student's score
      const studentScore = activeStudent?.writtenScores?.[key] ?? null;
      const studentPct = studentScore !== null && maxScore > 0 ? (studentScore / maxScore) * 100 : null;

      return {
        key,
        type: 'ww' as const,
        index: idx + 1,
        label: selectedTerm === 'Consolidated' ? `${termLabel}-W${displayIndex}` : `WW ${idx + 1}`,
        termLabel,
        fullName: selectedTerm === 'Consolidated' ? `${selectedTerm === 'Consolidated' ? (termLabel === 'T1' ? 'Term 1' : termLabel === 'T2' ? 'Term 2' : 'Term 3') : ''} Written Work ${displayIndex}` : `Written Work ${idx + 1}`,
        maxScore,
        date,
        classRaw: parseFloat(classAvg.toFixed(1)),
        classPct: parseFloat(classPct.toFixed(1)),
        studentRaw: studentScore,
        studentPct: studentPct !== null ? parseFloat(studentPct.toFixed(1)) : null,
      };
    });

    // Performance Tasks (PT)
    const ptItems = ptKeys.map((key, idx) => {
      const maxScore = classroom.performanceMaxScores?.[key] || 0;
      const date = classroom.performanceDatesConducted?.[key] || '';
      const termLabel = getTermLabel(key);
      const displayIndex = (idx % 3) + 1;
      
      // Calculate class average
      let sum = 0;
      let count = 0;
      students.forEach(s => {
        const score = s.performanceScores?.[key];
        if (score !== undefined && score !== null) {
          sum += score;
          count++;
        }
      });
      const classAvg = count > 0 ? sum / count : 0;
      const classPct = maxScore > 0 ? (classAvg / maxScore) * 100 : 0;

      // Selected student's score
      const studentScore = activeStudent?.performanceScores?.[key] ?? null;
      const studentPct = studentScore !== null && maxScore > 0 ? (studentScore / maxScore) * 100 : null;

      return {
        key,
        type: 'pt' as const,
        index: idx + 1,
        label: selectedTerm === 'Consolidated' ? `${termLabel}-P${displayIndex}` : `PT ${idx + 1}`,
        termLabel,
        fullName: selectedTerm === 'Consolidated' ? `${selectedTerm === 'Consolidated' ? (termLabel === 'T1' ? 'Term 1' : termLabel === 'T2' ? 'Term 2' : 'Term 3') : ''} Performance Task ${displayIndex}` : `Performance Task ${idx + 1}`,
        maxScore,
        date,
        classRaw: parseFloat(classAvg.toFixed(1)),
        classPct: parseFloat(classPct.toFixed(1)),
        studentRaw: studentScore,
        studentPct: studentPct !== null ? parseFloat(studentPct.toFixed(1)) : null,
      };
    });

    // Summative & Exams (ST)
    const stItems = stKeys.map((key, idx) => {
      const defaultMax = (idx % 3) === 2 ? 50 : 20;
      const maxScore = classroom.summativeMaxScores?.[key] ?? defaultMax;
      const date = ''; // no specific date input for summative yet, can use empty
      const termLabel = getTermLabel(key);
      const displayIndex = (idx % 3) + 1;
      const labelName = displayIndex === 3 ? 'Term Exam' : `Summative ${displayIndex}`;
      
      // Calculate class average
      let sum = 0;
      let count = 0;
      students.forEach(s => {
        const score = s.summativeScores?.[key];
        if (score !== undefined && score !== null) {
          sum += score;
          count++;
        }
      });
      const classAvg = count > 0 ? sum / count : 0;
      const classPct = maxScore > 0 ? (classAvg / maxScore) * 100 : 0;

      // Selected student's score
      const studentScore = activeStudent?.summativeScores?.[key] ?? null;
      const studentPct = studentScore !== null && maxScore > 0 ? (studentScore / maxScore) * 100 : null;

      return {
        key,
        type: 'st' as const,
        index: idx + 1,
        label: selectedTerm === 'Consolidated' ? `${termLabel}-${displayIndex === 3 ? 'Exam' : 'S' + displayIndex}` : labelName,
        termLabel,
        fullName: selectedTerm === 'Consolidated' ? `${termLabel === 'T1' ? 'Term 1' : termLabel === 'T2' ? 'Term 2' : 'Term 3'} ${labelName}` : labelName,
        maxScore,
        date,
        classRaw: parseFloat(classAvg.toFixed(1)),
        classPct: parseFloat(classPct.toFixed(1)),
        studentRaw: studentScore,
        studentPct: studentPct !== null ? parseFloat(studentPct.toFixed(1)) : null,
      };
    });

    return { wwItems, ptItems, stItems };
  }, [classroom, students, activeStudent, wtKeys, ptKeys, stKeys, selectedTerm]);

  // Check if there is ANY gradesheet data configured
  const hasAssessmentData = useMemo(() => {
    const hasWWMax = wtKeys.some(k => (classroom.writtenMaxScores?.[k] || 0) > 0);
    const hasPTMax = ptKeys.some(k => (classroom.performanceMaxScores?.[k] || 0) > 0);
    const hasSTMax = stKeys.some(k => (classroom.summativeMaxScores?.[k] || 0) > 0);
    return hasWWMax || hasPTMax || hasSTMax;
  }, [classroom, wtKeys, ptKeys, stKeys]);

  // Filter tasks depending on the active tab
  const activePlotData = useMemo(() => {
    let list: any[] = [];
    if (graphTab === 'all') {
      list = [...assessmentsData.wwItems, ...assessmentsData.ptItems, ...assessmentsData.stItems];
    } else if (graphTab === 'ww') {
      list = assessmentsData.wwItems;
    } else if (graphTab === 'pt') {
      list = assessmentsData.ptItems;
    } else {
      list = assessmentsData.stItems;
    }

    // Only plot items where maxScore > 0
    return list.filter(item => item.maxScore > 0);
  }, [assessmentsData, graphTab]);

  // Calculate coordinates for SVGs
  const svgWidth = 600;
  const svgHeight = 480;
  const padding = { top: 25, right: 25, bottom: 40, left: 45 };

  const points = useMemo(() => {
    if (activePlotData.length === 0) return [];
    
    const count = activePlotData.length;
    const intervalX = count > 1 
      ? (svgWidth - padding.left - padding.right) / (count - 1) 
      : (svgWidth - padding.left - padding.right);

    return activePlotData.map((item, idx) => {
      const x = padding.left + idx * intervalX;
      
      // Map percentage (0-100) to Y pixel coordinate: 100% is top, 0% is bottom
      const mapY = (pct: number) => {
        const h = svgHeight - padding.top - padding.bottom;
        return padding.top + (h - (pct / 100) * h);
      };

      const yClass = mapY(item.classPct);
      const yStudent = item.studentPct !== null ? mapY(item.studentPct) : null;

      return {
        ...item,
        x,
        yClass,
        yStudent
      };
    });
  }, [activePlotData]);

  // Path generator helper for SVG line
  const classLinePath = useMemo(() => {
    if (points.length === 0) return '';
    return points.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.yClass}` : `${acc} L ${p.x} ${p.yClass}`;
    }, '');
  }, [points]);

  const studentLinePath = useMemo(() => {
    const validPoints = points.filter(p => p.yStudent !== null);
    if (validPoints.length === 0) return '';
    return validPoints.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.yStudent}` : `${acc} L ${p.x} ${p.yStudent}`;
    }, '');
  }, [points]);

  // Calculate learning curve slope & statistics
  const trajectoryReport = useMemo(() => {
    if (!activeStudent || points.length === 0) return null;

    const studentScores = points.filter(p => p.studentPct !== null);
    if (studentScores.length < 2) {
      return {
        trend: 'neutral' as const,
        slope: 0,
        averagePct: studentScores.length === 1 ? studentScores[0].studentPct! : 0,
        classAveragePct: points.reduce((acc, p) => acc + p.classPct, 0) / points.length,
        status: "Need more data points to calculate terminal learning curve trajectory."
      };
    }

    // Basic linear regression or endpoint slope to evaluate direction
    const firstScore = studentScores[0].studentPct!;
    const lastScore = studentScores[studentScores.length - 1].studentPct!;
    const slope = lastScore - firstScore;

    const sumStudent = studentScores.reduce((acc, p) => acc + p.studentPct!, 0);
    const averagePct = sumStudent / studentScores.length;

    const sumClass = points.reduce((acc, p) => acc + p.classPct, 0);
    const classAveragePct = sumClass / points.length;

    let trend: 'improving' | 'declining' | 'stable' = 'stable';
    let status = '';

    if (slope > 5) {
      trend = 'improving';
      status = `${activeStudent.name} shows a strong positive growth curve (${slope > 0 ? '+' : ''}${slope.toFixed(1)}% improvement). Accelerating learning speed!`;
    } else if (slope < -5) {
      trend = 'declining';
      status = `${activeStudent.name} shows a downward performance trajectory (${slope.toFixed(1)}% decrease). Recommend intervention/reinforcement.`;
    } else {
      trend = 'stable';
      status = `${activeStudent.name} maintains a steady, consistent performance profile across tasks.`;
    }

    return {
      trend,
      slope,
      averagePct,
      classAveragePct,
      status
    };
  }, [activeStudent, points]);

  const handleNodeMouseMove = (node: typeof points[0], e: React.MouseEvent<SVGCircleElement>) => {
    const svgEl = e.currentTarget.closest('svg');
    if (svgEl) {
      const rect = svgEl.getBoundingClientRect();
      // Position tooltip relative to the mouse container coordinate offsets
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      setHoveredNode(node);
      setTooltipPos({ x, y });
    }
  };

  // Helper rating details
  const getDescriptor = (pct: number) => {
    if (pct >= 90) return { label: 'Outstanding (Outstanding Mastery)', bg: 'bg-emerald-500/10 text-emerald-600 border-emerald-200' };
    if (pct >= 85) return { label: 'Very Satisfactory (High Mastery)', bg: 'bg-indigo-50/80 text-indigo-700 border-indigo-200' };
    if (pct >= 75) return { label: 'Satisfactory (Passing)', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
    return { label: 'Developing (Below Standards)', bg: 'bg-rose-50 text-rose-600 border-rose-200' };
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl shadow-sm p-5 mt-6 font-sans">
      
      {/* Top title bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-gray-150 pb-4 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600">
            <TrendingUp size={20} className="animate-pulse" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-800 leading-tight">
              Gradesheet Trajectory & Growth Analysis
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5 font-medium leading-tight">
              Visualize individual learning progress compared against class averages chronologically.
            </p>
          </div>
        </div>

        {/* Top Dropdowns & selectors */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {/* Graph sub-tabs */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-gray-200 text-[11px] font-bold">
            <button
              onClick={() => setGraphTab('all')}
              className={`px-2.5 py-1 rounded-md transition-all ${graphTab === 'all' ? 'bg-white text-indigo-700 shadow-3xs' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Comprehensive
            </button>
            <button
              onClick={() => setGraphTab('ww')}
              className={`px-2.5 py-1 rounded-md transition-all ${graphTab === 'ww' ? 'bg-white text-indigo-700 shadow-3xs' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Written Work
            </button>
            <button
              onClick={() => setGraphTab('pt')}
              className={`px-2.5 py-1 rounded-md transition-all ${graphTab === 'pt' ? 'bg-white text-indigo-700 shadow-3xs' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Performance Tasks
            </button>
            <button
              onClick={() => setGraphTab('st')}
              className={`px-2.5 py-1 rounded-md transition-all ${graphTab === 'st' ? 'bg-white text-indigo-700 shadow-3xs' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Summative & Exams
            </button>
          </div>
        </div>
      </div>

      {/* If classroom has NO grades initialized yet */}
      {!hasAssessmentData ? (
        <div className="py-12 px-6 text-center max-w-lg mx-auto space-y-4">
          <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-500 mx-auto border border-indigo-100 shadow-2xs">
            <FileSpreadsheet size={22} />
          </div>
          <div className="space-y-1.5">
            <h4 className="text-sm font-bold text-slate-800">No Gradesheet Records Configured</h4>
            <p className="text-xs text-slate-400 leading-relaxed font-medium">
              We need work scores and maximum standards in the Written & Performance Tasks table to draw performance graphs.
            </p>
          </div>
          {onSeedDemoGrades && (
            <button
              onClick={onSeedDemoGrades}
              className="px-4 py-2 text-xs font-black rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer border border-indigo-700 hover:scale-[1.02]"
            >
              <PlusCircle size={14} className="animate-spin-slow" />
              <span>Instantly Feed Demo Data</span>
            </button>
          )}
        </div>
      ) : activePlotData.length === 0 ? (
        <div className="py-10 text-center text-slate-400 text-xs font-semibold">
          No tasks configured with a maximum points limit inside the selected filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Main SVG Graph Column */}
          <div className="md:col-span-2 space-y-4 order-last md:order-last">
            
            {/* Legend / Info bar */}
            <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500 pl-3">
              {activeStudent && (
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 bg-indigo-600 rounded-full ring-2 ring-indigo-200"></span>
                  <span>Selected Student (%)</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-1 border-t-2 border-dashed border-emerald-500 block"></span>
                <span>Class Average Benchmark (%)</span>
              </div>
            </div>

            {/* SVG Plot Wrapper */}
            <div className="relative border border-slate-50 bg-slate-50/50 rounded-xl p-3 flex items-center justify-center min-h-[480px]">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="w-full h-auto overflow-visible select-none"
              >
                {/* Horizontal reference bands / grid lines */}
                {[0, 25, 50, 75, 90, 100].map((level, lIdx) => {
                  const h = svgHeight - padding.top - padding.bottom;
                  const y = padding.top + (h - (level / 100) * h);
                  return (
                    <g key={`lvl-${level}`}>
                      <line
                        x1={padding.left}
                        y1={y}
                        x2={svgWidth - padding.right}
                        y2={y}
                        stroke={level === 75 || level === 90 ? '#cbd5e1' : '#e2e8f0'}
                        strokeWidth="1"
                        strokeDasharray={level === 75 || level === 90 ? "2 2" : "0"}
                      />
                      <text
                        x={padding.left - 8}
                        y={y + 3}
                        className="text-[9px] font-mono font-bold fill-slate-400"
                        textAnchor="end"
                      >
                        {level}%
                      </text>
                      {/* Standard passing line indicator */}
                      {level === 75 && (
                        <text
                          x={svgWidth - padding.right - 4}
                          y={y - 4}
                          className="text-[7px] font-black fill-amber-500 tracking-wider font-mono uppercase"
                          textAnchor="end"
                        >
                          Passing Pivot (75%)
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* X axis connector */}
                <line
                  x1={padding.left}
                  y1={svgHeight - padding.bottom}
                  x2={svgWidth - padding.right}
                  y2={svgHeight - padding.bottom}
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                />

                {/* Class average track line */}
                {classLinePath && (
                  <path
                    d={classLinePath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                    className="opacity-80"
                  />
                )}

                {/* Student track line */}
                {activeStudent && studentLinePath && (
                  <path
                    d={studentLinePath}
                    fill="none"
                    stroke="#6366f1"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="drop-shadow-[0_1px_4px_rgba(99,102,241,0.4)]"
                  />
                )}

                {/* Nodes drawing */}
                {points.map((p, idx) => {
                  const isHovered = hoveredNode?.id === p.key;

                  return (
                    <g key={`point-node-${p.key}`}>
                      {/* Vertical Grid Line connectors for readability */}
                      <line
                        x1={p.x}
                        y1={padding.top}
                        x2={p.x}
                        y2={svgHeight - padding.bottom}
                        stroke="#f1f5f9"
                        strokeWidth="1"
                      />

                      {/* Class average bubble node */}
                      <circle
                        cx={p.x}
                        cy={p.yClass}
                        r="3.5"
                        className="fill-emerald-400 stroke-white cursor-pointer"
                        strokeWidth="1"
                        onMouseMove={(e) => handleNodeMouseMove(p, e)}
                        onMouseLeave={() => setHoveredNode(null)}
                      />

                      {/* Student score bubble node */}
                      {p.yStudent !== null && (
                        <g>
                          {/* Selected node radar pulse */}
                          {isHovered && (
                            <circle
                              cx={p.x}
                              cy={p.yStudent}
                              r="10"
                              className="fill-indigo-500/20 stroke-transparent animate-ping"
                            />
                          )}
                          <circle
                            cx={p.x}
                            cy={p.yStudent}
                            r={isHovered ? "6.5" : "5"}
                            className="fill-indigo-700 stroke-white cursor-pointer transition-all duration-150 shadow-sm"
                            strokeWidth="1.5"
                            onMouseMove={(e) => handleNodeMouseMove(p, e)}
                            onMouseLeave={() => setHoveredNode(null)}
                          />
                        </g>
                      )}

                      {/* Task text label on X axis */}
                      <text
                        x={p.x}
                        y={svgHeight - padding.bottom + 15}
                        textAnchor="middle"
                        className="text-[9px] font-mono font-extrabold fill-slate-500 uppercase tracking-tight"
                      >
                        {p.label}
                      </text>
                      
                      <text
                        x={p.x}
                        y={svgHeight - padding.bottom + 26}
                        textAnchor="middle"
                        className="text-[7px] font-medium fill-slate-400 capitalize"
                      >
                        {p.type === 'ww' ? 'Written' : 'Perf'}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Graphical Tooltip Node Display */}
              {hoveredNode && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${tooltipPos.x + 15}px`,
                    top: `${tooltipPos.y - 75}px`,
                  }}
                  className="pointer-events-none bg-slate-900 border border-slate-750 text-white rounded-xl shadow-xl p-3 z-30 w-56 text-[10px] leading-tight space-y-1.5 filter backdrop-blur-xs font-sans border border-slate-800"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <span className="font-extrabold text-white tracking-tight uppercase">{hoveredNode.fullName}</span>
                    <span className={`text-[7px] px-1.5 py-0.5 rounded font-black uppercase text-center ${hoveredNode.type === 'ww' ? 'bg-indigo-500/20 text-indigo-300' : 'bg-teal-500/20 text-teal-300'}`}>
                      {hoveredNode.type === 'ww' ? 'Written' : 'Performance'}
                    </span>
                  </div>

                  <div className="font-mono space-y-1">
                    {/* Raw score student display */}
                    {activeStudent ? (
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="text-slate-400 font-bold">Student Score:</span>
                        {hoveredNode.studentRaw !== null ? (
                          <span className="font-blacks text-white">
                            {hoveredNode.studentRaw} / {hoveredNode.maxScore} ({hoveredNode.studentPct}%)
                          </span>
                        ) : (
                          <span className="text-slate-500 italic">No score encoded</span>
                        )}
                      </div>
                    ) : null}

                    {/* Class average track */}
                    <div className="flex items-center justify-between text-slate-200">
                      <span className="text-slate-400 font-bold">Class Average:</span>
                      <span className="font-black text-white">
                        {hoveredNode.classRaw} / {hoveredNode.maxScore} ({hoveredNode.classPct}%)
                      </span>
                    </div>

                    {/* Calculated deviation status */}
                    {activeStudent && hoveredNode.studentPct !== null && (
                      <div className="flex items-center justify-between border-t border-white/5 pt-1 mt-1 text-[9px]">
                        <span className="text-slate-400">Deviation:</span>
                        {(() => {
                          const diff = hoveredNode.studentPct - hoveredNode.classPct;
                          const sign = diff >= 0 ? '+' : '';
                          const textCol = diff >= 0 ? 'text-emerald-400' : 'text-rose-450 text-rose-400';
                          return (
                            <span className={`font-black ${textCol}`}>
                              {sign}{diff.toFixed(1)}% {diff >= 0 ? 'above avg' : 'below avg'}
                            </span>
                          );
                        })()}
                      </div>
                    )}

                    {/* Date Conducted info */}
                    {hoveredNode.date && (
                      <div className="text-[8px] text-slate-400 flex items-center gap-1.5 pt-1 mt-0.5 font-sans justify-center">
                        <Calendar size={8} />
                        <span>Given Date: {hoveredNode.date}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Analytical Text Report Info Column */}
          <div className="bg-slate-50 border border-gray-150 rounded-xl p-4.5 space-y-4 order-first md:order-first">
            <div className="flex items-center gap-1.5 text-xs text-indigo-705 text-indigo-700 font-extrabold uppercase tracking-wide">
              <Award size={14} />
              <span>Assessment Learning Feedback</span>
            </div>

            {/* If no student selected */}
            {!activeStudent ? (
              <div className="space-y-4 py-4 text-center">
                <Users size={28} className="text-slate-300 mx-auto" />
                <div className="space-y-1">
                  <p className="text-xs text-slate-700 font-extrabold">Active View: Classroom Average Baseline</p>
                  <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                    Select any student from the top menu dropdown to view their individual relative learning profile instantly!
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs leading-relaxed text-slate-600">
                
                {/* Score summary cards */}
                <div className="flex items-center gap-4 bg-white p-4 border border-gray-200 rounded-xl">
                  {activeStudent.avatar ? (
                    <img 
                      src={activeStudent.avatar} 
                      alt={activeStudent.name} 
                      className="w-20 h-20 rounded-full border-2 border-gray-150 object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-extrabold border-2 border-gray-150 uppercase text-2xl shrink-0">
                      {activeStudent.name.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1">
                    <h4 className="font-extrabold text-slate-800 text-lg break-words leading-tight">{activeStudent.name}</h4>
                    <p className="text-xs text-indigo-500 font-bold uppercase tracking-wider mt-1 font-mono">
                      Student ID: {activeStudent.id}
                    </p>
                  </div>
                </div>

                {/* Growth Statistics Block */}
                {trajectoryReport && (
                  <div className="space-y-3.5">
                    {/* Acceleration Indicator */}
                    <div className="bg-white px-3 py-2.5 border border-gray-200 rounded-xl flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[9px] uppercase font-mono font-bold text-slate-400 block tracking-wider">Learning Curve Velocity</span>
                        <span className="text-xs font-black text-slate-800 mt-0.5 block flex items-center gap-1">
                          {trajectoryReport.trend === 'improving' ? "🚀 Accelerating" : trajectoryReport.trend === 'declining' ? "⚠️ Lagging Velocity" : "⭐ Uniform Steady"}
                        </span>
                      </div>
                      
                      <div className="shrink-0">
                        {trajectoryReport.slope !== 0 ? (
                          <span className={`text-[11px] font-black font-mono px-2 py-1 rounded-lg flex items-center gap-0.5 ${trajectoryReport.trend === 'improving' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                            {trajectoryReport.trend === 'improving' ? <TrendingUpIcon size={12} /> : <TrendingDown size={12} />}
                            {trajectoryReport.slope > 0 ? '+' : ''}{trajectoryReport.slope.toFixed(0)}%
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                            0.0%
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Progress score badges comparison */}
                    <div className="grid grid-cols-2 gap-2 text-center text-[11px]">
                      <div className="bg-white p-2.5 border border-gray-150 rounded-xl space-y-0.5">
                        <span className="text-[9px] uppercase text-slate-400 font-mono font-bold block">Student Mean</span>
                        <span className="font-black text-slate-800 text-sm font-mono block">
                          {trajectoryReport.averagePct.toFixed(1)}%
                        </span>
                        {(() => {
                          const descVal = getDescriptor(trajectoryReport.averagePct);
                          return (
                            <span className="text-[8px] font-bold text-indigo-505 text-indigo-500 uppercase tracking-widest leading-none mt-1 block">
                              {descVal.label.split(' ')[0]}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="bg-white p-2.5 border border-gray-150 rounded-xl space-y-0.5">
                        <span className="text-[9px] uppercase text-slate-400 font-mono font-bold block">Class Mean</span>
                        <span className="font-black text-slate-800 text-sm font-mono block">
                          {trajectoryReport.classAveragePct.toFixed(1)}%
                        </span>
                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1 block">
                          Benchmark
                        </span>
                      </div>
                    </div>

                    {/* Narrative Growth Analysis Text */}
                    <div className="bg-indigo-900/30 rounded-xl p-4 border border-indigo-500/30 space-y-2 relative overflow-hidden">
                      <div className="absolute top-0 left-0 bottom-0 w-1 bg-indigo-500"></div>
                      <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-300 uppercase tracking-wide">
                        <Activity size={14} className="text-indigo-400" />
                        <span>Assessment Profile Insights</span>
                      </div>
                      <p className="text-sm text-indigo-200/90 leading-relaxed font-medium">
                        {trajectoryReport.status}
                      </p>
                    </div>

                    {/* Remedial Recommendation Tips */}
                    <div className="bg-amber-900/20 rounded-xl p-4 border border-amber-500/30 space-y-3 relative overflow-hidden">
                      <div className="absolute top-0 left-0 bottom-0 w-1 bg-amber-500"></div>
                      <div className="flex items-center gap-1.5 text-amber-300 font-bold uppercase text-xs tracking-wide">
                        <Sparkles size={14} className="text-amber-400 shrink-0" />
                        <span>Actionable Pedagogical Advice</span>
                      </div>
                      
                      {trajectoryReport.averagePct >= 90 ? (
                        <div className="flex gap-2.5 text-amber-100/80 text-sm leading-relaxed">
                          <CheckCircle2 size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>Student displays outstanding concept mastery. Provide academic extension projects, higher-order thinking (HOTS) questions, or peer-mentoring roles.</span>
                        </div>
                      ) : trajectoryReport.averagePct >= 75 ? (
                        <div className="flex gap-2.5 text-amber-100/80 text-sm leading-relaxed">
                          <CheckCircle2 size={18} className="text-amber-400 shrink-0 mt-0.5" />
                          <span>Steady passing performance. Focus on weak performance tags and task details. Daily revisions suggested to ascend to high mastery bracket.</span>
                        </div>
                      ) : (
                        <div className="flex gap-2.5 text-amber-100/80 text-sm leading-relaxed">
                          <AlertTriangle size={18} className="text-rose-400 shrink-0 mt-0.5" />
                          <span>Performance falling below passing standards. Initiate targeted remedial lessons, simplify tasks instructions, and run micro-coaching sessions on performance scores.</span>
                        </div>
                      )}
                    </div>

                  </div>
                )}
                
              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
