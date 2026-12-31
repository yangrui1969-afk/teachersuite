import { useState, useMemo, useEffect } from 'react';
import { Classroom, Test, Question, Student } from '../types';
import { 
  TrendingUp, 
  ArrowRight, 
  Award, 
  HelpCircle, 
  RefreshCw, 
  Sparkles, 
  BookOpen, 
  Users, 
  CheckCircle2, 
  ArrowUpRight, 
  Search, 
  Info,
  Layers,
  Percent,
  Check,
  AlertCircle
} from 'lucide-react';

interface PrePostComparisonProps {
  classrooms: Classroom[];
  tests: Test[];
  selectedClassroom: Classroom | null;
  onSelectClassroom: (classroom: Classroom | null) => void;
}

export default function PrePostComparison({
  classrooms,
  tests,
  selectedClassroom,
  onSelectClassroom
}: PrePostComparisonProps) {
  // Local active selections
  const [selectedPreTestId, setSelectedPreTestId] = useState<string>('');
  const [selectedPostTestId, setSelectedPostTestId] = useState<string>('');
  
  // Search state for students
  const [studentSearch, setStudentSearch] = useState('');
  
  // Active inner tab for comparative workspace
  const [activeSubTab, setActiveSubTab] = useState<'students' | 'topics' | 'items'>('students');

  // Filter tests by school year if needed, or list all
  const filteredTests = useMemo(() => {
    // If classroom has a schoolYear, prioritize matching tests from the same school year
    if (selectedClassroom?.schoolYear) {
      const matched = tests.filter(t => t.schoolYear === selectedClassroom.schoolYear);
      if (matched.length > 0) return matched;
    }
    return tests;
  }, [tests, selectedClassroom]);

  // Set default pre/post selections when classroom or tests change
  useEffect(() => {
    if (filteredTests.length > 0) {
      // Look for a test containing diagnostic/pre/pretest
      const preMatch = filteredTests.find(t => 
        t.title.toLowerCase().includes('pre') || 
        t.title.toLowerCase().includes('diagnostic') || 
        t.id.toLowerCase().includes('s1')
      ) || filteredTests[0];

      // Look for a test containing post/exam/term/posttest or just a different test
      const postMatch = filteredTests.find(t => 
        (t.title.toLowerCase().includes('post') || 
         t.title.toLowerCase().includes('exam') || 
         t.title.toLowerCase().includes('posttest') ||
         t.id.toLowerCase().includes('exam')) && 
        t.id !== preMatch.id
      ) || filteredTests[Math.min(1, filteredTests.length - 1)] || filteredTests[0];

      setSelectedPreTestId(preMatch?.id || '');
      setSelectedPostTestId(postMatch?.id || '');
    }
  }, [selectedClassroom?.id, filteredTests]);

  // Retrieve test objects
  const preTest = useMemo(() => {
    return tests.find(t => t.id === selectedPreTestId) || null;
  }, [tests, selectedPreTestId]);

  const postTest = useMemo(() => {
    return tests.find(t => t.id === selectedPostTestId) || null;
  }, [tests, selectedPostTestId]);

  // Auto-Match trigger logic
  const handleAutoMatch = () => {
    if (!selectedClassroom || filteredTests.length < 2) return;

    // Scan for smart heuristics
    const sorted = [...filteredTests].sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    
    // Heuristic 1: If we have pretest/posttest labeled
    const decPre = sorted.find(t => t.title.toLowerCase().includes('pre') || t.title.toLowerCase().includes('diagn'));
    const decPost = sorted.find(t => t.title.toLowerCase().includes('post') || t.title.toLowerCase().includes('exam') || t.title.toLowerCase().includes('summative 2'));

    if (decPre && decPost && decPre.id !== decPost.id) {
      setSelectedPreTestId(decPre.id);
      setSelectedPostTestId(decPost.id);
      return;
    }

    // Heuristic 2: Match by term sequence (S1 vs Exam, or S1 vs S2)
    const s1 = sorted.find(t => t.id.includes('s1') || t.title.includes('1'));
    const s2 = sorted.find(t => t.id.includes('exam') || t.id.includes('s2') || t.title.includes('Exam') || t.title.includes('2'));
    if (s1 && s2 && s1.id !== s2.id) {
      setSelectedPreTestId(s1.id);
      setSelectedPostTestId(s2.id);
    }
  };

  // Helper score computation for a single student on a given test
  const calculateStudentPct = (student: Student, testObj: Test | null) => {
    if (!testObj || testObj.questions.length === 0) return 0;
    let correctCount = 0;
    testObj.questions.forEach(q => {
      const resp = student.responses[q.id];
      if (resp && resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
        correctCount += 1;
      }
    });
    return (correctCount / testObj.questions.length) * 100;
  };

  const calculateStudentScore = (student: Student, testObj: Test | null) => {
    if (!testObj) return 0;
    let correctCount = 0;
    testObj.questions.forEach(q => {
      const resp = student.responses[q.id];
      if (resp && resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
        correctCount += 1;
      }
    });
    return correctCount;
  };

  // Main Comparative Metrics computations
  const comparativeMetrics = useMemo(() => {
    if (!selectedClassroom || !preTest || !postTest) return null;

    const studentScores = selectedClassroom.students.map(student => {
      const preScore = calculateStudentScore(student, preTest);
      const prePct = preTest.questions.length > 0 ? (preScore / preTest.questions.length) * 100 : 0;
      
      const postScore = calculateStudentScore(student, postTest);
      const postPct = postTest.questions.length > 0 ? (postScore / postTest.questions.length) * 100 : 0;
      
      const deltaPct = postPct - prePct;
      
      // Hake Normalized Gain computation: g = (post% - pre%) / (100% - pre%)
      // If pre% is 100% and post% was 100%, code gain as 1 (complete mastery maintained).
      let hakeGain = 0;
      if (prePct >= 100) {
        hakeGain = postPct >= 100 ? 1 : (postPct - 100) / 0.001; // negative gain representation
      } else {
        hakeGain = (postPct - prePct) / (100 - prePct);
      }

      return {
        studentId: student.id,
        studentName: student.name,
        gender: student.gender || 'Male',
        preScore,
        prePct,
        postScore,
        postPct,
        deltaPct,
        hakeGain
      };
    });

    const studentCount = selectedClassroom.students.length;
    if (studentCount === 0) return null;

    const totalPrePctSum = studentScores.reduce((sum, s) => sum + s.prePct, 0);
    const totalPostPctSum = studentScores.reduce((sum, s) => sum + s.postPct, 0);

    const averagePrePct = totalPrePctSum / studentCount;
    const averagePostPct = totalPostPctSum / studentCount;
    const classDeltaPct = averagePostPct - averagePrePct;

    // Class average Hake Gain (calculating from averages is standard: <g> = (postMean% - preMean%) / (100 - preMean%))
    let classHakeGain = 0;
    if (averagePrePct >= 100) {
      classHakeGain = averagePostPct >= 100 ? 1 : 0;
    } else {
      classHakeGain = classDeltaPct / (100 - averagePrePct);
    }

    // Pass counts comparison (standard pass target is 75%)
    const passThreshold = 75;
    const prePassCount = studentScores.filter(s => s.prePct >= passThreshold).length;
    const postPassCount = studentScores.filter(s => s.postPct >= passThreshold).length;

    // Student Improvement rate
    const improvedCount = studentScores.filter(s => s.deltaPct > 0).length;
    const improvementRate = (improvedCount / studentCount) * 100;

    return {
      studentScores,
      averagePrePct,
      averagePostPct,
      classDeltaPct,
      classHakeGain,
      prePassCount,
      postPassCount,
      improvementRate,
      improvedCount,
      studentCount
    };
  }, [selectedClassroom, preTest, postTest]);

  // Topic Level Gap Closure analysis
  const topicsAnalysis = useMemo(() => {
    if (!selectedClassroom || !preTest || !postTest) return [];

    // Extract all unique topics or competencies from both tests
    const allTopics = new Set<string>();
    preTest.questions.forEach(q => { if (q.topic) allTopics.add(q.topic); });
    postTest.questions.forEach(q => { if (q.topic) allTopics.add(q.topic); });

    const arrayTopics = Array.from(allTopics);

    return arrayTopics.map(topic => {
      const preQuestions = preTest.questions.filter(q => q.topic === topic);
      const postQuestions = postTest.questions.filter(q => q.topic === topic);

      // Skip analysis for this topic if not present in either test
      if (preQuestions.length === 0 && postQuestions.length === 0) return null;

      // Calculate class average percentage correct on pre questions
      let preCorrectPctSum = 0;
      let preCount = 0;
      if (preQuestions.length > 0) {
        selectedClassroom.students.forEach(student => {
          let stCorr = 0;
          preQuestions.forEach(q => {
            const resp = student.responses[q.id];
            if (resp && resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
              stCorr += 1;
            }
          });
          preCorrectPctSum += (stCorr / preQuestions.length) * 100;
        });
        preCount = preCorrectPctSum / selectedClassroom.students.length;
      }

      // Calculate class average percentage correct on post questions
      let postCorrectPctSum = 0;
      let postCount = 0;
      if (postQuestions.length > 0) {
        selectedClassroom.students.forEach(student => {
          let stCorr = 0;
          postQuestions.forEach(q => {
            const resp = student.responses[q.id];
            if (resp && resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
              stCorr += 1;
            }
          });
          postCorrectPctSum += (stCorr / postQuestions.length) * 100;
        });
        postCount = postCorrectPctSum / selectedClassroom.students.length;
      }

      // If a topic is only in one test, handle it gracefully
      const isShared = preQuestions.length > 0 && postQuestions.length > 0;
      const progress = isShared ? (postCount - preCount) : postQuestions.length > 0 ? postCount : -preCount;

      let gapStatus: 'closed' | 'improving' | 'persistent' | 'untested' = 'untested';
      if (isShared) {
        if (postCount >= 75) gapStatus = 'closed';
        else if (progress > 10) gapStatus = 'improving';
        else gapStatus = 'persistent';
      } else if (postQuestions.length > 0) {
        gapStatus = postCount >= 75 ? 'closed' : 'improving';
      }

      return {
        topic,
        preQuestionsCount: preQuestions.length,
        postQuestionsCount: postQuestions.length,
        preMasteryPct: preQuestions.length > 0 ? preCount : null,
        postMasteryPct: postQuestions.length > 0 ? postCount : null,
        progress,
        isShared,
        gapStatus
      };
    }).filter(Boolean) as {
      topic: string;
      preQuestionsCount: number;
      postQuestionsCount: number;
      preMasteryPct: number | null;
      postMasteryPct: number | null;
      progress: number;
      isShared: boolean;
      gapStatus: 'closed' | 'improving' | 'persistent' | 'untested';
    }[];
  }, [selectedClassroom, preTest, postTest]);

  // Item Level Success Rate comparison
  const itemsComparison = useMemo(() => {
    if (!selectedClassroom || !preTest || !postTest) return [];

    // We compare items by natural indexing (Item 1 on Pre vs Item 1 on Post), 
    // or if they have matching question IDs we match them exactly.
    const maxItems = Math.max(preTest.questions.length, postTest.questions.length);
    const comparisonList = [];

    for (let i = 0; i < maxItems; i++) {
      const preQ = preTest.questions[i] || null;
      const postQ = postTest.questions[i] || null;

      let preCorrectPct = 0;
      if (preQ) {
        const correctCount = selectedClassroom.students.filter(student => {
          const r = student.responses[preQ.id];
          return r && r.trim().toUpperCase() === preQ.correctResponse.toUpperCase().trim();
        }).length;
        preCorrectPct = (correctCount / selectedClassroom.students.length) * 100;
      }

      let postCorrectPct = 0;
      if (postQ) {
        const correctCount = selectedClassroom.students.filter(student => {
          const r = student.responses[postQ.id];
          return r && r.trim().toUpperCase() === postQ.correctResponse.toUpperCase().trim();
        }).length;
        postCorrectPct = (correctCount / selectedClassroom.students.length) * 100;
      }

      comparisonList.push({
        index: i + 1,
        preQ,
        postQ,
        preCorrectPct: preQ ? preCorrectPct : null,
        postCorrectPct: postQ ? postCorrectPct : null,
        diff: (preQ && postQ) ? (postCorrectPct - preCorrectPct) : 0
      });
    }

    return comparisonList;
  }, [selectedClassroom, preTest, postTest]);

  // Hake Gain Badging helpers
  const getHakeGainInterpretation = (g: number) => {
    if (g >= 0.70) return { label: "High Gain Impact", style: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40", desc: "Superb instruction! Students bridged over 70% of their initial learning gaps." };
    if (g >= 0.30) return { label: "Medium Gain Impact", style: "bg-indigo-500/20 text-indigo-400 border border-indigo-500/40", desc: "Solid improvement. Effective learning cycle bridging 30% to 70% of diagnostic gaps." };
    if (g > 0) return { label: "Low Gain Impact", style: "bg-amber-500/20 text-amber-400 border border-amber-500/40", desc: "Modest gain. Might require additional remediation worksheets or reviewing item alignment." };
    if (g === 0) return { label: "No Change", style: "bg-gray-500/20 text-gray-400 border border-gray-500/40", desc: "No measurable shift in overall score percentages." };
    return { label: "Negative Gain Shift", style: "bg-rose-500/20 text-rose-400 border border-rose-500/40", desc: "Average percentage dropped on posttest. Urgent intervention on curriculum topics needed." };
  };

  // Filter students by search
  const filteredStudents = useMemo(() => {
    if (!comparativeMetrics) return [];
    return comparativeMetrics.studentScores.filter(s => 
      s.studentName.toLowerCase().includes(studentSearch.toLowerCase())
    );
  }, [comparativeMetrics, studentSearch]);

  if (!selectedClassroom) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 font-sans shadow-lg">
        <Users size={32} className="mx-auto text-indigo-500 mb-3 animate-pulse" />
        <h3 className="text-base font-bold text-white mb-1">Pre/Post Test Comparative Analysis</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Select or create an active Classroom in the sidebar to review diagnostic learning gaps and measure instructional mastery growth cycles.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Information Widget */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
          <TrendingUp size={110} className="text-indigo-500" />
        </div>
        
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 text-[10px] font-mono font-bold tracking-widest uppercase bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 rounded-full">
                Comparative Analytics Panel
              </span>
              {selectedClassroom.schoolYear && (
                <span className="px-2 py-0.5 text-[9px] font-bold bg-slate-850 text-slate-350 border border-slate-800 rounded">
                  {selectedClassroom.schoolYear}
                </span>
              )}
            </div>
            <h1 className="text-xl lg:text-2xl font-black text-white font-sans tracking-tight">
              Pre vs. Post Test Comparative Diagnosis
            </h1>
            <p className="text-xs text-slate-400 font-medium">
              Analyze bridging progress, item discrimination shifted curves, and normalized Hake gains for <span className="text-indigo-400 font-bold">{selectedClassroom.name}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleAutoMatch}
              className="px-4 py-2 bg-indigo-650 hover:bg-indigo-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap active:scale-95"
              title="Automatically match tests by name"
            >
              <Sparkles size={13} />
              <span>Auto-Match Tests</span>
            </button>
          </div>
        </div>

        {/* Diagnostic Matching Selectors Box */}
        <div className="mt-6 p-4 bg-slate-950/60 border border-slate-850 rounded-xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
          {/* Pre Test field selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              <span>Select Pre-Test / Diagnostic:</span>
            </label>
            <select
              value={selectedPreTestId}
              onChange={(e) => setSelectedPreTestId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-bold text-slate-200 outline-none focus:border-indigo-500 cursor-pointer transition-all"
            >
              {filteredTests.map(t => (
                <option key={`pre-${t.id}`} value={t.id}>
                  {t.title} ({t.questions.length} items)
                </option>
              ))}
              {filteredTests.length === 0 && <option value="">No tests available</option>}
            </select>
          </div>

          {/* Indicator link arrow for desktop */}
          <div className="hidden lg:flex items-center justify-center pb-2.5 text-slate-600">
            <ArrowRight size={20} className="animate-pulse" />
          </div>

          {/* Post Test field selector */}
          <div className="space-y-1.5">
            <label className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              <span>Select Post-Test / Summative:</span>
            </label>
            <select
              value={selectedPostTestId}
              onChange={(e) => setSelectedPostTestId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-xs font-bold text-slate-200 outline-none focus:border-indigo-500 cursor-pointer transition-all"
            >
              {filteredTests.map(t => (
                <option key={`post-${t.id}`} value={t.id}>
                  {t.title} ({t.questions.length} items)
                </option>
              ))}
              {filteredTests.length === 0 && <option value="">No tests available</option>}
            </select>
          </div>
        </div>
      </div>

      {/* Warning if no comparative pairs exist */}
      {(!preTest || !postTest || preTest.id === postTest.id) && (
        <div className="p-5 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-xl flex items-start gap-3">
          <AlertCircle className="shrink-0 mt-0.5" size={16} />
          <div className="space-y-1 text-xs leading-relaxed">
            <p className="font-bold">Select Different Tests to Analyze</p>
            <p className="text-slate-350">
              Please select two different tests from the dropdowns above to compare pre-instruction diagnostics with post-instruction summative mastery. Click on <strong>"Auto-Match Tests"</strong> above to help align them.
            </p>
          </div>
        </div>
      )}

      {/* 2. Visual Comparative Statistics Cards Row */}
      {comparativeMetrics && preTest && postTest && preTest.id !== postTest.id && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* CARD 1: Pre-Test Average MPS */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col gap-2 relative overflow-hidden shadow-md">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Pre-test class Mean %</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-amber-500 font-mono">
                  {comparativeMetrics.averagePrePct.toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-500 font-bold font-mono">
                  ({preTest.questions.length} items)
                </span>
              </div>
              <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden mt-1">
                <div 
                  className="bg-amber-500 h-full rounded-full transition-all" 
                  style={{ width: `${comparativeMetrics.averagePrePct}%` }}
                ></div>
              </div>
              <span className="text-[9px] text-slate-400 font-medium italic mt-1 leading-normal">
                Class average diagnostic performance level.
              </span>
            </div>

            {/* CARD 2: Post-Test Average MPS */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col gap-2 relative overflow-hidden shadow-md">
              <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Post-test class Mean %</span>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-black text-emerald-400 font-mono">
                  {comparativeMetrics.averagePostPct.toFixed(1)}%
                </span>
                <span className="text-[10px] text-slate-500 font-bold font-mono">
                  ({postTest.questions.length} items)
                </span>
              </div>
              <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden mt-1">
                <div 
                  className="bg-emerald-400 h-full rounded-full transition-all" 
                  style={{ width: `${comparativeMetrics.averagePostPct}%` }}
                ></div>
              </div>
              <div className="flex items-center gap-1 mt-1">
                <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-500/10 px-1 py-0.2 rounded font-mono">
                  +{comparativeMetrics.classDeltaPct.toFixed(1)}%
                </span>
                <span className="text-[9px] text-slate-400 font-medium">overall growth</span>
              </div>
            </div>

            {/* CARD 3: Hake's Gain Score Impact */}
            <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl flex flex-col gap-1 shadow-md col-span-1 md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">Hake's Normalized Gain (g)</span>
                <span className={`text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded-full border ${getHakeGainInterpretation(comparativeMetrics.classHakeGain).style}`}>
                  {getHakeGainInterpretation(comparativeMetrics.classHakeGain).label}
                </span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-3xl font-extrabold text-indigo-400 font-mono">
                  {comparativeMetrics.classHakeGain.toFixed(2)}
                </span>
                <div className="text-[10px] text-slate-400 leading-tight">
                  <p className="font-bold">Bridged Gaps Rate</p>
                  <p className="text-slate-500 font-medium">({(comparativeMetrics.classHakeGain * 100).toFixed(0)}% of possible improvement achieved)</p>
                </div>
              </div>
              <p className="text-[10px] leading-relaxed text-slate-350 mt-1 pb-1.5 border-t border-slate-800/60 pt-1.5 font-medium">
                {getHakeGainInterpretation(comparativeMetrics.classHakeGain).desc}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Secondary stat strip: Improvement metrics */}
            <div className="bg-slate-900/60 p-4 border border-slate-850 rounded-xl leading-relaxed flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs text-slate-400 font-bold">Class Gaps Bridged Rate</p>
                <p className="text-[10px] text-slate-500 font-semibold font-sans">Students demonstrating diagnostic growth.</p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-lg font-black text-indigo-400 font-mono">{comparativeMetrics.improvementRate.toFixed(0)}%</p>
                  <p className="text-[9px] text-slate-500 font-mono font-bold">({comparativeMetrics.improvedCount}/{comparativeMetrics.studentCount} students)</p>
                </div>
                <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-lg">
                  <TrendingUp size={16} />
                </div>
              </div>
            </div>

            {/* Secondary stat strip: Passing Rate Expansion */}
            <div className="bg-slate-900/60 p-4 border border-slate-850 rounded-xl leading-relaxed flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs text-slate-400 font-bold">Mastery Passing Threshold Shift (🛡️ 75%)</p>
                <p className="text-[10px] text-slate-500 font-semibold font-sans">Students satisfying high performance criterion.</p>
              </div>
              <div className="flex items-center gap-3 font-mono">
                <div className="text-right">
                  <p className="text-base font-extrabold text-slate-300">
                    <span className="text-amber-500 font-black">{comparativeMetrics.prePassCount}</span>
                    <span className="mx-1.5 text-slate-500">→</span>
                    <span className="text-emerald-400 font-black">{comparativeMetrics.postPassCount}</span>
                  </p>
                  <p className="text-[9px] text-slate-500 font-bold uppercase">Pre to Post passing shift</p>
                </div>
                <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
                  <Award size={16} />
                </div>
              </div>
            </div>
          </div>

          {/* 3. Sub-Tab Workspace Selector (Students, Topics, Item analysis) */}
          <div className="bg-slate-900 border border-slate-800 p-1.5 rounded-xl flex items-center gap-1 shadow-sm">
            {[
              { id: 'students', label: "Student Gains Ledger", count: comparativeMetrics.studentScores.length },
              { id: 'topics', label: "Competency Bridging analysis", count: topicsAnalysis.length },
              { id: 'items', label: "Item-by-Item correct shifts", count: itemsComparison.length }
            ].map((stb) => {
              const isSel = activeSubTab === stb.id;
              return (
                <button
                  key={stb.id}
                  onClick={() => setActiveSubTab(stb.id as any)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 text-xs font-bold transition-all rounded-lg cursor-pointer ${
                    isSel 
                      ? 'bg-indigo-600 font-black text-white shadow-3xs' 
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <span>{stb.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${isSel ? 'bg-indigo-700 font-black text-indigo-50' : 'bg-slate-800'}`}>
                    {stb.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* SUB-TAB 1: STUDENTS LEDGER */}
          {activeSubTab === 'students' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg space-y-4 pt-5 pb-2">
              {/* Filter Row */}
              <div className="px-5 flex items-center justify-between gap-4 flex-col sm:flex-row">
                <div className="space-y-1">
                  <h3 className="font-extrabold text-white text-sm font-sans tracking-tight">Student-by-Student Gains Analysis</h3>
                  <p className="text-[11px] text-slate-400 font-medium">Analyze point shift, individual gain indexes, and visual progression meters.</p>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                  <input
                    type="text"
                    className="w-full bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 outline-none transition-all placeholder:text-slate-600"
                    placeholder="Search student ledger..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                  />
                </div>
              </div>

              {/* Ledger Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse table-auto">
                  <thead>
                    <tr className="bg-slate-950/60 text-[10px] font-mono font-bold tracking-wider text-slate-500 uppercase border-y border-slate-850">
                      <th className="py-3 px-5">Student Name</th>
                      <th className="py-3 px-3 text-center w-24">Pre-test (Diagnostic)</th>
                      <th className="py-3 px-1 text-center w-8"></th>
                      <th className="py-3 px-3 text-center w-24">Post-test (Summative)</th>
                      <th className="py-3 px-4 text-center w-24">Points shift</th>
                      <th className="py-3 px-4 text-center w-28">Hake Normalized Gain</th>
                      <th className="py-3 px-5 text-center min-w-[150px]">Bridging Progress Visualizer</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-850/60 text-xs">
                    {filteredStudents.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500 font-mono font-medium">
                          No students matched index filters or search query.
                        </td>
                      </tr>
                    ) : (
                      filteredStudents.map((st) => {
                        const isPos = st.deltaPct > 0;
                        const isZero = st.deltaPct === 0;
                        return (
                          <tr key={st.studentId} className="hover:bg-slate-850/20 group/row transition-all">
                            <td className="py-2.5 px-5 font-bold text-slate-200">
                              <div className="flex items-center gap-1.5">
                                <span>{st.studentName}</span>
                                <span className={`text-[8.5px] font-black px-1.5 py-0.5 rounded leading-none ${
                                  st.gender === 'Female' 
                                    ? 'bg-pink-500/20 text-pink-300 border border-pink-500/10' 
                                    : 'bg-sky-500/20 text-sky-300 border border-sky-500/10'
                                }`}>
                                  {st.gender === 'Female' ? '♀ F' : '♂ M'}
                                </span>
                              </div>
                            </td>
                            {/* Pre score info */}
                            <td className="py-2.5 px-3 text-center font-mono font-medium text-amber-500">
                              <span className="font-extrabold">{st.preScore}</span>
                              <span className="text-[10px] text-slate-600">/{preTest.questions.length}</span>
                              <span className="block text-[9px] text-slate-500">({st.prePct.toFixed(0)}%)</span>
                            </td>
                            {/* Direction Arrow */}
                            <td className="py-2.5 px-1 text-center text-slate-600 group-hover/row:text-slate-400 transition-colors">
                              <ArrowRight size={11} className="inline" />
                            </td>
                            {/* Post score info */}
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-emerald-400">
                              <span className="font-black">{st.postScore}</span>
                              <span className="text-[10px] text-slate-600">/{postTest.questions.length}</span>
                              <span className="block text-[9px] text-slate-400 font-medium">({st.postPct.toFixed(0)}%)</span>
                            </td>
                            {/* Delta Points/Percent */}
                            <td className="py-2.5 px-4 text-center font-mono">
                              <span className={`text-[11px] font-extrabold px-1.5 py-0.5 rounded-sm ${
                                isPos 
                                  ? 'bg-emerald-500/10 text-emerald-400' 
                                  : isZero 
                                    ? 'bg-slate-800 text-slate-400' 
                                    : 'bg-rose-500/10 text-rose-450 text-rose-400'
                              }`}>
                                {isPos ? '+' : ''}{st.deltaPct.toFixed(0)}%
                              </span>
                              <span className="block text-[9px] text-slate-500 font-semibold mt-0.5 font-sans">
                                {isPos ? 'improvement' : isZero ? 'no change' : 'decline'}
                              </span>
                            </td>
                            {/* Hake normalized score gain */}
                            <td className="py-2.5 px-4 text-center font-mono">
                              <span className={`text-xs font-black ${
                                st.hakeGain >= 0.70 
                                  ? 'text-emerald-400' 
                                  : st.hakeGain >= 0.30 
                                    ? 'text-indigo-400' 
                                    : st.hakeGain > 0 
                                      ? 'text-amber-500' 
                                      : 'text-rose-400'
                              }`}>
                                {st.hakeGain < 0 ? 'Negative' : st.hakeGain.toFixed(2)}
                              </span>
                              <span className="block text-[8.5px] font-bold text-slate-500 font-sans leading-none mt-0.5">
                                {st.hakeGain >= 0.70 ? 'High Gain' : st.hakeGain >= 0.30 ? 'Medium' : st.hakeGain > 0 ? 'Low' : 'Decline'}
                              </span>
                            </td>
                            {/* Visual Progress Sparkbar */}
                            <td className="py-2.5 px-5 select-none">
                              <div className="flex items-center gap-2">
                                <span className="text-[9px] font-mono text-amber-500 font-bold">{st.prePct.toFixed(0)}</span>
                                <div className="flex-1 bg-slate-950 h-2 rounded-full relative overflow-visible border border-slate-850">
                                  {/* Line showing pre-to-post gap */}
                                  <div 
                                    className={`absolute top-0 h-full rounded-full ${
                                      isPos ? 'bg-gradient-to-r from-amber-500 to-emerald-400' : 'bg-rose-600'
                                    }`}
                                    style={{ 
                                      left: `${Math.min(st.prePct, st.postPct)}%`, 
                                      width: `${Math.abs(st.deltaPct)}%` 
                                    }}
                                  ></div>
                                  {/* Dot showing pre score */}
                                  <div 
                                    className="absolute w-1.5 h-1.5 rounded-full bg-amber-500 top-1/2 -translate-y-1/2 border border-slate-900"
                                    style={{ left: `calc(${st.prePct}% - 3px)` }}
                                    title={`Diagnostic: ${st.prePct.toFixed(0)}%`}
                                  ></div>
                                  {/* Dot showing post score */}
                                  <div 
                                    className="absolute w-1.5 h-1.5 rounded-full bg-emerald-400 top-1/2 -translate-y-1/2 border border-slate-900"
                                    style={{ left: `calc(${st.postPct}% - 3px)` }}
                                    title={`Posttest Check: ${st.postPct.toFixed(0)}%`}
                                  ></div>
                                </div>
                                <span className="text-[9px] font-mono text-emerald-400 font-bold">{st.postPct.toFixed(0)}</span>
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
          )}

          {/* SUB-TAB 2: TOPICS BRIDGING */}
          {activeSubTab === 'topics' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-4">
              <div className="space-y-1">
                <h3 className="font-extrabold text-white text-sm font-sans tracking-tight">Competency Gap Analysis & Mapping</h3>
                <p className="text-[11px] text-slate-400 font-medium">Measure the effectiveness of corrective instructions across academic topics shared between diagnostic and evaluations.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 pt-2">
                {topicsAnalysis.map((ta, idx) => {
                  const hasGain = ta.progress > 0;
                  const hasLoss = ta.progress < 0;
                  return (
                    <div key={`ta-${idx}`} className="bg-slate-950/60 border border-slate-850 p-4.5 rounded-xl space-y-3 shadow-3xs hover:border-slate-800 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <p className="font-extrabold text-slate-200 text-xs font-sans tracking-tight leading-normal">
                            {ta.topic || "General Core Standards"}
                          </p>
                          <p className="text-[9.5px] text-slate-500 font-mono font-bold uppercase">
                            Questions: Pre ({ta.preQuestionsCount}) · Post ({ta.postQuestionsCount})
                          </p>
                        </div>
                        {ta.isShared ? (
                          <span className={`text-[9px] font-mono font-black uppercase px-2 py-0.5 rounded border ${
                            ta.gapStatus === 'closed' 
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                              : ta.gapStatus === 'improving'
                                ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                                : 'bg-rose-500/10 text-rose-450 text-rose-400 border-rose-500/20'
                          }`}>
                            {ta.gapStatus === 'closed' ? 'Closed Gap' : ta.gapStatus === 'improving' ? 'Improving' : 'Persistent Gap'}
                          </span>
                        ) : (
                          <span className="text-[9px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-450 border border-slate-850 text-slate-450 uppercase">
                            Single Assessment Reference
                          </span>
                        )}
                      </div>

                      <div className="space-y-2 pt-1">
                        {/* Progressive overlay gauge */}
                        <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                          <span className="text-amber-500">
                            Pre Mastery: {ta.preMasteryPct !== null ? `${ta.preMasteryPct.toFixed(0)}%` : 'N/A'}
                          </span>
                          <span className="text-emerald-400">
                            Post Mastery: {ta.postMasteryPct !== null ? `${ta.postMasteryPct.toFixed(0)}%` : 'N/A'}
                          </span>
                        </div>

                        {/* Visual stacked gauge background */}
                        <div className="relative bg-slate-900 h-2.5 border border-slate-850 rounded-full overflow-hidden flex">
                          {/* Pre-mastery indicator */}
                          {ta.preMasteryPct !== null && (
                            <div 
                              className="bg-amber-500/30 border-r border-amber-600/55 h-full opacity-70 transition-all absolute top-0 left-0" 
                              style={{ width: `${ta.preMasteryPct}%` }}
                            ></div>
                          )}

                          {/* Post-mastery indicator */}
                          {ta.postMasteryPct !== null && (
                            <div 
                              className="bg-emerald-500/80 h-full rounded-r transition-all" 
                              style={{ width: `${ta.postMasteryPct}%` }}
                            ></div>
                          )}
                        </div>

                        {/* Improvement index text */}
                        <div className="flex items-center justify-between pt-0.5">
                          <div className="flex items-center gap-1">
                            <span className={`text-[10px] font-mono font-black ${hasGain ? 'text-emerald-400' : hasLoss ? 'text-rose-400' : 'text-slate-400'}`}>
                              {hasGain ? `+${ta.progress.toFixed(0)}%` : `${ta.progress.toFixed(0)}%`}
                            </span>
                            <span className="text-[9.5px] text-slate-500 font-semibold font-sans">instructional shift</span>
                          </div>
                          
                          {ta.isShared && ta.gapStatus === 'closed' && (
                            <span className="text-[9px] text-emerald-500 font-bold flex items-center gap-0.5 font-sans animate-pulse">
                              <CheckCircle2 size={10} />
                              <span>Critical standard established</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SUB-TAB 3: ITEM BY ITEM CORRECT RATES */}
          {activeSubTab === 'items' && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-4">
              <div className="space-y-1">
                <h3 className="font-extrabold text-white text-sm font-sans tracking-tight">Index-by-Index Success Curve</h3>
                <p className="text-[11px] text-slate-400 font-medium">Compare the percentage of correct answers for each sequentially organized question to evaluate classroom structural growth.</p>
              </div>

              {/* Items Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-8 gap-3 pt-2">
                {itemsComparison.map((item) => {
                  const hasGain = item.diff > 0;
                  const formatDiff = item.diff > 0 ? `+${item.diff.toFixed(0)}%` : `${item.diff?.toFixed(0)}%`;
                  return (
                    <div 
                      key={`item-${item.index}`} 
                      className={`p-3 rounded-xl border flex flex-col gap-1.5 shadow-2xs font-mono text-center transition-all ${
                        item.diff > 15 
                          ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40' 
                          : item.diff < -5 
                            ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40'
                            : 'bg-slate-950/40 border-slate-850 hover:border-slate-800'
                      }`}
                    >
                      <span className="text-[10px] font-extrabold text-slate-400">ITEM #{item.index}</span>
                      
                      {/* Percent correct meters */}
                      <div className="space-y-1 pt-0.5">
                        <div className="flex items-center justify-between text-[9px] font-bold">
                          <span className="text-amber-500">Pre:</span>
                          <span className="text-slate-300">{item.preCorrectPct !== null ? `${item.preCorrectPct.toFixed(0)}%` : '—'}</span>
                        </div>
                        <div className="flex items-center justify-between text-[9px] font-bold">
                          <span className="text-emerald-400">Post:</span>
                          <span className="text-slate-200">{item.postCorrectPct !== null ? `${item.postCorrectPct.toFixed(0)}%` : '—'}</span>
                        </div>
                      </div>

                      {/* Delta Indicator */}
                      <div className="border-t border-slate-800/80 pt-1.5 mt-1">
                        {item.preCorrectPct !== null && item.postCorrectPct !== null ? (
                          <div className="flex items-center justify-center gap-0.5">
                            <span className={`text-[10px] font-extrabold ${hasGain ? 'text-emerald-400' : item.diff === 0 ? 'text-slate-500' : 'text-rose-450 text-rose-400'}`}>
                              {formatDiff}
                            </span>
                            <span className="text-[8.5px] scale-90 font-sans text-slate-500 leading-none">shift</span>
                          </div>
                        ) : (
                          <span className="text-[8.5px] text-slate-600 font-sans leading-none">incomplete</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
