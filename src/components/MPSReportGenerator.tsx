import { useState, useMemo } from 'react';
import { Classroom, Test, TestStatistics, ItemMetric } from '../types';
import { FileText, Award, Percent, BookOpen, AlertCircle, HelpCircle, CheckCircle, TrendingUp, Sliders, Printer, Share2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface MPSReportGeneratorProps {
  classroom: Classroom;
  test: Test;
  statistics: TestStatistics;
  metrics: ItemMetric[];
}

export default function MPSReportGenerator({
  classroom,
  test,
  statistics,
  metrics,
}: MPSReportGeneratorProps) {
  const { profile, isSystemAdmin } = useAuth();
  const isDisplayOnly = useMemo(() => {
    return profile?.role === 'admin' && !isSystemAdmin;
  }, [profile, isSystemAdmin]);

  // Live states
  const [passingPercentage, setPassingPercentage] = useState(75); // e.g., 75% standard passing score passing rate
  const [copiedText, setCopiedText] = useState(false);

  // 1. Calculate MPS (Mean Percentage Score)
  const mpsVal = useMemo(() => {
    if (statistics.itemCount === 0) return 0;
    return (statistics.meanScore / statistics.itemCount) * 100;
  }, [statistics]);

  // 2. Student count breakdown by DepEd Deponent Mastery Scales (or standard metrics)
  const masteryGroups = useMemo(() => {
    let highlyMastered = 0; // 86% - 100%
    let closelyApproaching = 0; // 75% - 85%
    let movingTowards = 0; // 51% - 74%
    let lowMastery = 0; // 30% - 50%
    let veryLowMastery = 0; // 0% - 29%

    statistics.studentScores.forEach(student => {
      const pct = student.pctScore;
      if (pct >= 86) highlyMastered++;
      else if (pct >= 75) closelyApproaching++;
      else if (pct >= 51) movingTowards++;
      else if (pct >= 30) lowMastery++;
      else veryLowMastery++;
    });

    const total = statistics.studentCount || 1;

    return [
      { key: "high", label: "Highly Mastered (86-100%)", count: highlyMastered, pct: (highlyMastered / total) * 100, color: "bg-emerald-500", text: "text-emerald-700", border: "border-emerald-100" },
      { key: "close", label: "Closely Approaching (75-85%)", count: closelyApproaching, pct: (closelyApproaching / total) * 100, color: "bg-teal-500", text: "text-teal-700", border: "border-teal-100" },
      { key: "towards", label: "Moving Towards (51-74%)", count: movingTowards, pct: (movingTowards / total) * 100, color: "bg-amber-500", text: "text-amber-700", border: "border-amber-100" },
      { key: "low", label: "Low Mastery (30-50%)", count: lowMastery, pct: (lowMastery / total) * 100, color: "bg-orange-500", text: "text-orange-700", border: "border-orange-100" },
      { key: "verylow", label: "Very Low Mastery (<30%)", count: veryLowMastery, pct: (veryLowMastery / total) * 100, color: "bg-rose-500", text: "text-rose-700", border: "border-rose-100" }
    ];
  }, [statistics]);

  // 3. Dynamic Passing Rate based on selected slider value
  const passingRateInfo = useMemo(() => {
    const totalStudents = statistics.studentCount;
    if (totalStudents === 0) return { passed: 0, rate: 0 };

    const passingCount = statistics.studentScores.filter(s => s.pctScore >= passingPercentage).length;
    const rate = (passingCount / totalStudents) * 100;

    return {
      passed: passingCount,
      rate
    };
  }, [statistics, passingPercentage]);

  // 4. Topic/Competency-wise MPS Analysis
  const topicReports = useMemo(() => {
    // Group variables
    const topicQuestionsMap: Record<string, typeof test.questions> = {};
    test.questions.forEach(q => {
      const topicName = q.topic || "Unassigned General Subject";
      if (!topicQuestionsMap[topicName]) {
        topicQuestionsMap[topicName] = [];
      }
      topicQuestionsMap[topicName].push(q);
    });

    const reportList = Object.entries(topicQuestionsMap).map(([topic, questions]) => {
      let totalCorrect = 0;
      const questionIds = new Set(questions.map(q => q.id));
      const topicItemCount = questions.length;

      // Compile correctness sums
      classroom.students.forEach(student => {
        questions.forEach(q => {
          const resp = student.responses[q.id] || '';
          if (resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
            totalCorrect++;
          }
        });
      });

      const totalResponsesPossible = topicItemCount * (classroom.students.length || 1);
      const topicMps = totalResponsesPossible > 0 ? (totalCorrect / totalResponsesPossible) * 100 : 0;

      // Qualitative evaluation
      let evaluation = "Needs Priority Remediation";
      let evalColor = "bg-rose-50 text-rose-700 border-rose-100";
      if (topicMps >= 86) {
        evaluation = "Highly Mastered (Exceptional)";
        evalColor = "bg-emerald-50 text-emerald-700 border-emerald-100";
      } else if (topicMps >= 75) {
        evaluation = "Closely Approaching (Optimal)";
        evalColor = "bg-teal-50 text-teal-700 border-teal-100";
      } else if (topicMps >= 51) {
        evaluation = "Average Mastery (Review Advised)";
        evalColor = "bg-amber-50 text-amber-700 border-amber-100";
      }

      return {
        topic,
        questionCount: topicItemCount,
        questionsList: questions,
        correctCount: totalCorrect,
        topicMps,
        evaluation,
        evalColor
      };
    });

    // Sort by Topic MPS descending
    return reportList.sort((a, b) => b.topicMps - a.topicMps);
  }, [classroom, test]);

  // Copy textual summary to clipboards
  const handleCopySummary = () => {
    const mpsLabel = mpsVal >= 75 ? 'Optimal Passing Status' : 'Needs Curricular Intervention';
    
    let summaryText = `====================================================\n`;
    summaryText += `MEAN PERCENT AGE SCORE (MPS) REPORT CARD\n`;
    summaryText += `====================================================\n`;
    summaryText += `Test: ${test.title}\n`;
    summaryText += `Class: ${classroom.name}\n`;
    summaryText += `Total Roster Size: ${statistics.studentCount} Students\n`;
    summaryText += `Question Items: ${statistics.itemCount} Items\n`;
    summaryText += `----------------------------------------------------\n`;
    summaryText += `Core MPS Score: ${mpsVal.toFixed(2)}% (${mpsLabel})\n`;
    summaryText += `Standard Deviation (SD): ${statistics.standardDeviation.toFixed(2)} items / ${(statistics.standardDeviation / (statistics.itemCount || 1) * 100).toFixed(1)}%\n`;
    summaryText += `Active Pass Rate (at ${passingPercentage}% Level): ${passingRateInfo.rate.toFixed(1)}% (${passingRateInfo.passed} of ${statistics.studentCount} passed)\n`;
    summaryText += `----------------------------------------------------\n`;
    summaryText += `MASTERY DISTRIBUTION:\n`;
    masteryGroups.forEach(grp => {
      summaryText += `- ${grp.label}: ${grp.count} student(s) (${grp.pct.toFixed(1)}%)\n`;
    });
    summaryText += `----------------------------------------------------\n`;
    summaryText += `TOPIC / COMPETENCY MPS LEADERSHIP REVIEWS:\n`;
    topicReports.forEach(rep => {
      summaryText += `- [${rep.topic}]: ${rep.topicMps.toFixed(1)}% MPS -- (${rep.evaluation})\n`;
    });
    summaryText += `====================================================\n`;

    navigator.clipboard.writeText(summaryText).then(() => {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2500);
    });
  };

  // Deped interpretation rules banner
  const mpsBenchmarkColor = mpsVal >= 86 
    ? "bg-emerald-500" 
    : mpsVal >= 75 
      ? "bg-teal-500" 
      : mpsVal >= 50 
        ? "bg-amber-500" 
        : "bg-rose-500";

  return (
    <div className="space-y-6 text-white">
      
      {/* Bento Row 1: Core metric spotlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* MPS main gauge */}
        <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 translate-x-8 -translate-y-8 bg-white/2 rounded-full z-0 pointer-events-none group-hover:scale-110 transition-transform duration-500" />
          
          <div className="z-10">
            <span className="text-[10px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-3 py-1 rounded-lg font-black uppercase tracking-widest font-mono">
              Primary Indicator
            </span>
            <h3 className="text-4xl font-black text-white font-mono tracking-tight mt-6">
              {mpsVal.toFixed(2)}<span className="text-xl text-slate-500">%</span>
            </h3>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mt-2">
              Mean Percentage Score (MPS)
            </span>
            
            <p className="text-xs text-slate-400 mt-6 leading-relaxed font-medium">
              Core accuracy metric representing cumulative roster mastery. Goal standard is <strong className="text-emerald-400">75% MPS</strong>.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/5 flex items-center gap-3">
            <div className={`w-3 h-3 rounded-full shadow-[0_0_10px_currentColor] ${mpsBenchmarkColor}`} />
            <span className="text-[11px] font-black uppercase tracking-widest text-slate-300">
              {mpsVal >= 86 
                ? "Highly Distinguished" 
                : mpsVal >= 75 
                  ? "Proficient State" 
                  : mpsVal >= 50 
                    ? "Incomplete Mastery" 
                    : "Critically Low"
              }
            </span>
          </div>
        </div>

        {/* Dynamic Pass Rate slider */}
        <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-3 py-1 rounded-lg font-black uppercase tracking-widest font-mono">
                Proficiency Filter
              </span>
              <span className="text-[10px] font-black text-emerald-400 font-mono tracking-widest uppercase">
                {passingPercentage}% Threshold
              </span>
            </div>

            <div className="mt-6 flex items-baseline gap-2">
              <span className="text-4xl font-black text-white font-mono leading-none">
                {passingRateInfo.rate.toFixed(1)}<span className="text-xl text-slate-500">%</span>
              </span>
              <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">
                ({passingRateInfo.passed}/{statistics.studentCount})
              </span>
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mt-2">
              Passing / Promotion Rate
            </span>

            {/* Slider control */}
            <div className="mt-8 space-y-4">
              <input
                type="range"
                min="50"
                max="90"
                step="5"
                disabled={isDisplayOnly}
                className={`w-full h-1.5 rounded-lg appearance-none border border-white/5 ${isDisplayOnly ? 'accent-slate-500 cursor-not-allowed' : 'accent-emerald-500 cursor-pointer'}`}
                value={passingPercentage}
                onChange={e => setPassingPercentage(Number(e.target.value))}
              />
              <div className="flex justify-between text-[8px] text-slate-600 font-black uppercase tracking-widest font-mono">
                <span>50%</span>
                <span className="text-emerald-500/50">75% TARGET</span>
                <span>90%</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-white/5 text-[10px] text-slate-500 font-black uppercase tracking-widest text-center">
            Adjust threshold for promotion audits
          </div>
        </div>

        {/* Action zone card */}
        <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl flex flex-col justify-between">
          <div>
            <span className="text-[10px] bg-purple-500/10 border border-purple-500/20 text-purple-400 px-3 py-1 rounded-lg font-black uppercase tracking-widest font-mono">
              Variance Analytics
            </span>
            
            <div className="mt-6 flex items-baseline gap-2">
              <span className="text-4xl font-black text-white font-mono leading-none">
                {statistics.standardDeviation.toFixed(2)}
              </span>
            </div>
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mt-2">
              Standard Deviation (SD)
            </span>

            <p className="text-xs text-slate-400 mt-6 leading-relaxed font-medium">
              Low SD suggests unified mastery. High SD indicates polarized proficiency levels in class.
            </p>
          </div>

          <button
            onClick={handleCopySummary}
            className={`w-full mt-8 text-[11px] font-black uppercase tracking-widest py-4 rounded-xl transition-all flex items-center justify-center gap-3 shadow-xl active:scale-95 ${
              copiedText 
                ? 'bg-emerald-600 text-white shadow-emerald-600/20' 
                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20'
            }`}
          >
            {copiedText ? (
              <>
                <CheckCircle size={16} />
                <span>Summary Copied!</span>
              </>
            ) : (
              <>
                <Share2 size={16} />
                <span>Export Report Card</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Bento Row: Least/Most Mastered Competencies or Skills */}
      <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-black text-white text-lg tracking-tight flex items-center gap-3">
              <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                <Award size={20} />
              </div>
              Most vs. Least Mastered Competencies Ledger
            </h2>
            <p className="text-xs text-slate-500 mt-2 font-medium">
              Comparative intelligence mapping performance strengths to prioritize curricular allocation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Most Mastered Column */}
          <div className="bg-white/2 p-6 rounded-2xl border border-white/5 shadow-xl space-y-4">
            <div className="flex items-center gap-3 border-b border-white/5 pb-4">
              <CheckCircle size={18} className="text-emerald-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest font-mono">Top Mastered Strengths</span>
            </div>
            
            <div className="space-y-3">
              {topicReports.slice(0, 3).map((rep, rIdx) => {
                let actionGuide = "Extend with enrichment challenges.";
                if (rep.topicMps >= 86) actionGuide = "Assign as peer group coaches.";
                else if (rep.topicMps >= 75) actionGuide = "Sustain current active plan.";

                return (
                  <div key={`most-${rIdx}`} className="bg-black/20 p-5 rounded-xl border border-white/5 flex flex-col gap-3 shadow-inner hover:bg-white/2 transition-colors group">
                    <div className="flex justify-between items-center gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-black text-white block truncate group-hover:text-emerald-400 transition-colors uppercase tracking-tight">{rep.topic}</span>
                        <span className="text-[10px] text-slate-500 font-bold block mt-1 uppercase tracking-widest">{rep.questionCount} ITEMS</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-lg font-black text-emerald-400 font-mono block">{rep.topicMps.toFixed(1)}%</span>
                        <span className="text-[9px] font-black text-emerald-500/50 tracking-widest uppercase">MASTERED</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium border-t border-white/5 pt-3 mt-1">
                      <strong className="text-emerald-400 uppercase tracking-widest text-[9px] mr-1.5">Advisory:</strong> {actionGuide}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Least Mastered Column */}
          <div className="bg-white/2 p-6 rounded-2xl border border-white/5 shadow-xl space-y-4">
            <div className="flex items-center gap-3 border-b border-white/5 pb-4">
              <AlertCircle size={18} className="text-rose-400" />
              <span className="text-[10px] font-black text-white uppercase tracking-widest font-mono">Remedial Focus Areas</span>
            </div>

            <div className="space-y-3">
              {[...topicReports].reverse().slice(0, 3).map((rep, rIdx) => {
                let actionGuide = "Direct remedial worksheets.";
                if (rep.topicMps < 50) actionGuide = "Re-teach with alternative visual media.";
                else if (rep.topicMps < 75) actionGuide = "Daily 5-minute review drills.";

                return (
                  <div key={`least-${rIdx}`} className="bg-black/20 p-5 rounded-xl border border-white/5 flex flex-col gap-3 shadow-inner hover:bg-white/2 transition-colors group">
                    <div className="flex justify-between items-center gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-black text-white block truncate group-hover:text-rose-400 transition-colors uppercase tracking-tight">{rep.topic}</span>
                        <span className="text-[10px] text-slate-500 font-bold block mt-1 uppercase tracking-widest">{rep.questionCount} ITEMS</span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-lg font-black text-rose-400 font-mono block">{rep.topicMps.toFixed(1)}%</span>
                        <span className="text-[9px] font-black text-rose-500/50 tracking-widest uppercase">REVIEW</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-slate-400 font-medium border-t border-white/5 pt-3 mt-1">
                      <strong className="text-rose-400 uppercase tracking-widest text-[9px] mr-1.5">Advisory:</strong> {actionGuide}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bento Row 2: Mastery Scales and Topic Performance Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        
        {/* Left Bento: Mastery scale histogram */}
        <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl space-y-6">
          <div>
            <h2 className="font-black text-white text-base tracking-tight flex items-center gap-3 uppercase">
              Diagnostic Mastery Bands
            </h2>
            <p className="text-xs text-slate-500 mt-2 font-medium">
              Distribution based on calculated exam accuracy bands
            </p>
          </div>

          <div className="space-y-6">
            {masteryGroups.map(grp => (
              <div key={grp.key} className="space-y-3">
                <div className="flex justify-between text-[11px] font-black uppercase tracking-widest">
                  <span className="text-slate-400">{grp.label}</span>
                  <span className="text-white font-mono">
                    {grp.count} STUDENTS ({grp.pct.toFixed(0)}%)
                  </span>
                </div>
                
                <div className="w-full bg-black/40 h-3 rounded-full overflow-hidden border border-white/5 p-0.5">
                  <div 
                    className={`${grp.color} h-full rounded-full transition-all duration-1000 shadow-[0_0_10px_currentColor]`}
                    style={{ width: `${grp.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Bento: Topic Breakdown table */}
        <div className="bg-surface-theme p-8 rounded-2xl border border-white/5 shadow-2xl space-y-6">
          <div>
            <h2 className="font-black text-white text-base tracking-tight flex items-center gap-3 uppercase">
              Competency Breakdown Analysis
            </h2>
            <p className="text-xs text-slate-500 mt-2 font-medium">
              Accuracy totals calculated for each distinct curriculum topic
            </p>
          </div>

          <div className="space-y-4 max-h-[440px] overflow-y-auto pr-2 custom-theme-scrollbar">
            {topicReports.map((rep, idx) => {
              return (
                <div key={idx} className="p-5 rounded-2xl border border-white/5 bg-white/2 space-y-4 hover:bg-white/5 transition-all shadow-xl">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-black text-white tracking-tight block uppercase">
                        {rep.topic}
                      </span>
                      <span className="text-[10px] font-black text-slate-500 mt-1 block uppercase tracking-widest">
                        {rep.questionCount} DIAGNOSTIC ITEMS
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-lg font-black font-mono text-white block">
                        {rep.topicMps.toFixed(1)}% <span className="text-xs text-slate-500 uppercase tracking-widest ml-1">MPS</span>
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-black/40 h-2 rounded-full overflow-hidden border border-white/5">
                    <div 
                      className={`h-full rounded-full transition-all duration-1000 ${
                        rep.topicMps >= 86 
                          ? 'bg-emerald-500' 
                          : rep.topicMps >= 75 
                            ? 'bg-teal-500' 
                            : rep.topicMps >= 51 
                              ? 'bg-amber-500' 
                              : 'bg-rose-500'
                      }`}
                      style={{ width: `${rep.topicMps}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                    <span className={`px-2.5 py-1 rounded-lg border bg-white/2 ${rep.evalColor.replace('bg-', 'bg-opacity-10 bg-')}`}>
                      {rep.evaluation}
                    </span>
                    
                    {rep.topicMps < 75 ? (
                      <span className="text-rose-400 flex items-center gap-1.5 animate-pulse">
                        <AlertCircle size={12} />
                        <span>Action Required</span>
                      </span>
                    ) : (
                      <span className="text-emerald-400 flex items-center gap-1.5">
                        <CheckCircle size={12} />
                        <span>Mastery Established</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
