import React, { useState, useEffect, useMemo } from 'react';
import { safeStorage } from '../utils/storage';
import { Test, Question } from '../types';
import { Plus, Trash2, FileText, CheckCircle2, Bookmark, HelpCircle, Sparkles, ArrowUpDown, ArrowUp, ArrowDown, Users, Lock, Unlock, Shield, KeyRound, X, Settings, Edit2, Save, BookOpen, Printer, Check } from 'lucide-react';

interface TestCreatorProps {
  tests: Test[];
  selectedTest: Test | null;
  onSelectTest: (test: Test) => void;
  onUpdateTests: (newTests: Test[]) => void;
  schoolYears: string[];
  defaultSubject?: string;
  classes?: any[];
  selectedClassroomId?: string;
  setSelectedClassroomId?: (id: string) => void;
  onSwitchTab?: (tab: any) => void;
}

export const getUnifiedFilename = (
  subject: string,
  schoolYear: string,
  term: string,
  type: string
) => {
  const cleanSubj = (subject || 'Test').trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');
  const cleanSy = (schoolYear || 'SY_2026-2027').trim().replace(/[^a-zA-Z0-9\-]/g, '_').replace(/_+/g, '_');
  const cleanTerm = `TERM_${term.replace(/\s+/g, '').replace(/[^a-zA-Z0-9]/g, '_')}`;
  
  let typeLabel = '';
  if (type === 'summative_1') typeLabel = 'SUMMATIVE_I';
  else if (type === 'summative_2') typeLabel = 'SUMMATIVE_II';
  else if (type === 'term_1') typeLabel = 'TERM_EXAM_1';
  else if (type === 'term_2') typeLabel = 'TERM_EXAM_2';
  else if (type === 'term_3') typeLabel = 'TERM_EXAM_3';
  else if (type === 'diagnostic') typeLabel = 'PRETEST';
  else if (type === 'posttest') typeLabel = 'POSTTEST';
  else typeLabel = type.trim().replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_');

  return `${cleanSubj.toUpperCase()}_${cleanSy.toUpperCase()}_${cleanTerm.toUpperCase()}_${typeLabel.toUpperCase()}`;
};

