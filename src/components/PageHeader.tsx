import React from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  description?: string;
  stats?: { label: string; value: string | number }[];
  isFullScreen?: boolean;
  onToggleFullScreen?: () => void;
}

export default function PageHeader({ title, description, stats, isFullScreen, onToggleFullScreen }: PageHeaderProps) {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6 mb-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
      <div>
        <h1 className="text-2xl font-black text-white tracking-tight">{title}</h1>
        {description && <p className="text-sm text-slate-400 mt-1">{description}</p>}
      </div>
      <div className="flex items-center flex-wrap gap-3">
        {stats && (
          <div className="flex items-center gap-3 bg-slate-950/50 rounded-full px-4 py-2 border border-slate-800">
            {stats.map((stat, index) => (
              <div key={index} className="flex items-center gap-2 px-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{stat.label}:</span>
                <span className="text-sm font-mono font-bold text-white">{stat.value}</span>
                {index < stats.length - 1 && <span className="text-slate-700">•</span>}
              </div>
            ))}
          </div>
        )}
        {onToggleFullScreen && (
          <button
            type="button"
            id="btn-maximize-fullscreen"
            onClick={onToggleFullScreen}
            className="px-4 py-2.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 rounded-xl font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer shadow-sm no-print"
            title={isFullScreen ? 'Exit Full Screen View' : 'Maximize Full Screen'}
          >
            {isFullScreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span>{isFullScreen ? 'Exit Full Screen' : 'Maximize'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
