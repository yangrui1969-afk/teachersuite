import { useState, useMemo } from 'react';
import { ItemMetric } from '../types';
import { Search, AlertTriangle, ArrowUpDown, HelpCircle, Check, Eye } from 'lucide-react';

interface ItemAnalysisTableProps {
  metrics: ItemMetric[];
  selectedId: string | null;
  onSelectId: (id: string) => void;
  onDownloadCSV: () => void;
}

type SortField = 'id' | 'difficulty' | 'discrimination' | 'point_biserial';
type SortOrder = 'asc' | 'desc';

export default function ItemAnalysisTable({ metrics, selectedId, onSelectId, onDownloadCSV }: ItemAnalysisTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'flagged' | 'easy' | 'moderate' | 'difficult'>('all');
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  // Trigger sorting
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc'); // default to desc because larger numbers are usually safer targets
    }
  };

  // Filter and Sort Items
  const filteredSortedMetrics = useMemo(() => {
    return metrics
      .filter((item) => {
        // Query search
        const matchesSearch = 
          item.questionId.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.questionText.toLowerCase().includes(searchQuery.toLowerCase());
        
        if (!matchesSearch) return false;

        // Filter pills
        switch (filterType) {
          case 'flagged':
            return item.flagged;
          case 'easy':
            return item.difficultyIndex > 0.8;
          case 'moderate':
            return item.difficultyIndex >= 0.3 && item.difficultyIndex <= 0.8;
          case 'difficult':
            return item.difficultyIndex < 0.3;
          default:
            return true;
        }
      })
      .sort((a, b) => {
        let valA: any = 0;
        let valB: any = 0;

        switch (sortField) {
          case 'id':
            // Robust alpha-numeric sorting of IDs e.g. Q1, Q10, Q2
            const numA = parseInt(a.questionId.replace(/\D/g, '')) || 0;
            const numB = parseInt(b.questionId.replace(/\D/g, '')) || 0;
            valA = numA !== 0 ? numA : a.questionId;
            valB = numB !== 0 ? numB : b.questionId;
            break;
          case 'difficulty':
            valA = a.difficultyIndex;
            valB = b.difficultyIndex;
            break;
          case 'discrimination':
            valA = a.discriminationIndex;
            valB = b.discriminationIndex;
            break;
          case 'point_biserial':
            valA = a.pointBiserial;
            valB = b.pointBiserial;
            break;
        }

        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortOrder === 'asc' ? (valA || '').localeCompare(valB || '') : (valB || '').localeCompare(valA || '');
        } else {
          return sortOrder === 'asc' ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
        }
      });
  }, [metrics, searchQuery, filterType, sortField, sortOrder]);

  return (
    <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
      {/* Table header control row */}
      <div className="p-6 border-b border-white/5 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between bg-header-theme">
        <div>
          <h3 className="font-black text-white text-base flex items-center gap-2.5 tracking-tight">
            Evaluated Graded Items Table
            <span className="text-[10px] font-black px-3 py-1 rounded-lg badge-info-theme font-mono shadow-sm">
              {filteredSortedMetrics.length} Items Listed
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-1.5 font-medium">
            Click on any item row to see comparative option choice and distractor frequencies
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search bar */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Items..."
              className="pl-9 pr-4 py-2 bg-slate-900/50 border border-white/5 rounded-xl text-xs font-bold text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 w-full sm:w-56 transition-all"
            />
          </div>

          <button
            onClick={onDownloadCSV}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/5 text-xs font-black text-slate-300 bg-white/5 hover:bg-white/10 transition-all shadow-sm"
          >
            Export CSV Report
          </button>
        </div>
      </div>

      {/* Filter Options row */}
      <div className="px-6 py-4 border-b border-white/5 bg-surface-theme flex flex-wrap gap-2.5">
        <button
          onClick={() => setFilterType('all')}
          className={`px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all ${filterType === 'all' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-white/5 text-slate-500 hover:bg-white/10 hover:text-slate-300'}`}
        >
          All Items
        </button>
        <button
          onClick={() => setFilterType('flagged')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all ${filterType === 'flagged' ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20' : 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20'}`}
        >
          <AlertTriangle size={13} />
          Flagged
        </button>
        <button
          onClick={() => setFilterType('moderate')}
          className={`px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all ${filterType === 'moderate' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/20' : 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/20'}`}
        >
          Moderate (Ideal)
        </button>
        <button
          onClick={() => setFilterType('difficult')}
          className={`px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all ${filterType === 'difficult' ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' : 'bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20'}`}
        >
          Difficult (p &lt; 0.3)
        </button>
        <button
          onClick={() => setFilterType('easy')}
          className={`px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest font-black transition-all ${filterType === 'easy' ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'}`}
        >
          Easy (p &gt; 0.8)
        </button>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto custom-theme-scrollbar">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-header-theme text-slate-500 font-black uppercase tracking-widest select-none border-b border-white/5 text-[9px]">
              <th className="py-4 px-6 text-center w-14">Action</th>
              <th className="py-4 px-4 cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('id')}>
                <div className="flex items-center gap-1.5">
                  Item ID <ArrowUpDown size={10} />
                </div>
              </th>
              <th className="py-4 px-4 text-center w-14">Key</th>
              <th className="py-4 px-4 text-center cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('difficulty')}>
                <div className="flex items-center justify-center gap-1.5">
                  Difficulty (p) <ArrowUpDown size={10} />
                </div>
              </th>
              <th className="py-4 px-4 text-center cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('discrimination')}>
                <div className="flex items-center justify-center gap-1.5">
                  Discrim (D) <ArrowUpDown size={10} />
                </div>
              </th>
              <th className="py-4 px-4 text-center cursor-pointer hover:text-white transition-colors" onClick={() => handleSort('point_biserial')}>
                <div className="flex items-center justify-center gap-1.5 text-center">
                  Point-Bis (r) <ArrowUpDown size={10} />
                </div>
              </th>
              <th className="py-4 px-6">Main Diagnostic Advisory / Warning</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filteredSortedMetrics.length > 0 ? (
              filteredSortedMetrics.map((item) => {
                const isSelected = selectedId === item.questionId;
                const isDWarning = item.discriminationIndex < 0.2;
                
                return (
                  <tr
                    key={`item-${item.questionId}`}
                    onClick={() => onSelectId(item.questionId)}
                    className={`cursor-pointer transition-all group border-b border-white/5 ${isSelected ? 'bg-active-theme' : 'hover:bg-white/2'}`}
                  >
                    <td className="py-4 px-2 text-center">
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-lg ${isSelected ? 'bg-indigo-500 text-white shadow-lg' : 'bg-white/5 text-slate-500 group-hover:bg-white/10 group-hover:text-white'} transition-all`}>
                        {isSelected ? <Check size={14} className="font-black" /> : <Eye size={14} />}
                      </span>
                    </td>
                    
                    <td className="py-4 px-4 font-mono font-black text-white align-middle">
                      <div className="flex items-center gap-2.5">
                        <span className="tracking-tighter">{item.questionId}</span>
                        {item.flagged && (
                          <span
                            className="text-rose-500 animate-pulse cursor-help"
                            title="Item has severe metric alerts (negative discrimination or keyed error suspicion)"
                          >
                            <AlertTriangle size={14} />
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center align-middle">
                      {(() => {
                        const opt = item.correctResponse?.toUpperCase();
                        let badgeStyle = 'badge-info-theme';
                        if (opt === 'A') badgeStyle = 'badge-info-theme';
                        else if (opt === 'B') badgeStyle = 'badge-success-theme';
                        else if (opt === 'C') badgeStyle = 'badge-warning-theme';
                        else if (opt === 'D') badgeStyle = 'badge-error-theme';
                        return (
                          <span className={`${badgeStyle} font-black font-mono px-3 py-1 rounded-lg uppercase block w-max mx-auto text-[11px] shadow-sm`}>
                            {item.correctResponse}
                          </span>
                        );
                      })()}
                    </td>

                    <td className="py-4 px-4 text-center align-middle">
                      <div className="flex flex-col items-center gap-1 justify-center">
                        <span className="font-black font-mono text-white text-xs">
                          {item.difficultyIndex.toFixed(2)}
                        </span>
                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border border-white/5 ${item.difficultyColor}`}>
                          {item.difficultyLabel}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center align-middle">
                      <div className="flex flex-col items-center gap-1 justify-center">
                        <span className={`font-black font-mono text-xs ${isDWarning ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {item.discriminationIndex.toFixed(2)}
                        </span>
                        <span className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full border border-white/5 ${item.discriminationColor}`}>
                          {item.discriminationLabel}
                        </span>
                      </div>
                    </td>

                    <td className="py-4 px-4 text-center align-middle">
                      <div className="flex flex-col items-center">
                        <span className="font-black font-mono text-white text-xs">
                          {item.pointBiserial.toFixed(2)}
                        </span>
                        <span className="text-[8px] text-slate-600 font-bold uppercase tracking-tighter block mt-0.5">correlation</span>
                      </div>
                    </td>

                    <td className="py-4 px-6 text-slate-400 align-middle">
                      <div className="flex-1 max-w-lg">
                        <span className={`text-xs block font-bold truncate ${item.flagged ? 'text-rose-400' : 'text-slate-300'}`}>
                          {item.recommendations[0]}
                        </span>
                        {item.recommendations.length > 1 && (
                          <span className="text-[9px] text-slate-600 font-black font-mono block mt-1 uppercase tracking-tighter">
                            +{item.recommendations.length - 1} secondary insights
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="py-16 text-center text-slate-500 text-sm font-bold">
                  No evaluated items found matching your key terms.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
