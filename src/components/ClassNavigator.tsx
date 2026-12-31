import React from 'react';
import { Layers, Edit2 } from 'lucide-react';

export default function ClassNavigator({
  sections,
  selectedSection,
  setSelectedSection,
  handleRenameSection,
  isLocked
}: {
  sections: string[];
  selectedSection: string;
  setSelectedSection: (sec: string) => void;
  handleRenameSection: (sec: string) => void;
  isLocked: boolean;
}) {
  return (
    <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-5 space-y-2">
      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest border-b border-slate-900 pb-2 mb-2 font-mono">
        Classes
      </div>
      <div className="max-h-[300px] overflow-y-auto pr-1 custom-scrollbar space-y-1">
        {sections.map((sec) => {
          const isSelected = selectedSection === sec;
          return (
            <button
              key={sec}
              onClick={() => setSelectedSection(sec)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between cursor-pointer border ${
                isSelected
                  ? 'bg-indigo-600 text-white border-indigo-500'
                  : 'bg-slate-950/40 hover:bg-slate-950/80 border-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <Layers size={13} />
                <span>{sec}</span>
              </div>
              {isSelected && !isLocked && (
                <span 
                  onClick={(e) => { e.stopPropagation(); handleRenameSection(sec); }}
                  className="p-0.5 hover:bg-white/20 text-indigo-200 hover:text-white rounded transition-colors cursor-pointer"
                >
                  <Edit2 size={11} />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
