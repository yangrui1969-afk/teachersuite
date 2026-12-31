import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, 
  BookOpen, 
  FileText, 
  Download, 
  Loader2, 
  AlertCircle,
  ClipboardList,
  Paperclip,
  CheckCircle2,
  FileUp,
  FileType,
  Save,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { saveAs } from 'file-saver';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import pptxgen from 'pptxgenjs';

import LessonDeliveryMode from './LessonDeliveryMode';
import { MonitorPlay, FilePlus } from 'lucide-react';

import { LessonPlan } from '../types';
import { signInWithGoogleDrive, getCachedToken } from '../utils/googleDrive';
import { createGoogleSlidesPresentation, parseStoryboard } from '../utils/googleSlides';
import { getTrackerInfo } from '../utils/dateUtils';

interface LessonPlanGeneratorProps {
  onSaveLessonPlan?: (plan: LessonPlan) => void;
  onNavigateToInventory?: () => void;
  schoolYearConfigs?: any[];
}

export default function LessonPlanGenerator({ onSaveLessonPlan, onNavigateToInventory, schoolYearConfigs }: LessonPlanGeneratorProps) {
  const [competency, setCompetency] = useState('');
  const [term, setTerm] = useState('1');
  const [week, setWeek] = useState('1');
  const [medium, setMedium] = useState('English');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateRangeType, setDateRangeType] = useState('Date Range');
  const [lessonModel, setLessonModel] = useState('ILAW');
  const [objectiveType, setObjectiveType] = useState('Standard');
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [cotAlignment, setCotAlignment] = useState(false);
  const [duration, setDuration] = useState('1 hour');
  const [evaluation, setEvaluation] = useState('Short Quiz');
  const [additionalInstructions, setAdditionalInstructions] = useState('');
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [scriptResult, setScriptResult] = useState<string | null>(null);
  const [storyboardResult, setStoryboardResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refStatus, setRefStatus] = useState<{ bow: boolean; template: boolean }>({ bow: false, template: false });
  const [uploading, setUploading] = useState<string | null>(null);
  const [extensionGenerating, setExtensionGenerating] = useState<string | null>(null);
  const [exportingToSlides, setExportingToSlides] = useState(false);
  const [slidesUrl, setSlidesUrl] = useState<string | null>(null);
  const [slidesProgress, setSlidesProgress] = useState(0);
  const [slidesPhase, setSlidesPhase] = useState<'idle' | 'auth' | 'parse' | 'create' | 'populate' | 'speaker_notes' | 'finalizing'>('idle');
  const [slidesPromptOpen, setSlidesPromptOpen] = useState(false);
  const [slidesMaxCount, setSlidesMaxCount] = useState<number>(0); // 0 means all parsed slides
  const [slidesCustomInstruction, setSlidesCustomInstruction] = useState('');
  const [hasPreviousLesson, setHasPreviousLesson] = useState(false);

  const bowInputRef = useRef<HTMLInputElement>(null);
  const templateInputRef = useRef<HTMLInputElement>(null);

  const [showDeliveryMode, setShowDeliveryMode] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    const saved = localStorage.getItem('last_generated_lesson_plan');
    if (saved) {
      setHasPreviousLesson(true);
    }
  }, []);

  useEffect(() => {
    if (schoolYearConfigs && schoolYearConfigs.length > 0) {
      const activeConfig = schoolYearConfigs.find(c => c.isDefault) || schoolYearConfigs[0];
      if (activeConfig) {
        const trackerInfo = getTrackerInfo(activeConfig);
        if (trackerInfo) {
          setTerm(trackerInfo.term);
          setWeek(Math.max(1, trackerInfo.elapsedWeeks).toString());
        }
      }
    }
  }, [schoolYearConfigs]);

  useEffect(() => {
    if (result) {
      const lessonData = {
        competency,
        term,
        week,
        medium,
        startDate,
        endDate,
        dateRangeType,
        lessonModel,
        objectiveType,
        selectedDays,
        duration,
        evaluation,
        additionalInstructions,
        result,
        scriptResult,
        storyboardResult,
        slidesUrl
      };
      localStorage.setItem('last_generated_lesson_plan', JSON.stringify(lessonData));
      setHasPreviousLesson(true);
    }
  }, [
    competency,
    term,
    week,
    medium,
    startDate,
    endDate,
    dateRangeType,
    lessonModel,
    objectiveType,
    selectedDays,
    duration,
    evaluation,
    additionalInstructions,
    result,
    scriptResult,
    storyboardResult,
    slidesUrl
  ]);

  const handleRestoreLesson = () => {
    const saved = localStorage.getItem('last_generated_lesson_plan');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.competency !== undefined) setCompetency(data.competency);
        if (data.term !== undefined) setTerm(data.term);
        if (data.week !== undefined) setWeek(data.week);
        if (data.medium !== undefined) setMedium(data.medium);
        if (data.startDate !== undefined) setStartDate(data.startDate);
        if (data.endDate !== undefined) setEndDate(data.endDate);
        if (data.dateRangeType !== undefined) setDateRangeType(data.dateRangeType);
        if (data.lessonModel !== undefined) setLessonModel(data.lessonModel);
        if (data.objectiveType !== undefined) setObjectiveType(data.objectiveType);
        if (data.selectedDays !== undefined) setSelectedDays(data.selectedDays);
        if (data.duration !== undefined) setDuration(data.duration);
        if (data.evaluation !== undefined) setEvaluation(data.evaluation);
        if (data.additionalInstructions !== undefined) setAdditionalInstructions(data.additionalInstructions);
        if (data.result !== undefined) setResult(data.result);
        if (data.scriptResult !== undefined) setScriptResult(data.scriptResult);
        if (data.storyboardResult !== undefined) setStoryboardResult(data.storyboardResult);
        if (data.slidesUrl !== undefined) setSlidesUrl(data.slidesUrl);
        
        alert("Previous lesson plan and all generated extensions successfully restored!");
      } catch (err) {
        console.error("Failed to parse saved lesson plan:", err);
      }
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/reference-status');
      const data = await res.json();
      setRefStatus(data);
    } catch (err) {
      console.error("Failed to fetch ref status:", err);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: 'bow' | 'template') => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(type);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    try {
      const res = await fetch('/api/upload-reference', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        fetchStatus();
      } else {
        throw new Error('Upload failed');
      }
    } catch (err) {
      alert(`Failed to upload ${type.toUpperCase()}`);
    } finally {
      setUploading(null);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!competency.trim()) return;

    setGenerating(true);
    setError(null);
    setResult(null);
    setScriptResult(null);
    setStoryboardResult(null);

    try {
      const response = await fetch('/api/generate-lesson-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          competency,
          term,
          week,
          medium,
          startDate,
          endDate,
          dateRangeType,
          lessonModel,
          objectiveType,
          selectedDays,
          cotAlignment,
          duration,
          evaluation,
          additionalInstructions
        })
      });

      if (!response.ok) {
        let errMsg = 'Failed to generate lesson plan. Please try again.';
        try {
          const errData = await response.json();
          errMsg = errData.error || errMsg;
        } catch {
          const text = await response.text();
          if (text && !text.startsWith('<')) errMsg = text;
        }
        throw new Error(errMsg);
      }

      let data: any;
      try {
        data = await response.json();
      } catch {
        throw new Error('Received invalid non-JSON response from server.');
      }
      setResult(data.lessonPlan);
    } catch (err: any) {
      setError(err.message || 'An error occurred during generation.');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateExtension = async (type: 'script' | 'storyboard') => {
    if (!result) return;
    
    setExtensionGenerating(type);
    setError(null);

    try {
      const response = await fetch('/api/generate-lesson-extension', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonPlan: result,
          type,
          medium
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to generate ${type}. Please try again.`);
      }

      const data = await response.json();
      if (type === 'script') {
        setScriptResult(data.content);
      } else {
        setStoryboardResult(data.content);
      }
    } catch (err: any) {
      setError(err.message || `An error occurred during ${type} generation.`);
    } finally {
      setExtensionGenerating(null);
    }
  };

  const downloadTxt = (type: 'plan' | 'script' | 'storyboard') => {
    const content = type === 'plan' ? result : type === 'script' ? scriptResult : storyboardResult;
    if (!content) return;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type === 'plan' ? 'LessonPlan' : type === 'script' ? 'LessonScript' : 'Storyboard'}_${competency.slice(0, 20)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadDocx = async (type: 'plan' | 'script' | 'storyboard') => {
    const content = type === 'plan' ? result : type === 'script' ? scriptResult : storyboardResult;
    if (!content) return;

    const sections = content.split('\n');
    const children = sections.map(line => {
      if (line.startsWith('# ')) {
        return new Paragraph({ text: line.replace('# ', ''), heading: HeadingLevel.HEADING_1 });
      } else if (line.startsWith('## ')) {
        return new Paragraph({ text: line.replace('## ', ''), heading: HeadingLevel.HEADING_2 });
      } else if (line.startsWith('### ')) {
        return new Paragraph({ text: line.replace('### ', ''), heading: HeadingLevel.HEADING_3 });
      } else if (line.trim() === '') {
        return new Paragraph({ text: '' });
      } else {
        const text = line.replace(/\*\*/g, '').replace(/\*/g, '');
        return new Paragraph({
          children: [new TextRun({ text })],
        });
      }
    });

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            text: `${type === 'plan' ? 'ILAW LESSON PLAN' : type === 'script' ? 'LESSON SCRIPT' : 'STORYBOARD'}: ${competency.slice(0, 50)}...`,
            heading: HeadingLevel.TITLE,
          }),
          new Paragraph({ text: '' }),
          ...children
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `${type === 'plan' ? 'LessonPlan' : type === 'script' ? 'LessonScript' : 'Storyboard'}_${competency.slice(0, 20)}.docx`);
  };

  const downloadPptx = async () => {
    if (!storyboardResult) return;

    const pres = new pptxgen();
    pres.layout = 'LAYOUT_16x9';

    // Title Slide
    let slide = pres.addSlide();
    slide.background = { color: 'F8FAFC' };
    slide.addText(`LESSON PRESENTATION`, {
      x: 0, y: 1.5, w: '100%', h: 1,
      fontSize: 44, bold: true, color: '4F46E5', align: 'center'
    });
    slide.addText(competency.toUpperCase(), {
      x: 0.5, y: 2.5, w: 9, h: 1.5,
      fontSize: 32, bold: true, color: '1E293B', align: 'center', valign: 'middle'
    });
    slide.addText(`Medium: ${medium} | Term ${term} Week ${week}`, {
      x: 0, y: 4.5, w: '100%', h: 1,
      fontSize: 16, color: '64748B', align: 'center'
    });

    // Parse Storyboard for slides
    // Look for Slide X or Frame X
    const slideRegex = /(?:Slide|Frame|Section)\s*(\d+)(?::\s*)?([^\n]*)/gi;
    let match;
    const slides = [];
    
    // Split the content into sections based on slide numbers
    const sections = storyboardResult.split(/(?=Slide \d+|Frame \d+|## Slide \d+|## Frame \d+)/i);

    sections.forEach((section) => {
      const titleMatch = section.match(/(?:Slide|Frame|Section)\s*(\d+)(?::\s*)?([^\n]*)/i);
      if (titleMatch) {
        const slideNum = titleMatch[1];
        const slideTitle = titleMatch[2].trim() || `Slide ${slideNum}`;
        
        // Extract content parts
        const visualMatch = section.match(/(?:Visual Description|Visual|Scene):\s*([\s\S]*?)(?=\n\s*(?:Key Text|Content|Teacher|Explanation|Slide|Frame|$))/i);
        const contentMatch = section.match(/(?:Key Text|Content|Text):\s*([\s\S]*?)(?=\n\s*(?:Teacher|Explanation|Visual|Slide|Frame|$))/i);
        const explanationMatch = section.match(/(?:Teacher's Explanation|Explanation|Speech|Teacher):\s*([\s\S]*?)(?=\n\s*(?:Slide|Frame|Visual|Content|$))/i);

        slides.push({
          title: slideTitle,
          visual: visualMatch ? visualMatch[1].trim() : "",
          content: contentMatch ? contentMatch[1].trim() : section.replace(/Slide \d+.*?\n/i, "").trim(),
          explanation: explanationMatch ? explanationMatch[1].trim() : ""
        });
      }
    });

    // If no slides found with regex, try a simpler split
    if (slides.length === 0) {
      const simpleSlides = storyboardResult.split(/\n\n(?=##|\*\*Slide)/);
      simpleSlides.forEach((s, i) => {
        slides.push({
          title: `Slide ${i + 1}`,
          content: s.trim(),
          visual: "",
          explanation: ""
        });
      });
    }

    slides.forEach((s) => {
      let slide = pres.addSlide();
      slide.background = { color: 'FFFFFF' };
      
      // Header
      slide.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.8, fill: { color: '4F46E5' } });
      slide.addText(s.title, {
        x: 0.5, y: 0, w: 9, h: 0.8,
        fontSize: 24, bold: true, color: 'FFFFFF', valign: 'middle'
      });

      // Body Content
      // We'll clean up markdown bold/italic
      const cleanContent = s.content
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/^- /gm, '')
        .split('\n')
        .filter(l => l.trim() !== '')
        .slice(0, 8); // Limit lines

      if (cleanContent.length > 0) {
        slide.addText(cleanContent.map(text => ({ text, options: { bullet: true, margin: [5, 0, 0, 0] } })), {
          x: 0.5, y: 1.2, w: 9, h: 4,
          fontSize: 20, color: '334155', lineSpacing: 28
        });
      }

      // Add Speaker Notes
      let notes = "";
      if (s.visual) notes += `VISUAL: ${s.visual}\n\n`;
      if (s.explanation) notes += `TEACHER: ${s.explanation}`;
      if (notes) slide.addNotes(notes);
    });

    // Add Lesson Script Slide if available
    if (scriptResult) {
      let scriptSlide = pres.addSlide();
      scriptSlide.background = { color: 'F1F5F9' };
      scriptSlide.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: 0.8, fill: { color: '059669' } });
      scriptSlide.addText("FULL LESSON SCRIPT", {
        x: 0.5, y: 0, w: 9, h: 0.8,
        fontSize: 24, bold: true, color: 'FFFFFF', valign: 'middle'
      });

      const cleanScript = scriptResult
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .split('\n')
        .filter(l => l.trim() !== '')
        .slice(0, 15); // Limit lines for visibility

      scriptSlide.addText(cleanScript.join('\n'), {
        x: 0.5, y: 1.0, w: 9, h: 4.5,
        fontSize: 12, color: '334155', align: 'left'
      });
      
      scriptSlide.addNotes(`FULL SCRIPT:\n\n${scriptResult}`);
    }

    pres.writeFile({ fileName: `Lesson_${competency.slice(0, 20)}.pptx` });
  };

  const handleExportToGoogleSlides = async () => {
    if (!storyboardResult) return;
    setSlidesPromptOpen(false);
    setExportingToSlides(true);
    setError(null);
    setSlidesUrl(null);
    setSlidesPhase('auth');
    setSlidesProgress(5);

    try {
      let token = getCachedToken();
      if (!token) {
        const signInResult = await signInWithGoogleDrive();
        if (signInResult) {
          token = signInResult.accessToken;
        }
      }

      if (!token) {
        throw new Error("Authentication with Google was cancelled or failed.");
      }

      setSlidesProgress(15);

      const res = await createGoogleSlidesPresentation(
        token,
        competency,
        medium,
        term,
        week,
        storyboardResult,
        scriptResult || "",
        (phase, progress) => {
          setSlidesPhase(phase as any);
          setSlidesProgress(progress);
        },
        slidesMaxCount > 0 ? slidesMaxCount : undefined,
        slidesCustomInstruction
      );

      setSlidesUrl(res.url);
      setSlidesProgress(100);
      window.open(res.url, '_blank');
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to export to Google Slides.");
      setSlidesPhase('idle');
    } finally {
      setExportingToSlides(false);
    }
  };

  const openSlidesPrompt = () => {
    if (!storyboardResult) return;
    try {
      const parsed = parseStoryboard(storyboardResult);
      setSlidesMaxCount(parsed.length);
    } catch (e) {
      setSlidesMaxCount(0);
    }
    setSlidesCustomInstruction('');
    setSlidesPromptOpen(true);
  };

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveType, setSaveType] = useState<'plan' | 'script' | 'storyboard'>('plan');
  const [saveSubject, setSaveSubject] = useState('');
  const [saveTerm, setSaveTerm] = useState('1');
  const [saveWeek, setSaveWeek] = useState('1');

  const openSaveModal = (type: 'plan' | 'script' | 'storyboard') => {
    setSaveType(type);
    setSaveSubject(competency.slice(0, 30));
    setSaveTerm(term);
    setSaveWeek(week);
    setSaveModalOpen(true);
  };

  const handleConfirmSave = () => {
    const content = saveType === 'plan' ? result : saveType === 'script' ? scriptResult : storyboardResult;
    if (!content || !onSaveLessonPlan) return;
    
    onSaveLessonPlan({
      id: `lesson-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      subject: saveSubject,
      term: saveTerm,
      week: saveWeek,
      daySession: selectedDays.join(', '),
      title: `${saveType.toUpperCase()} - ${saveSubject}`,
      content,
      type: saveType,
      createdAt: Date.now()
    });
    setSaveModalOpen(false);
    if (window.confirm(`${saveType.toUpperCase()} saved to Inventory successfully! Would you like to view it in your inventory now?`)) {
      onNavigateToInventory?.();
    }
  };

  const handleImportExtract = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setExtracting(true);
    setCompetency('Extracting document...');
    
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch('/api/ai/extract-text-from-file', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) throw new Error('Failed to extract');
      
      const data = await response.json();
      if (data.text) {
        setCompetency(data.text);
      }
    } catch (err: any) {
      console.error(err);
      setCompetency('Extraction failed. Please try typing manually.');
    } finally {
      setExtracting(false);
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };


  return (
    <div className="flex flex-col h-full bg-slate-950 p-6 overflow-hidden relative">
      {slidesPromptOpen && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 w-full max-w-lg"
          >
            <h3 className="text-lg font-black text-white mb-2 flex items-center gap-2 uppercase tracking-wider">
              <Sparkles size={20} className="text-amber-400" />
              Google Slides Export Options
            </h3>
            <p className="text-xs text-slate-400 mb-6 font-medium">Customize slide generation constraints and additional guidelines before pushing your presentation to Google Workspace.</p>
            
            <div className="space-y-5 mb-6">
              {/* Max Slide Count Input */}
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2">
                  Number of Slides to Export
                </label>
                <div className="flex gap-4 items-center">
                  <div className="flex-1">
                    <input
                      type="number"
                      min={1}
                      max={storyboardResult ? parseStoryboard(storyboardResult).length : 20}
                      value={slidesMaxCount}
                      onChange={(e) => setSlidesMaxCount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="w-full bg-slate-950 border border-slate-850 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                    />
                  </div>
                  <span className="text-xs text-slate-500 font-bold shrink-0">
                    (Total in Storyboard: {storyboardResult ? parseStoryboard(storyboardResult).length : 0})
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1.5 font-medium leading-relaxed">
                  Specify how many slides from the start of the storyboard to populate into Google Slides.
                </p>
              </div>

              {/* Additional Guidelines Textarea */}
              <div>
                <label className="block text-xs font-black text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  Additional Instructions / Presentation Style
                  <span className="text-[10px] text-slate-500 normal-case font-normal">(Optional)</span>
                </label>
                <textarea
                  value={slidesCustomInstruction}
                  onChange={(e) => setSlidesCustomInstruction(e.target.value)}
                  placeholder="e.g., Use highly visual descriptions, make sure to detail learning standards on a separate final slide, format with minimalist titles..."
                  rows={4}
                  className="w-full bg-slate-950 border border-slate-850 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50 placeholder-slate-650 resize-none font-mono"
                />
                <p className="text-[10px] text-slate-500 mt-1.5 font-medium leading-relaxed">
                  These instructions will be appended to your presentation's speaker notes and integrated into your output slides.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-850 pt-4">
              <button
                onClick={() => setSlidesPromptOpen(false)}
                className="px-4 py-2 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleExportToGoogleSlides}
                className="flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(245,158,11,0.2)] border border-amber-500/30"
              >
                <Sparkles size={14} className="text-amber-300 animate-pulse" />
                Generate Slides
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
            <p className="text-sm text-slate-400 mb-6">Confirm the organization details for this {saveType} before saving.</p>
            
            <div className="space-y-4 mb-6">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Subject / Title</label>
                <input
                  type="text"
                  value={saveSubject}
                  onChange={(e) => setSaveSubject(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                />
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
                onClick={handleConfirmSave}
                className="px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-black rounded-xl transition-all shadow-[0_0_10px_rgba(79,70,229,0.2)]"
              >
                Save {saveType}
              </button>
            </div>
          </motion.div>
        </div>
      )}
      
        <div className="flex gap-2">
        {result && (
          <button
            onClick={() => setShowDeliveryMode(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-sm"
          >
            <MonitorPlay size={14} className="text-emerald-400" />
            Start Delivery Mode
          </button>
        )}

{hasPreviousLesson && (
          <button
            onClick={handleRestoreLesson}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-850 hover:border-slate-700 text-indigo-400 hover:text-indigo-300 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(79,70,229,0.05)]"
          >
            <RotateCcw size={14} className="text-indigo-400" />
            Restore Previous Lesson
          </button>
        )}
        
        </div>
      

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1 overflow-hidden">
        {/* Input Panel */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <form onSubmit={handleGenerate} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-6">
            <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <ClipboardList size={14} className="text-indigo-400" /> Lesson Details
            </h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <input 
                  type="file" 
                  ref={bowInputRef} 
                  onChange={(e) => handleFileUpload(e, 'bow')} 
                  className="hidden" 
                  accept=".txt,.doc,.docx,.pdf"
                />
                <button
                  type="button"
                  onClick={() => bowInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all ${
                    refStatus.bow 
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'
                  }`}
                >
                  {uploading === 'bow' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : refStatus.bow ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <Paperclip size={16} />
                  )}
                  <span className="text-[10px] font-black uppercase tracking-widest">Attach BOW</span>
                </button>

                <input 
                  type="file" 
                  ref={templateInputRef} 
                  onChange={(e) => handleFileUpload(e, 'template')} 
                  className="hidden" 
                  accept=".txt,.doc,.docx,.pdf"
                />
                <button
                  type="button"
                  onClick={() => templateInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-2 p-3 rounded-xl border transition-all ${
                    refStatus.template 
                      ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400' 
                      : 'bg-slate-950 border-slate-800 text-slate-500 hover:border-slate-700'
                  }`}
                >
                  {uploading === 'template' ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : refStatus.template ? (
                    <CheckCircle2 size={16} />
                  ) : (
                    <Paperclip size={16} />
                  )}
                  <span className="text-[10px] font-black uppercase tracking-widest">Attach ILAW</span>
                </button>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Target Competency</label>
                <textarea
                  value={competency}
                  onChange={(e) => setCompetency(e.target.value)}
                  placeholder="Enter the competency (e.g., Identifying the main idea of a text)..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-300 placeholder:text-slate-700 outline-none focus:border-indigo-500/50 transition-all min-h-[120px] resize-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Term</label>
                  <select
                    value={term}
                    onChange={(e) => setTerm(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    {[1, 2, 3, 4].map(t => <option key={t} value={t}>Term {t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Week</label>
                  <select
                    value={week}
                    onChange={(e) => setWeek(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    {Array.from({ length: 10 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>Week {i + 1}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Lesson Model</label>
                  <select
                    value={lessonModel}
                    onChange={(e) => setLessonModel(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="ILAW">ILAW</option>
                    <option value="4A Model">4A Model</option>
                    <option value="7A Model">7A Model</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Objective Type</label>
                  <select
                    value={objectiveType}
                    onChange={(e) => setObjectiveType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="Standard">Standard</option>
                    <option value="KSA">KSA (Knowledge, Skills, Attitudes)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Date Range Type</label>
                  <select
                    value={dateRangeType}
                    onChange={(e) => setDateRangeType(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="Date Range">Custom Date Range</option>
                    <option value="Today Only">Today Only (Complete Lesson)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Medium</label>
                  <select
                    value={medium}
                    onChange={(e) => setMedium(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="Auto-detect">Auto-detect from Subject</option>
                    <option value="English">English</option>
                    <option value="Filipino">Filipino</option>
                  </select>
                </div>
              </div>

              {dateRangeType === 'Date Range' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Start Date</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all"/>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">End Date</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all"/>
                  </div>
                </div>
              )}
              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Selected Days (in week)</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map(d => (
                    <label key={d} className="flex items-center gap-1 text-xs text-slate-300">
                      <input type="checkbox" checked={selectedDays.includes(d)} onChange={e => {
                        if (e.target.checked) setSelectedDays([...selectedDays, d]);
                        else setSelectedDays(selectedDays.filter(day => day !== d));
                      }} />
                      Day {d}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="flex items-center gap-2 p-3 bg-slate-950 border border-slate-800 rounded-xl cursor-pointer hover:border-indigo-500/30 transition-all">
                  <input 
                    type="checkbox" 
                    checked={cotAlignment} 
                    onChange={e => setCotAlignment(e.target.checked)}
                    className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 bg-slate-900 border-slate-700"
                  />
                  <div>
                    <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">COT-Ready Lesson Plan</div>
                    <div className="text-[10px] text-slate-500">Align with latest Official DepEd COT guidelines and indicators</div>
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Duration</label>
                  <select
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="1 hour">1 hour</option>
                    <option value="45 minutes">45 minutes</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Evaluation</label>
                  <select
                    value={evaluation}
                    onChange={(e) => setEvaluation(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-300 outline-none focus:border-indigo-500/50 transition-all appearance-none"
                  >
                    <option value="Short Quiz">Short Quiz</option>
                    <option value="Long Quiz">Long Quiz</option>
                    <option value="Group Activity (MATATAG Strategy & Rubrics)">Group Activity (MATATAG Strategy & Rubrics)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-slate-500 uppercase mb-1 block tracking-wider">Additional Instructions</label>
                <textarea
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  placeholder="e.g., 'Focus on group activities', 'Include a 10-item quiz'..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-slate-300 placeholder:text-slate-700 outline-none focus:border-indigo-500/50 transition-all min-h-[80px] resize-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black py-3 rounded-xl transition-all shadow-[0_0_15px_rgba(79,70,229,0.3)] active:scale-95 flex items-center justify-center gap-2 uppercase tracking-wider text-xs"
            >
              {generating ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Generating Plan...
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  Generate ILAW Plan
                </>
              )}
            </button>
          </form>

          {result && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
              <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <Sparkles size={14} className="text-indigo-400" /> Aligned Extensions
              </h3>
              <div className="grid grid-cols-1 gap-3">
                <button
                  onClick={() => handleGenerateExtension('script')}
                  disabled={!!extensionGenerating}
                  className={`w-full py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                    scriptResult 
                      ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-400' 
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {extensionGenerating === 'script' ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                  {scriptResult ? 'Script Generated' : 'Generate Lesson Script'}
                </button>
                <button
                  onClick={() => handleGenerateExtension('storyboard')}
                  disabled={!!extensionGenerating}
                  className={`w-full py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${
                    storyboardResult 
                      ? 'bg-indigo-500/10 border border-indigo-500/30 text-indigo-400' 
                      : 'bg-slate-950 border border-slate-800 text-slate-400 hover:border-slate-700'
                  }`}
                >
                  {extensionGenerating === 'storyboard' ? <Loader2 size={14} className="animate-spin" /> : <FileType size={14} />}
                  {storyboardResult ? 'Presentation Ready' : 'Generate Storyboard & PPT'}
                </button>
              </div>
            </div>
          )}

          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-start gap-3"
            >
              <AlertCircle className="text-rose-500 shrink-0" size={18} />
              <p className="text-xs font-bold text-rose-500 uppercase tracking-tight">{error}</p>
            </motion.div>
          )}
        </div>

        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Output Panel 1: Lesson Plan */}
          <div className="flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[400px]">
            <div className="p-4 bg-slate-950/50 border-b border-slate-800 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <h3 className="text-xs font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                <FileText size={14} className="text-indigo-400" /> Lesson Plan
              </h3>

              {result && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => openSaveModal('plan')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all"
                  >
                    <Save size={14} />
                    Save
                  </button>
                  <button
                    onClick={() => downloadTxt('plan')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-700 transition-all"
                  >
                    <Download size={14} />
                    .txt
                  </button>
                  <button
                    onClick={() => downloadDocx('plan')}
                    className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-[0_0_10px_rgba(79,70,229,0.2)]"
                  >
                    <FileType size={14} />
                    Export MS Word / LibreOffice (.docx)
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-950">
              <AnimatePresence mode="wait">
                {generating ? (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-full flex flex-col items-center justify-center gap-4 opacity-50 min-h-[250px]"
                  >
                    <div className="relative">
                      <Loader2 className="animate-spin text-indigo-500" size={48} />
                      <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-indigo-400" size={24} />
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-black text-white uppercase tracking-widest mb-1">Gemini is Thinking</p>
                      <p className="text-xs text-slate-500 font-medium">Drafting your aligned lesson plan...</p>
                    </div>
                  </motion.div>
                ) : result ? (
                  <motion.div
                    key="plan"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="prose prose-invert prose-slate max-w-none prose-headings:text-indigo-400 prose-headings:font-black prose-p:text-slate-400 prose-strong:text-white"
                  >
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {result}
                    </ReactMarkdown>
                  </motion.div>
                ) : (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-30 min-h-[250px]"
                  >
                    <div className="p-6 bg-slate-900 rounded-full">
                      <BookOpen size={64} className="text-slate-700" />
                    </div>
                    <div>
                      <p className="text-lg font-black text-slate-500 uppercase tracking-widest">Ready to Create</p>
                      <p className="text-sm text-slate-600 max-w-xs mx-auto font-medium">
                        Enter a competency on the left to generate a professional ILAW lesson plan.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Output Panel 2: Lesson Script */}
          {(scriptResult || extensionGenerating === 'script') && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[300px]"
            >
              <div className="p-4 bg-slate-950/50 border-b border-slate-800 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <h3 className="text-xs font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                  <FileText size={14} className="text-emerald-400" /> Lesson Script
                </h3>

                {scriptResult && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openSaveModal('script')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all"
                    >
                      <Save size={14} />
                      Save
                    </button>
                    <button
                      onClick={() => downloadTxt('script')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-700 transition-all"
                    >
                      <Download size={14} />
                      .txt
                    </button>
                    <button
                      onClick={() => downloadDocx('script')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-[0_0_10px_rgba(16,185,129,0.2)]"
                    >
                      <FileType size={14} />
                      Export MS Word / LibreOffice (.docx)
                    </button>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-950">
                <AnimatePresence mode="wait">
                  {extensionGenerating === 'script' ? (
                    <motion.div
                      key="loading-script"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center gap-4 opacity-50 min-h-[200px]"
                    >
                      <div className="relative">
                        <Loader2 className="animate-spin text-emerald-500" size={48} />
                        <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-emerald-400" size={24} />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-black text-white uppercase tracking-widest mb-1">Gemini is Thinking</p>
                        <p className="text-xs text-slate-500 font-medium">Drafting your aligned lesson script...</p>
                      </div>
                    </motion.div>
                  ) : scriptResult ? (
                    <motion.div
                      key="script"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="prose prose-invert prose-slate max-w-none prose-headings:text-emerald-400 prose-headings:font-black prose-p:text-slate-400 prose-strong:text-white"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {scriptResult}
                      </ReactMarkdown>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </motion.div>
          )}

          {/* Output Panel 3: Storyboard */}
          {(storyboardResult || extensionGenerating === 'storyboard') && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden min-h-[300px]"
            >
              <div className="p-4 bg-slate-950/50 border-b border-slate-800 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
                <h3 className="text-xs font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2">
                  <FileType size={14} className="text-indigo-400" /> Storyboard
                </h3>

                {storyboardResult && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openSaveModal('storyboard')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all"
                    >
                      <Save size={14} />
                      Save
                    </button>
                    <button
                      onClick={() => downloadTxt('storyboard')}
                      className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-black uppercase tracking-widest rounded-lg border border-slate-700 transition-all"
                    >
                      <Download size={14} />
                      .txt
                    </button>
                  </div>
                )}
              </div>
              <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-950 space-y-6">
                {storyboardResult && !exportingToSlides && (
                  <div className="bg-slate-900/80 border border-slate-850 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-lg">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="flex h-2 w-2 rounded-full bg-indigo-400"></span>
                        <h4 className="text-xs font-black uppercase tracking-widest text-white">Presentations & Outputs</h4>
                      </div>
                      <p className="text-[11px] text-slate-400">Export this storyboard to Microsoft Office formats or push live to Google Slides.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        onClick={() => downloadDocx('storyboard')}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(79,70,229,0.2)]"
                      >
                        <FileText size={14} />
                        Word (.docx)
                      </button>
                      <button
                        onClick={downloadPptx}
                        className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(249,115,22,0.2)]"
                      >
                        <FileType size={14} />
                        PowerPoint (.pptx)
                      </button>
                      <button
                        onClick={openSlidesPrompt}
                        className="flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest rounded-xl transition-all shadow-[0_0_15px_rgba(245,158,11,0.2)] border border-amber-500/30"
                      >
                        <Sparkles size={14} className="text-amber-300" />
                        Export to Google Slides
                      </button>
                    </div>
                  </div>
                )}

                {exportingToSlides && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-slate-900 border border-slate-800 p-8 rounded-2xl flex flex-col items-center justify-center gap-6 min-h-[350px] shadow-2xl relative overflow-hidden"
                  >
                    <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 to-transparent pointer-events-none" />

                    <div className="relative">
                      <Loader2 className="animate-spin text-amber-500" size={64} />
                      <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-amber-300 animate-pulse" size={32} />
                    </div>

                    <div className="text-center space-y-4 w-full max-w-md z-10">
                      <h3 className="text-lg font-black text-white uppercase tracking-widest">Workspace Slide Pipeline</h3>
                      <p className="text-xs text-slate-400 font-medium h-5">
                        {slidesPhase === 'auth' ? 'Verifying Google Account Access...' :
                         slidesPhase === 'parse' ? 'Parsing Storyboard Frames & Elements...' :
                         slidesPhase === 'create' ? 'Drafting New Google Presentation...' :
                         slidesPhase === 'populate' ? 'Adding Layouts & Generating Bullet Points...' :
                         slidesPhase === 'speaker_notes' ? 'Syncing Dialogue & Lesson Script Notes...' :
                         slidesPhase === 'finalizing' ? 'Completing Presentation Setup...' :
                         'Processing presentation...'}
                      </p>

                      <div className="flex items-center gap-0 w-full group mx-auto my-4">
                        <div className={`w-3.5 h-3.5 rounded-full border-2 transition-colors duration-500 flex-shrink-0 -mr-1 z-10 ${
                          slidesProgress === 100 ? 'bg-amber-500 border-amber-400' :
                          slidesProgress > 0 ? 'bg-amber-500 border-amber-400' :
                          'bg-slate-950 border-slate-800'
                        }`} />
                        <div className="h-2.5 flex-1 bg-slate-950 rounded-r-full border border-slate-800 overflow-hidden relative">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${slidesProgress}%` }}
                            className="h-full rounded-r-full bg-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.5)]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full mt-6 text-left">
                        {[
                          { id: 'auth', label: '1. Connect API' },
                          { id: 'parse', label: '2. Parse Scenes' },
                          { id: 'create', label: '3. Create Slide' },
                          { id: 'populate', label: '4. Write Content' },
                          { id: 'speaker_notes', label: '5. Sync Notes' },
                          { id: 'finalizing', label: '6. Finalize' }
                        ].map((p, idx) => {
                          const phaseOrder = ['auth', 'parse', 'create', 'populate', 'speaker_notes', 'finalizing'];
                          const currentIdx = phaseOrder.indexOf(slidesPhase);
                          const stepIdx = phaseOrder.indexOf(p.id);
                          
                          const isCompleted = stepIdx < currentIdx || slidesProgress === 100;
                          const isCurrent = slidesPhase === p.id;
                          
                          return (
                            <div
                              key={p.id}
                              className={`flex items-center gap-2 text-[9px] font-black uppercase tracking-widest p-2.5 rounded-xl border transition-all ${
                                isCompleted ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
                                isCurrent ? 'bg-amber-500/5 border-amber-500/30 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.05)]' :
                                'bg-slate-950/40 border-slate-850 text-slate-600'
                              }`}
                            >
                              {isCompleted ? (
                                <CheckCircle2 size={11} className="text-amber-500 shrink-0" />
                              ) : isCurrent ? (
                                <Loader2 size={11} className="animate-spin text-amber-400 shrink-0" />
                              ) : (
                                <div className="w-2.5 h-2.5 rounded-full border border-slate-800 shrink-0" />
                              )}
                              <span className="truncate">{p.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {slidesUrl && (
                  <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="text-amber-500 shrink-0" size={18} />
                      <div>
                        <p className="text-xs font-bold text-white uppercase tracking-wider">Google Slides Created Successfully!</p>
                        <p className="text-[11px] text-slate-400">The presentation includes parsed slides from your storyboard and speaker notes synced with your lesson script.</p>
                      </div>
                    </div>
                    <a
                      href={slidesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-[0_0_10px_rgba(245,158,11,0.2)] shrink-0"
                    >
                      Open Slides
                    </a>
                  </motion.div>
                )}
                <AnimatePresence mode="wait">
                  {extensionGenerating === 'storyboard' ? (
                    <motion.div
                      key="loading-storyboard"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="h-full flex flex-col items-center justify-center gap-4 opacity-50 min-h-[200px]"
                    >
                      <div className="relative">
                        <Loader2 className="animate-spin text-indigo-500" size={48} />
                        <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-indigo-400" size={24} />
                      </div>
                      <div className="text-center">
                        <p className="text-sm font-black text-white uppercase tracking-widest mb-1">Gemini is Thinking</p>
                        <p className="text-xs text-slate-500 font-medium">Drafting your aligned storyboard...</p>
                      </div>
                    </motion.div>
                  ) : storyboardResult ? (
                    <motion.div
                      key="storyboard"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="prose prose-invert prose-slate max-w-none prose-headings:text-indigo-400 prose-headings:font-black prose-p:text-slate-400 prose-strong:text-white"
                    >
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {storyboardResult}
                      </ReactMarkdown>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {showDeliveryMode && result && (
        <LessonDeliveryMode
          lessonPlan={result}
          slidesUrl={slidesUrl}
          onExit={() => setShowDeliveryMode(false)}
        />
      )}
    </div>
  );
}
