import React, { useState, useRef, useEffect } from 'react';
import { 
  LayoutList, 
  FileSpreadsheet, 
  Plus, 
  Trash2, 
  X, 
  CheckCircle, 
  Sparkles,
  AlertCircle,
  FileUp,
  Upload,
  Loader2,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Test, Classroom } from '../../types';
import { AIExamConfig } from './types';
import { getSuggestedCompetencies } from './utils';

export const getUnifiedFilename = (
  subject: string,
  schoolYear: string,
  term: string,
  category: string,
  column: string,
  examType: string
) => {
  const cleanSubj = (subject || 'Test').trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
  const cleanSy = (schoolYear || 'SY_2026-2027').trim().replace(/[^a-zA-Z0-9\-]/g, '_').replace(/_+/g, '_');
  const cleanTerm = `TERM_${term || '1'}`;
  
  let typeLabel = '';
  if (category === 'graded') {
    if (column === 'Summative1') typeLabel = 'SUMMATIVE_I';
    else if (column === 'Summative2') typeLabel = 'SUMMATIVE_II';
    else typeLabel = `TERM_EXAM_${term || '1'}`;
  } else {
    const et = examType || 'Diagnostic';
    if (et.toLowerCase().includes('pre') || et.toLowerCase().includes('diag')) typeLabel = 'PRETEST';
    else if (et.toLowerCase().includes('post')) typeLabel = 'POSTTEST';
    else typeLabel = et.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
  }

  return `${cleanSubj.toUpperCase()}_${cleanSy.toUpperCase()}_${cleanTerm.toUpperCase()}_${typeLabel.toUpperCase()}`;
};

interface ConfigStepProps {
  initialConfig: AIExamConfig;
  onGenerate: (config: AIExamConfig) => void;
  error: string | null;
  tests?: Test[];
  selectedTest?: Test | null;
  onSelectTestId?: (id: string) => void;
  schoolYears?: string[];
  classrooms?: Classroom[];
  defaultSubject?: string;
}

