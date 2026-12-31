import React, { useState, useEffect } from 'react';
import { safeStorage } from '../../utils/storage';
import { 
  Sparkles, 
  Layers,
  Loader2,
  AlertCircle,
  Thermometer,
  CheckCircle2,
  Link as LinkIcon,
  FileDown,
  RefreshCw,
  Printer,
  BookOpen,
  X
} from 'lucide-react';
import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  Table as DocxTable, 
  TableRow as DocxTableRow, 
  TableCell as DocxTableCell, 
  WidthType, 
  AlignmentType, 
  HeadingLevel,
  PageBreak,
  VerticalAlign
} from 'docx';
import { saveAs } from 'file-saver';
import { motion, AnimatePresence } from 'motion/react';
import { Test, Classroom } from '../../types';
import { AIStep, AIExamConfig, AIParsedResult, LinkPhase, GenPhase } from './types';
import ReviewStep from './ReviewStep';
import ConfigStep from './ConfigStep';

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

interface AITestGeneratorProps {
  onSaveToTestCreator?: (testData: { 
    id?: string, 
    title: string, 
    subject: string, 
    gradingPeriod: string, 
    questions: any[],
    testCategory?: 'graded' | 'non-graded',
    linkedGradesheetColumn?: string,
    schoolYear?: string
  }, targetTab?: 'tests' | 'tos' | 'inventory' | 'none') => void;
  onNavigateToInventory?: () => void;
  defaultSubject?: string;
  tests?: Test[];
  selectedTest?: Test | null;
  onSelectTestId?: (id: string) => void;
  initialConfig?: Partial<AIExamConfig>;
  isOpen?: boolean;
  onClose?: () => void;
  schoolYears?: string[];
  selectedSchoolYear?: string;
  classrooms?: Classroom[];
}