export default function TestCreator({
  tests,
  selectedTest,
  onSelectTest,
  onUpdateTests,
  schoolYears,
  defaultSubject,
  classes = [],
  selectedClassroomId,
  setSelectedClassroomId,
  onSwitchTab
}: TestCreatorProps) {
  // Creator view states
  const [showAddTest, setShowAddTest] = useState(false);
  const [newTestTitle, setNewTestTitle] = useState('');
  const [newTestSubject, setNewTestSubject] = useState(defaultSubject || 'Biology');

  // Update newTestSubject if defaultSubject changes
  useEffect(() => {
    if (defaultSubject) {
      setNewTestSubject(defaultSubject);
    }
  }, [defaultSubject]);

  const [testType, setTestType] = useState<string>('summative_1');
  const [itemCount, setItemCount] = useState<number>(20);
  const [newTestSchoolYear, setNewTestSchoolYear] = useState(() => schoolYears[0] || 'SY 2026-2027');
  const [newGradingPeriod, setNewGradingPeriod] = useState<string>('Term 1');
  const [isTitleCustom, setIsTitleCustom] = useState(false);

  // Dynamic unified filename generator effect
  useEffect(() => {
    if (!isTitleCustom) {
      const generated = getUnifiedFilename(newTestSubject, newTestSchoolYear, newGradingPeriod, testType);
      setNewTestTitle(generated);
    }
  }, [newTestSubject, newTestSchoolYear, newGradingPeriod, testType, isTitleCustom]);

  // Reset isTitleCustom when closing / opening form
  useEffect(() => {
    if (!showAddTest) {
      setIsTitleCustom(false);
    }
  }, [showAddTest]);

  // Auto-sync selection if schoolYears list updates dynamically
  useEffect(() => {
    if (schoolYears.length > 0 && !schoolYears.includes(newTestSchoolYear)) {
      setNewTestSchoolYear(schoolYears[0]);
    }
  }, [schoolYears, newTestSchoolYear]);

  const [newQText, setNewQText] = useState('');
  const [newQChoices, setNewQChoices] = useState('');
  const [newQCorrect, setNewQCorrect] = useState('A');
  const [newQTopic, setNewQTopic] = useState('');
  const [newQIdCustom, setNewQIdCustom] = useState('');
  const [newQBloom, setNewQBloom] = useState('');
  const [newQExplanation, setNewQExplanation] = useState('');

  // Split tests into Graded and Non-Graded categories
  const isTestGraded = (t: Test): boolean => {
    if (t.testCategory === 'graded') return true;
    if (t.testCategory === 'non-graded') return false;
    
    // Custom smart inference from title if category is not stored
    const title = (t.title || '').toLowerCase();
    return !(
      title.includes('diagnostic') ||
      title.includes('pretest') ||
      title.includes('pre-test') ||
      title.includes('pre test') ||
      title.includes('posttest') ||
      title.includes('post-test') ||
      title.includes('post test')
    );
  };

  const [filterByClassSubject, setFilterByClassSubject] = useState(true);

  const filteredTests = useMemo(() => {
    if (!filterByClassSubject || !defaultSubject) return tests;
    return tests.filter(t => (t.subject || '').toLowerCase() === defaultSubject.toLowerCase());
  }, [tests, filterByClassSubject, defaultSubject]);

  const gradedExams = filteredTests.filter(isTestGraded);
  const nonGradedExams = filteredTests.filter(t => !isTestGraded(t));

  const renderTestCard = (t: Test) => {
    const isActive = selectedTest?.id === t.id;
    return (
      <div
        key={t.id}
        onClick={() => onSelectTest(t)}
        className={`group p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
          isActive 
            ? 'bg-teal-50/70 border-teal-200 text-teal-950 shadow-2xs' 
            : 'hover:bg-slate-50 border-slate-100 text-slate-750'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`p-2 rounded-lg shrink-0 ${isActive ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-500'}`}>
            <FileText size={16} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-1 w-full">
              <div className="text-xs font-semibold tracking-tight flex items-start gap-1.5 break-words whitespace-normal leading-snug w-full" title={t.title}>
                <span className="flex-1 break-words">{t.title}</span>
                {t.isLocked && (
                  <span title="Locked against mutations & deletions" className="shrink-0 mt-0.5">
                    <Lock size={11} className="text-amber-500 fill-amber-500/10" />
                  </span>
                )}
              </div>
              {t.schoolYear && (
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-200 uppercase font-mono">
                  {t.schoolYear}
                </span>
              )}
              {t.gradingPeriod && (
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200 font-mono">
                  {t.gradingPeriod}
                </span>
              )}
            </div>
            <p className="text-[10px] text-gray-400 font-medium mt-0.5 truncate">
              Subject: {t.subject} • {t.questions.length} Items (Questions)
            </p>
          </div>
        </div>

        {tests.length > 1 && (
          <div className="flex items-center gap-1 shrink-0 ml-2">
            {testIdToConfirm === t.id ? (
              <div className="flex items-center gap-1.5 bg-red-50 border border-red-200 p-1 rounded-lg text-[9px]">
                <span className="text-red-700 font-bold">Sure?</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteTest(t.id, true);
                  }}
                  className="px-1.5 py-0.5 rounded bg-red-650 hover:bg-red-700 text-white font-bold cursor-pointer"
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTestIdToConfirm(null);
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-650 border border-slate-200 cursor-pointer"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteTest(t.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-red-500 hover:text-red-705 hover:bg-red-50 transition-all cursor-pointer"
                title="Delete test"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // Sorting state variables
  const [sortField, setSortField] = useState<'id' | 'text' | 'topic' | 'bloomCategory' | 'default'>('default');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Extracts numeral sequence from Q1, Q11, etc for natural numerical sorting instead of lex
  const extractIdNumber = (str: string): number => {
    const match = str.match(/\d+/);
    return match ? parseInt(match[0], 10) : Number.MAX_SAFE_INTEGER;
  };

  // Computes sorted questions dynamically
  const sortedQuestions = React.useMemo(() => {
    if (!selectedTest || !Array.isArray(selectedTest.questions)) return [];
    const list = [...selectedTest.questions];
    if (sortField === 'default') {
      return list;
    }
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'id') {
        const numA = extractIdNumber(a.id);
        const numB = extractIdNumber(b.id);
        if (numA !== numB) {
          comparison = numA - numB;
        } else {
          comparison = (a.id || '').localeCompare(b.id || '', undefined, { numeric: true });
        }
      } else if (sortField === 'text') {
        comparison = (a.text || '').localeCompare(b.text || '');
      } else if (sortField === 'topic') {
        comparison = (a.topic || '').localeCompare(b.topic || '');
      } else if (sortField === 'bloomCategory') {
        comparison = (a.bloomCategory || '').localeCompare(b.bloomCategory || '');
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [selectedTest, sortField, sortDirection]);

  const toggleSort = (field: 'id' | 'text' | 'topic' | 'bloomCategory') => {
    if (sortField === field) {
      if (sortDirection === 'asc') {
        setSortDirection('desc');
      } else {
        setSortField('default');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const renderSortIcon = (field: 'id' | 'text' | 'topic' | 'bloomCategory') => {
    if (sortField !== field) {
      return <ArrowUpDown size={11} className="text-slate-300 group-hover:text-slate-400 ml-1 inline" />;
    }
    if (sortDirection === 'asc') {
      return <ArrowUp size={11} className="text-teal-600 ml-1 inline text-bold" />;
    }
    return <ArrowDown size={11} className="text-teal-600 ml-1 inline text-bold" />;
  };

  // Inline action confirmations and alert notifications to bypass sandboxed window constraints
  const [testIdToConfirm, setTestIdToConfirm] = useState<string | null>(null);
  const [questionIdToConfirm, setQuestionIdToConfirm] = useState<string | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingQuestionText, setEditingQuestionText] = useState('');
  const [editingQuestionIdValue, setEditingQuestionIdValue] = useState('');
  const [editingQuestionTopic, setEditingQuestionTopic] = useState('');
  const [editingQuestionChoices, setEditingQuestionChoices] = useState('');
  const [editingQuestionOptions, setEditingQuestionOptions] = useState('');
  const [editingQuestionExplanation, setEditingQuestionExplanation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Self-dismissing error toast
  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => {
        setErrorMessage(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  // 1. ADD NEW TEST
  const handleCreateTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestTitle.trim()) return;

    // Generate exact number of questions as requested (A/B/C/D options only)
    const generatedQuestions: Question[] = Array.from({ length: itemCount }, (_, i) => {
      const qNum = i + 1;
      return {
        id: `Q${qNum}`,
        text: `Question ${qNum}: Core course assessment regarding ${newTestSubject.trim()}.`,
        options: ["A", "B", "C", "D"],
        correctResponse: "A",
        topic: `${newTestSubject.trim()} Chapter Standard`
      };
    });

    const isNonGraded = testType === 'diagnostic' || testType === 'posttest';
    const newTest: Test = {
      id: `test-${Date.now()}`,
      title: newTestTitle.trim(),
      subject: newTestSubject.trim(),
      questions: generatedQuestions,
      schoolYear: newTestSchoolYear,
      gradingPeriod: newGradingPeriod,
      testCategory: isNonGraded ? 'non-graded' : 'graded'
    };

    const updated = [...tests, newTest];
    onUpdateTests(updated);
    onSelectTest(newTest);

    // Reset Form
    setNewTestTitle('');
    setShowAddTest(false);
  };

  // 2. DELETE TEST
  const handleDeleteTest = (id: string, bypassConfirm = false) => {
    const targetTest = tests.find(t => t.id === id);
    if (targetTest?.isLocked) {
      setErrorMessage(`The examination model "${targetTest.title}" is currently locked. Please click into it and click MATRIX LOCKED to unlock it before attempting deletion.`);
      return;
    }

    if (tests.length <= 1) {
      setErrorMessage("You must keep at least one test configuration.");
      return;
    }

    if (!bypassConfirm) {
      setTestIdToConfirm(id);
      return;
    }

    const updated = tests.filter(t => t.id !== id);
    onUpdateTests(updated);
    if (selectedTest?.id === id) {
      onSelectTest(updated[0]);
    }
    setTestIdToConfirm(null);
  };

  // PIN lock state
  const [storedPin, setStoredPin] = useState<string>(() => safeStorage.getItem("tm_master_lock_pin") || "");
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<'authorize' | 'setup' | 'settings'>('authorize');
  const [pinInput, setPinInput] = useState('');
  
  // Custom setup states
  const [setupStep, setSetupStep] = useState<1 | 2>(1); // Step 1: enter new PIN, Step 2: verify new PIN
  const [setupPin, setSetupPin] = useState('');
  const [setupVerifyPin, setSetupVerifyPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const handleKeypadClick = (num: string) => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      if (pinInput.length < 4) {
        setPinInput(prev => prev + num);
      }
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        if (setupPin.length < 4) {
          setSetupPin(prev => prev + num);
        }
      } else {
        if (setupVerifyPin.length < 4) {
          setSetupVerifyPin(prev => prev + num);
        }
      }
    }
  };

  const handleBackspace = () => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      setPinInput(prev => prev.slice(0, -1));
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        setSetupPin(prev => prev.slice(0, -1));
      } else {
        setSetupVerifyPin(prev => prev.slice(0, -1));
      }
    }
  };

  const handleClear = () => {
    setPinError('');
    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
      setPinInput('');
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        setSetupPin('');
      } else {
        setSetupVerifyPin('');
      }
    }
  };

  const handlePinSubmit = () => {
    setPinError('');
    if (pinModalMode === 'authorize') {
      if (pinInput === storedPin) {
        // Success! Execute the pending toggle or unlock action
        if (pendingAction) {
          pendingAction();
          setPendingAction(null);
        }
        setPinModalOpen(false);
        setPinInput('');
      } else {
        setPinError('Incorrect security PIN. Access denied.');
        setPinInput('');
      }
    } else if (pinModalMode === 'setup') {
      if (setupStep === 1) {
        if (setupPin.length < 4) {
          setPinError('PIN code must be exactly 4 digits.');
          return;
        }
        setSetupStep(2);
      } else {
        if (setupVerifyPin.length < 4) {
          setPinError('Please confirm with exactly 4 digits.');
          return;
        }
        if (setupVerifyPin !== setupPin) {
          setPinError('PIN mismatched. Please restart setup.');
          setSetupPin('');
          setSetupVerifyPin('');
          setSetupStep(1);
          return;
        }
        // Save PIN
        safeStorage.setItem("tm_master_lock_pin", setupPin);
        setStoredPin(setupPin);
        setPinModalOpen(false);
        setSetupPin('');
        setSetupVerifyPin('');
        setSetupStep(1);
      }
    } else if (pinModalMode === 'settings') {
      if (pinInput === storedPin) {
        // Option to either disable/remove or change is shown. We handle inside modal action
        // For a simple sub-submission of "remove pin":
        safeStorage.removeItem("tm_master_lock_pin");
        setStoredPin('');
        setPinModalOpen(false);
        setPinInput('');
      } else {
        setPinError('Incorrect active PIN configuration.');
        setPinInput('');
      }
    }
  };

  // 2.5 TOGGLE LOCK STATE
  const handleToggleLock = () => {
    if (!selectedTest) return;

    const executeToggle = () => {
      const updatedTest = { ...selectedTest, isLocked: !selectedTest.isLocked };
      const updatedTests = tests.map(t =>
        t.id === selectedTest.id ? updatedTest : t
      );
      onUpdateTests(updatedTests);
      onSelectTest(updatedTest);
    };

    if (storedPin) {
      setPinInput('');
      setPinError('');
      setPinModalMode('authorize');
      setPendingAction(() => executeToggle);
      setPinModalOpen(true);
    } else {
      executeToggle();
    }
  };

  // 3. ADD NEW QUESTION IN REAL-TIME
  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTest || !newQText.trim()) return;

    if (selectedTest.isLocked) {
      setErrorMessage("This exam model is currently locked. Toggle on the Lock/Unlock button to modify its items.");
      return;
    }

    // Generate dynamic or custom question ID
    let finalId = newQIdCustom.trim();
    if (!finalId) {
      const numericIds = selectedTest.questions
        .map(q => parseInt(q.id.replace(/\D/g, '')))
        .filter(num => !isNaN(num));
      const nextNum = numericIds.length > 0 ? Math.max(...numericIds) + 1 : selectedTest.questions.length + 1;
      finalId = `Q${nextNum}`;
    }

    // Verify uniqueness of question code
    if (selectedTest.questions.some(q => q.id.toLowerCase() === finalId.toLowerCase())) {
      setErrorMessage(`An item with ID "${finalId}" already exists. Please assign a unique ID.`);
      return;
    }

    const newQuestion: Question = {
      id: finalId,
      text: newQText.trim(),
      choicesContent: newQChoices.trim(),
      options: [],
      correctResponse: newQCorrect.trim() || 'A',
      topic: newQTopic.trim() || undefined,
      bloomCategory: newQBloom ? (newQBloom as any) : undefined,
      explanation: newQExplanation.trim() || undefined
    };

    const updatedQuestions = [...selectedTest.questions, newQuestion];
    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);

    // Reset inputs
    setNewQText('');
    setNewQChoices('');
    setNewQTopic('');
    setNewQIdCustom('');
    setNewQBloom('');
    setNewQExplanation('');
  };

  // 4. REMOVE QUESTION FROM TEST
  const handleDeleteQuestion = (qId: string, bypassConfirm = false) => {
    if (!selectedTest) return;

    if (selectedTest.isLocked) {
      setErrorMessage("This exam model is currently locked. Toggle on the Lock/Unlock button to modify its items.");
      return;
    }

    if (selectedTest.questions.length <= 1) {
      setErrorMessage("A test must contain at least one question.");
      return;
    }

    if (!bypassConfirm) {
      setQuestionIdToConfirm(qId);
      return;
    }

    const updatedQuestions = selectedTest.questions.filter(q => q.id !== qId);
    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
    setQuestionIdToConfirm(null);
  };

  // 5. UPDATE EXISTING QUESTION ANSWER KEY IN REAL-TIME
  const handleUpdateAnswerKey = (qId: string, correctResponseValue: string) => {
    if (!selectedTest) return;

    if (selectedTest.isLocked) {
      return;
    }

    const updatedQuestions = selectedTest.questions.map(q => 
      q.id === qId ? { ...q, correctResponse: correctResponseValue } : q
    );

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  // 5b. START EDITING QUESTION
  const startEditingQuestion = (q: Question) => {
    setEditingQuestionId(q.id);
    setEditingQuestionText(q.text);
    setEditingQuestionIdValue(q.id);
    setEditingQuestionTopic(q.topic || '');
    setEditingQuestionChoices(q.choicesContent || '');
    setEditingQuestionOptions(q.options?.join(', ') || '');
    setEditingQuestionExplanation(q.explanation || '');
  };

  // 5c. SAVE QUESTION EDITS
  const saveQuestionEdits = (qId: string) => {
    if (!selectedTest) return;

    const updatedQuestions = selectedTest.questions.map(q => {
      if (q.id === qId) {
        return { 
          ...q, 
          id: editingQuestionIdValue.trim() || q.id,
          text: editingQuestionText.trim() || q.text,
          choicesContent: editingQuestionChoices.trim(),
          topic: editingQuestionTopic.trim() || q.topic,
          options: editingQuestionOptions.split(',').map(o => o.trim()).filter(o => o),
          explanation: editingQuestionExplanation.trim() || undefined
        };
      }
      return q;
    });

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
    setEditingQuestionId(null);
  };

  // 6. UPDATE EXISTING QUESTION COMPETENCY TAG
  const handleUpdateCompetency = (qId: string, newTopicStr: string) => {
    if (!selectedTest) return;

    if (selectedTest.isLocked) {
      return;
    }

    const updatedQuestions = selectedTest.questions.map(q => 
      q.id === qId ? { ...q, topic: newTopicStr } : q
    );

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  // 6b. UPDATE EXISTING QUESTION CHOICES CONTENT
  const handleUpdateChoicesContent = (qId: string, newChoicesStr: string) => {
    if (!selectedTest) return;

    if (selectedTest.isLocked) {
      return;
    }

    const updatedQuestions = selectedTest.questions.map(q => 
      q.id === qId ? { ...q, choicesContent: newChoicesStr } : q
    );

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  // 7. UPDATE EXISTING QUESTION BLOOM CATEGORY
  const handleUpdateBloomCategory = (qId: string, newBloomCategory: string) => {
    if (!selectedTest) return;

    if (selectedTest.isLocked) {
      return;
    }

    const updatedQuestions = selectedTest.questions.map(q => 
      q.id === qId ? { ...q, bloomCategory: newBloomCategory ? (newBloomCategory as any) : undefined } : q
    );

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start text-white">
      {errorMessage && (
        <div className="lg:col-span-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 px-4 py-3 rounded-2xl flex items-center justify-between gap-3 text-xs font-black uppercase tracking-widest animate-fade-in shadow-xl">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
            <span>{errorMessage}</span>
          </div>
          <button 
            type="button"
            onClick={() => setErrorMessage(null)} 
            className="text-rose-400 hover:text-white font-black px-2 py-1 rounded-lg hover:bg-rose-500/20 transition-all"
          >
            Dismiss
          </button>
        </div>
      )}
      
      {/* Left Column: Test Setup Switchers */}
      <div className="space-y-6 lg:col-span-1">
        {/* AI Exam & TOS Generator Banner */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 p-6 rounded-2xl border border-indigo-500/30 shadow-2xl relative overflow-hidden space-y-4">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600/20 rounded-xl text-indigo-400 border border-indigo-500/30 shrink-0">
              <Sparkles size={22} className="animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider">AI Exam & TOS Generator</h3>
              <p className="text-[11px] text-slate-400 font-medium leading-relaxed mt-0.5">Generate tests instantly from curriculum competencies and Table of Specifications (TOS).</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (onSwitchTab) onSwitchTab('test-gen');
            }}
            className="w-full py-3 px-4 bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95"
          >
            <Sparkles size={14} />
            Launch AI Exam Architect
          </button>
        </div>

        {/* Active Test Inventories card */}
        <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl p-6 space-y-6">
          <div className="flex items-center justify-between border-b border-white/5 pb-5">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                <FileText size={18} />
              </div>
              <h2 className="font-black text-white text-base tracking-tight uppercase">Test Repository</h2>
            </div>

            <button
              onClick={() => setShowAddTest(!showAddTest)}
              className="text-[10px] font-black uppercase tracking-widest px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition-all flex items-center gap-2 shadow-lg active:scale-95 shadow-indigo-600/20"
            >
              <Plus size={14} />
              <span>New Entry</span>
            </button>
          </div>

          {/* Add Test Form */}
          {showAddTest && (
            <form onSubmit={handleCreateTest} className="bg-black/20 p-6 rounded-2xl border border-white/5 space-y-5 shadow-inner">
              <div className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <Sparkles size={12} />
                Generate Examination Schema
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Primary Subject</label>
                  {defaultSubject ? (
                    <div className="flex items-center gap-2 px-4 py-3 bg-emerald-950/20 border border-emerald-500/30 rounded-xl text-emerald-200 text-xs font-semibold select-none">
                      <Lock size={12} className="text-emerald-400 shrink-0" />
                      <span>{defaultSubject} (Locked to Target Class)</span>
                    </div>
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. General Biology"
                      className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl text-white placeholder-slate-600 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-hidden transition-all font-medium"
                      value={newTestSubject}
                      onChange={e => setNewTestSubject(e.target.value)}
                      required
                      id="text-new-subject"
                    />
                  )}
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2 flex items-center justify-between">
                    <span>Document Title</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsTitleCustom(!isTitleCustom);
                        if (isTitleCustom) {
                          const generated = getUnifiedFilename(newTestSubject, newTestSchoolYear, newGradingPeriod, testType);
                          setNewTestTitle(generated);
                        }
                      }}
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-md transition-all uppercase tracking-wider ${
                        !isTitleCustom 
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-emerald-500/10 hover:text-emerald-400 hover:border-emerald-500/20'
                      }`}
                    >
                      {!isTitleCustom ? '⚡ Parametric Name Active' : '✏️ Custom Name (Click to unify)'}
                    </button>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Unit 3 Photosynthesis Quiz"
                    className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl text-white placeholder-slate-600 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-hidden transition-all font-medium font-mono"
                    value={newTestTitle}
                    onChange={e => {
                      setNewTestTitle(e.target.value);
                      setIsTitleCustom(true);
                    }}
                    required
                    id="text-new-title"
                  />
                  <div className="flex flex-wrap gap-2 mt-3">
                    {[
                      { value: 'summative_1', label: 'Summ I', items: 20 },
                      { value: 'summative_2', label: 'Summ II', items: 20 },
                      { value: 'term_1', label: 'Term I', items: 40 },
                      { value: 'term_2', label: 'Term II', items: 40 },
                      { value: 'term_3', label: 'Term III', items: 40 },
                      { value: 'diagnostic', label: 'Pre-Test', items: 20 },
                    ].map(item => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => {
                          setTestType(item.value);
                          setItemCount(item.items);
                        }}
                        className={`text-[9px] px-2.5 py-1.5 rounded-lg border font-black uppercase tracking-widest transition-all cursor-pointer ${
                          testType === item.value
                            ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-400 shadow-[0_0_10px_rgba(99,102,241,0.1)]'
                            : 'bg-white/5 border-white/5 text-slate-500 hover:text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Calendar Year</label>
                    <select
                      className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl outline-hidden font-black text-white appearance-none cursor-pointer hover:bg-black/60 transition-colors"
                      value={newTestSchoolYear}
                      onChange={e => setNewTestSchoolYear(e.target.value)}
                      id="select-new-school-year"
                    >
                      {schoolYears.map(sy => (
                        <option key={sy} value={sy} className="bg-slate-900 text-white">{sy}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Term Period</label>
                    <select
                      className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl outline-hidden font-black text-white appearance-none cursor-pointer hover:bg-black/60 transition-colors"
                      value={newGradingPeriod}
                      onChange={e => {
                        const toPeriod = e.target.value;
                        setNewGradingPeriod(toPeriod);
                        if (toPeriod === 'Term 1') { setTestType('term_1'); }
                        else if (toPeriod === 'Term 2') { setTestType('term_2'); }
                        else if (toPeriod === 'Term 3') { setTestType('term_3'); }
                      }}
                      id="select-new-grading-period"
                    >
                      <option value="Term 1" className="bg-slate-900 text-white">Term 1</option>
                      <option value="Term 2" className="bg-slate-900 text-white">Term 2</option>
                      <option value="Term 3" className="bg-slate-900 text-white">Term 3</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Model Format</label>
                    <select
                      className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl outline-hidden font-black text-white appearance-none cursor-pointer hover:bg-black/60 transition-colors"
                      value={testType}
                      onChange={e => {
                        const toType = e.target.value;
                        setTestType(toType);
                        if (toType.startsWith('summative')) setItemCount(20);
                        else if (toType.startsWith('term')) setItemCount(40);
                        else if (toType === 'diagnostic' || toType === 'posttest') setItemCount(20);
                      }}
                      id="select-test-type"
                    >
                      <option value="summative_1" className="bg-slate-900 text-white">Summative I</option>
                      <option value="summative_2" className="bg-slate-900 text-white">Summative II</option>
                      <option value="term_1" className="bg-slate-900 text-white">Term Exam 1</option>
                      <option value="term_2" className="bg-slate-900 text-white">Term Exam 2</option>
                      <option value="term_3" className="bg-slate-900 text-white">Term Exam 3</option>
                      <option value="diagnostic" className="bg-slate-900 text-white">PreTest</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Item Volume</label>
                    <select
                      className="w-full text-xs px-4 py-3 bg-black/40 border border-white/5 rounded-xl outline-hidden font-black text-white font-mono appearance-none cursor-pointer hover:bg-black/60 transition-colors"
                      value={itemCount}
                      onChange={e => setItemCount(parseInt(e.target.value))}
                      id="select-item-preset"
                    >
                      {testType.startsWith('summative') 
                        ? [20, 25, 30].map(cnt => (
                            <option key={cnt} value={cnt} className="bg-slate-900 text-white">{cnt} Items</option>
                          ))
                        : (testType === 'diagnostic' || testType === 'posttest')
                        ? [20, 40, 60].map(cnt => (
                            <option key={cnt} value={cnt} className="bg-slate-900 text-white">{cnt} Items</option>
                          ))
                        : [40, 50, 60, 75].map(cnt => (
                            <option key={cnt} value={cnt} className="bg-slate-900 text-white">{cnt} Items</option>
                          ))
                      }
                    </select>
                  </div>
                </div>

                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddTest(false)}
                    className="text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl border border-white/10 text-slate-500 hover:bg-white/5 transition-all"
                    id="btn-add-test-cancel"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20 transition-all active:scale-95"
                    id="btn-add-test-submit"
                  >
                    Deploy Entry
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Separated Test Inventories */}
          <div className="space-y-6">
            {defaultSubject && (
              <div className="flex items-center justify-between p-4 rounded-2xl bg-white/2 border border-white/5 mb-2">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                    <BookOpen size={14} />
                  </div>
                  <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">
                    Subject: <span className="text-indigo-400 font-mono">{defaultSubject}</span>
                  </span>
                </div>
                <button 
                  type="button"
                  onClick={() => setFilterByClassSubject(!filterByClassSubject)}
                  className={`text-[9px] font-black uppercase tracking-[0.15em] px-3 py-1.5 rounded-xl transition-all border ${
                    filterByClassSubject 
                      ? 'bg-indigo-600 text-white border-indigo-500 shadow-lg shadow-indigo-600/10' 
                      : 'bg-white/5 text-slate-500 border-white/5 hover:text-slate-300'
                  }`}
                >
                  {filterByClassSubject ? 'MATCHED' : 'VIEW ALL'}
                </button>
              </div>
            )}

            {/* Graded Test Inventory Section */}
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1 border-b border-white/5 pb-3">
                <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  Graded Models
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                  {gradedExams.length}
                </span>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 custom-theme-scrollbar">
                {gradedExams.length === 0 ? (
                  <div className="p-6 text-center text-[10px] font-black text-slate-600 border border-dashed border-white/5 rounded-2xl bg-black/10 uppercase tracking-widest leading-relaxed">
                    Zero Active Graded Inventories
                  </div>
                ) : (
                  gradedExams.map(t => {
                    const isActive = selectedTest?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => onSelectTest(t)}
                        className={`group p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between relative overflow-hidden ${
                          isActive 
                            ? 'bg-indigo-500/10 border-indigo-500/30 text-white shadow-xl' 
                            : 'bg-white/2 border-white/5 text-slate-400 hover:bg-white/5'
                        }`}
                      >
                        {isActive && <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]" />}
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <div className={`p-2.5 rounded-xl shrink-0 ${isActive ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-600/20' : 'bg-white/5 text-slate-500'}`}>
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-1 w-full">
                              <div className={`text-xs font-black tracking-tight flex items-start gap-2 uppercase break-words whitespace-normal leading-snug w-full ${isActive ? 'text-white' : 'text-slate-300'}`} title={t.title}>
                                <span className="flex-1 break-words">{t.title}</span>
                                {t.isLocked && (
                                  <span title="Locked Entry" className="shrink-0 mt-0.5">
                                    <Lock size={11} className="text-amber-500 fill-amber-500/10" />
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5">
                              {t.schoolYear && (
                                <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-white/5 text-slate-500 border border-white/5 uppercase font-mono">
                                  {t.schoolYear}
                                </span>
                              )}
                              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider truncate">
                                {t.questions.length} ITEMS
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          {testIdToConfirm === t.id ? (
                            <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 p-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-2xl">
                              <span className="text-rose-400 px-1">CONFIRM?</span>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteTest(t.id, true); }}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-lg active:scale-95"
                              >
                                YES
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setTestIdToConfirm(null); }}
                                className="px-2 py-1 rounded-lg bg-white/10 text-slate-400 hover:bg-white/20 transition-all"
                              >
                                NO
                              </button>
                            </div>
                          ) : (
                            tests.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteTest(t.id); }}
                                className="opacity-0 group-hover:opacity-100 p-2.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 transition-all cursor-pointer shadow-lg active:scale-90"
                                title="Purge Record"
                              >
                                <Trash2 size={14} />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Non-Graded Test Inventory Section */}
            <div className="space-y-3 pt-4 border-t border-white/5">
              <div className="flex items-center justify-between px-1 border-b border-white/5 pb-3">
                <span className="text-[10px] font-black text-rose-400 uppercase tracking-[0.2em] flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
                  Diagnostic Models
                </span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 font-mono">
                  {nonGradedExams.length}
                </span>
              </div>

              <div className="space-y-2 max-h-[250px] overflow-y-auto pr-2 custom-theme-scrollbar">
                {nonGradedExams.length === 0 ? (
                  <div className="p-6 text-center text-[10px] font-black text-slate-600 border border-dashed border-white/5 rounded-2xl bg-black/10 uppercase tracking-widest leading-relaxed">
                    Zero Diagnostic Records
                  </div>
                ) : (
                  nonGradedExams.map(t => {
                    const isActive = selectedTest?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => onSelectTest(t)}
                        className={`group p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between relative overflow-hidden ${
                          isActive 
                            ? 'bg-rose-500/10 border-rose-500/30 text-white shadow-xl' 
                            : 'bg-white/2 border-white/5 text-slate-400 hover:bg-white/5'
                        }`}
                      >
                        {isActive && <div className="absolute top-0 left-0 w-1 h-full bg-rose-500 shadow-[0_0_15px_rgba(244,63,94,0.5)]" />}
                        <div className="flex items-center gap-4 min-w-0 flex-1">
                          <div className={`p-2.5 rounded-xl shrink-0 ${isActive ? 'bg-rose-500 text-white shadow-lg shadow-rose-600/20' : 'bg-white/5 text-slate-500'}`}>
                            <FileText size={16} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-col gap-1 w-full">
                              <div className={`text-xs font-black tracking-tight flex items-start gap-2 uppercase break-words whitespace-normal leading-snug w-full ${isActive ? 'text-white' : 'text-slate-300'}`} title={t.title}>
                                <span className="flex-1 break-words">{t.title}</span>
                                {t.isLocked && (
                                  <span title="Locked Entry" className="shrink-0 mt-0.5">
                                    <Lock size={11} className="text-amber-500 fill-amber-500/10" />
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 mt-1.5">
                              {t.schoolYear && (
                                <span className="text-[8px] font-black px-1.5 py-0.5 rounded-md bg-white/5 text-slate-500 border border-white/5 uppercase font-mono">
                                  {t.schoolYear}
                                </span>
                              )}
                              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider truncate">
                                {t.questions.length} ITEMS
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-3">
                          {testIdToConfirm === t.id ? (
                            <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 p-1.5 rounded-xl text-[9px] font-black uppercase tracking-widest shadow-2xl">
                              <span className="text-rose-400 px-1">PURGE?</span>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteTest(t.id, true); }}
                                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-lg active:scale-95"
                              >
                                YES
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); setTestIdToConfirm(null); }}
                                className="px-2 py-1 rounded-lg bg-white/10 text-slate-400 hover:bg-white/20 transition-all"
                              >
                                NO
                              </button>
                            </div>
                          ) : (
                            tests.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleDeleteTest(t.id); }}
                                className="opacity-0 group-hover:opacity-100 p-2.5 rounded-xl text-rose-500 hover:text-white hover:bg-rose-600 transition-all cursor-pointer shadow-lg active:scale-90"
                                title="Purge Record"
                              >
                                <Trash2 size={14} />
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Key answers, topics and adding individual question entries */}
    <div className="lg:col-span-2 space-y-6">
      {selectedTest ? (
        /* Question Maker form */
        <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl p-6 space-y-6">
            <div className="bg-gradient-to-r from-emerald-950/60 to-indigo-950/60 p-4 rounded-xl border border-emerald-500/30 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-emerald-600/20 text-emerald-400 rounded-lg border border-emerald-500/30">
                  <Printer size={18} />
                </div>
                <div>
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">Student Answer Sheets & Print Package</h4>
                  <p className="text-[10px] text-slate-400">Generate auto-merged student answer sheets, question questionnaires, and keys with explanations.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onSwitchTab) onSwitchTab('print');
                }}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center gap-2 shrink-0 cursor-pointer"
              >
                <Printer size={14} />
                Go to Print & Answer Sheets
              </button>
            </div>

            <h2 className="font-black text-white text-base tracking-tight uppercase flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                  <Plus size={18} />
                </div>
                <span>Item Insertion: {selectedTest.title}</span>
              </div>
              <span className={`text-[10px] px-3 py-1 rounded-lg font-black uppercase tracking-widest border ${
                selectedTest.isLocked 
                  ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' 
                  : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
              }`}>
                {selectedTest.isLocked ? 'Locked' : `${selectedTest.questions.length} Active Items`}
              </span>
            </h2>

            {selectedTest.isLocked && (
              <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-2xl flex items-center gap-4 text-xs text-amber-200/70 font-medium leading-relaxed">
                <Lock size={16} className="text-amber-500 shrink-0" />
                <span>The question matrix is currently <strong className="text-amber-400 uppercase tracking-widest text-[10px]">Read-Only</strong>. Unlock the security module below to authorize mutations or insertions.</span>
              </div>
            )}

            <form onSubmit={handleAddQuestion} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Item ID</label>
                  <input
                    type="text"
                    disabled={selectedTest.isLocked}
                    placeholder="Q11"
                    className="w-full text-xs px-4 py-3 bg-black/40 disabled:opacity-50 border border-white/5 rounded-xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 font-mono transition-all"
                    value={newQIdCustom}
                    onChange={e => setNewQIdCustom(e.target.value)}
                  />
                </div>
                
                <div className="md:col-span-4">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Competency Tag</label>
                  <input
                    type="text"
                    disabled={selectedTest.isLocked}
                    placeholder="Genetics & Heredity"
                    className="w-full text-xs px-4 py-3 bg-black/40 disabled:opacity-50 border border-white/5 rounded-xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 font-medium transition-all"
                    value={newQTopic}
                    onChange={e => setNewQTopic(e.target.value)}
                  />
                </div>

                <div className="md:col-span-4">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Cognitive Tier</label>
                  <select
                    disabled={selectedTest.isLocked}
                    className="w-full text-xs px-4 py-3 bg-black/40 disabled:opacity-50 border border-white/5 rounded-xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 font-black appearance-none cursor-pointer transition-all"
                    value={newQBloom}
                    onChange={e => setNewQBloom(e.target.value)}
                  >
                    <option value="" className="bg-slate-900">Auto-balanced</option>
                    <option value="Remembering" className="bg-slate-900 text-indigo-400">Remembering</option>
                    <option value="Understanding" className="bg-slate-900 text-indigo-400">Understanding</option>
                    <option value="Applying" className="bg-slate-900 text-indigo-400">Applying</option>
                    <option value="Analyzing" className="bg-slate-900 text-indigo-400">Analyzing</option>
                    <option value="Evaluating" className="bg-slate-900 text-indigo-400">Evaluating</option>
                    <option value="Creating" className="bg-slate-900 text-indigo-400">Creating</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Key</label>
                  <input
                    type="text"
                    disabled={selectedTest.isLocked}
                    placeholder="A"
                    className="w-full text-xs px-4 py-3 bg-black/40 disabled:opacity-50 border border-white/5 rounded-xl text-white outline-hidden text-center font-black uppercase transition-all focus:ring-2 focus:ring-indigo-500/50"
                    value={newQCorrect}
                    onChange={e => setNewQCorrect(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Item Prompt / Stimulus</label>
                  <textarea
                    disabled={selectedTest.isLocked}
                    placeholder="Enter the primary question text..."
                    className="w-full text-xs px-4 py-4 bg-black/40 disabled:opacity-50 border border-white/5 rounded-2xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 min-h-[100px] font-medium transition-all resize-none"
                    value={newQText}
                    onChange={e => setNewQText(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Options Payload (A, B, C, D...)</label>
                  <textarea
                    disabled={selectedTest.isLocked}
                    placeholder="A. Option 1&#10;B. Option 2..."
                    className="w-full text-xs px-4 py-4 bg-black/40 disabled:opacity-50 border border-white/5 rounded-2xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 min-h-[100px] font-medium transition-all resize-none"
                    value={newQChoices}
                    onChange={e => setNewQChoices(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] block mb-2">Explanation of the Correct Answer</label>
                <textarea
                  disabled={selectedTest.isLocked}
                  placeholder="Explain why this option is correct (e.g. key mechanism, formula, or proof). This will print in the correction answer key."
                  className="w-full text-xs px-4 py-3 bg-black/40 disabled:opacity-50 border border-white/5 rounded-2xl text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 min-h-[70px] font-medium transition-all resize-none"
                  value={newQExplanation}
                  onChange={e => setNewQExplanation(e.target.value)}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-2">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={handleToggleLock}
                    className={`text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl border flex items-center gap-3 transition-all active:scale-95 ${
                      selectedTest.isLocked
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                    }`}
                  >
                    {selectedTest.isLocked ? <Lock size={14} /> : <Unlock size={14} />}
                    <span>{selectedTest.isLocked ? 'Matrix Locked' : 'Authorizing Mutations'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPinError('');
                      setPinInput('');
                      setSetupPin('');
                      setSetupVerifyPin('');
                      setSetupStep(1);
                      setPinModalMode(storedPin ? 'settings' : 'setup');
                      setPinModalOpen(true);
                    }}
                    className="text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl border border-white/5 text-slate-500 hover:text-slate-300 hover:bg-white/5 transition-all flex items-center gap-3"
                  >
                    <Shield size={14} />
                    <span>Vault Access</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={selectedTest.isLocked || !newQText.trim()}
                  className="w-full sm:w-auto text-[10px] font-black uppercase tracking-widest px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-indigo-600/20 active:scale-95 flex items-center justify-center gap-3"
                >
                  <Plus size={16} />
                  <span>Insert Question</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="py-24 text-center text-slate-600 font-black uppercase tracking-[0.2em] bg-surface-theme border border-white/5 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
            <div className="p-4 bg-white/2 rounded-full border border-white/5 text-slate-700">
              <FileText size={32} />
            </div>
            Select or generate an exam model to view its items
          </div>
        )}
      </div>      {/* Full-width Row: Active Examination Question Matrix & Keys */}
      {selectedTest && (
        <div className="lg:col-span-3 bg-surface-theme rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
            <div className="p-6 bg-header-theme border-b border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-1">
                <h3 className="text-base font-black text-white uppercase tracking-tight flex items-center gap-3 flex-wrap">
                  <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/20">
                    <Bookmark size={18} />
                  </div>
                  <span>Active Examination Question Matrix & Keys</span>
                  {selectedTest.isLocked && (
                    <span className="px-3 py-1 bg-amber-500/10 text-amber-400 text-[10px] uppercase font-black rounded-lg border border-amber-500/20 tracking-widest flex items-center gap-2">
                      <Lock size={12} /> Matrix Read-Only
                    </span>
                  )}
                  {sortField !== 'default' && (
                    <span className="px-3 py-1 bg-indigo-500/10 text-indigo-400 text-[10px] uppercase font-black rounded-lg border border-indigo-500/20 tracking-widest">
                      Sorted: {sortField === 'bloomCategory' ? "Bloom's" : sortField.toUpperCase()}
                    </span>
                  )}
                </h3>
                <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest ml-11">
                  Dynamic sorting enabled • Multi-tier cognitive validation
                </p>
              </div>
              
              <div className="flex items-center gap-3 self-start sm:self-auto">
                <button
                  type="button"
                  id="btn-toggle-matrix-lock"
                  onClick={handleToggleLock}
                  className={`text-[10px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl border flex items-center gap-3 transition-all active:scale-95 cursor-pointer ${
                    selectedTest.isLocked
                      ? 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10 border-white/10'
                  }`}
                >
                  {selectedTest.isLocked ? (
                    <>
                      <Lock size={14} className="text-amber-500" />
                      <span>Release Lock</span>
                    </>
                  ) : (
                    <>
                      <Unlock size={14} className="text-slate-500" />
                      <span>Lock Matrix</span>
                    </>
                  )}
                </button>

                {sortField !== 'default' && (
                  <button
                    onClick={() => setSortField('default')}
                    type="button"
                    className="text-[10px] px-4 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 font-black uppercase tracking-widest rounded-xl text-slate-400 transition-all cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto custom-theme-scrollbar">
              <table className="w-full text-left font-sans text-xs border-collapse">
                <thead>
                  <tr className="bg-black/20 text-[10px] font-black uppercase tracking-[0.15em] text-slate-500 border-b border-white/5">
                    <th 
                      onClick={() => toggleSort('id')}
                      className="py-5 px-6 w-24 cursor-pointer hover:bg-white/5 transition-colors select-none group"
                    >
                      <div className="flex items-center gap-2">
                        <span>ID</span>
                        {renderSortIcon('id')}
                      </div>
                    </th>
                    <th 
                      onClick={() => toggleSort('text')}
                      className="py-5 px-6 cursor-pointer hover:bg-white/5 transition-colors select-none group"
                    >
                      <div className="flex items-center gap-2">
                        <span>Content / Prompt</span>
                        {renderSortIcon('text')}
                      </div>
                    </th>
                    <th className="py-5 px-6 w-64 select-none text-slate-600">Option Payload</th>
                    <th 
                      onClick={() => toggleSort('topic')}
                      className="py-5 px-6 w-48 cursor-pointer hover:bg-white/5 transition-colors select-none group"
                    >
                      <div className="flex items-center gap-2">
                        <span>Competency</span>
                        {renderSortIcon('topic')}
                      </div>
                    </th>
                    <th 
                      onClick={() => toggleSort('bloomCategory')}
                      className="py-5 px-6 w-48 cursor-pointer hover:bg-white/5 transition-colors select-none group"
                    >
                      <div className="flex items-center gap-2">
                        <span>Cognitive</span>
                        {renderSortIcon('bloomCategory')}
                      </div>
                    </th>
                    <th className="py-5 px-6 text-center w-32 select-none text-indigo-400">Key</th>
                    <th className="py-5 px-6 text-right w-24 select-none text-slate-600">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {sortedQuestions.map((q) => (
                    <tr key={q.id} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="py-4 px-6 font-mono font-bold text-slate-400">
                        {editingQuestionId === q.id ? (
                          <input
                            type="text"
                            className="w-full text-[11px] px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg font-bold font-mono text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50"
                            value={editingQuestionIdValue}
                            onChange={e => setEditingQuestionIdValue(e.target.value)}
                          />
                        ) : (
                          <span className="text-indigo-400/80">{q.id}</span>
                        )}
                      </td>
                      <td className="py-4 px-6 leading-relaxed text-slate-300 font-medium">
                        {editingQuestionId === q.id ? (
                          <div className="space-y-3">
                            <div>
                              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Prompt / Stimulus</label>
                              <textarea
                                className="w-full text-xs px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 resize-none min-h-[60px]"
                                value={editingQuestionText}
                                onChange={e => setEditingQuestionText(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1">Answer Explanation</label>
                              <textarea
                                className="w-full text-xs px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 resize-none min-h-[50px]"
                                value={editingQuestionExplanation}
                                onChange={e => setEditingQuestionExplanation(e.target.value)}
                                placeholder="Optional explanation..."
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <span className="line-clamp-2 group-hover:line-clamp-none transition-all duration-300 block font-bold">{q.text}</span>
                            {q.explanation && (
                              <span className="block text-[11px] text-emerald-400 bg-emerald-500/5 border border-emerald-500/10 px-2.5 py-1.5 rounded-lg leading-relaxed font-normal">
                                <strong className="text-emerald-500 font-black uppercase text-[8px] tracking-wider block mb-0.5">Explanation:</strong>
                                {q.explanation}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {editingQuestionId === q.id ? (
                          <textarea
                            className="w-full text-[10px] px-3 py-2 bg-black/40 border border-white/10 rounded-lg text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 resize-none min-h-[60px] font-mono"
                            value={editingQuestionChoices}
                            onChange={e => setEditingQuestionChoices(e.target.value)}
                          />
                        ) : (
                          <textarea
                            disabled={selectedTest.isLocked}
                            className="w-full text-[10px] font-medium text-slate-500 bg-transparent disabled:opacity-50 hover:bg-white/5 focus:bg-black/40 border border-transparent hover:border-white/10 focus:border-indigo-500/50 outline-hidden px-3 py-2 rounded-xl transition-all resize-none min-h-[40px] max-h-32 custom-theme-scrollbar"
                            value={q.choicesContent || ''}
                            onChange={e => handleUpdateChoicesContent(q.id, e.target.value)}
                          />
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {editingQuestionId === q.id ? (
                          <input
                            type="text"
                            className="w-full text-[11px] px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white outline-hidden focus:ring-2 focus:ring-indigo-500/50 font-medium"
                            value={editingQuestionTopic}
                            onChange={e => setEditingQuestionTopic(e.target.value)}
                          />
                        ) : (
                          <input
                            type="text"
                            disabled={selectedTest.isLocked}
                            className="w-full text-[11px] font-black uppercase tracking-widest text-indigo-400 bg-transparent disabled:opacity-50 hover:bg-white/5 focus:bg-black/40 border border-transparent hover:border-white/10 focus:border-indigo-500/50 outline-hidden px-3 py-1.5 rounded-xl transition-all"
                            value={q.topic || ''}
                            onChange={e => handleUpdateCompetency(q.id, e.target.value)}
                          />
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <select
                          disabled={selectedTest.isLocked}
                          className="w-full text-[11px] font-black uppercase tracking-widest text-emerald-400 bg-transparent disabled:opacity-50 hover:bg-white/5 focus:bg-black/40 border border-transparent hover:border-white/10 focus:border-emerald-500/50 outline-hidden px-3 py-1.5 rounded-xl transition-all appearance-none cursor-pointer"
                          value={q.bloomCategory || ''}
                          onChange={e => handleUpdateBloomCategory(q.id, e.target.value)}
                        >
                          <option value="" className="bg-slate-900">N/A</option>
                          <option value="Remembering" className="bg-slate-900">Remembering</option>
                          <option value="Understanding" className="bg-slate-900">Understanding</option>
                          <option value="Applying" className="bg-slate-900">Applying</option>
                          <option value="Analyzing" className="bg-slate-900">Analyzing</option>
                          <option value="Evaluating" className="bg-slate-900">Evaluating</option>
                          <option value="Creating" className="bg-slate-900">Creating</option>
                        </select>
                      </td>
                      <td className="py-4 px-6 text-center">
                        <input
                          type="text"
                          disabled={selectedTest.isLocked}
                          className="text-[11px] font-black font-mono bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-300 text-center w-12 py-2 focus:ring-2 focus:ring-indigo-500/50 outline-hidden transition-all disabled:opacity-30"
                          value={q.correctResponse}
                          onChange={e => handleUpdateAnswerKey(q.id, e.target.value)}
                        />
                      </td>
                      <td className="py-4 px-6 text-right">
                        {selectedTest.isLocked ? (
                          <div className="flex justify-end pr-2 text-amber-500/50">
                            <Lock size={14} />
                          </div>
                        ) : questionIdToConfirm === q.id ? (
                           <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id, true)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setQuestionIdToConfirm(null)}
                              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase tracking-widest transition-all"
                            >
                              Esc
                            </button>
                          </div>
                        ) : editingQuestionId === q.id ? (
                          <button
                            type="button"
                            onClick={() => saveQuestionEdits(q.id)}
                            className="p-2 text-emerald-400 hover:bg-emerald-400/10 rounded-lg transition-all"
                          >
                            <Save size={14} />
                          </button>
                        ) : (
                          <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => startEditingQuestion(q)}
                              className="p-2 text-slate-500 hover:text-indigo-400 hover:bg-white/5 rounded-lg transition-all"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteQuestion(q.id)}
                              className="p-2 text-slate-500 hover:text-rose-400 hover:bg-white/5 rounded-lg transition-all"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
      )}

        {/* 2.5 PIN LOCK DIALOG/MODAL */}
        {pinModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-surface-theme rounded-3xl border border-white/10 shadow-2xl max-w-sm w-full font-sans overflow-hidden">
              
              {/* Header banner */}
              <div className="bg-header-theme border-b border-white/5 px-6 py-5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                    <Shield size={18} />
                  </div>
                  <span className="text-xs font-black text-white uppercase tracking-widest">
                    {pinModalMode === 'authorize' && "Security Clearance"}
                    {pinModalMode === 'setup' && "Define Security PIN"}
                    {pinModalMode === 'settings' && "Vault Configuration"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPinModalOpen(false)}
                  className="p-2 rounded-xl text-slate-500 hover:bg-white/5 hover:text-slate-300 transition-all cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Content body */}
              <div className="p-8 text-center space-y-6">
                
                {/* Context Specific text */}
                <div className="space-y-2">
                  {pinModalMode === 'authorize' && (
                    <p className="text-xs text-slate-400 font-medium leading-relaxed">
                      Verification required to authorize mutations on the <span className="text-indigo-400 font-bold uppercase tracking-widest">Question Matrix</span>.
                    </p>
                  )}

                  {pinModalMode === 'setup' && (
                    <p className="text-xs text-slate-400 font-medium leading-relaxed">
                      {setupStep === 1 
                        ? "Establish a 4-digit security protocol to prevent unauthorized access to exam controls."
                        : "Please re-enter the protocol code to finalize vault synchronization."
                      }
                    </p>
                  )}

                  {pinModalMode === 'settings' && (
                    <p className="text-xs text-slate-400 font-medium leading-relaxed">
                      Security vault is currently <span className="text-emerald-400 font-bold uppercase tracking-widest">Active</span>. Enter protocol to disable protection.
                    </p>
                  )}
                </div>

                {/* Indicator dots for password input */}
                <div className="flex justify-center gap-4 py-4">
                  {Array.from({ length: 4 }).map((_, idx) => {
                    let filled = false;
                    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
                      filled = idx < pinInput.length;
                    } else if (pinModalMode === 'setup') {
                      filled = setupStep === 1 ? idx < setupPin.length : idx < setupVerifyPin.length;
                    }
                    return (
                      <div
                        key={idx}
                        className={`w-4 h-4 rounded-full transition-all duration-300 ${
                          filled 
                            ? 'bg-indigo-500 scale-125 shadow-[0_0_15px_rgba(99,102,241,0.5)]' 
                            : 'bg-white/10'
                        }`}
                      />
                    );
                  })}
                </div>

                {/* Invisible input target */}
                <input
                  type="password"
                  maxLength={4}
                  pattern="[0-9]*"
                  inputMode="numeric"
                  autoFocus
                  className="absolute opacity-0 pointer-events-none"
                  value={
                    pinModalMode === 'authorize' || pinModalMode === 'settings'
                      ? pinInput
                      : setupStep === 1 ? setupPin : setupVerifyPin
                  }
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                    setPinError('');
                    if (pinModalMode === 'authorize' || pinModalMode === 'settings') {
                      setPinInput(val);
                    } else if (pinModalMode === 'setup') {
                      if (setupStep === 1) {
                        setSetupPin(val);
                      } else {
                        setSetupVerifyPin(val);
                      }
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handlePinSubmit();
                    }
                  }}
                />

                {pinError && (
                  <div className="text-[10px] text-rose-400 bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-xl font-black uppercase tracking-widest animate-shake">
                    {pinError}
                  </div>
                )}

                {/* Keypad elements layout */}
                <div className="space-y-3 max-w-[280px] mx-auto">
                  <div className="grid grid-cols-3 gap-3">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleKeypadClick(k)}
                        className="h-14 text-lg font-black bg-white/5 hover:bg-white/10 active:bg-indigo-500/20 text-white rounded-2xl transition-all cursor-pointer flex items-center justify-center border border-white/5 active:scale-90"
                      >
                        {k}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={handleClear}
                      className="h-14 text-[9px] font-black uppercase tracking-widest bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-2xl transition-all cursor-pointer flex items-center justify-center border border-rose-500/20 active:scale-90"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => handleKeypadClick('0')}
                      className="h-14 text-lg font-black bg-white/5 hover:bg-white/10 active:bg-indigo-500/20 text-white rounded-2xl transition-all cursor-pointer flex items-center justify-center border border-white/5 active:scale-90"
                    >
                      0
                    </button>
                    <button
                      type="button"
                      onClick={handleBackspace}
                      className="h-14 text-[9px] font-black uppercase tracking-widest bg-white/5 hover:bg-white/10 text-slate-400 rounded-2xl transition-all cursor-pointer flex items-center justify-center border border-white/5 active:scale-90"
                    >
                      Del
                    </button>
                  </div>
                </div>

                {/* Submission action bar */}
                <div className="grid grid-cols-2 gap-4 pt-4">
                  <button
                    type="button"
                    onClick={() => setPinModalOpen(false)}
                    className="px-6 py-3 bg-white/5 hover:bg-white/10 text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] rounded-xl transition-all cursor-pointer"
                  >
                    Abort
                  </button>
                  <button
                    type="button"
                    onClick={handlePinSubmit}
                    className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-indigo-600/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    <KeyRound size={14} />
                    <span>
                      {pinModalMode === 'authorize' && "Verify"}
                      {pinModalMode === 'setup' && (setupStep === 1 ? "Next" : "Verify")}
                      {pinModalMode === 'settings' && "Disable"}
                    </span>
                  </button>
                </div>

              </div>

            </div>
          </div>
        )}
      </div>
    );
}
