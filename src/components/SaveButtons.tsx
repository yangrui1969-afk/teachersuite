import React from 'react';
import { Save, Loader } from 'lucide-react';

export default function SaveButtons({ onSave, onLoad }: { onSave: () => void; onLoad: () => void }) {
  return (
    <div className="bg-slate-900/40 border border-slate-900 rounded-3xl p-5 flex gap-2">
      <button onClick={onSave} className="flex-1 flex items-center justify-center gap-2 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition-all">
        <Save size={14} /> Save
      </button>
      <button onClick={onLoad} className="flex-1 flex items-center justify-center gap-2 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-xl transition-all">
        <Loader size={14} /> Load
      </button>
    </div>
  );
}
