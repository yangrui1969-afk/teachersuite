import { TestStatistics } from '../types';
import { Users, FileText, BarChart3, ShieldCheck } from 'lucide-react';

interface StatsOverviewProps {
  stats: TestStatistics;
}

export default function StatsOverview({ stats }: StatsOverviewProps) {
  const averagePercentage = stats.itemCount > 0 
    ? ((stats.meanScore / stats.itemCount) * 100).toFixed(1) 
    : '0';

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* Total Students Card */}
      <div id="stat-card-students" className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex items-center justify-between hover:border-slate-700/80 transition-all duration-300">
        <div>
          <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">Class Size</span>
          <span className="text-4xl font-black font-mono text-white mt-1.5 block">{stats.studentCount}</span>
          <span className="text-sm text-slate-400 mt-1.5 block">Students enrolled & analyzed</span>
        </div>
        <div className="bg-indigo-950/80 p-4 rounded-xl text-indigo-400 border border-indigo-900/40">
          <Users size={28} />
        </div>
      </div>

      {/* Number of Items Card */}
      <div id="stat-card-questions" className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex items-center justify-between hover:border-slate-700/80 transition-all duration-300">
        <div>
          <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">Items (Questions)</span>
          <span className="text-4xl font-black font-mono text-white mt-1.5 block">{stats.itemCount}</span>
          <span className="text-sm text-slate-400 mt-1.5 block">Target examination length</span>
        </div>
        <div className="bg-teal-950/80 p-4 rounded-xl text-teal-400 border border-teal-900/40">
          <FileText size={28} />
        </div>
      </div>

      {/* Average Performance Card */}
      <div id="stat-card-perf" className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex items-center justify-between hover:border-slate-700/80 transition-all duration-300">
        <div>
          <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">Average Score</span>
          <span className="text-4xl font-black font-mono text-white mt-1.5 block">
            {stats.meanScore.toFixed(2)}
            <span className="text-xl font-normal text-slate-500"> / {stats.itemCount}</span>
          </span>
          <span className="text-sm text-emerald-400 font-bold mt-1.5 block flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            {averagePercentage}% Mean Accuracy
          </span>
        </div>
        <div className="bg-emerald-950/80 p-4 rounded-xl text-emerald-400 border border-emerald-900/40">
          <BarChart3 size={28} />
        </div>
      </div>

      {/* Test Reliability Index (KR-20) */}
      <div id="stat-card-reliability" className="bg-slate-900/90 p-6 rounded-xl border border-slate-800 shadow-xl flex items-center justify-between hover:border-slate-700/80 transition-all duration-300">
        <div className="flex-1 mr-3">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-slate-400 uppercase tracking-wider block">Reliability (KR-20)</span>
            <div className="group relative">
              <span className="cursor-help text-slate-300 hover:text-white text-xs bg-slate-800 hover:bg-slate-700 px-2 py-0.5 rounded-full font-mono transition-colors">?</span>
              <div className="pointer-events-none group-hover:pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-72 bg-slate-950 border border-slate-800 text-slate-300 text-xs p-3.5 rounded-lg shadow-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-50 leading-relaxed">
                Kuder-Richardson Formula 20 measures internal consistency. Index ranges from 0 to 1. Values &gt; 0.70 are suitable for classroom tests; &gt; 0.80 indicate highly reliable exams.
              </div>
            </div>
          </div>
          <span className="text-4xl font-black font-mono text-white mt-1.5 block">{stats.reliabilityIndex.toFixed(3)}</span>
          <div className="mt-2 text-xs">
            <span className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full border ${
              stats.reliabilityLabel.toLowerCase().includes('high') 
                ? 'bg-blue-950 text-blue-400 border-blue-900' 
                : 'bg-amber-950 text-amber-400 border-amber-900'
            }`}>
              {stats.reliabilityLabel}
            </span>
          </div>
        </div>
        <div className="bg-blue-950/80 p-4 rounded-xl text-blue-400 border border-blue-900/40">
          <ShieldCheck size={28} />
        </div>
      </div>
    </div>
  );
}
