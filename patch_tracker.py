import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

helper = """const getTrackerInfo = (config: SchoolYearConfig) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const getDays = (startStr: string) => {
    const start = new Date(startStr);
    if (start > today) return 0;
    let days = 0;
    let curr = new Date(start);
    while (curr <= today) {
      const day = curr.getDay();
      if (day !== 0 && day !== 6) {
        days++;
      }
      curr.setDate(curr.getDate() + 1);
    }
    return days;
  };

  const getTermInfo = (termName: string, startStr?: string, endStr?: string) => {
    if (startStr && endStr) {
        const start = new Date(startStr);
        const end = new Date(endStr);
        if (today >= start && today <= end) {
            const days = getDays(startStr);
            return { term: termName, days, weeks: Math.ceil(days / 5) };
        }
    }
    return null;
  };

  return getTermInfo('Term 1', config.term1Start, config.term1End) ||
         getTermInfo('Term 2', config.term2Start, config.term2End) ||
         getTermInfo('Term 3', config.term3Start, config.term3End);
};

export default function UserManagement({ 
"""

content = content.replace("export default function UserManagement({ \n", helper)

target = """{idx === 0 && (
                          <span className="text-[9px] font-black text-emerald-400 uppercase tracking-tighter">Current Active SY</span>
                        )}"""

replacement = """{(config.isDefault || (!config.isDefault && idx === 0)) && (
                          <span className="text-[9px] font-black text-emerald-400 uppercase tracking-tighter">Current Active SY</span>
                        )}
                        {!(config.isDefault || (!config.isDefault && idx === 0)) && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = schoolYearConfigs.map((c, i) => ({ ...c, isDefault: i === idx }));
                              onUpdateSchoolYearConfigs?.(updated);
                            }}
                            className="text-[9px] font-black text-slate-500 hover:text-indigo-400 uppercase tracking-tighter transition-colors"
                          >
                            Set as Current
                          </button>
                        )}"""

content = content.replace(target, replacement)

target2 = """<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">School Opening Date</label>"""

replacement2 = """{(() => {
                      const tracker = (config.isDefault || (!config.isDefault && idx === 0)) ? getTrackerInfo(config) : null;
                      if (!tracker) return null;
                      return (
                        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3 flex items-center justify-between mb-4">
                          <div className="flex items-center gap-3">
                            <CalendarDays size={16} className="text-indigo-400" />
                            <div>
                              <p className="text-xs font-black text-indigo-300 uppercase tracking-widest">{tracker.term} Active Tracker</p>
                              <p className="text-[10px] text-indigo-400/80 font-bold uppercase">Based on Present Date</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-center">
                              <span className="block text-2xl font-black text-indigo-100">{tracker.weeks}</span>
                              <span className="block text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Weeks</span>
                            </div>
                            <div className="w-px h-8 bg-indigo-500/30"></div>
                            <div className="text-center">
                              <span className="block text-2xl font-black text-indigo-100">{tracker.days}</span>
                              <span className="block text-[8px] font-bold text-indigo-400 uppercase tracking-widest">Inst. Days</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider px-1">School Opening Date</label>"""

content = content.replace(target2, replacement2)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
