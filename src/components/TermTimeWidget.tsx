import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Clock, 
  Calendar, 
  Layers, 
  Timer, 
  Sparkles, 
  ArrowRight,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { getTrackerInfo } from '../utils/dateUtils';
import { SchoolYearConfig } from '../types';

interface TermTimeWidgetProps {
  schoolYearConfigs?: SchoolYearConfig[];
  activeTab?: string;
  setActiveTab?: (tab: any) => void;
}

export default function TermTimeWidget({ schoolYearConfigs = [], activeTab, setActiveTab }: TermTimeWidgetProps) {
  const [time, setTime] = useState<Date>(new Date());

  // Keep clock ticking every second
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Format time (e.g. 08:41:19 PM)
  const formattedTime = useMemo(() => {
    return time.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }, [time]);

  // Format Date (e.g. Thursday, July 23, 2026)
  const formattedDate = useMemo(() => {
    return time.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }, [time]);

  // Calculate Active Term & Week
  const trackerData = useMemo(() => {
    if (!schoolYearConfigs || schoolYearConfigs.length === 0) return null;
    const activeConfig = schoolYearConfigs.find(c => c.isDefault) || schoolYearConfigs[0];
    if (!activeConfig) return null;

    const trackerInfo = getTrackerInfo(activeConfig);
    return {
      configId: activeConfig.id,
      trackerInfo,
      startDate: activeConfig.startDate,
      endDate: activeConfig.endDate,
    };
  }, [schoolYearConfigs]);

  const termProgress = useMemo(() => {
    if (!trackerData || !trackerData.trackerInfo) return null;
    const { elapsedDays, totalDays, elapsedWeeks, totalWeeks, term } = trackerData.trackerInfo;
    
    const percentage = totalDays > 0 
      ? Math.min(100, Math.max(0, Math.round((elapsedDays / totalDays) * 100))) 
      : 0;

    return {
      term,
      currentWeek: Math.max(1, elapsedWeeks),
      totalWeeks,
      elapsedDays,
      totalDays,
      percentage,
      remainingDays: trackerData.trackerInfo.remainingDays,
      remainingWeeks: trackerData.trackerInfo.remainingWeeks,
    };
  }, [trackerData]);

  // Is current time within the lesson plan generator
  const isLessonTab = activeTab === 'lesson';

  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="sticky top-0 z-40 bg-slate-900/90 border border-slate-800/80 rounded-2xl relative overflow-hidden backdrop-blur-md shadow-xl shadow-slate-950/30 no-print"
      id="term-time-widget-container"
    >
      {/* Decorative gradient background touches */}
      <div className="absolute top-0 right-0 w-80 h-32 bg-gradient-to-l from-indigo-500/10 to-transparent blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-80 h-32 bg-gradient-to-r from-blue-500/10 to-transparent blur-3xl pointer-events-none" />

      {/* Main Grid: Responsive 1 Column on Mobile, 12 Columns on Desktop */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/60">
        
        {/* Left Side (Time & Date) - Span 5 */}
        <div className="p-5 flex flex-col justify-center space-y-2 lg:col-span-5">
          <div className="flex items-center gap-2 text-slate-400 font-bold text-[10px] uppercase tracking-widest">
            <Clock size={12} className="text-indigo-400 animate-pulse" />
            <span>Central School Time</span>
          </div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-2xl md:text-3xl font-black text-white font-mono tracking-tight select-all leading-none bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-transparent">
              {formattedTime}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Calendar size={13} className="text-slate-500 shrink-0" />
            <span>{formattedDate}</span>
          </div>
        </div>

        {/* Right Side (Active Quarter & Week Progress) - Span 7 */}
        <div className="p-5 flex flex-col justify-center lg:col-span-7 space-y-3">
          {termProgress ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="bg-indigo-500/15 text-indigo-400 px-2.5 py-1 rounded-lg border border-indigo-500/20 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                    <Layers size={11} />
                    <span>Term {termProgress.term}</span>
                  </div>
                  <div className="bg-blue-500/15 text-blue-400 px-2.5 py-1 rounded-lg border border-blue-500/20 text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5">
                    <Timer size={11} />
                    <span>Week {termProgress.currentWeek}</span>
                  </div>
                </div>

                {trackerData?.configId && (
                  <span className="text-[10px] font-black text-slate-500 font-mono tracking-wider uppercase">
                    {trackerData.configId}
                  </span>
                )}
              </div>

              {/* Progress bar container */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                  <span className="flex items-center gap-1">
                    <TrendingUp size={12} className="text-emerald-500" />
                    <span>Term Progress: {termProgress.percentage}%</span>
                  </span>
                  <span className="font-mono text-slate-500">
                    Week {termProgress.currentWeek} of {termProgress.totalWeeks}
                  </span>
                </div>
                {/* Visual Progress Bar */}
                <div className="h-2 w-full bg-slate-950/60 border border-slate-800/40 rounded-full overflow-hidden p-0.5">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 to-blue-500 rounded-full transition-all duration-1000 ease-out"
                    style={{ width: `${termProgress.percentage}%` }}
                  />
                </div>
              </div>

              {/* Micro Stats Row */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500 font-mono font-medium">
                <span>{termProgress.remainingWeeks} weeks left in Term</span>
                <span>•</span>
                <span>{termProgress.remainingDays} academic days left</span>
                {isLessonTab && (
                  <>
                    <span>•</span>
                    <span className="text-indigo-400 flex items-center gap-1">
                      <Sparkles size={10} className="animate-spin" style={{ animationDuration: '3s' }} />
                      ILAW Sync Active
                    </span>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 py-1">
              <div className="flex items-start gap-3">
                <div className="bg-amber-500/15 text-amber-500 p-2 rounded-xl border border-amber-500/20 flex items-center justify-center shrink-0">
                  <AlertCircle size={18} />
                </div>
                <div className="space-y-0.5">
                  <h4 className="text-xs font-black text-slate-200 uppercase tracking-wide">No Active Term Tracked</h4>
                  <p className="text-[11px] text-slate-500 leading-normal max-w-md">
                    Please set up and set a Default School Year configuration with valid Term Dates to calculate exact academic week ranges.
                  </p>
                </div>
              </div>
              {setActiveTab && (
                <button
                  type="button"
                  onClick={() => setActiveTab('user-mgmt')}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 border border-slate-700 hover:border-indigo-500 text-slate-300 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all cursor-pointer whitespace-nowrap"
                >
                  Configure
                </button>
              )}
            </div>
          )}
        </div>

      </div>
    </motion.div>
  );
}
