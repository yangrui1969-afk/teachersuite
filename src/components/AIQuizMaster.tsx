import React, { useState } from 'react';
import { 
  Sparkles, 
  HelpCircle, 
  BookOpen, 
  Settings, 
  Download, 
  Copy, 
  Save, 
  CheckCircle, 
  XCircle, 
  ArrowRight, 
  RotateCcw, 
  ChevronRight, 
  Globe, 
  ListOrdered,
  FileText,
  BookmarkPlus,
  ArrowLeft,
  GraduationCap,
  Presentation
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import pptxgen from 'pptxgenjs';
import { Classroom, Test, Question } from '../types';

interface AIQuizMasterProps {
  classrooms: Classroom[];
  tests: Test[];
  onSaveToTestCreator: (test: any) => void;
  onNavigateToInventory?: () => void;
  defaultSubject?: string;
}

interface QuizQuestion {
  id: string;
  text: string;
  options: string[];
  correctResponse: string; // "A", "B", "C", "D"
  bloomCategory?: string;
  explanation?: string;
}

interface GeneratedQuiz {
  quizTitle: string;
  detectedLanguage?: string;
  questions: QuizQuestion[];
}

interface AssessmentStrategy {
  id: string;
  category: 'Formative' | 'Performance' | 'Reflective';
  title: string;
  description: string;
  requiresRubric: boolean;
  type: string;
}

const MATATAG_STRATEGIES: AssessmentStrategy[] = [
  // Formative
  { id: 'thumbs', category: 'Formative', title: 'Thumbs Up/Down/Sideways', description: 'Visual sweep to judge confidence levels before moving to independent practice.', requiresRubric: false, type: 'Non-Verbal' },
  { id: 'fist-five', category: 'Formative', title: 'Fist-to-Five', description: 'Students hold up fingers 1-5 to self-assess understanding.', requiresRubric: false, type: 'Non-Verbal' },
  { id: 'signal-cards', category: 'Formative', title: 'Response Signal Cards', description: 'Double-sided red/green cards for immediate pedagogical adjustments.', requiresRubric: false, type: 'Response Signal' },
  { id: 'exit-slip', category: 'Formative', title: '3-2-1 Exit Slip', description: '3 things learned, 2 interesting facts, 1 remaining question.', requiresRubric: false, type: 'Exit Slip' },
  { id: 'think-pair-share', category: 'Formative', title: 'Think-Pair-Share', description: 'Think individually, pair up to debug/compare, then share with class.', requiresRubric: false, type: 'Collaborative' },
  
  // Performance
  { id: 'fishbowl', category: 'Performance', title: 'Fishbowl Discussions', description: 'Small group discusses in center while outer circle takes notes on evidence.', requiresRubric: true, type: 'Oral/Interactive' },
  { id: 'simulation', category: 'Performance', title: 'Simulations & Role-Plays', description: 'Dramatizing events or demonstrating technical customer service layouts.', requiresRubric: true, type: 'Oral/Interactive' },
  { id: 'infographic', category: 'Performance', title: 'Infographics & Mapping', description: 'Visually organize complex systems showing cause-and-effect.', requiresRubric: true, type: 'Product-Based' },
  { id: 'modeling', category: 'Performance', title: '3D Modeling & Mock-ups', description: 'Building prototypes (geometric, anatomical, or ICT layouts).', requiresRubric: true, type: 'Product-Based' },
  { id: 'digital-portfolio', category: 'Performance', title: 'Digital Portfolios / Blogs', description: 'Curating top drafts and lesson reflections over a term.', requiresRubric: true, type: 'Tech-Integrated' },
  { id: 'video-tutorial', category: 'Performance', title: 'Video Tutorials / Screencasts', description: 'Recording 2-minute "how-to" videos explaining a technical skill.', requiresRubric: true, type: 'Tech-Integrated' },

  // Reflective
  { id: 'stars-wish', category: 'Reflective', title: 'Two Stars and a Wish', description: 'Peer-assessment: two positive observations and one area for improvement.', requiresRubric: true, type: 'Peer Evaluation' },
];

export default function AIQuizMaster({ 
  classrooms, 
  tests, 
  onSaveToTestCreator, 
  onNavigateToInventory,
  defaultSubject = "General Science" 
}: AIQuizMasterProps) {
  
  // Input states
  const [topic, setTopic] = useState('');
  const [activeTab, setActiveTab] = useState<'generator' | 'strategies'>('generator');
  const [itemCount, setItemCount] = useState<5 | 10 | 15 | 20>(5);
  const [language, setLanguage] = useState<string>('Detect');
  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(classrooms[0]?.id || '');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  
  // App state
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [generatedTask, setGeneratedTask] = useState<{
    taskTitle: string;
    instructions: string;
    rubric: {
      criteria: string;
      excellent: string;
      proficient: string;
      basic: string;
    }[];
  } | null>(null);
  const [selectedStrategy, setSelectedStrategy] = useState<AssessmentStrategy | null>(null);
  const [copied, setCopied] = useState(false);
  
  // Practice Mode states
  const [quizMode, setQuizMode] = useState<'practice' | 'review'>('practice');
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({}); // Maps question id -> chosen option ("A", "B", "C", "D")
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [showAnswerFeedback, setShowAnswerFeedback] = useState<Record<string, boolean>>({});
  const [practiceCompleted, setPracticeCompleted] = useState(false);
  
  // Linking / Saving state
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveClassroomId, setSaveClassroomId] = useState(classrooms[0]?.id || '');
  const [saveSuccess, setSaveSuccess] = useState(false);

  const selectedClassroom = classrooms.find(c => c.id === selectedClassroomId) || classrooms[0];

  const languages = [
    { code: 'Detect', name: '✨ Auto-Detect Language' },
    { code: 'English', name: 'English' },
    { code: 'Filipino', name: 'Filipino / Tagalog' },
    { code: 'Spanish', name: 'Español (Spanish)' },
    { code: 'French', name: 'Français (French)' },
    { code: 'Japanese', name: '日本語 (Japanese)' },
    { code: 'Chinese', name: '中文 (Chinese)' }
  ];

  const loadingSteps = [
    "Analyzing lesson intentions and objectives...",
    "Drafting conceptual multiple-choice items...",
    "Validating answer choices & distractors...",
    "Injecting educational cognitive taxonomy mappings...",
    "Polishing language clarity and correction keys...",
    "Structuring AI Quiz Master workspace..."
  ];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;

    setLoading(true);
    setError(null);
    setQuiz(null);
    setUserAnswers({});
    setActiveQuestionIndex(0);
    setShowAnswerFeedback({});
    setPracticeCompleted(false);

    // Dynamic fake stepper for visual delight
    let stepIndex = 0;
    setLoadingStep(loadingSteps[0]);
    const stepInterval = setInterval(() => {
      if (stepIndex < loadingSteps.length - 1) {
        stepIndex++;
        setLoadingStep(loadingSteps[stepIndex]);
      }
    }, 2800);

    try {
      const response = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          itemCount,
          language,
          additionalInstructions: `${additionalInstructions}. Linked classroom: ${selectedClassroom?.name || 'none'}. Subject: ${selectedClassroom?.subject || defaultSubject}`
        })
      });

      clearInterval(stepInterval);

      if (!response.ok) {
        let errMsg = 'Failed to generate quiz from Gemini.';
        try {
          const errData = await response.json();
          errMsg = errData.error || errMsg;
        } catch {
          const text = await response.text();
          if (text && !text.startsWith('<')) errMsg = text;
        }
        throw new Error(errMsg);
      }

      let data: GeneratedQuiz;
      try {
        data = await response.json();
      } catch {
        throw new Error('Received invalid non-JSON response from server.');
      }
      if (!data.questions || data.questions.length === 0) {
        throw new Error("No questions were returned. Please try modifying your input topic.");
      }

      setQuiz(data);
      setSaveTitle(data.quizTitle || `Quiz: ${topic.slice(0, 30)}...`);
    } catch (err: any) {
      setError(err.message || 'An error occurred during AI generation.');
    } finally {
      clearInterval(stepInterval);
      setLoading(false);
    }
  };

  const handleOptionSelect = (qId: string, optionIndex: number) => {
    if (practiceCompleted || showAnswerFeedback[qId]) return;

    const letter = String.fromCharCode(65 + optionIndex); // 0 -> A, 1 -> B, etc.
    setUserAnswers(prev => ({ ...prev, [qId]: letter }));
    setShowAnswerFeedback(prev => ({ ...prev, [qId]: true }));
  };

  const handleNextQuestion = () => {
    if (!quiz) return;
    if (activeQuestionIndex < quiz.questions.length - 1) {
      setActiveQuestionIndex(prev => prev + 1);
    } else {
      setPracticeCompleted(true);
    }
  };

  const handlePrevQuestion = () => {
    if (activeQuestionIndex > 0) {
      setActiveQuestionIndex(prev => prev - 1);
    }
  };

  const handleResetPractice = () => {
    setUserAnswers({});
    setShowAnswerFeedback({});
    setActiveQuestionIndex(0);
    setPracticeCompleted(false);
  };

  const calculateScore = () => {
    if (!quiz) return { correct: 0, total: 0, pct: 0 };
    let correctCount = 0;
    quiz.questions.forEach(q => {
      if (userAnswers[q.id] === q.correctResponse) {
        correctCount++;
      }
    });
    return {
      correct: correctCount,
      total: quiz.questions.length,
      pct: Math.round((correctCount / quiz.questions.length) * 100)
    };
  };

  const getScoreMessage = (pct: number) => {
    if (pct === 100) return "🌟 Perfect Score! Absolutely flawless assessment mastery.";
    if (pct >= 80) return "🎉 Excellent performance! Solid understanding of the material.";
    if (pct >= 50) return "👍 Good effort! Review the feedback and explanations to perfect your knowledge.";
    return "📚 Keep learning! review the lesson materials and try again.";
  };

  const handleCopyClipboard = () => {
    if (!quiz) return;
    
    let text = `# ${quiz.quizTitle}\n`;
    if (quiz.detectedLanguage) {
      text += `Detected Language: ${quiz.detectedLanguage}\n`;
    }
    text += `Formative Assessment - ${quiz.questions.length} Items\n\n`;
    
    quiz.questions.forEach((q, idx) => {
      text += `${idx + 1}. ${q.text} ${q.bloomCategory ? `[${q.bloomCategory}]` : ''}\n`;
      q.options.forEach((opt, oIdx) => {
        text += `   ${String.fromCharCode(65 + oIdx)}) ${opt}\n`;
      });
      text += `\n`;
    });

    text += `\n# Key to Correction\n`;
    quiz.questions.forEach((q, idx) => {
      text += `${idx + 1}. ${q.correctResponse} - ${q.explanation || ''}\n`;
    });

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!quiz) return;
    let text = `${quiz.quizTitle}\n`;
    text += `Formative Assessment Quiz\n`;
    text += `========================================\n\n`;
    
    quiz.questions.forEach((q, idx) => {
      text += `Question ${idx + 1}: ${q.text}\n`;
      if (q.bloomCategory) {
        text += `Cognitive Level: ${q.bloomCategory}\n`;
      }
      q.options.forEach((opt, oIdx) => {
        text += `  [ ${String.fromCharCode(65 + oIdx)} ] ${opt}\n`;
      });
      text += `\n`;
    });

    text += `\n========================================\n`;
    text += `KEY TO CORRECTION\n`;
    text += `========================================\n`;
    quiz.questions.forEach((q, idx) => {
      text += `${idx + 1}. Correct Answer: ${q.correctResponse}\n`;
      if (q.explanation) {
        text += `   Explanation: ${q.explanation}\n`;
      }
      text += `\n`;
    });

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `AI_Quiz_Master_${quiz.quizTitle.replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPptx = () => {
    if (!quiz) return;

    const pres = new pptxgen();
    pres.layout = 'LAYOUT_16x9';

    // 1. Title Slide
    const titleSlide = pres.addSlide();
    titleSlide.background = { color: '1e293b' }; // slate-800
    
    titleSlide.addText(quiz.quizTitle, {
      x: 0,
      y: '35%',
      w: '100%',
      h: 1.5,
      align: 'center',
      fontSize: 44,
      bold: true,
      color: 'ffffff'
    });

    titleSlide.addText('Formative Assessment Quiz', {
      x: 0,
      y: '55%',
      w: '100%',
      h: 0.5,
      align: 'center',
      fontSize: 24,
      color: '94a3b8' // slate-400
    });

    titleSlide.addText(`Generated by AI Quiz Master • ${quiz.questions.length} Items`, {
      x: 0,
      y: '65%',
      w: '100%',
      h: 0.5,
      align: 'center',
      fontSize: 16,
      color: '64748b'
    });

    // 2. Question Slides
    quiz.questions.forEach((q, idx) => {
      const slide = pres.addSlide();
      slide.background = { color: 'f8fafc' }; // slate-50
      
      // Question header
      slide.addText(`Question ${idx + 1}`, {
        x: 0.5,
        y: 0.3,
        w: 9,
        h: 0.4,
        fontSize: 18,
        bold: true,
        color: '4f46e1' // indigo-600
      });

      if (q.bloomCategory) {
        slide.addText(`Cognitive Level: ${q.bloomCategory}`, {
          x: 0.5,
          y: 0.7,
          w: 9,
          h: 0.3,
          fontSize: 12,
          color: '64748b' // slate-500
        });
      }

      // Question text
      slide.addText(q.text, {
        x: 0.5,
        y: 1.2,
        w: 9,
        h: 1.8,
        fontSize: 24,
        bold: true,
        color: '0f172a', // slate-900
        valign: 'top'
      });

      // Options
      q.options.forEach((opt, oIdx) => {
        const letter = String.fromCharCode(65 + oIdx);
        slide.addText(`${letter}) ${opt}`, {
          x: 1.0,
          y: 3.2 + (oIdx * 0.7),
          w: 8.5,
          h: 0.5,
          fontSize: 18,
          color: '334155', // slate-700
          bullet: false
        });
      });
    });

    // 3. Answer Key Slide
    const keySlide = pres.addSlide();
    keySlide.background = { color: '1e293b' };
    
    keySlide.addText('KEY TO CORRECTION', {
      x: 0.5,
      y: 0.5,
      w: 9,
      h: 0.6,
      align: 'center',
      fontSize: 32,
      bold: true,
      color: 'ffffff'
    });

    // Divide key into columns if many questions
    const itemsPerCol = 10;
    const colsCount = Math.ceil(quiz.questions.length / itemsPerCol);
    
    quiz.questions.forEach((q, idx) => {
      const col = Math.floor(idx / itemsPerCol);
      const row = idx % itemsPerCol;
      
      keySlide.addText(`${idx + 1}. ${q.correctResponse}`, {
        x: 0.5 + (col * (9 / colsCount)),
        y: 1.5 + (row * 0.4),
        w: 2,
        h: 0.3,
        fontSize: 14,
        bold: true,
        color: '34d399' // emerald-400
      });
    });

    pres.writeFile({ fileName: `AI_Quiz_Master_${quiz.quizTitle.replace(/\s+/g, '_')}.pptx` });
  };

  const handleDownloadTaskPptx = () => {
    if (!generatedTask) return;

    const pres = new pptxgen();
    pres.layout = 'LAYOUT_16x9';

    // Title Slide
    const titleSlide = pres.addSlide();
    titleSlide.background = { color: '0f172a' };
    titleSlide.addText(generatedTask.taskTitle, {
      x: 0, y: '40%', w: '100%', h: 1,
      fontSize: 44, color: 'f1f5f9',
      bold: true, align: 'center',
      fontFace: 'Inter'
    });
    titleSlide.addText(selectedStrategy?.title || "Assessment Task", {
      x: 0, y: '55%', w: '100%', h: 0.5,
      fontSize: 24, color: '6366f1',
      bold: true, align: 'center',
      fontFace: 'Inter'
    });

    // Instructions Slide
    const instructionsSlide = pres.addSlide();
    instructionsSlide.background = { color: '0f172a' };
    instructionsSlide.addText("Instructions for Learners", {
      x: 0.5, y: 0.5, w: 9, h: 0.5,
      fontSize: 28, color: '6366f1',
      bold: true, fontFace: 'Inter'
    });
    
    instructionsSlide.addText(generatedTask.instructions, {
      x: 0.5, y: 1.2, w: 9, h: 4,
      fontSize: 16, color: 'cbd5e1',
      fontFace: 'Inter',
      valign: 'top'
    });

    // Rubric Slide
    if (generatedTask.rubric && generatedTask.rubric.length > 0) {
      const rubricSlide = pres.addSlide();
      rubricSlide.background = { color: '0f172a' };
      rubricSlide.addText("Assessment Rubric", {
        x: 0.5, y: 0.3, w: 9, h: 0.4,
        fontSize: 24, color: '6366f1',
        bold: true, fontFace: 'Inter'
      });

      const rows = [
        [
          { text: 'Criterion', options: { bold: true, fill: { color: '1e293b' }, color: 'ffffff' } },
          { text: 'Excellent (4)', options: { bold: true, fill: { color: '1e293b' }, color: 'ffffff' } },
          { text: 'Proficient (3)', options: { bold: true, fill: { color: '1e293b' }, color: 'ffffff' } },
          { text: 'Basic (2-1)', options: { bold: true, fill: { color: '1e293b' }, color: 'ffffff' } }
        ]
      ];
      
      generatedTask.rubric.forEach(r => {
        rows.push([
          { text: r.criteria, options: { valign: 'middle' } },
          { text: r.excellent, options: { valign: 'middle' } },
          { text: r.proficient, options: { valign: 'middle' } },
          { text: r.basic, options: { valign: 'middle' } }
        ] as any);
      });

      rubricSlide.addTable(rows as any, {
        x: 0.5, y: 0.9, w: 9,
        border: { pt: 1, color: '334155' },
        fill: { color: '0f172a' },
        color: 'f1f5f9',
        fontSize: 10,
        fontFace: 'Inter',
        autoPage: true,
        valign: 'middle'
      });
    }

    pres.writeFile({ fileName: `${generatedTask.taskTitle.replace(/\s+/g, '_')}.pptx` });
  };

  const handleGenerateTask = async (strategy: AssessmentStrategy) => {
    if (!topic.trim()) {
      setError("Please provide a topic or lesson objectives first.");
      return;
    }

    setLoading(true);
    setError(null);
    setQuiz(null);
    setGeneratedTask(null);
    setLoadingStep(`Designing ${strategy.title} Task...`);

    try {
      const response = await fetch('/api/generate-assessment-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          strategy: strategy.title,
          category: strategy.category,
          requiresRubric: strategy.requiresRubric,
          language
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate task from Gemini.');
      }

      const data = await response.json();
      setGeneratedTask(data);
    } catch (err: any) {
      setError(err.message || 'An error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToGradebook = () => {
    if (!quiz) return;
    
    // Convert QuizQuestion to standard Question
    const formattedQuestions: Question[] = quiz.questions.map((q, idx) => {
      // Map options nicely to options array
      const mappedOptions = q.options.map((opt, oIdx) => {
        const prefix = String.fromCharCode(65 + oIdx);
        return `${prefix}. ${opt}`;
      });
      
      return {
        id: (idx + 1).toString(),
        text: q.text,
        correctResponse: q.correctResponse,
        options: mappedOptions,
        topic: topic.slice(0, 50),
        bloomCategory: q.bloomCategory as any || 'Understanding'
      };
    });

    const targetClass = classrooms.find(c => c.id === saveClassroomId) || classrooms[0];
    
    const newTest: Test = {
      id: `quiz-${Date.now()}`,
      title: saveTitle,
      subject: targetClass?.subject || defaultSubject,
      questions: formattedQuestions,
      schoolYear: targetClass?.schoolYear || "SY 2026-2027",
      gradingPeriod: "Term 1",
      testCategory: 'graded',
      createdAt: Date.now()
    };

    onSaveToTestCreator(newTest);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setSaveModalOpen(false);
    }, 2000);
  };

  const loadObjectivesSample = () => {
    setTopic(
      `Intention (Objectives):\n` +
      `- Define what a cell is and distinguish between eukaryotic and prokaryotic cells.\n` +
      `- Label the key organelles of a plant and animal cell (Nucleus, Mitochondria, Chloroplast).\n` +
      `- Understand how cellular respiration fuels living organisms.`
    );
  };

  const loadKeyObjectivesSample = () => {
    setTopic(
      `Intentions / Lesson Objectives:\n` +
      `- Distinguish facts from opinions in a narrative text.\n` +
      `- Identify signal words that introduce opinions (e.g., "I think", "In my view", "best").\n\n` +
      `ANSWER KEY REFERENCE:\n` +
      `Q1 answer must be signal word identification.\n` +
      `Q2 answer must address author's bias in Philippine folk stories.`
    );
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 p-6 overflow-hidden relative" id="ai-quiz-master-workspace">
      
      {/* 1. SAVE MODAL */}
      {saveModalOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-md"
          >
            <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2">
              <BookmarkPlus size={20} className="text-emerald-400" />
              Link to Assessment & Gradebook
            </h3>
            <p className="text-sm text-slate-400 mb-6">Create a real, trackable MCQ test in your Class Builder database using this AI generated quiz.</p>
            
            {saveSuccess ? (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <CheckCircle size={48} className="text-emerald-400 mb-3 animate-bounce" />
                <h4 className="text-white font-bold text-base">Successfully Saved!</h4>
                <p className="text-xs text-slate-400 mt-1">Assessment is now available in Test Creator & Class Builder.</p>
              </div>
            ) : (
              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Quiz / Test Title</label>
                  <input
                    type="text"
                    value={saveTitle}
                    onChange={(e) => setSaveTitle(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 font-medium"
                    placeholder="E.g. Biology Cell Quiz"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Assign to Classroom</label>
                  <select
                    value={saveClassroomId}
                    onChange={(e) => setSaveClassroomId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 font-bold"
                  >
                    {classrooms.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.subject || 'No Subject'})</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {!saveSuccess && (
              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setSaveModalOpen(false)}
                  className="px-4 py-2 text-sm font-bold text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveToGradebook}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-black rounded-xl transition-all shadow-[0_0_10px_rgba(16,185,129,0.2)] cursor-pointer"
                >
                  Confirm & Export
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}

      {/* HEADER */}
      <div className="flex items-center justify-between mb-6 flex-shrink-0">
        <div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-3">
            <Sparkles className="text-emerald-500" />
            AI Quiz Master
          </h2>
          <p className="text-sm text-slate-500 font-medium">Generate language-aware formative quizzes with Bloom's Taxonomy from pasted lesson plans or objective structures.</p>
        </div>
        {onNavigateToInventory && (
          <button 
            onClick={onNavigateToInventory}
            className="px-4 py-2 text-xs font-bold text-slate-300 hover:text-white border border-slate-800 hover:bg-slate-900 rounded-xl transition-colors cursor-pointer"
          >
            Go to Teacher&apos;s Made Lesson Plan and Test Bank
          </button>
        )}
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 overflow-hidden">
        
        {/* LEFT COLUMN: SETUP PANEL */}
        <div className="lg:col-span-2 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-y-auto p-5 space-y-5">
          
          {/* TAB SWITCHER */}
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800 mb-2">
            <button
              onClick={() => setActiveTab('generator')}
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all cursor-pointer ${
                activeTab === 'generator' 
                  ? 'bg-indigo-600 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Standard AI Quiz
            </button>
            <button
              onClick={() => setActiveTab('strategies')}
              className={`flex-1 py-2 text-xs font-black rounded-lg transition-all cursor-pointer ${
                activeTab === 'strategies' 
                  ? 'bg-emerald-600 text-white shadow-md' 
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              MATATAG Strategies
            </button>
          </div>

          {activeTab === 'generator' ? (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2 font-mono">
                  <Settings size={16} className="text-indigo-400" />
                  QUIZ PARAMETERS
                </h3>
                <div className="flex gap-2">
                  <button 
                    onClick={loadObjectivesSample}
                    className="text-[10px] font-bold text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
                  >
                    Sample Objectives
                  </button>
                  <span className="text-slate-700">|</span>
                  <button 
                    onClick={loadKeyObjectivesSample}
                    className="text-[10px] font-bold text-teal-400 hover:text-teal-300 underline cursor-pointer"
                  >
                    Sample w/ Key
                  </button>
                </div>
              </div>

              <form onSubmit={handleGenerate} className="space-y-4">
                
                {/* 1. Classroom / Context */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Subject / Class Context</label>
                  <select
                    value={selectedClassroomId}
                    onChange={(e) => setSelectedClassroomId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold"
                  >
                    {classrooms.map(c => (
                      <option key={c.id} value={c.id}>{c.name} - {c.subject}</option>
                    ))}
                  </select>
                </div>

                {/* 2. Paste Objectives or custom content */}
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider">Lesson Objectives or Topic</label>
                    <span className="text-[10px] text-slate-500 font-mono font-bold">Supports ILAW Format</span>
                  </div>
                  <textarea
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    rows={7}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-medium placeholder-slate-600"
                    placeholder="Paste your exported 'Lesson Objectives (ILAW Intentions)' or any lesson plan content directly. You can also paste Objectives along with your custom Answer Key reference (e.g. Q1 answer must be photosynthesis)."
                    required
                  />
                </div>

                {/* 3. Item Count & Language Row */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Quiz Length</label>
                    <div className="grid grid-cols-4 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      {([5, 10, 15, 20] as const).map((num) => (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setItemCount(num)}
                          className={`py-2 text-xs font-black rounded-lg transition-all cursor-pointer ${
                            itemCount === num 
                              ? 'bg-indigo-600 text-white shadow-md' 
                              : 'text-slate-400 hover:text-white hover:bg-slate-900'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                      <Globe size={12} className="text-slate-400" />
                      Output Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 text-slate-300 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-bold"
                    >
                      {languages.map(lang => (
                        <option key={lang.code} value={lang.code}>{lang.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 4. Additional Instructions */}
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Additional Instructions (Optional)</label>
                  <input
                    type="text"
                    value={additionalInstructions}
                    onChange={(e) => setAdditionalInstructions(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 font-medium placeholder-slate-700"
                    placeholder="E.g. Focus on cognitive application, use local contextual names"
                  />
                </div>

                {/* Generate Button */}
                <button
                  type="submit"
                  disabled={loading || !topic.trim()}
                  className="w-full mt-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white py-3.5 px-4 rounded-xl font-extrabold text-base flex items-center justify-center gap-3 transition-all shadow-[0_4px_20px_rgba(79,70,229,0.25)] hover:shadow-[0_4px_25px_rgba(79,70,229,0.35)] cursor-pointer"
                >
                  {loading ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
                        className="w-5 h-5 border-2 border-white border-t-transparent rounded-full"
                      />
                      <span>Constructing AI Quiz...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} className="text-yellow-300" />
                      <span>Generate Quiz Master</span>
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2 font-mono">
                  <Sparkles size={16} className="text-emerald-400" />
                  ASSESSMENT STRATEGY BANK
                </h3>
              </div>

              <div className="space-y-6">
                {(['Formative', 'Performance', 'Reflective'] as const).map(cat => (
                  <div key={cat} className="space-y-2">
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-1">{cat} Strategies</h4>
                    <div className="grid grid-cols-1 gap-2">
                      {MATATAG_STRATEGIES.filter(s => s.category === cat).map(strategy => (
                        <button
                          key={strategy.id}
                          onClick={() => setSelectedStrategy(strategy)}
                          className={`text-left p-3 rounded-xl border transition-all group relative overflow-hidden cursor-pointer ${
                            selectedStrategy?.id === strategy.id
                              ? 'bg-emerald-950/40 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)]'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between">
                            <div>
                              <div className="text-[10px] font-bold text-emerald-500/80 mb-0.5">{strategy.type}</div>
                              <div className="text-sm font-black text-white">{strategy.title}</div>
                            </div>
                            {strategy.requiresRubric && (
                              <div className="bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[8px] px-1.5 py-0.5 rounded uppercase font-black">Rubric Req</div>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {strategy.description}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* RIGHT COLUMN: WORKSPACE & RESULT PANEL */}
        <div className="lg:col-span-3 flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden relative">
          
          {loading && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/90 p-8 text-center backdrop-blur-xs">
              <div className="relative w-24 h-24 mb-6">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 2, ease: 'linear' }}
                  className="absolute inset-0 border-4 border-t-indigo-500 border-r-teal-400 border-b-fuchsia-500 border-l-slate-800 rounded-full"
                />
                <div className="absolute inset-4 bg-slate-900 rounded-full flex items-center justify-center shadow-inner">
                  <Sparkles size={28} className="text-indigo-400 animate-pulse" />
                </div>
              </div>
              <motion.h3 
                key={loadingStep}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-white text-lg font-black max-w-sm tracking-tight mb-2"
              >
                {loadingStep}
              </motion.h3>
              <p className="text-xs text-slate-500 font-mono font-medium">Gemini 3.5 Flash is orchestrating your formative assessment...</p>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-8 bg-slate-950/95 text-center">
              <XCircle size={48} className="text-rose-500 mb-4" />
              <h3 className="text-white text-lg font-black tracking-tight mb-2">Generation Failed</h3>
              <p className="text-sm text-slate-400 max-w-md mb-6">{error}</p>
              <button
                onClick={() => setError(null)}
                className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm rounded-xl transition-all cursor-pointer"
              >
                Try Again
              </button>
            </div>
          )}

          {!quiz && !generatedTask ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-950/25">
              {selectedStrategy ? (
                <div className="max-w-md animate-fade-in">
                  <div className="w-16 h-16 bg-emerald-900/30 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl">
                    <Sparkles size={32} className="text-emerald-400" />
                  </div>
                  <h3 className="text-white font-black text-xl mb-2 tracking-tight">{selectedStrategy.title}</h3>
                  <p className="text-sm text-slate-400 mb-8 leading-relaxed font-medium">
                    {selectedStrategy.description}
                  </p>
                  
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-left mb-8">
                    <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Task Details</h4>
                    <ul className="space-y-3">
                      <li className="flex items-center gap-3 text-xs text-slate-300 font-bold">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Category: {selectedStrategy.category}
                      </li>
                      <li className="flex items-center gap-3 text-xs text-slate-300 font-bold">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Format: {selectedStrategy.type}
                      </li>
                      <li className="flex items-center gap-3 text-xs text-slate-300 font-bold">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        Rubric: {selectedStrategy.requiresRubric ? 'Required (Will be generated)' : 'Not Required'}
                      </li>
                    </ul>
                  </div>

                  <button
                    onClick={() => handleGenerateTask(selectedStrategy)}
                    disabled={loading || !topic.trim()}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 text-white py-4 px-6 rounded-2xl font-black text-base flex items-center justify-center gap-3 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)] cursor-pointer"
                  >
                    <Sparkles size={20} className="text-yellow-300" />
                    Generate Task & Rubric
                  </button>
                  {!topic.trim() && (
                    <p className="text-[10px] text-rose-400 mt-3 font-bold">⚠️ Paste topic/objectives in the left panel first.</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="w-16 h-16 bg-slate-900 border border-slate-800 rounded-2xl flex items-center justify-center mb-4 shadow-xl">
                    <GraduationCap size={32} className="text-slate-600 animate-bounce" />
                  </div>
                  <h3 className="text-white font-black text-lg mb-1 tracking-tight">Quiz Master Idle</h3>
                  <p className="text-sm text-slate-500 max-w-sm font-medium">Select a classroom context, paste your lesson objectives or intentions, and generate a customized formative quiz or performance task.</p>
                </>
              )}
            </div>
          ) : generatedTask ? (
            <div className="flex-1 flex flex-col overflow-y-auto p-8 bg-slate-950/40">
              <div className="max-w-3xl mx-auto w-full space-y-8">
                
                {/* Task Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-black text-white tracking-tight">{generatedTask.taskTitle}</h2>
                    <p className="text-sm text-indigo-400 font-bold mt-1">MATATAG Alternative Assessment Task</p>
                  </div>
                  <button 
                    onClick={() => setGeneratedTask(null)}
                    className="p-2 text-slate-500 hover:text-white transition-colors cursor-pointer"
                  >
                    <RotateCcw size={20} />
                  </button>
                </div>

                {/* Task Instructions */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                  <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                    <FileText size={14} />
                    Instructions for Learners
                  </h4>
                  <div className="text-sm text-slate-300 leading-relaxed font-medium whitespace-pre-wrap">
                    {generatedTask.instructions}
                  </div>
                </div>

                {/* Rubric Section */}
                {generatedTask.rubric && generatedTask.rubric.length > 0 && (
                  <div className="space-y-4">
                    <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-2">
                      <BookmarkPlus size={14} />
                      Analytic Assessment Rubric
                    </h4>
                    <div className="overflow-x-auto rounded-2xl border border-slate-800">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-900/80 border-b border-slate-800">
                            <th className="p-4 text-[10px] font-black text-slate-400 uppercase tracking-wider">Criteria</th>
                            <th className="p-4 text-[10px] font-black text-emerald-400 uppercase tracking-wider">Excellent (4)</th>
                            <th className="p-4 text-[10px] font-black text-indigo-400 uppercase tracking-wider">Proficient (3)</th>
                            <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-wider">Basic (2-1)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/50">
                          {generatedTask.rubric.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-900/40 transition-colors">
                              <td className="p-4 text-xs font-black text-white bg-slate-900/20">{row.criteria}</td>
                              <td className="p-4 text-[11px] text-slate-400 leading-relaxed">{row.excellent}</td>
                              <td className="p-4 text-[11px] text-slate-400 leading-relaxed">{row.proficient}</td>
                              <td className="p-4 text-[11px] text-slate-400 leading-relaxed">{row.basic}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-4 pt-4">
                  <button
                    onClick={() => {
                      const text = `# ${generatedTask.taskTitle}\n\n## Instructions\n${generatedTask.instructions}\n\n## Rubric\n${generatedTask.rubric.map(r => `### ${r.criteria}\n- Excellent: ${r.excellent}\n- Proficient: ${r.proficient}\n- Basic: ${r.basic}`).join('\n\n')}`;
                      navigator.clipboard.writeText(text);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="flex-1 py-4 px-6 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-3 transition-all cursor-pointer"
                  >
                    {copied ? <CheckCircle size={18} className="text-emerald-400" /> : <Copy size={18} />}
                    {copied ? 'Copied to Clipboard' : 'Copy Text Content'}
                  </button>
                  <button
                    onClick={handleDownloadTaskPptx}
                    className="flex-1 py-4 px-6 bg-indigo-600 hover:bg-indigo-500 rounded-2xl font-black text-sm text-white flex items-center justify-center gap-3 transition-all cursor-pointer shadow-lg shadow-indigo-500/20"
                  >
                    <Presentation size={18} />
                    Export to PPTX
                  </button>
                </div>

              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col overflow-hidden bg-slate-950/40">
              
              {/* QUIZ HEADER */}
              <div className="px-5 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between flex-shrink-0">
                <div>
                  <h4 className="text-white font-extrabold text-base tracking-tight">{quiz.quizTitle}</h4>
                  <div className="flex items-center gap-3 mt-1 text-xs text-slate-500 font-mono font-medium">
                    <span>{quiz.questions.length} Items</span>
                    <span>•</span>
                    <span className="bg-slate-800 px-2 py-0.5 rounded text-indigo-400 font-bold">
                      Language: {quiz.detectedLanguage || language}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="bg-slate-950 p-1 rounded-xl border border-slate-800 flex">
                    <button
                      onClick={() => setQuizMode('practice')}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        quizMode === 'practice' 
                          ? 'bg-indigo-600 text-white' 
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <HelpCircle size={13} />
                      Practice Mode
                    </button>
                    <button
                      onClick={() => setQuizMode('review')}
                      className={`px-3 py-1.5 text-xs font-extrabold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                        quizMode === 'review' 
                          ? 'bg-indigo-600 text-white' 
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <ListOrdered size={13} />
                      Review Mode
                    </button>
                  </div>
                </div>
              </div>

              {/* PRACTICE MODE WORKSPACE */}
              {quizMode === 'practice' ? (
                <div className="flex-1 flex flex-col overflow-y-auto p-6">
                  
                  {practiceCompleted ? (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto text-center space-y-5 py-8"
                    >
                      <div className="relative">
                        <div className="w-24 h-24 rounded-full bg-slate-900 border-4 border-indigo-500/30 flex items-center justify-center mx-auto shadow-2xl">
                          <span className="text-3xl font-black text-white">{calculateScore().pct}%</span>
                        </div>
                        {calculateScore().pct >= 80 && (
                          <span className="absolute -top-1 -right-1 bg-yellow-400 text-slate-950 p-1 rounded-full text-xs">⭐</span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-xl font-black text-white tracking-tight">Practice Complete!</h4>
                        <p className="text-2xl font-black text-indigo-400 mt-1">
                          Score: {calculateScore().correct} / {calculateScore().total}
                        </p>
                      </div>

                      <p className="text-sm text-slate-400 leading-relaxed font-medium">
                        {getScoreMessage(calculateScore().pct)}
                      </p>

                      <div className="flex justify-center gap-3 w-full pt-4">
                        <button
                          onClick={handleResetPractice}
                          className="flex-1 py-3 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl font-bold text-sm text-slate-300 hover:text-white transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <RotateCcw size={16} />
                          Retake Quiz
                        </button>
                        <button
                          onClick={() => setQuizMode('review')}
                          className="flex-1 py-3 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
                        >
                          Review Key Answers
                          <ArrowRight size={16} />
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between max-w-2xl mx-auto w-full">
                      
                      {/* Q Number & Cognitive Category */}
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <span className="text-xs font-bold font-mono text-indigo-400 uppercase tracking-widest">
                            Item {activeQuestionIndex + 1} of {quiz.questions.length}
                          </span>
                          {quiz.questions[activeQuestionIndex].bloomCategory && (
                            <span className="text-[10px] font-extrabold bg-slate-800/80 border border-slate-700 text-indigo-300 px-2.5 py-1 rounded-full font-mono">
                              Bloom's: {quiz.questions[activeQuestionIndex].bloomCategory}
                            </span>
                          )}
                        </div>

                        {/* Question Text */}
                        <h3 className="text-lg font-extrabold text-white leading-snug tracking-tight mb-6">
                          {quiz.questions[activeQuestionIndex].text}
                        </h3>

                        {/* Options List */}
                        <div className="space-y-3">
                          {quiz.questions[activeQuestionIndex].options.map((opt, oIdx) => {
                            const optionLetter = String.fromCharCode(65 + oIdx);
                            const isSelected = userAnswers[quiz.questions[activeQuestionIndex].id] === optionLetter;
                            const isFeedbackActive = showAnswerFeedback[quiz.questions[activeQuestionIndex].id];
                            const isCorrectAnswer = quiz.questions[activeQuestionIndex].correctResponse === optionLetter;

                            let btnStyle = "bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-800/60";
                            if (isSelected) {
                              btnStyle = isFeedbackActive 
                                ? (isCorrectAnswer ? "bg-emerald-950/60 border-emerald-500/80 text-emerald-200" : "bg-rose-950/60 border-rose-500/80 text-rose-200")
                                : "bg-indigo-950/60 border-indigo-500 text-indigo-100";
                            } else if (isFeedbackActive && isCorrectAnswer) {
                              btnStyle = "bg-emerald-950/40 border-emerald-500/50 text-emerald-200";
                            }

                            return (
                              <button
                                key={opt}
                                onClick={() => handleOptionSelect(quiz.questions[activeQuestionIndex].id, oIdx)}
                                disabled={isFeedbackActive}
                                className={`w-full text-left p-4 rounded-xl border font-bold text-sm flex items-center justify-between gap-4 transition-all transition-duration-200 cursor-pointer ${btnStyle}`}
                              >
                                <div className="flex items-center gap-3">
                                  <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-black text-xs font-mono border ${
                                    isSelected 
                                      ? 'bg-indigo-600 text-white border-transparent' 
                                      : 'bg-slate-950 text-slate-400 border-slate-800'
                                  }`}>
                                    {optionLetter}
                                  </span>
                                  <span>{opt}</span>
                                </div>

                                {isFeedbackActive && isCorrectAnswer && (
                                  <CheckCircle size={16} className="text-emerald-400 flex-shrink-0" />
                                )}
                                {isFeedbackActive && isSelected && !isCorrectAnswer && (
                                  <XCircle size={16} className="text-rose-400 flex-shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Instant Feedback Explanation Block */}
                        <AnimatePresence>
                          {showAnswerFeedback[quiz.questions[activeQuestionIndex].id] && (
                            <motion.div
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: 10 }}
                              className="mt-6 bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex gap-3"
                            >
                              <div className="flex-shrink-0 mt-0.5">
                                {userAnswers[quiz.questions[activeQuestionIndex].id] === quiz.questions[activeQuestionIndex].correctResponse ? (
                                  <CheckCircle size={18} className="text-emerald-400" />
                                ) : (
                                  <XCircle size={18} className="text-rose-400" />
                                )}
                              </div>
                              <div>
                                <h5 className="text-xs font-black uppercase tracking-wider font-mono text-slate-400">
                                  {userAnswers[quiz.questions[activeQuestionIndex].id] === quiz.questions[activeQuestionIndex].correctResponse 
                                    ? "Correct Answer Explanation" 
                                    : `Incorrect response. Correct Answer is ${quiz.questions[activeQuestionIndex].correctResponse}`}
                                </h5>
                                <p className="text-xs font-medium text-slate-300 mt-1 leading-relaxed">
                                  {quiz.questions[activeQuestionIndex].explanation || "No explanation provided."}
                                </p>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Navigation Controls */}
                      <div className="flex items-center justify-between border-t border-slate-800 pt-4 mt-6">
                        <button
                          onClick={handlePrevQuestion}
                          disabled={activeQuestionIndex === 0}
                          className="px-4 py-2 text-xs font-bold text-slate-400 hover:text-white disabled:text-slate-700 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeft size={14} />
                          Previous Item
                        </button>

                        <button
                          onClick={handleNextQuestion}
                          disabled={!showAnswerFeedback[quiz.questions[activeQuestionIndex].id]}
                          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-xl font-bold text-xs flex items-center gap-1 cursor-pointer"
                        >
                          {activeQuestionIndex === quiz.questions.length - 1 ? (
                            <>
                              <span>Finish Quiz</span>
                              <CheckCircle size={14} />
                            </>
                          ) : (
                            <>
                              <span>Next Question</span>
                              <ChevronRight size={14} />
                            </>
                          )}
                        </button>
                      </div>

                    </div>
                  )}

                </div>
              ) : (
                
                /* REVIEW MODE WORKSPACE */
                <div className="flex-1 flex flex-col overflow-hidden">
                  <div className="flex-1 overflow-y-auto p-5 space-y-6">
                    {quiz.questions.map((q, idx) => (
                      <div key={q.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                          <span className="text-xs font-black font-mono text-slate-400 uppercase">
                            Question {idx + 1}
                          </span>
                          {q.bloomCategory && (
                            <span className="text-[10px] font-extrabold bg-slate-950 border border-slate-800 text-slate-400 px-2.5 py-0.5 rounded-full font-mono">
                              Bloom's: {q.bloomCategory}
                            </span>
                          )}
                        </div>

                        <p className="text-sm font-bold text-white tracking-tight">{q.text}</p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {q.options.map((opt, oIdx) => {
                            const optionLetter = String.fromCharCode(65 + oIdx);
                            const isCorrect = q.correctResponse === optionLetter;
                            return (
                              <div 
                                key={opt}
                                className={`p-2.5 rounded-lg border text-xs font-bold flex items-center gap-2 ${
                                  isCorrect 
                                    ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300' 
                                    : 'bg-slate-950 border-slate-800/85 text-slate-400'
                                }`}
                              >
                                <span className={`w-5 h-5 rounded flex items-center justify-center font-mono font-black text-[10px] ${
                                  isCorrect 
                                    ? 'bg-emerald-550 text-white' 
                                    : 'bg-slate-900 border border-slate-800 text-slate-500'
                                }`}>
                                  {optionLetter}
                                </span>
                                <span>{opt}</span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-3 text-xs leading-relaxed text-slate-300 flex gap-2">
                            <span className="text-emerald-400 font-extrabold">Answer Key {q.correctResponse}:</span>
                            <span>{q.explanation}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ACTION TOOLBAR AT BOTTOM OF RESULT PANEL */}
              <div className="px-5 py-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
                <div className="flex gap-2">
                  <button
                    onClick={handleCopyClipboard}
                    className="py-2 px-3 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Copy size={13} />
                    {copied ? 'Copied Markdown!' : 'Copy to Clipboard'}
                  </button>
                  <button
                    onClick={handleDownloadTxt}
                    className="py-2 px-3 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Download size={13} />
                    Download TXT
                  </button>
                  <button
                    onClick={handleDownloadPptx}
                    className="py-2 px-3 border border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Presentation size={13} />
                    Export to PPTX
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSaveTitle(quiz.quizTitle);
                      setSaveModalOpen(true);
                    }}
                    className="py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-xs flex items-center gap-2 transition-all shadow-md cursor-pointer"
                  >
                    <Save size={13} />
                    Export to Class Assessment
                  </button>
                </div>
              </div>

            </div>
          )}

        </div>

      </div>

    </div>
  );
}
