import React, { useState } from 'react';
import { 
  CheckCircle, 
  Trash2, 
  Edit3,
  Save,
  AlertCircle,
  Layers,
  FileSpreadsheet,
  ArrowLeft,
  FileDown,
  Printer,
  RefreshCw,
  Sparkles,
  ExternalLink,
  X,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AIQuestion, AIParsedResult } from './types';
import { Test } from '../../types';

const cleanOptionText = (text: string, letter: string): string => {
  if (!text) return '';
  const trimmed = text.trim();
  const prefixRegex = new RegExp(`^[${letter}]\\s*[-.)]\\s*`, 'i');
  if (prefixRegex.test(trimmed)) {
    return trimmed.replace(prefixRegex, '').trim();
  }
  const generalPrefixRegex = /^[A-D]\s*[-.)]\s*/i;
  if (generalPrefixRegex.test(trimmed)) {
    return trimmed.replace(generalPrefixRegex, '').trim();
  }
  return trimmed;
};

const cleanCorrectResponse = (resp: string): string => {
  if (!resp) return 'A';
  const trimmed = resp.trim().toUpperCase();
  if (trimmed.length > 0) {
    const match = trimmed.match(/^[A-D]/);
    if (match) return match[0];
  }
  return 'A';
};

interface ReviewStepProps {
  result: AIParsedResult;
  onUpdate: (updated: AIParsedResult) => void;
  onBack: () => void;
  onLink: (target: 'tests' | 'tos' | 'inventory' | 'none', customMeta?: { subject: string, term: string, week: string, overwriteId?: string }) => void;
  isLinking: boolean;
  onExport: () => void;
  tests: Test[];
  defaultSubject?: string;
}

