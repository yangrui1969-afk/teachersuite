import React from 'react';
import { Classroom } from '../types';
import { CheckCircle, AlertCircle } from 'lucide-react';

interface Props {
  classroom: Classroom | null;
  onUpdateClassroom: (classroom: Classroom) => void;
}

export const GradeSheetStatusSidebar: React.FC<Props> = ({ classroom, onUpdateClassroom }) => {
  const [showDetails, setShowDetails] = React.useState(false);

  const stats = React.useMemo(() => {
    if (!classroom || !classroom.students) return [];

    const terms = [
      { id: '', name: 'Term 1', prefix: '' },
      { id: 'T2_', name: 'Term 2', prefix: 'T2_' },
      { id: 'T3_', name: 'Term 3', prefix: 'T3_' },
    ];

    return terms.map(term => {
      let wwUngraded = 0;
      let ptUngraded = 0;
      let stUngraded = 0;
      const wtKeys = ['WT1', 'WT2', 'WT3', 'WT4', 'WT5'].map(k => `${term.prefix}${k}`);
      const ptKeys = ['PT1', 'PT2', 'PT3'].map(k => `${term.prefix}${k}`);
      const stKeys = ['Summative1', 'Summative2', 'TermExam'].map(k => `${term.prefix}${k}`);

      classroom.students.forEach(s => {
        wtKeys.forEach(k => { if (s.writtenScores?.[k] === undefined) wwUngraded++; });
        ptKeys.forEach(k => { if (s.performanceScores?.[k] === undefined) ptUngraded++; });
        stKeys.forEach(k => { if (s.summativeScores?.[k] === undefined) stUngraded++; });
      });

      return { name: term.name, wwUngraded, ptUngraded, stUngraded, total: wwUngraded + ptUngraded + stUngraded };
    });
  }, [classroom]);

  const isReady = React.useMemo(() => {
    if (!classroom || !classroom.students || classroom.students.length === 0) return false;
    return stats.every(t => t.total === 0);
  }, [stats]);

  const handleMarkReady = () => {
    if (classroom) {
      onUpdateClassroom({ ...classroom, isGradeSheetReady: true });
    }
  };

  if (!classroom) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl text-center text-slate-500 text-xs">
        Select a classroom to view GradeSheet status.
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
      <h3 className="text-sm font-black text-white uppercase tracking-wider mb-4">GradeSheet Status</h3>
      
      <div className="flex items-center gap-3">
        {(classroom.isGradeSheetReady || isReady) ? (
          <>
            <CheckCircle className="text-emerald-500" size={24} />
            <div>
              <p className="text-emerald-500 font-black text-sm">READY</p>
              <p className="text-slate-500 text-[10px]">All entries complete.</p>
            </div>
          </>
        ) : (
          <>
            <AlertCircle className="text-amber-500" size={24} />
            <div>
              <p className="text-amber-500 font-black text-sm">NOT READY</p>
              <p className="text-slate-500 text-[10px]">Pending entries.</p>
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2 bg-red-900/30 p-2 rounded-lg border border-red-900/50">
        <input 
          type="checkbox" 
          checked={showDetails} 
          onChange={(e) => setShowDetails(e.target.checked)}
          className="rounded border-slate-700 bg-slate-800 text-indigo-500 focus:ring-indigo-500"
        />
        <label className="text-xs text-slate-200 font-bold">Show details</label>
      </div>

      {showDetails && (
        <div className="mt-4 space-y-2 border-t border-slate-800 pt-4">
          {stats.map(s => (
            <div key={s.name} className="space-y-1">
              <div className="text-xs font-bold text-slate-300">{s.name}</div>
              <div className="grid grid-cols-3 gap-2 text-[10px]">
                <div className="flex flex-col items-center p-1 rounded bg-slate-800">
                   <span className="text-slate-500">WW</span>
                   <span className={`font-black ${s.wwUngraded > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{s.wwUngraded}</span>
                </div>
                <div className="flex flex-col items-center p-1 rounded bg-slate-800">
                   <span className="text-slate-500">PT</span>
                   <span className={`font-black ${s.ptUngraded > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{s.ptUngraded}</span>
                </div>
                <div className="flex flex-col items-center p-1 rounded bg-slate-800">
                   <span className="text-slate-500">ST</span>
                   <span className={`font-black ${s.stUngraded > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{s.stUngraded}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {!classroom.isGradeSheetReady && isReady && (
        <button 
          onClick={handleMarkReady}
          className="w-full mt-6 py-2 bg-indigo-600 text-white rounded-lg font-black text-xs uppercase tracking-widest hover:bg-indigo-500 transition-colors"
        >
          Mark Ready
        </button>
      )}
    </div>
  );
};
