import { ItemMetric } from '../types';
import { CheckCircle, AlertTriangle, Lightbulb, FileSpreadsheet, Sparkles } from 'lucide-react';
const questionTranslations: Record<string, any> = {};
interface ItemDetailPanelProps {
  item: ItemMetric | null;
  totalStudents: number;
}

export default function ItemDetailPanel({ item, totalStudents }: ItemDetailPanelProps) {
  if (!item) {
    return (
      <div className="bg-surface-theme border-dashed border-white/10 rounded-2xl p-10 text-center h-full flex flex-col justify-center items-center shadow-inner">
        <FileSpreadsheet size={48} className="text-white/10 mb-4" />
        <h3 className="font-bold text-white text-base">No Item Selected</h3>
        <p className="text-xs text-slate-400 mt-2 max-w-xs block leading-relaxed font-medium">
          Select an item row from the test metrics table or click a coordinate on the Item Metric Map to launch full distractor diagnostics and reviews
        </p>
      </div>
    );
  }

  // Find human friendly translations if biology quiz is loaded
  const details = questionTranslations[item.questionId];
  const displayTitle = details?.title || `Question Content Analysis (${item.questionId})`;
  const displayQuestion = details ? item.questionText : "The exact text of this question is not mapped. Modify this item directly in your test database.";

  return (
    <div className="bg-surface-theme rounded-2xl shadow-2xl p-7 h-full flex flex-col gap-7 border border-white/5">
      {/* Title block */}
      <div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase font-black tracking-widest badge-info-theme px-3 py-1 rounded-lg font-mono inline-block shadow-sm">
              Item {item.questionId} Diagnostics
            </span>
            <h3 className="font-black text-white border-b border-white/5 pb-3 mt-3 text-base tracking-tight">
              {displayTitle}
            </h3>
          </div>
          <div className="flex flex-col items-center shrink-0">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest block text-right mb-1">Correct Key</span>
            {(() => {
              const opt = item.correctResponse?.toUpperCase();
              let badgeStyle = 'badge-info-theme';
              if (opt === 'A') badgeStyle = 'badge-info-theme';
              else if (opt === 'B') badgeStyle = 'badge-success-theme';
              else if (opt === 'C') badgeStyle = 'badge-warning-theme';
              else if (opt === 'D') badgeStyle = 'badge-error-theme';
              return (
                <span className={`text-[12px] font-black font-mono ${badgeStyle} px-4 py-1.5 rounded-xl inline-block shadow-lg uppercase`}>
                  Option {item.correctResponse}
                </span>
              );
            })()}
          </div>
        </div>
        {details && (
          <p className="text-xs text-slate-300 mt-4 italic leading-relaxed bg-white/5 p-4 rounded-xl border border-white/5 font-medium">
            "{item.questionText}"
          </p>
        )}
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-header-theme p-3 rounded-2xl text-center shadow-sm">
          <span className="text-[9px] font-black text-slate-500 uppercase block mb-1">Difficulty p</span>
          <span className="text-base font-black font-mono text-white block">
            {item.difficultyIndex.toFixed(2)}
          </span>
          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full inline-block mt-2 ${item.difficultyColor}`}>
            {item.difficultyLabel}
          </span>
        </div>

        <div className="bg-header-theme p-3 rounded-2xl text-center shadow-sm">
          <span className="text-[9px] font-black text-slate-500 uppercase block mb-1">Discrimination D</span>
          <span className="text-base font-black font-mono text-white block">
            {item.discriminationIndex.toFixed(2)}
          </span>
          <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full inline-block mt-2 ${item.discriminationColor}`}>
            {item.discriminationLabel}
          </span>
        </div>

        <div className="bg-header-theme p-3 rounded-2xl text-center shadow-sm">
          <span className="text-[9px] font-black text-slate-500 uppercase block mb-1">Point-Biserial r</span>
          <span className="text-base font-black font-mono text-white block">
            {item.pointBiserial.toFixed(2)}
          </span>
          <span className="text-[8px] text-slate-500 font-bold block mt-2 uppercase tracking-tighter">Correlation</span>
        </div>
      </div>

      {/* Distractor Efficiency Chart (Upper vs Lower groups) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-black text-white text-xs flex items-center gap-1.5">
            <Sparkles size={14} className="text-indigo-400" />
            Distractor Performance Analysis
          </h4>
          <span className="text-[9px] text-slate-500 font-black uppercase tracking-widest">High vs Low</span>
        </div>

        <div className="space-y-3">
          {item.options.map((opt) => {
            const isCorrect = opt.toUpperCase() === item.correctResponse.toUpperCase();
            
            // Total selection details
            const rawCount = item.distractorCounts[opt] || 0;
            const overallPct = totalStudents > 0 ? (rawCount / totalStudents) * 100 : 0;
            
            // High/Low selection details
            const highSel = item.distractorHighCounts[opt] || 0;
            const lowSel = item.distractorLowCounts[opt] || 0;

            // Compute maximum limits to scale progress bars cleanly
            const maxGroupVal = Math.max(
              1,
              ...item.options.map(o => item.distractorHighCounts[o] || 0),
              ...item.options.map(o => item.distractorLowCounts[o] || 0)
            );

            const highPct = (highSel / maxGroupVal) * 100;
            const lowPct = (lowSel / maxGroupVal) * 100;

            // Render translated text if available
            const labelText = details?.options[opt] || `Option Choice ${opt}`;

            return (
              <div key={`dist-choice-${opt}`} className={`p-4 rounded-2xl border transition-all shadow-sm ${isCorrect ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-white/2 border-white/5'}`}>
                {/* Horizontal label */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-6 h-6 rounded-lg text-xs font-mono font-black flex items-center justify-center border shrink-0 shadow-xs ${isCorrect ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-white/5 text-slate-400 border-white/5'}`}>
                      {opt}
                    </span>
                    <span className={`text-xs truncate ${isCorrect ? 'text-emerald-400 font-black' : 'text-slate-300 font-bold'}`}>
                      {labelText}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono font-black text-slate-500 shrink-0">
                    {rawCount} selected ({overallPct.toFixed(0)}%)
                  </span>
                </div>

                {/* Performance Double Progress bar */}
                <div className="space-y-2.5 pl-8">
                  {/* High Performers selection (Upper 27%) */}
                  <div className="flex items-center gap-3">
                    <span className="text-[8px] font-black text-indigo-400 w-12 text-right uppercase">Top:</span>
                    <div className="flex-1 bg-white/5 h-2 rounded-full overflow-hidden shadow-inner">
                      <div
                        style={{ width: `${highPct}%` }}
                        className="bg-indigo-500 h-full rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(99,102,241,0.3)]"
                      />
                    </div>
                    <span className="text-[10px] font-black font-mono text-indigo-300 w-4">{highSel}</span>
                  </div>

                  {/* Low Performers selection (Lower 27%) */}
                  <div className="flex items-center gap-3">
                    <span className="text-[8px] font-black text-rose-400 w-12 text-right uppercase">Low:</span>
                    <div className="flex-1 bg-white/5 h-2 rounded-full overflow-hidden shadow-inner">
                      <div
                        style={{ width: `${lowPct}%` }}
                        className="bg-rose-500 h-full rounded-full transition-all duration-300 shadow-[0_0_8px_rgba(244,63,94,0.3)]"
                      />
                    </div>
                    <span className="text-[10px] font-black font-mono text-rose-300 w-4">{lowSel}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recommendations & Advisory Feed */}
      <div className="mt-auto border-t border-white/5 pt-5">
        <h4 className="font-black text-white text-xs flex items-center gap-2 mb-3">
          <Lightbulb size={16} className="text-amber-400" />
          Psychometric Advisory
        </h4>
        <div className="space-y-2.5 max-h-[160px] overflow-y-auto pr-1 custom-theme-scrollbar">
          {item.recommendations.map((rec, rIdx) => {
            const isAlert = rec.includes("CRITICAL") || rec.includes("Warning");
            return (
              <div key={rIdx} className={`p-3 rounded-xl text-[11px] leading-relaxed flex items-start gap-3 shadow-sm border ${isAlert ? 'badge-error-theme' : 'bg-white/2 border-white/5 text-slate-300'}`}>
                {isAlert ? (
                  <AlertTriangle size={16} className="text-rose-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                )}
                <span className="font-medium">{rec}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