export default function AITestGenerator(props: AITestGeneratorProps) {
  const [step, setStep] = useState<AIStep>('config');
  const [genPhase, setGenPhase] = useState<GenPhase>('idle');
  const [linkPhase, setLinkPhase] = useState<LinkPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [linkedCount, setLinkedCount] = useState(0);
  const [config, setConfig] = useState<AIExamConfig>({
    subject: props.initialConfig?.subject || props.defaultSubject || 'Biology',
    topics: props.initialConfig?.topics || '',
    examType: props.initialConfig?.examType || 'Summative 1',
    itemCount: props.initialConfig?.itemCount || '25',
    startNumber: props.initialConfig?.startNumber || '1',
    term: props.initialConfig?.term || '1',
    schoolYear: props.initialConfig?.schoolYear || (props.selectedSchoolYear !== 'ALL' ? props.selectedSchoolYear : (props.schoolYears?.[0] || '')),
    additionalInstructions: props.initialConfig?.additionalInstructions || '',
    testCategory: props.initialConfig?.testCategory || 'graded',
    title: props.initialConfig?.title || '',
    linkToClassroomColumn: props.initialConfig?.linkToClassroomColumn || 'Summative1'
  });

  const [result, setResult] = useState<AIParsedResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const [sessionRecovered, setSessionRecovered] = useState(false);
  const [hasFrozenState, setHasFrozenState] = useState(false);

  const handleReloadExistingTest = () => {
    if (!props.selectedTest) return;
    
    // Map existing Test questions back to generator's internal format
    const mapped = props.selectedTest.questions.map((q, idx) => ({
      id: q.id || `Q${idx + 1}`,
      text: q.text,
      choices: {
        A: (q as any).choices?.A || (q.options?.[0] || ''),
        B: (q as any).choices?.B || (q.options?.[1] || ''),
        C: (q as any).choices?.C || (q.options?.[2] || ''),
        D: (q as any).choices?.D || (q.options?.[3] || '')
      },
      answer: q.correctResponse || (q as any).answer || 'A',
      topic: q.topic || props.selectedTest?.subject,
      bloomCategory: q.bloomCategory
    }));

    setResult({
      id: props.selectedTest.id,
      title: props.selectedTest.title,
      subject: props.selectedTest.subject,
      gradingPeriod: props.selectedTest.gradingPeriod || 'Term 1',
      questions: mapped,
      rawMarkdown: (props.selectedTest as any).rawMarkdown || '',
      startNumber: 1
    });
    setStep('review');
  };

  // --- STATE PERSISTENCE & RECOVERY (FREEZE FACILITY) ---
  useEffect(() => {
    let saved = null;
    try {
      saved = safeStorage.getItem('ai_test_generator_frozen_state');
    } catch (e) {
      console.warn("localStorage not available", e);
    }
    
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.result && Array.isArray(parsed.result.questions)) {
          setHasFrozenState(true);
          // Auto-recover on mount if step is not already review or complete
          setResult(parsed.result);
          setSessionRecovered(true);
          setTimeout(() => setSessionRecovered(false), 5000);
        }
        if (parsed.config) setConfig(parsed.config);
        if (parsed.step && !['generating', 'linking'].includes(parsed.step)) {
          setStep(parsed.step);
        }
      } catch (e) {
        console.error("Recall state failed:", e);
      }
    }
  }, []);

  useEffect(() => {
    try {
      const currentSaved = safeStorage.getItem('ai_test_generator_frozen_state');
      const parsed = currentSaved ? JSON.parse(currentSaved) : {};
      
      const newResult = result || parsed.result; // keep old result if current is null
      
      if (newResult || config) {
        safeStorage.setItem('ai_test_generator_frozen_state', JSON.stringify({
          result: newResult,
          config: config || parsed.config,
          step: step === 'generating' || step === 'linking' ? 'review' : step
        }));
        
        if (newResult && Array.isArray(newResult.questions)) {
          setHasFrozenState(true);
        } else {
          setHasFrozenState(false);
        }
      }
    } catch (e) {
      console.warn("localStorage save failed", e);
    }
  }, [result, config, step]);

  const clearFrozenState = () => {
    try {
      safeStorage.removeItem('ai_test_generator_frozen_state');
      setHasFrozenState(false);
    } catch (e) {}
  };

  const handleRecover = () => {
    try {
      const saved = safeStorage.getItem('ai_test_generator_frozen_state');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.result && Array.isArray(parsed.result.questions)) {
          setResult(parsed.result);
          if (parsed.config) setConfig(parsed.config);
          setStep('review');
          setSessionRecovered(true);
          setTimeout(() => setSessionRecovered(false), 5000);
        }
      }
    } catch (e) {
      console.error("Manual recall failed:", e);
    }
  };
  // ------------------------------------------------------

  useEffect(() => {
    if (props.initialConfig) {
      setConfig(prev => ({
        ...prev,
        ...props.initialConfig
      }));
    }
  }, [props.initialConfig]);

  const handleGenerate = async (finalConfig: AIExamConfig) => {
    clearFrozenState();
    setConfig(finalConfig);
    setStep('generating');
    setProgress(0);
    setError(null);

    try {
      setGenPhase('tos_build');
      setProgress(10);
      await new Promise(r => setTimeout(r, 800));

      setGenPhase('exam_build');
      setProgress(25);
      const genResponse = await fetch('/api/generate-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalConfig)
      });

      if (!genResponse.ok) {
        let errorMsg = 'Exam generation failed.';
        try {
          const errData = await genResponse.json();
          errorMsg = errData.error || errorMsg;
        } catch {
          const text = await genResponse.text();
          if (text && !text.startsWith('<')) errorMsg = text;
        }
        throw new Error(errorMsg);
      }
      
      setGenPhase('exam_parse');
      setProgress(60);
      let genData: any;
      try {
        genData = await genResponse.json();
      } catch {
        throw new Error('Received invalid non-JSON response from server during exam generation.');
      }

      setGenPhase('tos_parse');
      setProgress(75);
      const parseResponse = await fetch('/api/parse-test-markdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markdown: genData.testContent,
          examType: finalConfig.examType
        })
      });

      if (!parseResponse.ok) {
        let errorMsg = 'Test parsing failed.';
        try {
          const errData = await parseResponse.json();
          errorMsg = errData.error || errorMsg;
        } catch {
          const text = await parseResponse.text();
          if (text && !text.startsWith('<')) errorMsg = text;
        }
        throw new Error(errorMsg);
      }
      
      setGenPhase('finalizing');
      setProgress(90);
      let parseData: any;
      try {
        parseData = await parseResponse.json();
      } catch {
        throw new Error('Received invalid non-JSON response from server during test parsing.');
      }

      if (!parseData || !Array.isArray(parseData.questions)) {
        throw new Error('Parsed data is invalid or contains no questions.');
      }

      // Map server Question format to AIQuestion format
      const startNum = parseInt(finalConfig.startNumber || '1') || 1;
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
        topic: q.topic || finalConfig.subject,
        bloomCategory: q.bloomCategory
      }));

      setResult({
        id: props.selectedTest?.id || undefined,
        title: finalConfig.title || `${finalConfig.subject}, Term ${finalConfig.term}, ${finalConfig.examType}`,
        subject: finalConfig.subject,
        gradingPeriod: `Term ${finalConfig.term}`,
        questions: mappedQuestions,
        rawMarkdown: genData.testContent,
        startNumber: startNum
      });
      setProgress(100);
      setTimeout(() => {
        setStep('review');
        setGenPhase('idle');
      }, 500);
    } catch (err: any) {
      setError(err.message || 'Pipeline error occurred.');
      setGenPhase('idle');
      // We stay on the 'generating' step so the user can see the error
    }
  };

  const handleLink = async (targetTab: 'tests' | 'tos' | 'inventory' | 'none', customMeta?: { subject: string, term: string, week: string, overwriteId?: string }) => {
    if (!result || !props.onSaveToTestCreator) return;
    setIsLinking(true);
    setStep('linking');
    setProgress(0);
    
    try {
      // TOS Pipeline
      setLinkPhase('tos_build');
      setProgress(5);
      await new Promise(r => setTimeout(r, 600));
      
      setLinkPhase('tos_parse');
      setProgress(10);
      await new Promise(r => setTimeout(r, 600));
      
      setLinkPhase('tos_link');
      setProgress(15);
      await new Promise(r => setTimeout(r, 600));

      // Exam Item Pipeline (Granular - Per Item)
      const mappedQuestions = [];
      const totalItems = result.questions.length;
      
      for (let i = 0; i < totalItems; i++) {
        const q = result.questions[i];
        
        setLinkPhase('item_gen');
        await new Promise(r => setTimeout(r, 50));

        setLinkPhase('item_parse');
        const optionsArray = [q.choices.A, q.choices.B, q.choices.C, q.choices.D].filter(Boolean);
        const choicesContent = Object.entries(q.choices)
          .map(([key, val]) => `${key}. ${val}`)
          .join('\n');
        await new Promise(r => setTimeout(r, 50));

        setLinkPhase('item_link');
        mappedQuestions.push({
          id: q.id || `Q${i + 1}`,
          text: q.text,
          choicesContent,
          options: optionsArray,
          correctResponse: q.answer || q.correctResponse || 'A',
          topic: q.topic || result.subject,
          bloomCategory: q.bloomCategory
        });
        
        const currentProgress = 15 + Math.floor(((i + 1) / totalItems) * 60);
        setProgress(currentProgress);
        await new Promise(r => setTimeout(r, 50));
      }

      // Key Pipeline (Granular)
      setLinkPhase('key_gen');
      setProgress(80);
      await new Promise(r => setTimeout(r, 500));

      setLinkPhase('key_parse');
      setProgress(85);
      await new Promise(r => setTimeout(r, 500));

      setLinkPhase('key_link');
      setProgress(90);
      await new Promise(r => setTimeout(r, 500));

      // Finalizing
      setLinkPhase('finalizing');
      setProgress(95);
      
      // We wrap this in a promise to ensure ReviewStep can await it
      await Promise.resolve(props.onSaveToTestCreator({
        ...result,
        id: customMeta?.overwriteId || result.id,
        title: customMeta ? `${result.title} (Week ${customMeta.week})` : result.title,
        subject: customMeta ? customMeta.subject : result.subject,
        gradingPeriod: customMeta ? (customMeta.term.startsWith('Term') ? customMeta.term : `Term ${customMeta.term}`) : result.gradingPeriod,
        questions: mappedQuestions,
        testCategory: config.testCategory,
        linkedGradesheetColumn: config.linkToClassroomColumn,
        schoolYear: config.schoolYear
      }, targetTab));
      
      setProgress(100);
      setLinkedCount(prev => prev + mappedQuestions.length);
      setError(null);
      
      setTimeout(() => setStep('complete'), 1000);
    } catch (err: any) {
      setError("Linking failed: " + err.message);
      setStep('review');
      throw err; // Re-throw so ReviewStep catch block triggers
    } finally {
      setIsLinking(false);
      setLinkPhase('idle');
    }
  };

  const handleExportDOCX = async () => {
    if (!result) return;

    const sections = [];
    
    // Header & Info
    const examHeader = [
      new Paragraph({
        text: result.subject.toUpperCase(),
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
      }),
      new Paragraph({
        text: result.gradingPeriod,
        heading: HeadingLevel.HEADING_2,
        alignment: AlignmentType.CENTER,
      }),
      new Paragraph({
        text: result.title,
        heading: HeadingLevel.HEADING_3,
        alignment: AlignmentType.CENTER,
      }),
      new Paragraph({ text: '' }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Name: ____________________________________ ', bold: true }),
          new TextRun({ text: 'Section: ___________ ', bold: true }),
          new TextRun({ text: 'Date: ___________', bold: true }),
        ],
        alignment: AlignmentType.CENTER,
      }),
      new Paragraph({ text: '' }),
    ];

    // Questions Section
    const questionParagraphs = [];
    const startNum = result.startNumber || 1;
    result.questions.forEach((q, idx) => {
      const qNum = idx + startNum;
      questionParagraphs.push(
        new Paragraph({
          children: [
            new TextRun({ text: `${qNum}. `, bold: true }),
            new TextRun({ text: q.bloomCategory ? `[${q.bloomCategory}] ` : '', italics: true, color: '666666' }),
            new TextRun({ text: q.text }),
          ],
          spacing: { before: 240 },
        })
      );

      // Choices
      ['A', 'B', 'C', 'D'].forEach(letter => {
        const choiceText = (q.choices as any)[letter];
        if (choiceText) {
          questionParagraphs.push(
            new Paragraph({
              children: [
                new TextRun({ text: `${letter}. `, bold: true }),
                new TextRun({ text: choiceText }),
              ],
              indent: { left: 720 },
            })
          );
        }
      });
    });

    // Answer Key Section
    const answerKeyParagraphs = [
      new PageBreak(),
      new Paragraph({
        text: 'KEY TO CORRECTION',
        heading: HeadingLevel.HEADING_2,
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 200 }
      })
    ];

    // Grid for answer key (e.g. 1. A, 2. B)
    const keyRows = [];
    for (let i = 0; i < result.questions.length; i += 5) {
      const cells = [];
      for (let j = 0; j < 5; j++) {
        const qIdx = i + j;
        if (qIdx < result.questions.length) {
          const qNum = qIdx + startNum;
          cells.push(
            new DocxTableCell({
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: `${qNum}. `, bold: true }),
                    new TextRun({ text: result.questions[qIdx].answer || 'N/A' }),
                  ],
                  alignment: AlignmentType.CENTER,
                })
              ],
              width: { size: 20, type: WidthType.PERCENTAGE },
              verticalAlign: VerticalAlign.CENTER,
            })
          );
        } else {
          cells.push(new DocxTableCell({ children: [], width: { size: 20, type: WidthType.PERCENTAGE } }));
        }
      }
      keyRows.push(new DocxTableRow({ children: cells }));
    }

    const keyTable = new DocxTable({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: keyRows,
    });

    // Final Document Assembly
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            margin: {
              top: 1440,
              right: 1440,
              bottom: 1440,
              left: 1440,
            },
          },
        },
        children: [
          ...examHeader,
          ...questionParagraphs,
          ...answerKeyParagraphs,
          keyTable,
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `${result.title.replace(/\s+/g, '_')}_EXAM.docx`);
  };

  const getPhaseLabel = () => {
    switch (linkPhase) {
      case 'tos_build': return 'Building Table of Specifications...';
      case 'tos_parse': return 'Parsing TOS Competencies...';
      case 'tos_link': return 'Linking TOS to Exam Blueprint...';
      case 'item_gen': return 'Building Exam Items...';
      case 'item_parse': return 'Parsing Question Structures...';
      case 'item_link': return 'Linking Items to Database...';
      case 'key_gen': return 'Building Key to Correction...';
      case 'key_parse': return 'Parsing Answer Key Matrix...';
      case 'key_link': return 'Linking Matrix to Test Sheet...';
      case 'finalizing': return 'Synchronizing Workspace...';
      default: return 'Processing...';
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 p-6 overflow-hidden">
      <AnimatePresence>
        {sessionRecovered && (
          <motion.div
            initial={{ height: 0, opacity: 0, marginBottom: 0 }}
            animate={{ height: 'auto', opacity: 1, marginBottom: 24 }}
            exit={{ height: 0, opacity: 0, marginBottom: 0 }}
            className="overflow-hidden shrink-0"
          >
            <div className="bg-indigo-600/20 border border-indigo-500/30 rounded-2xl p-4 flex items-center justify-between gap-4 text-indigo-400 shadow-lg shadow-indigo-950/20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/20 rounded-lg">
                  <RefreshCw className="w-5 h-5 animate-spin-reverse" />
                </div>
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-white">Previous Session Recovered</p>
                  <p className="text-[10px] font-bold text-indigo-400/80 mt-0.5">Your generated Exam Build and TOS state has been recalled from local storage.</p>
                </div>
              </div>
              <button 
                onClick={() => setSessionRecovered(false)} 
                className="p-2 hover:bg-white/10 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <Layers className="text-emerald-500" />
            AI Modular Generator
          </h2>
          <p className="text-sm text-slate-500 font-medium">Modular Building, Parsing, and Linking pipeline.</p>
        </div>

        <div className="flex items-center gap-6">
          {/* Thermometer Status Indicator */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl px-5 py-3 flex items-center gap-6 shadow-xl min-w-[320px]">
             <div className="flex flex-col gap-2 flex-1">
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                    <Thermometer size={12} className={progress > 0 ? 'text-emerald-500' : 'text-slate-600'} />
                    Pipeline Status
                  </span>
                  <span className={`text-[10px] font-black tracking-tighter ${progress === 100 ? 'text-emerald-400' : progress > 0 ? 'text-amber-400' : 'text-slate-600'}`}>
                    {progress}% Complete
                  </span>
                </div>
                
                {/* Long Thermometer Bar with Bulb */}
                <div className="flex items-center gap-0 w-full group">
                   <div className={`w-4 h-4 rounded-full border-2 transition-colors duration-500 flex-shrink-0 -mr-1 z-10 ${
                     progress === 100 ? 'bg-emerald-500 border-emerald-400' :
                     progress > 0 ? 'bg-amber-500 border-amber-400' :
                     'bg-slate-900 border-slate-800'
                   }`} />
                   <div className="h-2.5 flex-1 bg-slate-950 rounded-r-full border border-slate-800 overflow-hidden relative">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        className={`h-full rounded-r-full transition-colors duration-500 ${
                          progress === 100 ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]' : 
                          progress > 0 ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.3)]' : 
                          'bg-slate-800'
                        }`}
                      />
                   </div>
                </div>
             </div>
             
             <div className="h-10 w-px bg-slate-800" />

             <div className="flex flex-col items-start gap-1">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Linked</span>
                <div className="flex items-center gap-2 text-emerald-400">
                   <span className="text-sm font-black">{linkedCount}</span>
                   <LinkIcon size={14} />
                </div>
             </div>
          </div>
        </div>
      </div>

      {/* Stage Indicator */}
      <div className="flex items-center gap-3 mb-6">
        {[
          { id: 'config', label: 'Configure', icon: Sparkles },
          { id: 'generating', label: 'Building', icon: Loader2 },
          { id: 'review', label: 'Review', icon: CheckCircle2 },
          { id: 'linking', label: 'Linking', icon: LinkIcon }
        ].map((s, idx) => {
          const isActive = step === s.id;
          const isDone = 
            (step === 'complete') ||
            (step === 'linking' && s.id !== 'linking') ||
            (step === 'review' && ['config', 'generating'].includes(s.id)) ||
            (step === 'generating' && s.id === 'config');
            
          const Icon = s.icon;
          
          return (
            <React.Fragment key={s.id}>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${
                isActive ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-400' :
                isDone ? 'bg-slate-900 border-slate-800 text-slate-400' :
                'bg-slate-950 border-slate-900 text-slate-700'
              }`}>
                <Icon size={12} className={isActive && (s.id === 'generating' || s.id === 'linking') ? 'animate-spin' : ''} />
                <span className="text-[10px] font-black uppercase tracking-widest">{s.label}</span>
              </div>
              {idx < 3 && <div className={`h-px w-6 ${isDone ? 'bg-emerald-500/30' : 'bg-slate-800'}`} />}
            </React.Fragment>
          );
        })}
      </div>

      <div className="flex-1 overflow-hidden relative">
        <AnimatePresence mode="wait">
          {step === 'config' && (
            <motion.div
              key="config"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="h-full flex flex-col"
            >
              <div className="flex gap-4 mb-4 flex-shrink-0">
                {hasFrozenState && (
                  <div className="flex-1 flex items-center justify-between bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-lg">
                    <div className="flex items-center gap-3">
                       <div className="p-2 bg-emerald-500/10 rounded-lg border border-emerald-500/20">
                         <RefreshCw className="text-emerald-500 w-5 h-5" />
                       </div>
                       <div>
                         <h4 className="text-white text-sm font-bold tracking-tight">Recover Session</h4>
                         <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Recently generated test is available.</p>
                       </div>
                    </div>
                    <button
                      onClick={handleRecover}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all"
                    >
                      Load Previous
                    </button>
                  </div>
                )}
                {props.selectedTest && (
                  <div className="flex-1 flex items-center justify-between bg-slate-900 border border-slate-800 p-4 rounded-xl shadow-lg">
                    <div className="flex items-center gap-3">
                       <div className="p-2 bg-amber-500/10 rounded-lg border border-amber-500/20">
                         <BookOpen className="text-amber-500 w-5 h-5" />
                       </div>
                       <div>
                         <h4 className="text-white text-sm font-bold tracking-tight">Current Selection</h4>
                         <p className="text-[10px] text-slate-400 mt-0.5 font-medium">Reload "{props.selectedTest.title}" for analysis.</p>
                       </div>
                    </div>
                    <button
                      onClick={handleReloadExistingTest}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all"
                    >
                      Reload to AI
                    </button>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <ConfigStep 
                  initialConfig={config} 
                  onGenerate={handleGenerate} 
                  error={error}
                  tests={props.tests}
                  selectedTest={props.selectedTest}
                  onSelectTestId={props.onSelectTestId}
                  schoolYears={props.schoolYears}
                  classrooms={props.classrooms}
                  defaultSubject={props.defaultSubject}
                />
              </div>
            </motion.div>
          )}

          {step === 'generating' && (
            <motion.div
              key="generating"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center gap-6"
            >
              <div className="relative">
                <Loader2 className="animate-spin text-emerald-500" size={64} />
                <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-emerald-400" size={32} />
              </div>
              <div className="text-center space-y-4">
                {error ? (
                  <div className="max-w-md mx-auto space-y-4">
                    <div className="bg-red-500/10 border border-red-500/30 p-4 rounded-2xl flex items-start gap-3 text-left">
                      <AlertCircle className="text-red-400 flex-shrink-0 mt-0.5" size={16} />
                      <div className="space-y-1">
                        <p className="text-xs font-black text-red-400 uppercase tracking-widest">Generation Failed</p>
                        <p className="text-xs text-red-300/80 leading-relaxed">{error}</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => {
                        setError(null);
                        setStep('config');
                        setProgress(0);
                      }}
                      className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all"
                    >
                      Go Back to Config
                    </button>
                  </div>
                ) : (
                  <>
                    <h3 className="text-xl font-black text-white uppercase tracking-widest">Modular Building</h3>
                    <p className="text-slate-500 font-medium max-w-sm">
                      {genPhase === 'tos_build' ? 'Drafting Blueprint...' : 
                       genPhase === 'exam_build' ? 'Building Exam Sheet...' :
                       genPhase === 'exam_parse' ? 'Finalizing Questions...' :
                       genPhase === 'tos_parse' ? 'Validating TOS Matrix...' :
                       'Preparing Review...'}
                    </p>
                    
                    <div className="flex items-center gap-0 w-64 group mx-auto">
                       <div className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-500 flex-shrink-0 -mr-1 z-10 ${
                         progress === 100 ? 'bg-emerald-500 border-emerald-400' :
                         progress > 0 ? 'bg-amber-500 border-amber-400' :
                         'bg-slate-900 border-slate-800'
                       }`} />
                       <div className="h-2.5 flex-1 bg-slate-950 rounded-r-full border border-slate-800 overflow-hidden relative">
                          <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: `${progress}%` }}
                            className="h-full rounded-r-full bg-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.5)]" 
                          />
                       </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto mt-6">
                      {[
                        { id: 'tos_build', label: 'Build TOS' },
                        { id: 'exam_build', label: 'Build Exam' },
                        { id: 'exam_parse', label: 'Parse Items' },
                        { id: 'tos_parse', label: 'Parse TOS' }
                      ].map((p, idx) => {
                        const isCompleted = progress > (idx === 0 ? 10 : idx === 1 ? 25 : idx === 2 ? 60 : 75);
                        const isCurrent = genPhase === p.id;
                        return (
                          <div key={p.id} className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest bg-slate-900/50 p-2 rounded-xl border border-slate-800">
                            {isCompleted ? <CheckCircle2 size={10} className="text-emerald-500" /> : isCurrent ? <Loader2 size={10} className="animate-spin text-amber-400" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-800" />}
                            <span className={isCompleted ? 'text-emerald-500' : isCurrent ? 'text-amber-400' : 'text-slate-700'}>{p.label}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}

          {step === 'linking' && (
            <motion.div
              key="linking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center gap-6"
            >
              <div className="relative">
                <LinkIcon className="animate-pulse text-blue-500" size={64} />
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center animate-bounce shadow-lg">
                   <CheckCircle2 size={14} className="text-white" />
                </div>
              </div>
              <div className="text-center space-y-4">
                <h3 className="text-xl font-black text-white uppercase tracking-widest">Streamlined Linking</h3>
                <p className="text-slate-500 font-medium max-w-sm">
                  {getPhaseLabel()}
                </p>
                
                <div className="flex items-center gap-0 w-64 group mx-auto">
                   <div className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-500 flex-shrink-0 -mr-1 z-10 ${
                     progress === 100 ? 'bg-emerald-500 border-emerald-400' :
                     progress > 0 ? 'bg-blue-500 border-blue-400' :
                     'bg-slate-900 border-slate-800'
                   }`} />
                   <div className="h-2 bg-slate-950 rounded-r-full border border-slate-800 overflow-hidden relative flex-1">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        className="h-full bg-blue-600 shadow-[0_0_10px_rgba(37,99,235,0.5)]" 
                      />
                   </div>
                </div>

                <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto mt-6">
                  {/* TOS Column */}
                  <div className="space-y-2 text-left bg-slate-900/50 p-4 rounded-2xl border border-slate-800/50">
                    <h4 className="text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest border-b border-slate-800 pb-2">TOS Stage</h4>
                    {[
                      { id: 'tos_build', label: 'Build TOS' },
                      { id: 'tos_parse', label: 'Parse TOS' },
                      { id: 'tos_link', label: 'Link TOS' }
                    ].map((p, idx) => {
                      const isCompleted = progress > 15 || (idx === 0 && progress >= 5) || (idx === 1 && progress >= 10);
                      const isCurrent = linkPhase === p.id;
                      return (
                        <div key={p.id} className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest py-1">
                          <span className={isCompleted ? 'text-emerald-500' : isCurrent ? 'text-blue-400' : 'text-slate-700'}>{p.label}</span>
                          {isCompleted ? <CheckCircle2 size={10} className="text-emerald-500" /> : isCurrent ? <Loader2 size={10} className="animate-spin text-blue-400" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-800" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Items Column */}
                  <div className="space-y-2 text-left bg-slate-900/50 p-4 rounded-2xl border border-slate-800/50">
                    <h4 className="text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest border-b border-slate-800 pb-2">Exam Stage</h4>
                    {[
                      { id: 'item_gen', label: 'Build Exam' },
                      { id: 'item_parse', label: 'Parse Items' },
                      { id: 'item_link', label: 'Link Items' }
                    ].map((p, idx) => {
                      const isCompleted = progress > 75;
                      const isCurrent = linkPhase === p.id;
                      return (
                        <div key={p.id} className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest py-1">
                          <span className={isCompleted ? 'text-emerald-500' : isCurrent ? 'text-blue-400' : 'text-slate-700'}>{p.label}</span>
                          {isCompleted ? <CheckCircle2 size={10} className="text-emerald-500" /> : isCurrent ? <Loader2 size={10} className="animate-spin text-blue-400" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-800" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Key Column */}
                  <div className="space-y-2 text-left bg-slate-900/50 p-4 rounded-2xl border border-slate-800/50">
                    <h4 className="text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest border-b border-slate-800 pb-2">Key Matrix</h4>
                    {[
                      { id: 'key_gen', label: 'Build Key' },
                      { id: 'key_parse', label: 'Parse Key' },
                      { id: 'key_link', label: 'Link Matrix' }
                    ].map((p, idx) => {
                      const isCompleted = progress > 90 || (idx === 0 && progress >= 80) || (idx === 1 && progress >= 85);
                      const isCurrent = linkPhase === p.id;
                      return (
                        <div key={p.id} className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest py-1">
                          <span className={isCompleted ? 'text-emerald-500' : isCurrent ? 'text-blue-400' : 'text-slate-700'}>{p.label}</span>
                          {isCompleted ? <CheckCircle2 size={10} className="text-emerald-500" /> : isCurrent ? <Loader2 size={10} className="animate-spin text-blue-400" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-800" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Sync Column */}
                  <div className="space-y-2 text-left bg-slate-900/50 p-4 rounded-2xl border border-slate-800/50">
                    <h4 className="text-[10px] font-black text-slate-400 mb-3 uppercase tracking-widest border-b border-slate-800 pb-2">Database</h4>
                    {[
                      { id: 'finalizing', label: 'Sync Workspace' }
                    ].map((p, idx) => {
                      const isCompleted = progress >= 100;
                      const isCurrent = linkPhase === p.id;
                      return (
                        <div key={p.id} className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest py-1">
                          <span className={isCompleted ? 'text-emerald-500' : isCurrent ? 'text-blue-400' : 'text-slate-700'}>{p.label}</span>
                          {isCompleted ? <CheckCircle2 size={10} className="text-emerald-500" /> : isCurrent ? <Loader2 size={10} className="animate-spin text-blue-400" /> : <div className="w-2.5 h-2.5 rounded-full border border-slate-800" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'review' && result && (
            <motion.div
              key="review"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="h-full"
            >
              <ReviewStep 
                result={result} 
                onUpdate={setResult} 
                onBack={() => setStep('config')}
                onLink={handleLink}
                isLinking={isLinking}
                onExport={handleExportDOCX}
                tests={props.tests}
              />
            </motion.div>
          )}

          {step === 'complete' && (
            <motion.div
              key="complete"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="h-full flex flex-col items-center justify-center text-center p-8"
            >
              <div className="w-20 h-20 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 size={40} className="text-emerald-500" />
              </div>
              <h3 className="text-2xl font-black text-white uppercase tracking-widest mb-2">Linking Successful</h3>
              <p className="text-slate-500 max-w-sm mb-8 font-medium">
                All components including TOS, Exam Items, and Key Matrix have been modularly processed and linked to your workspace.
              </p>
              
              <div className="flex gap-4">
                 <button 
                   onClick={() => {
                     setStep('config');
                     setProgress(0);
                     setResult(null);
                   }}
                   className="px-6 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all flex items-center gap-2"
                 >
                   <RefreshCw size={14} />
                   Start New Build
                 </button>
                 <button 
                   onClick={handleExportDOCX}
                   className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all flex items-center gap-2"
                 >
                   <FileDown size={14} />
                   Export Word
                 </button>
                 <button 
                   onClick={() => setStep('review')}
                   className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all"
                 >
                   Review Items
                 </button>
                 {props.onNavigateToInventory && (
                   <button 
                     onClick={props.onNavigateToInventory}
                     className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-all"
                   >
                     View in Inventory
                   </button>
                 )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