export default function ReviewStep({ result, onUpdate, onBack, onLink, isLinking, onExport, tests, defaultSubject }: ReviewStepProps) {
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editBuffer, setEditBuffer] = useState<AIQuestion | null>(null);

  const [isReparsing, setIsReparsing] = useState(false);
  const [reparseError, setReparseError] = useState<string | null>(null);
  const [reparseSuccess, setReparseSuccess] = useState<string | null>(null);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveSubject, setSaveSubject] = useState(defaultSubject || result.subject || '');
  const [saveTerm, setSaveTerm] = useState(result.gradingPeriod?.replace('Term ', '') || '1');
  const [saveWeek, setSaveWeek] = useState('1');

  const handleSaveToInventory = () => {
    handleLinkInitiate('inventory', { 
      subject: saveSubject, 
      term: saveTerm, 
      week: saveWeek 
    });
    setSaveModalOpen(false);
  };

  const hasGenericOptions = result.questions.some(q => {
    const vals = Object.values(q.choices).map(v => v.trim().toUpperCase());
    return (vals.includes('A') && vals.includes('B') && vals.includes('C') && vals.includes('D')) ||
           (vals.includes('A. A') && vals.includes('B. B') && vals.includes('C. C') && vals.includes('D. D'));
  });

  const [showRawMarkdown, setShowRawMarkdown] = useState(false);
  const [markdownBuffer, setMarkdownBuffer] = useState(result.rawMarkdown || '');
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
  const [showReparseConfirm, setShowReparseConfirm] = useState(false);
  const [showSandboxModal, setShowSandboxModal] = useState(false);
  const [isInIframe] = useState(() => {
    try {
      return window.self !== window.top;
    } catch (e) {
      return true;
    }
  });
  
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [duplicateTest, setDuplicateTest] = useState<Test | null>(null);
  const [pendingTarget, setPendingTarget] = useState<'tests' | 'tos' | 'inventory' | 'none'>('inventory');
  const [pendingMeta, setPendingMeta] = useState<any>(null);

  const handlePrint = () => {
    if (isInIframe) {
      setShowSandboxModal(true);
      return;
    }
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleLinkInitiate = (target: 'tests' | 'tos' | 'inventory' | 'none', customMeta?: any) => {
    // Check if test with same title and subject exists
    const existing = tests.find(t => 
      t.title.trim().toLowerCase() === result.title.trim().toLowerCase() && 
      t.subject.trim().toLowerCase() === result.subject.trim().toLowerCase()
    );

    if (existing && !result.id) {
      setDuplicateTest(existing);
      setPendingTarget(target);
      setPendingMeta(customMeta);
      setShowSaveConfirm(true);
    } else {
      onLink(target, customMeta);
    }
  };

  const handleReparse = async () => {
    const targetMarkdown = showRawMarkdown ? markdownBuffer : result.rawMarkdown;
    if (!targetMarkdown) return;
    
    setIsReparsing(true);
    setReparseError(null);
    setReparseSuccess(null);
    setShowReparseConfirm(false);
    try {
      const response = await fetch('/api/parse-test-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markdown: targetMarkdown,
          examType: result.gradingPeriod
        })
      });
      if (!response.ok) throw new Error('Failed to parse markdown.');
      const parseData = await response.json();
      if (!parseData || !Array.isArray(parseData.questions)) {
        throw new Error('No questions parsed from content.');
      }
      
      const startNum = result.startNumber || 1;
      const mappedQuestions = parseData.questions.map((q: any, idx: number) => ({
        id: q.id || `Q${idx + startNum}`,
        text: q.text || '',
        choices: {
          A: cleanOptionText(q.options?.[0] || '', 'A'),
          B: cleanOptionText(q.options?.[1] || '', 'B'),
          C: cleanOptionText(q.options?.[2] || '', 'C'),
          D: cleanOptionText(q.options?.[3] || '', 'D')
        },
        answer: cleanCorrectResponse(q.correctResponse || 'A'),
        topic: q.topic || result.subject,
        bloomCategory: q.bloomCategory
      }));

      onUpdate({
        ...result,
        rawMarkdown: targetMarkdown,
        questions: mappedQuestions
      });
      setReparseSuccess('Content successfully reparsed and updated!');
      if (showRawMarkdown) setShowRawMarkdown(false);
    } catch (err: any) {
      setReparseError(err.message || 'Error reparsing questions.');
    } finally {
      setIsReparsing(false);
    }
  };

  const handleReloadFromList = () => {
    // Convert current structured questions back to markdown
    const startNum = result.startNumber || 1;
    let md = "";
    result.questions.forEach((q, idx) => {
      md += `${idx + startNum}. ${q.text}\n`;
      if (q.choices.A) md += `A. ${q.choices.A}\n`;
      if (q.choices.B) md += `B. ${q.choices.B}\n`;
      if (q.choices.C) md += `C. ${q.choices.C}\n`;
      if (q.choices.D) md += `D. ${q.choices.D}\n`;
      md += `ANSWER: ${q.answer}\n`;
      if (q.topic) md += `TOPIC: ${q.topic}\n`;
      if (q.bloomCategory) md += `BLOOM: ${q.bloomCategory}\n\n`;
      else md += "\n";
    });
    setMarkdownBuffer(md.trim());
    setShowRawMarkdown(true);
  };

  const handleDelete = (index: number) => {
    const newQuestions = result.questions.filter((_, i) => i !== index);
    onUpdate({ ...result, questions: newQuestions });
  };

  const startEditing = (index: number) => {
    setEditingIndex(index);
    setEditBuffer({ ...result.questions[index] });
  };

  const saveEdit = () => {
    if (editingIndex !== null && editBuffer) {
      const newQuestions = [...result.questions];
      newQuestions[editingIndex] = editBuffer;
      onUpdate({ ...result, questions: newQuestions });
      setEditingIndex(null);
      setEditBuffer(null);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6 relative">
      {saveStatus && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[60] w-full max-w-sm">
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`p-4 rounded-2xl border shadow-2xl flex items-center gap-3 ${
              saveStatus.type === 'success' 
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-400 backdrop-blur-md' 
                : 'bg-red-950/90 border-red-500/50 text-red-400 backdrop-blur-md'
            }`}
          >
            {saveStatus.type === 'success' ? <CheckCircle size={20} /> : <AlertCircle size={20} />}
            <p className="text-xs font-bold uppercase tracking-wider">{saveStatus.message}</p>
            <button 
              onClick={() => setSaveStatus(null)}
              className="ml-auto p-1 hover:bg-white/10 rounded-lg transition-colors"
            >
              <X size={14} />
            </button>
          </motion.div>
        </div>
      )}

      {isReparsing && (
        <div className="absolute inset-0 z-[70] flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] rounded-2xl">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-2xl flex flex-col items-center gap-4 max-w-xs text-center"
          >
            <div className="relative">
              <div className="w-16 h-16 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <RefreshCw size={24} className="text-indigo-400 animate-pulse" />
              </div>
            </div>
            <div>
              <h3 className="text-white font-black uppercase tracking-widest text-sm">Re-parsing Content</h3>
              <p className="text-[10px] text-slate-500 mt-1 font-bold uppercase tracking-wider">Synchronizing structure and TOS Matrix...</p>
            </div>
          </motion.div>
        </div>
      )}

      {showSaveConfirm && (
        <div className="absolute inset-0 z-[65] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-2xl max-w-md w-full space-y-6"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-indigo-500/10 rounded-2xl border border-indigo-500/20 text-indigo-400">
                <Save size={24} />
              </div>
              <div className="space-y-1">
                <h3 className="text-white font-black uppercase tracking-widest text-lg">Existing Test Found</h3>
                <p className="text-slate-400 text-xs leading-relaxed font-medium">
                  A test titled "{duplicateTest?.title}" for subject "{duplicateTest?.subject}" already exists in your inventory. Would you like to overwrite it or save as a new entry?
                </p>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowSaveConfirm(false)}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowSaveConfirm(false);
                  onLink(pendingTarget, pendingMeta);
                }}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-emerald-900/20"
              >
                Save as New
              </button>
              <button
                onClick={() => {
                  setShowSaveConfirm(false);
                  onLink(pendingTarget, { ...pendingMeta, overwriteId: duplicateTest?.id });
                }}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-900/20"
              >
                Overwrite
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {showReparseConfirm && (
        <div className="absolute inset-0 z-[65] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-slate-900 border border-slate-800 p-6 rounded-3xl shadow-2xl max-w-md w-full space-y-6"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-amber-500/10 rounded-2xl border border-amber-500/20 text-amber-500">
                <AlertCircle size={24} />
              </div>
              <div className="space-y-1">
                <h3 className="text-white font-black uppercase tracking-widest text-lg">Confirm Overwrite</h3>
                <p className="text-slate-400 text-xs leading-relaxed font-medium">
                  Re-parsing will overwrite your current question list and TOS matrix with the data from the editor. Any manual edits made to questions in the list will be lost.
                </p>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowReparseConfirm(false)}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all border border-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleReparse}
                className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-900/20"
              >
                Proceed & Overwrite
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {saveModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-md"
          >
            <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
              <Save size={20} className="text-indigo-400" />
              Save to Inventory
            </h3>
            <p className="text-sm text-slate-400 mb-6">Confirm the organization details for this test before saving.</p>
            
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Subject</label>
                {defaultSubject ? (
                  <div className="flex items-center gap-1.5 px-4 py-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-emerald-200 text-sm font-semibold select-none">
                    <Lock size={14} className="text-emerald-400 shrink-0" />
                    <span>{defaultSubject} (Locked to Target)</span>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={saveSubject}
                    onChange={(e) => setSaveSubject(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Term</label>
                  <input
                    type="text"
                    value={saveTerm}
                    onChange={(e) => setSaveTerm(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Week</label>
                  <input
                    type="text"
                    value={saveWeek}
                    onChange={(e) => setSaveWeek(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setSaveModalOpen(false)}
                className="px-4 py-2 text-sm font-bold text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveToInventory}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black rounded-xl transition-all shadow-[0_0_10px_rgba(79,70,229,0.2)]"
              >
                Save
              </button>
            </div>
          </motion.div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-300 transition-colors text-xs font-black uppercase tracking-widest"
        >
          <ArrowLeft size={14} /> Back to Config
        </button>
        <div className="flex items-center gap-3">
          <button
              onClick={() => handlePrint()}
              disabled={isLinking || result.questions.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all border border-slate-700"
            >
              <Printer size={14} /> Save to PDF
            </button>
           <button
             onClick={handleReloadFromList}
             className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all"
           >
             <RefreshCw size={14} /> Reload to Reparse
           </button>
           <button
             onClick={() => {
               setShowRawMarkdown(!showRawMarkdown);
               if (!showRawMarkdown) setMarkdownBuffer(result.rawMarkdown || '');
             }}
             className={`flex items-center gap-2 px-4 py-2 text-[11px] font-black uppercase tracking-widest rounded-xl transition-all border ${
               showRawMarkdown 
                 ? 'bg-amber-500/20 border-amber-500/40 text-amber-400' 
                 : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-white'
             }`}
           >
             <Sparkles size={14} /> {showRawMarkdown ? 'Cancel Edit' : 'Edit Raw Markdown'}
           </button>
           <button
             onClick={onExport}
             disabled={isLinking || result.questions.length === 0}
             className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:bg-slate-900 disabled:text-slate-700 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all border border-slate-700"
           >
             <FileDown size={14} /> Export Word
           </button>
           <button
             onClick={() => setSaveModalOpen(true)}
             disabled={isLinking || result.questions.length === 0}
             className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-indigo-900/20"
           >
             <Save size={14} /> Save to Inventory
           </button>
           <button
             onClick={() => handleLinkInitiate('tests')}
             disabled={isLinking || result.questions.length === 0}
             className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-emerald-900/20"
           >
             {isLinking ? 'Linking...' : <><Layers size={14} /> Link to Tests</>}
           </button>
           <button
             onClick={() => handleLinkInitiate('tos')}
             disabled={isLinking || result.questions.length === 0}
             className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white text-[11px] font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-blue-900/20"
           >
             {isLinking ? 'Linking...' : <><FileSpreadsheet size={14} /> Link to TOS</>}
           </button>
        </div>
      </div>

      {/* Stats Summary / Mini TOS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
             <FileSpreadsheet size={16} className="text-emerald-400" />
             <h4 className="text-[10px] font-black text-white uppercase tracking-widest">TOS Coverage</h4>
          </div>
          <div className="space-y-2 max-h-32 overflow-y-auto pr-1">
            {Object.entries(result.questions.reduce((acc, q) => {
              const topic = q.topic || 'General';
              acc[topic] = (acc[topic] || 0) + 1;
              return acc;
            }, {} as Record<string, number>)).map(([topic, count]) => (
              <div key={topic} className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 font-bold truncate pr-2">{topic}</span>
                <span className="text-[10px] font-black text-emerald-500 bg-emerald-500/10 px-1.5 rounded">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
             <Layers size={16} className="text-blue-400" />
             <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Bloom's Levels</h4>
          </div>
          <div className="space-y-2">
            {['Remembering', 'Understanding', 'Applying', 'Analyzing', 'Evaluating', 'Creating'].map(level => {
              const count = result.questions.filter(q => q.bloomCategory === level).length;
              if (count === 0) return null;
              return (
                <div key={level} className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-500 font-bold">{level}</span>
                  <span className="text-[10px] font-black text-blue-400 bg-blue-500/10 px-1.5 rounded">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
             <CheckCircle size={16} className="text-amber-400" />
             <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Key Matrix</h4>
          </div>
          <div className="grid grid-cols-5 gap-1 max-h-32 overflow-y-auto">
            {result.questions.map((q, idx) => (
              <div key={q.id} className="flex flex-col items-center p-1 bg-slate-950 border border-slate-800 rounded text-[9px]">
                <span className="text-slate-600 font-black mb-0.5">{idx + 1}</span>
                <span className="text-amber-400 font-black">{q.answer || q.correctResponse || '?'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col flex-1">
        <div className="p-4 bg-slate-950/50 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">{result.title}</h3>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              {result.subject} • {result.gradingPeriod} • {result.questions.length} Items Parsed
            </p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-full">
            <CheckCircle size={12} className="text-emerald-500" />
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Parsing Successful</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar bg-slate-950">
          {showRawMarkdown ? (
            <div className="h-full flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-500/10 rounded-lg border border-amber-500/20 text-amber-500">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h4 className="text-white text-xs font-bold uppercase tracking-wider">Raw Markdown Editor</h4>
                    <p className="text-[10px] text-slate-500 font-medium">Modify the generated markdown or paste teacher's material to re-parse.</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowReparseConfirm(true)}
                  disabled={isReparsing || !markdownBuffer.trim()}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all shadow-lg shadow-emerald-900/20 flex items-center gap-2"
                >
                  {isReparsing ? <RefreshCw size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                  Run Reparse Facility
                </button>
              </div>
              
              {reparseError && (
                <div className="bg-red-500/10 border border-red-500/20 p-3 rounded-xl flex items-center gap-2 text-red-400 text-xs font-bold">
                  <AlertCircle size={14} /> {reparseError}
                </div>
              )}

              <textarea
                value={markdownBuffer}
                onChange={(e) => setMarkdownBuffer(e.target.value)}
                placeholder="Paste exam markdown here..."
                className="flex-1 w-full bg-slate-900 border border-slate-800 rounded-2xl p-6 text-xs font-mono text-slate-300 outline-none focus:border-amber-500/30 resize-none custom-scrollbar"
              />
            </div>
          ) : (
            <>
          {/* Reparse Facility Banner */}
          {result.rawMarkdown && (
            <div className={`bg-slate-900 border ${reparseError ? 'border-red-900/40 bg-red-950/10' : reparseSuccess ? 'border-emerald-900/40 bg-emerald-950/10' : 'border-slate-800'} p-4 rounded-xl space-y-3 shadow-md transition-all`}>
              <div className="flex items-start gap-3">
                <div className={`p-2 rounded-lg border shrink-0 ${reparseError ? 'bg-red-500/10 border-red-500/20 text-red-500' : 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400'}`}>
                  <RefreshCw size={16} className={isReparsing ? 'animate-spin' : ''} />
                </div>
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                      Reparse Facility {reparseSuccess && <span className="text-[9px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded ml-2">Synced</span>}
                    </h4>
                    {hasGenericOptions && !reparseSuccess && !reparseError && (
                      <span className="text-[9px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded animate-pulse">Action Required: Generic Options Detected</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-normal">
                    {hasGenericOptions 
                      ? "Some options were captured with generic placeholders. Use the reparse facility to recover the original full-text choices from the generated content."
                      : "You can modify the raw markdown content or paste external teacher material into the Raw Editor to refresh this structured question list."}
                  </p>
                </div>
              </div>
              
              {reparseError && (
                <div className="text-[10px] bg-red-950/40 border border-red-900/40 rounded p-2 text-red-400 font-medium flex items-center gap-2">
                  <AlertCircle size={12} /> Error: {reparseError}
                </div>
              )}
              
              {reparseSuccess && !isReparsing && (
                <div className="text-[10px] bg-emerald-950/40 border border-emerald-900/40 rounded p-2 text-emerald-400 font-medium flex items-center gap-2">
                  <CheckCircle size={12} /> {reparseSuccess}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-1">
                {!showRawMarkdown && (
                  <button
                    onClick={() => {
                      setShowRawMarkdown(true);
                      setMarkdownBuffer(result.rawMarkdown || '');
                    }}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all"
                  >
                    Open Raw Editor
                  </button>
                )}
                <button
                  onClick={() => setShowReparseConfirm(true)}
                  disabled={isReparsing}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white text-[10px] font-black uppercase tracking-wider rounded-lg transition-all flex items-center gap-2 shadow-md shadow-indigo-950/40"
                >
                  {isReparsing ? (
                    <>
                      <RefreshCw size={12} className="animate-spin" />
                      Reparsing...
                    </>
                  ) : (
                    <>
                      <RefreshCw size={12} />
                      Run Reparse
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <AnimatePresence initial={false}>
            {result.questions.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-20 opacity-30">
                <AlertCircle size={48} className="text-slate-600 mb-4" />
                <p className="text-lg font-black text-slate-500 uppercase tracking-widest">No Items Found</p>
                <p className="text-sm text-slate-600 max-w-xs mx-auto">Parsing returned an empty list. Try generating again with different instructions.</p>
              </div>
            ) : (
              result.questions.map((q, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ delay: idx * 0.03 }}
                  className={`group bg-slate-900 border ${editingIndex === idx ? 'border-emerald-500/50 ring-1 ring-emerald-500/20' : 'border-slate-800'} rounded-xl p-4 transition-all`}
                >
                  {editingIndex === idx && editBuffer ? (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[10px] font-black text-emerald-500 uppercase">Editing Item #{idx + 1}</span>
                        <div className="flex gap-2">
                          <button onClick={() => setEditingIndex(null)} className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 text-[10px] font-black uppercase rounded-lg transition-colors">Cancel</button>
                          <button onClick={saveEdit} className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase rounded-lg transition-all flex items-center gap-1.5"><Save size={12}/> Save</button>
                        </div>
                      </div>
                      <textarea
                        value={editBuffer.text}
                        onChange={(e) => setEditBuffer({ ...editBuffer, text: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-slate-200 outline-none focus:border-emerald-500/30 min-h-[60px]"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        {(['A', 'B', 'C', 'D'] as const).map(opt => (
                          <div key={opt} className="flex items-center gap-2">
                            <span className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-black ${editBuffer.answer === opt ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-500'}`}>{opt}</span>
                            <input
                              type="text"
                              value={editBuffer.choices[opt] || ''}
                              onChange={(e) => setEditBuffer({
                                ...editBuffer,
                                choices: { ...editBuffer.choices, [opt]: e.target.value }
                              })}
                              className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-emerald-500/30"
                            />
                            <button 
                              type="button"
                              onClick={() => setEditBuffer({ ...editBuffer, answer: opt })}
                              className={`p-1 rounded transition-colors ${editBuffer.answer === opt ? 'text-emerald-500' : 'text-slate-700 hover:text-slate-500'}`}
                            >
                              <CheckCircle size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase">Item ID</label>
                          <input
                            type="text"
                            value={editBuffer.id}
                            onChange={(e) => setEditBuffer({ ...editBuffer, id: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-emerald-500/30 font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase">Topic/Competency</label>
                          <input
                            type="text"
                            value={editBuffer.topic || ''}
                            onChange={(e) => setEditBuffer({ ...editBuffer, topic: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-emerald-500/30"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] font-black text-slate-500 uppercase">Bloom's Taxonomy</label>
                          <select
                            value={editBuffer.bloomCategory || ''}
                            onChange={(e) => setEditBuffer({ ...editBuffer, bloomCategory: e.target.value as any })}
                            className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 outline-none focus:border-emerald-500/30"
                          >
                            <option value="">Select Level</option>
                            <option value="Remembering">Remembering</option>
                            <option value="Understanding">Understanding</option>
                            <option value="Applying">Applying</option>
                            <option value="Analyzing">Analyzing</option>
                            <option value="Evaluating">Evaluating</option>
                            <option value="Creating">Creating</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-4">
                      <div className="flex flex-col items-center gap-2 pt-1">
                        <div className="flex flex-col items-center">
                          <span className="w-8 h-6 bg-slate-800 text-slate-400 rounded flex items-center justify-center text-[9px] font-black border border-slate-700 font-mono mb-1">{q.id}</span>
                          <span className="text-[8px] text-slate-600 font-black uppercase">#{idx + 1}</span>
                        </div>
                        <div className="flex flex-col gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => startEditing(idx)} className="p-1.5 bg-slate-800 hover:bg-emerald-600/20 text-slate-500 hover:text-emerald-400 rounded-lg transition-all" title="Edit Item"><Edit3 size={12}/></button>
                          <button onClick={() => handleDelete(idx)} className="p-1.5 bg-slate-800 hover:bg-red-600/20 text-slate-500 hover:text-red-400 rounded-lg transition-all" title="Delete Item"><Trash2 size={12}/></button>
                        </div>
                      </div>
                      <div className="flex-1 space-y-3 min-w-0">
                        <div className="flex items-center justify-between gap-4">
                          <p className="text-xs font-bold text-slate-100 leading-relaxed pr-2">{q.text}</p>
                          <div className="flex items-center gap-2 shrink-0">
                             {q.bloomCategory && (
                               <span className="text-[9px] font-black px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded uppercase tracking-tighter">
                                 {q.bloomCategory}
                               </span>
                             )}
                             <span className="text-[9px] font-black px-2 py-0.5 bg-slate-800 text-slate-500 rounded uppercase tracking-tighter">
                               {q.topic || 'General'}
                             </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Object.entries(q.choices).map(([key, val]) => (
                            <div key={key} className={`flex items-center gap-3 p-2 rounded-lg border ${q.answer === key ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-slate-950/40 border-slate-800/50 text-slate-400'}`}>
                              <span className={`w-4 h-4 rounded flex items-center justify-center text-[9px] font-black shrink-0 ${q.answer === key ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-600'}`}>{key}</span>
                              <span className="text-[11px] truncate">{val}</span>
                              {q.answer === key && <CheckCircle size={10} className="ml-auto shrink-0" />}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </AnimatePresence>
          </>
        )}
      </div>
      </div>

      {/* Interactive Sandbox Print Warning Modal */}
      {showSandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setShowSandboxModal(false)}></div>
          <div className="relative bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl text-left">
            <div className="flex items-start gap-4 mb-4">
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl shrink-0">
                <Printer size={28} className="animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-black text-white">Direct Printing Disabled in Preview</h3>
                <p className="text-xs text-slate-400 leading-relaxed font-semibold">
                  Because this app is running in an interactive sandboxed preview, triggering a print from here will capture the AI Studio outer window, causing terrible layout issues, scaling problems, and cut-off pages.
                </p>
              </div>
            </div>

            <div className="space-y-3.5 my-5 bg-slate-950/50 border border-slate-800/60 rounded-2xl p-4">
              <h4 className="text-xs font-black uppercase tracking-wider text-indigo-400 font-mono">How to Generate your PDF:</h4>
              <div className="space-y-3 text-xs font-semibold text-slate-300">
                <div className="flex gap-2.5 items-start">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-indigo-950 text-indigo-400 font-bold text-[10px] border border-indigo-900/40 shrink-0">1</span>
                  <div className="space-y-0.5">
                    <p className="text-white font-bold">Open in New Tab (Recommended)</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      Click the <span className="text-white font-bold">"Open in New Tab"</span> arrow icon <ExternalLink size={12} className="inline mx-0.5 text-indigo-400" /> at the top-right of the live preview panel. Printing and "Save to PDF" will work 100% normally there!
                    </p>
                  </div>
                </div>
                <div className="flex gap-2.5 items-start border-t border-slate-900/80 pt-3">
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-950 text-emerald-400 font-bold text-[10px] border border-emerald-900/40 shrink-0">2</span>
                  <div className="space-y-0.5">
                    <p className="text-white font-bold">Alternative: Export as Word Document</p>
                    <p className="text-slate-400 text-[11px] leading-relaxed">
                      You can also use the <span className="text-white font-bold">"Export Word"</span> button on the main screen to save the full test to your computer immediately!
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSandboxModal(false)}
                className="px-4.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded-xl transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