export default function ConfigStep({ initialConfig, onGenerate, error, tests, selectedTest, onSelectTestId, schoolYears, classrooms, defaultSubject }: ConfigStepProps) {
  const [config, setConfig] = useState<AIExamConfig>({
    ...initialConfig,
    subject: initialConfig.subject || defaultSubject || 'Biology',
    testCategory: initialConfig.testCategory || 'graded',
    title: initialConfig.title || '',
    linkToClassroomColumn: initialConfig.linkToClassroomColumn || 'Summative1'
  });
  const [viewMode, setViewMode] = useState<'list' | 'raw'>('list');
  const [competencies, setCompetencies] = useState<string[]>([]);
  const [newCompetency, setNewCompetency] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [isTitleCustom, setIsTitleCustom] = useState(false);

  const competencyInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-update initialConfig if it changes
  useEffect(() => {
    setConfig(prev => ({
      ...prev,
      ...initialConfig
    }));
  }, [initialConfig]);

  // Sync config subject to defaultSubject when present
  useEffect(() => {
    if (defaultSubject) {
      setConfig(prev => ({
        ...prev,
        subject: defaultSubject
      }));
    }
  }, [defaultSubject]);

  // Dynamic Title generation effect
  useEffect(() => {
    if (!isTitleCustom) {
      const generatedTitle = getUnifiedFilename(
        config.subject,
        config.schoolYear,
        config.term,
        config.testCategory,
        config.linkToClassroomColumn,
        config.examType
      );
      setConfig(prev => ({ ...prev, title: generatedTitle }));
    }
  }, [config.subject, config.testCategory, config.linkToClassroomColumn, config.examType, config.term, config.schoolYear, isTitleCustom]);

  useEffect(() => {
    if (selectedTest) {
      handlePullFromTest(selectedTest);
    }
  }, [selectedTest]);

  const handlePullFromTest = (test: Test) => {
    let term = config.term;
    if (test.gradingPeriod) {
      const match = test.gradingPeriod.match(/\d+/);
      if (match) term = match[0];
    }

    let extracted: string[] = [];
    if (Array.isArray(test.questions)) {
      extracted = Array.from(new Set(test.questions.map(q => q.topic).filter(Boolean) as string[]));
    }

    setCompetencies(extracted);
    setConfig(prev => ({
      ...prev,
      title: test.title,
      subject: test.subject || prev.subject,
      term,
      schoolYear: test.schoolYear || prev.schoolYear,
      topics: extracted.join('\n'),
      testCategory: test.testCategory || 'graded',
      linkToClassroomColumn: test.linkedGradesheetColumn || 'Summative1'
    }));
    setIsTitleCustom(true); // Don't overwrite the loaded test title
  };

  const cleanAndDeduplicateCompetencies = (list: string[]) => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of list) {
      const cleaned = item.replace(/^[-\*\d\.\s\|]+/, '').trim().replace(/[,\.;:]+$/, '');
      if (cleaned.length > 2) {
        const lower = cleaned.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          result.push(cleaned);
        }
      }
    }
    return result;
  };

  const handleAddCompetency = (textToAdd?: string) => {
    const text = textToAdd !== undefined ? textToAdd : newCompetency;
    if (!text.trim()) return;

    const parsedItems = text.split('\n').map(item => item.replace(/^[-\*\d\.\s]+/, '').trim()).filter(Boolean);
    const updated = cleanAndDeduplicateCompetencies([...competencies, ...parsedItems]);
    setCompetencies(updated);
    setConfig({ ...config, topics: updated.join('\n') });
    setNewCompetency('');
  };

  const handleRemoveCompetency = (index: number) => {
    const updated = competencies.filter((_, i) => i !== index);
    setCompetencies(updated);
    setConfig({ ...config, topics: updated.join('\n') });
  };

  const handleCleanDuplicates = () => {
    const updated = cleanAndDeduplicateCompetencies(competencies);
    setCompetencies(updated);
    setConfig({ ...config, topics: updated.join('\n') });
  };

  const [tosPromptInput, setTosPromptInput] = useState('');
  const [showTosPrompt, setShowTosPrompt] = useState(false);

  const handleParseTosPrompt = () => {
    if (!tosPromptInput.trim()) return;
    const lines = tosPromptInput.split('\n').map(l => l.trim()).filter(Boolean);
    const extracted: string[] = [];
    for (const line of lines) {
      const cleaned = line.replace(/^[\d\.\-\*\s\|]+/, '').trim();
      if (cleaned.length > 2) {
        extracted.push(cleaned);
      }
    }
    const updated = cleanAndDeduplicateCompetencies([...competencies, ...extracted]);
    setCompetencies(updated);
    setConfig({ ...config, topics: updated.join('\n') });
    setTosPromptInput('');
    setShowTosPrompt(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadStatus('Processing Document...');
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/ai/extract-text-from-file', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) throw new Error('Failed to process document');
      
      const data = await response.json();
      if (data.text) {
        handleAddCompetency(data.text);
        setUploadStatus('Extracted Successfully!');
        setTimeout(() => setUploadStatus(null), 3000);
      }
    } catch (err: any) {
      console.error(err);
      setUploadStatus('Extraction Failed');
      setTimeout(() => setUploadStatus(null), 3000);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full overflow-hidden">
      <div className="lg:col-span-5 flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2 pb-6">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <LayoutList size={14} className="text-emerald-400" /> 1. Build Parameters
          </h3>

          <div className="space-y-4">
            {/* Active Test Namer Input */}
            <div className="bg-slate-950 border border-slate-800/80 rounded-xl p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block">
                  Active Test Title
                </label>
                {isTitleCustom ? (
                  <button 
                    type="button" 
                    onClick={() => setIsTitleCustom(false)} 
                    className="text-[9px] text-slate-400 hover:text-emerald-400 transition-colors flex items-center gap-1"
                  >
                    <span>🔄 Revert to Auto-gen</span>
                  </button>
                ) : (
                  <span className="text-[8.5px] text-emerald-500/80 font-mono flex items-center gap-1">
                    ✨ Auto-generating
                  </span>
                )}
              </div>
              <input
                type="text"
                value={config.title || ''}
                onChange={(e) => {
                  setIsTitleCustom(true);
                  setConfig({ ...config, title: e.target.value });
                }}
                placeholder="Enter custom test name..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs font-semibold text-white outline-none focus:border-emerald-500/50 transition-all"
              />
            </div>

            {/* Graded vs Non-Graded Toggle */}
            <div className="grid grid-cols-2 gap-3 bg-slate-950 border border-slate-800/80 rounded-xl p-3">
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">
                  Test Classification
                </label>
                <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setConfig(prev => ({ 
                        ...prev, 
                        testCategory: 'graded',
                        linkToClassroomColumn: 'Summative1',
                        examType: 'Summative 1'
                      }));
                    }}
                    className={`flex-1 py-1 text-[10px] font-bold rounded-md transition-all ${
                      config.testCategory === 'graded' 
                        ? 'bg-emerald-600 text-white shadow-sm' 
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Graded
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfig(prev => ({ 
                        ...prev, 
                        testCategory: 'non-graded',
                        linkToClassroomColumn: undefined,
                        examType: 'Diagnostic'
                      }));
                    }}
                    className={`flex-1 py-1 text-[10px] font-bold rounded-md transition-all ${
                      config.testCategory === 'non-graded' 
                        ? 'bg-blue-600 text-white shadow-sm' 
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Non-Graded
                  </button>
                </div>
              </div>

              {/* Dynamic Link or Sub-Type Dropdown */}
              <div>
                {config.testCategory === 'graded' ? (
                  <>
                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">
                      Link to Gradesheet
                    </label>
                    <select
                      value={config.linkToClassroomColumn || 'Summative1'}
                      onChange={(e) => {
                        const val = e.target.value;
                        let mappedExamType = 'Summative 1';
                        let mappedTerm = '1';

                        if (val.startsWith('T3_')) {
                          mappedTerm = '3';
                        } else if (val.startsWith('T2_')) {
                          mappedTerm = '2';
                        } else {
                          mappedTerm = '1';
                        }

                        if (val.includes('Summative1')) mappedExamType = 'Summative 1';
                        else if (val.includes('Summative2')) mappedExamType = 'Summative 2';
                        else if (val.includes('TermExam')) mappedExamType = 'Term';

                        setConfig({ 
                          ...config, 
                          linkToClassroomColumn: val,
                          examType: mappedExamType,
                          term: mappedTerm
                        });
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-emerald-500/50 cursor-pointer"
                    >
                      <optgroup label="Term 1 Examinations">
                        <option value="Summative1">Term 1 - Summative 1</option>
                        <option value="Summative2">Term 1 - Summative 2</option>
                        <option value="TermExam">Term 1 - Term Exam</option>
                      </optgroup>
                      <optgroup label="Term 2 Examinations">
                        <option value="T2_Summative1">Term 2 - Summative 1</option>
                        <option value="T2_Summative2">Term 2 - Summative 2</option>
                        <option value="T2_TermExam">Term 2 - Term Exam</option>
                      </optgroup>
                      <optgroup label="Term 3 Examinations">
                        <option value="T3_Summative1">Term 3 - Summative 1</option>
                        <option value="T3_Summative2">Term 3 - Summative 2</option>
                        <option value="T3_TermExam">Term 3 - Term Exam</option>
                      </optgroup>
                    </select>
                  </>
                ) : (
                  <>
                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1.5 block tracking-wider">
                      Test Sub-Type
                    </label>
                    <select
                      value={config.examType}
                      onChange={(e) => {
                        setConfig({ ...config, examType: e.target.value });
                      }}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-blue-500/50 cursor-pointer"
                    >
                      <option value="Diagnostic">Diagnostic</option>
                      <option value="Pre-test">Pre-test</option>
                      <option value="Post-test">Post-test</option>
                      <option value="Formative">Formative</option>
                    </select>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
               <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Subject / Class</label>
                {defaultSubject ? (
                  <div className="flex items-center gap-1.5 px-3 py-2 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-emerald-200 text-xs font-semibold select-none">
                    <Lock size={12} className="text-emerald-400 shrink-0" />
                    <span className="truncate">{defaultSubject} (Locked to Target)</span>
                  </div>
                ) : classrooms && classrooms.length > 0 ? (
                  <div className="space-y-1.5">
                    <select
                      value={classrooms.some(c => c.name === config.subject) ? config.subject : 'custom'}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'custom') {
                          setConfig(prev => ({ ...prev, subject: '' }));
                        } else {
                          const matchedClass = classrooms.find(c => c.name === val);
                          let matchedSY = config.schoolYear;
                          if (matchedClass?.schoolYear) {
                            const csy = matchedClass.schoolYear;
                            const syWithoutSY = csy.replace(/^SY\s+/i, '');
                            if (schoolYears?.includes(csy)) {
                              matchedSY = csy;
                            } else if (schoolYears?.includes(syWithoutSY)) {
                              matchedSY = syWithoutSY;
                            } else {
                              const fallbackSY = schoolYears?.find(sy => sy.includes(syWithoutSY) || syWithoutSY.includes(sy));
                              if (fallbackSY) {
                                matchedSY = fallbackSY;
                              } else {
                                matchedSY = csy;
                              }
                            }
                          }
                          setConfig(prev => ({
                            ...prev,
                            subject: val,
                            schoolYear: matchedSY || prev.schoolYear
                          }));
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 transition-all cursor-pointer"
                    >
                      <option value="custom">-- Enter Custom Subject --</option>
                      {classrooms.map(c => (
                        <option key={c.id} value={c.name}>
                          {c.name} {c.schoolYear ? `(${c.schoolYear})` : ''}
                        </option>
                      ))}
                    </select>

                    {/* Show custom subject text input if 'custom' is selected or config.subject isn't in classrooms */}
                    {(!classrooms.some(c => c.name === config.subject) || !config.subject) && (
                      <input
                        type="text"
                        placeholder="Type custom subject name..."
                        value={config.subject}
                        onChange={(e) => setConfig({ ...config, subject: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 transition-all"
                      />
                    )}
                  </div>
                ) : (
                  <input
                    type="text"
                    value={config.subject}
                    onChange={(e) => setConfig({ ...config, subject: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 transition-all"
                  />
                )}
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Term</label>
                <select
                  value={config.term}
                  onChange={(e) => setConfig({ ...config, term: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 transition-all"
                >
                  <option value="1">First Term</option>
                  <option value="2">Second Term</option>
                  <option value="3">Third Term</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">School Year</label>
                <select
                  value={config.schoolYear || ''}
                  onChange={(e) => setConfig({ ...config, schoolYear: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 transition-all"
                >
                  <option value="">-- No Year --</option>
                  {schoolYears?.map(sy => (
                    <option key={sy} value={sy}>{sy}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Question Count</label>
                  <div className="flex gap-2">
                    <select
                      value={['25', '30', '50', '60'].includes(config.itemCount) ? config.itemCount : 'custom'}
                      onChange={(e) => {
                        if (e.target.value !== 'custom') {
                          setConfig({ ...config, itemCount: e.target.value });
                        } else {
                          if (['25', '30', '50', '60'].includes(config.itemCount)) {
                            setConfig({ ...config, itemCount: '10' });
                          }
                        }
                      }}
                      className={`bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none transition-all ${
                        !['25', '30', '50', '60'].includes(config.itemCount) ? 'w-1/2' : 'w-full'
                      }`}
                    >
                      <option value="25">25</option>
                      <option value="30">30</option>
                      <option value="50">50</option>
                      <option value="60">60</option>
                      <option value="custom">?</option>
                    </select>
                    
                    {!['25', '30', '50', '60'].includes(config.itemCount) && (
                      <input
                        type="number"
                        value={config.itemCount}
                        onChange={(e) => setConfig({ ...config, itemCount: e.target.value })}
                        className="w-1/2 bg-slate-950 border border-emerald-500/50 rounded-xl px-2 py-2 text-[10px] text-emerald-400 outline-none font-bold text-center"
                        min="1"
                        max="100"
                      />
                    )}
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Start #</label>
                  <input
                    type="number"
                    value={config.startNumber || '1'}
                    onChange={(e) => setConfig({ ...config, startNumber: e.target.value })}
                    placeholder="1"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-blue-500/50 text-center"
                  />
                </div>
              </div>

              {/* Sync with Existing Test (optional selector) */}
              {tests && tests.length > 0 && (
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider flex items-center gap-1.5">
                    <FileSpreadsheet size={10} /> Load Topics/Title From
                  </label>
                  <select
                    value={selectedTest?.id || ''}
                    onChange={(e) => onSelectTestId?.(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50 cursor-pointer"
                  >
                    <option value="" disabled>-- Select Existing Test --</option>
                    {tests.map(t => <option key={t.id} value={t.id}>[{t.subject}] {t.title}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Additional Context</label>
              <textarea
                value={config.additionalInstructions}
                onChange={(e) => setConfig({ ...config, additionalInstructions: e.target.value })}
                placeholder="Specific instructions for Gemini..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 outline-none focus:border-emerald-500/50 min-h-[60px] resize-none"
              />
            </div>
          </div>

          <button
            onClick={() => onGenerate(config)}
            disabled={!config.topics.trim()}
            className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-600 text-white font-black py-3 rounded-xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2 uppercase tracking-wider text-xs"
          >
            <Sparkles size={16} /> Generate & Parse Modularly
          </button>

          {error && (
            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 flex items-start gap-2">
              <AlertCircle className="text-rose-500 shrink-0" size={14} />
              <p className="text-[10px] font-bold text-rose-500 uppercase">{error}</p>
            </div>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 flex flex-col gap-4 overflow-hidden">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col flex-1 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
             <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
               <Plus size={14} className="text-emerald-400" /> 2. Define Competencies
             </h3>
             <div className="flex items-center gap-2">
               <button
                 type="button"
                 onClick={handleCleanDuplicates}
                 className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 text-emerald-400 font-bold text-[9px] uppercase rounded-lg border border-emerald-500/35 transition-all cursor-pointer flex items-center gap-1"
                 title="Remove duplicate or redundant competencies"
               >
                 Clean Redundancy
               </button>
               <div className="flex bg-slate-950 p-0.5 rounded-lg border border-slate-800 text-[9px] font-black uppercase">
                  <button onClick={() => setViewMode('list')} className={`px-2 py-1 rounded-md transition-all ${viewMode === 'list' ? 'bg-emerald-600/20 text-emerald-400' : 'text-slate-500'}`}>List</button>
                  <button onClick={() => setViewMode('raw')} className={`px-2 py-1 rounded-md transition-all ${viewMode === 'raw' ? 'bg-emerald-600/20 text-emerald-400' : 'text-slate-500'}`}>Raw</button>
               </div>
             </div>
          </div>

          <div className="flex-1 overflow-hidden flex flex-col gap-4">
            {/* TOS & Competency Prompt Parser Bar */}
            <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-3 space-y-2 shrink-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles size={12} /> Parse TOS / Paste Competencies Prompt
                </span>
                <button
                  type="button"
                  onClick={() => setShowTosPrompt(!showTosPrompt)}
                  className="text-[9px] font-bold text-slate-400 hover:text-emerald-400 uppercase underline cursor-pointer"
                >
                  {showTosPrompt ? 'Hide Prompt' : 'Open TOS Parser Prompt'}
                </button>
              </div>
              {showTosPrompt && (
                <div className="space-y-2 pt-1 animate-in fade-in duration-200">
                  <textarea
                    value={tosPromptInput}
                    onChange={(e) => setTosPromptInput(e.target.value)}
                    placeholder="Paste Table of Specifications (TOS) rows or curriculum competencies / topics here..."
                    className="w-full h-24 bg-slate-900 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 outline-none focus:border-emerald-500/50 resize-none font-mono"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTosPrompt(false)}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] uppercase rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleParseTosPrompt}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[10px] uppercase rounded-lg shadow cursor-pointer"
                    >
                      Parse & Import Competencies
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Manual Entry</label>
                <div className="flex gap-2">
                  <input
                    ref={competencyInputRef}
                    type="text"
                    value={newCompetency}
                    onChange={(e) => setNewCompetency(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddCompetency()}
                    placeholder="New topic..."
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300 outline-none focus:border-emerald-500/50"
                  />
                  <button onClick={() => handleAddCompetency()} className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white font-black text-[10px] uppercase rounded-xl transition-all">Add</button>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider">Automate from File</label>
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-dashed text-[10px] font-black uppercase transition-all ${
                    isUploading 
                    ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400' 
                    : 'bg-slate-950 border-slate-700 text-slate-400 hover:bg-slate-900 hover:border-slate-600'
                  }`}
                >
                  {isUploading ? <Loader2 size={14} className="animate-spin" /> : <FileUp size={14} />}
                  {uploadStatus || 'Upload Syllabus/PDF'}
                </button>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  className="hidden" 
                  accept=".pdf,.doc,.docx,.txt"
                />
              </div>
            </div>

            {viewMode === 'list' ? (
              <>
                <div className="flex-1 bg-slate-950/40 border border-slate-800/80 rounded-xl p-3 overflow-y-auto custom-scrollbar space-y-2">
                  {competencies.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center opacity-20 py-10">
                       <Plus size={32} />
                       <p className="text-[10px] font-black uppercase mt-2">No items added</p>
                    </div>
                  ) : (
                    competencies.map((c, i) => (
                      <div key={i} className="flex items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-2 rounded-lg group">
                        <span className="text-[11px] text-slate-300 leading-tight flex-1">{c}</span>
                        <button onClick={() => handleRemoveCompetency(i)} className="text-slate-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-opacity"><X size={14} /></button>
                      </div>
                    ))
                  )}
                </div>
                <div className="space-y-2">
                   <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Suggestions for {config.subject}</p>
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {getSuggestedCompetencies(config.subject).map((s, i) => (
                        <button 
                          key={i}
                          onClick={() => handleAddCompetency(s)}
                          disabled={competencies.includes(s)}
                          className={`text-left text-[10px] p-2 rounded-xl border transition-all ${competencies.includes(s) ? 'bg-slate-950/20 border-slate-900 text-slate-700' : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:bg-slate-850 hover:text-slate-200'}`}
                        >
                          {s}
                        </button>
                      ))}
                   </div>
                </div>
              </>
            ) : (
              <textarea
                value={config.topics}
                onChange={(e) => {
                  setConfig({ ...config, topics: e.target.value });
                  const lines = e.target.value.split('\n').filter(Boolean);
                  setCompetencies(lines);
                }}
                className="w-full flex-1 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs text-slate-300 outline-none resize-none"
                placeholder="Paste multiple lines here..."
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
