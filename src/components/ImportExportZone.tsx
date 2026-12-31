import { useState } from 'react';
import { Upload, HelpCircle, FileDown, Sparkles, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Question, Student } from '../types';
import { parseAnswerKeys, parseCSVResponseData } from '../utils/psychometrics';

interface ImportExportZoneProps {
  onDataParsed: (questions: Question[], students: Student[]) => void;
  currentStudentsCount: number;
  currentQuestionsCount: number;
}

export default function ImportExportZone({ onDataParsed, currentStudentsCount, currentQuestionsCount }: ImportExportZoneProps) {
  const [activeTab, setActiveTab] = useState<'preset' | 'paste'>('preset');
  const [keyInput, setKeyInput] = useState<string>("Q1:A\nQ2:C\nQ3:B\nQ4:A\nQ5:D\nQ6:C\nQ7:B\nQ8:C\nQ9:A\nQ10:D");
  const [matrixInput, setMatrixInput] = useState<string>(
    "Student Name\tQ1\tQ2\tQ3\tQ4\tQ5\tQ6\tQ7\tQ8\tQ9\tQ10\n" +
    "Alex Johnson\tA\tC\tA\tA\tD\tC\tB\tC\tA\tD\n" +
    "Brandon Lee\tA\tC\tA\tA\tD\tC\tB\tC\tD\tD\n" +
    "Chloe Smith\tA\tC\tB\tA\tD\tC\tB\tC\tA\tD\n" +
    "Diana Prince\tA\tC\tA\tA\tD\tC\tB\tC\tB\tD\n" +
    "Ethan Hunt\tA\tC\tB\tA\tA\tC\tB\tC\tB\tD\n" +
    "Fiona Gallagher\tB\tC\tB\tA\tD\tA\tB\tC\tC\tD\n" +
    "George Costanza\tA\tA\tB\tA\tB\tC\tB\tA\tB\tD\n" +
    "Hannah Baker\tA\tC\tB\tB\tD\tC\tB\tC\tC\tB\n" +
    "Ian Malcolm\tC\tC\tB\tA\tD\tC\tB\tB\tB\tD\n" +
    "Jack Sparrow\tB\tA\tB\tC\tA\tD\tB\tB\tD\tA\n" +
    "Karen Smith\tA\tB\tB\tA\tC\tC\tB\tD\tB\tC\n" +
    "Luke Skywalker\tC\tD\tB\tA\tB\tB\tB\tC\tD\tD\n" +
    "Mia Wallace\tB\tC\tB\tD\tA\tC\tB\tB\tB\tB\n" +
    "Neville Longbottom\tD\tD\tB\tC\tB\tC\tB\tD\tC\tB\n" +
    "Oscar Wilde\tB\tA\tA\tD\tC\tA\tB\tC\tB\tC"
  );
  
  const [errorLog, setErrorLog] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Load Sim Biology Quiz Dataset
  const handleLoadSample = () => {
    // Sample data is no longer available
    setSuccessMsg("Simulated dataset no longer available.");
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Build spreadsheet template for download
  const handleDownloadTemplate = () => {
    const csvContent = 
      "Student Name,Q1,Q2,Q3,Q4,Q5,Q6,Q7,Q8,Q9,Q10\n" +
      "Template Student 1,A,C,B,A,D,C,B,C,A,D\n" +
      "Template Student 2,B,C,A,A,D,C,B,C,B,D\n" +
      "Template Student 3,A,A,B,B,D,A,B,B,D,C\n";
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "item_analysis_student_responses_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleParseCustomData = () => {
    setErrorLog(null);
    setSuccessMsg(null);

    try {
      // 1. Parse Keys
      const parsedKeys = parseAnswerKeys(keyInput);
      const parsedKeysCount = Object.keys(parsedKeys).length;
      
      if (parsedKeysCount === 0) {
        throw new Error("Answer Keys format: no keys detected! Provide at least one valid key pattern, e.g., 'Q1:A'.");
      }

      // 2. Parse CSV/Table responses
      const { headers, students } = parseCSVResponseData(matrixInput);
      
      if (headers.length === 0 || students.length === 0) {
        throw new Error("Student Responses: Header line or student details missing. Double check rows and headers.");
      }

      // Verify questions listed in spreadsheet are present in the provided answer key
      const unmappedQuestions: string[] = [];
      headers.forEach(h => {
        if (!parsedKeys[h]) {
          unmappedQuestions.push(h);
        }
      });

      if (unmappedQuestions.length > 0) {
        setErrorLog(`Warning: Questions [${unmappedQuestions.join(', ')}] were found in student spreadsheet headers, but no correct Answer Key is set for them. They will be graded with a default key of 'A'.`);
      }

      // Build Question objects list based on response headers and parsed answers
      const questions: Question[] = headers.map(qId => {
        const correctAns = parsedKeys[qId] || "A"; // default to A if missing key coordinates
        
        // Accumulate options (A,B,C,D) or compile based on students answers
        // We'll standard-populate default multiple choices [A, B, C, D]
        return {
          id: qId,
          text: `Question ${qId} Content Analysis`,
          correctResponse: correctAns,
          options: ["A", "B", "C", "D"] // typical options, psychometrics adjusts if others appear
        };
      });

      onDataParsed(questions, students);
      setSuccessMsg(`Analytic database built! Computed metrics for ${students.length} students across ${questions.length} test items successfully.`);
      setTimeout(() => setSuccessMsg(null), 4000);
    } catch (err: any) {
      setErrorLog(err.message || "An unexpected formatting error occurred during data parsing. Please review pasteboards.");
    }
  };

  return (
    <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl mb-8 overflow-hidden">
      {/* Title block */}
      <div className="bg-header-theme px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5 border-b border-white/5">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2.5 tracking-tight">
            <Upload size={20} className="text-indigo-400" />
            Evaluation Database Configurator
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Load diagnostic presets or import spreadsheets copied from Excel/Google Sheets
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleDownloadTemplate}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-white/5 text-xs font-bold text-slate-300 bg-white/5 hover:bg-white/10 transition-all shadow-sm"
          >
            <FileDown size={14} />
            Download CSV Template
          </button>
          <button
            onClick={handleLoadSample}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-active-theme text-xs font-black text-white hover:brightness-110 transition-all shadow-lg shadow-indigo-600/20 ring-1 ring-white/10"
          >
            <Sparkles size={14} />
            Simulate Biology Quiz (10 Qs)
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-white/5 px-6 bg-surface-theme flex gap-8">
        <button
          onClick={() => setActiveTab('preset')}
          className={`py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === 'preset' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          Active Dataset Metadata
        </button>
        <button
          onClick={() => setActiveTab('paste')}
          className={`py-4 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${activeTab === 'paste' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-slate-500 hover:text-slate-300'}`}
        >
          Custom Gradebook Importer
        </button>
      </div>

      <div className="p-8">
        {/* SUCCESS & ERROR BAR */}
        {successMsg && (
          <div className="mb-6 p-4 badge-success-theme rounded-xl text-xs font-bold flex items-center gap-3 shadow-lg">
            <CheckCircle2 size={18} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorLog && (
          <div className="mb-6 p-4 badge-warning-theme rounded-xl text-xs font-bold flex items-start gap-3 shadow-lg">
            <AlertTriangle size={18} className="shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <span className="uppercase tracking-widest font-black text-[10px]">Parsing Alert:</span>
              <p className="font-mono text-[11px] leading-relaxed opacity-90">{errorLog}</p>
            </div>
          </div>
        )}

        {activeTab === 'preset' && (
          <div className="space-y-6">
            <div className="bg-header-theme p-5 rounded-2xl border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-5 shadow-inner">
              <div>
                <span className="text-[10px] text-indigo-400 font-black uppercase tracking-widest block">Active Working Set</span>
                <span className="text-sm font-black text-white block mt-1.5">
                  100% Client-Side Private Sandboxed Session
                </span>
                <p className="text-xs text-slate-400 block mt-2 font-medium">
                  Currently analyzing <b className="text-white">{currentStudentsCount} students</b> answering <b className="text-white">{currentQuestionsCount} graded questions</b>.
                </p>
              </div>
              <button
                onClick={handleLoadSample}
                className="flex items-center justify-center gap-2 px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold shadow-md transition-all border border-white/5"
              >
                <RefreshCw size={14} />
                Reset back to Biology Quiz
              </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-slate-400">
              <div className="p-5 rounded-2xl border border-white/5 bg-white/2 shadow-sm">
                <h4 className="font-black text-white mb-3 flex items-center gap-2 uppercase tracking-wider text-[10px]">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full inline-block shadow-[0_0_8px_rgba(16,185,129,0.5)]"></span>
                  Why Offline local analysis?
                </h4>
                <p className="leading-relaxed font-medium">
                  Student grades, exams, and names represent highly protected personal academic performance metrics. This application computes all psychometric matrices, standard deviations, and reliability ratios locally in your browser. Student records are never transmitted to external cloud systems.
                </p>
              </div>

              <div className="p-5 rounded-2xl border border-white/5 bg-white/2 shadow-sm">
                <h4 className="font-black text-white mb-3 flex items-center gap-2 uppercase tracking-wider text-[10px]">
                  <span className="w-2 h-2 bg-indigo-500 rounded-full inline-block shadow-[0_0_8px_rgba(99,102,241,0.5)]"></span>
                  Ebel's Standard Scale (Discrimination Index D)
                </h4>
                <ul className="space-y-1.5 font-medium list-none">
                  <li className="flex items-center gap-2"><div className="w-1 h-1 bg-white/20 rounded-full"></div><b>D &ge; 0.40:</b> Excellent items</li>
                  <li className="flex items-center gap-2"><div className="w-1 h-1 bg-white/20 rounded-full"></div><b>D = 0.30 to 0.39:</b> Good differentiator</li>
                  <li className="flex items-center gap-2"><div className="w-1 h-1 bg-white/20 rounded-full"></div><b>D = 0.20 to 0.29:</b> Marginal items</li>
                  <li className="flex items-center gap-2"><div className="w-1 h-1 bg-white/20 rounded-full"></div><b>D &lt; 0.20:</b> Poor items</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'paste' && (
          <div className="space-y-6">
            <p className="text-xs text-slate-500 leading-relaxed font-medium border-l-2 border-indigo-500/30 pl-4 py-1">
              <span className="text-indigo-400 font-black">Step 1:</span> Check your <b>Answer Keys</b> formatting using line-breaks or commas.
              <br/>
              <span className="text-indigo-400 font-black">Step 2:</span> Copy your grade matrix directly out of Excel/Sheets and paste below.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Answer Key Config Area */}
              <div className="md:col-span-1 space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  1. Answer Keys
                  <div className="group relative">
                    <HelpCircle size={14} className="text-slate-600 hover:text-slate-400 cursor-help transition-colors" />
                    <div className="pointer-events-none group-hover:pointer-events-auto absolute left-0 bottom-full mb-2 w-56 bg-slate-900 border border-white/10 text-white text-[10px] p-3 rounded-xl shadow-2xl opacity-0 group-hover:opacity-100 transition-all duration-300 z-50 backdrop-blur-sm">
                      <span className="font-black text-indigo-400 block mb-1">Syntax:</span>
                      [Question ID]:[Key option]<br/>
                      <span className="opacity-60 block mt-1 italic">Example: Q1:A, Q2:C</span>
                    </div>
                  </div>
                </label>
                <textarea
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="Q1:A&#10;Q2:B&#10;Q3:C"
                  rows={8}
                  className="w-full text-xs font-mono p-4 bg-slate-900/50 border border-white/5 rounded-2xl focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 h-[220px] resize-none text-white placeholder-slate-700 transition-all custom-theme-scrollbar"
                />
              </div>

              {/* Matrix Responses Clipboard Area */}
              <div className="md:col-span-2 space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                  2. Student Responses (Matrix spreadsheet format)
                </label>
                <textarea
                  value={matrixInput}
                  onChange={(e) => setMatrixInput(e.target.value)}
                  placeholder="Student Name&#9;Q1&#9;Q2&#9;Q3&#10;Alex Johnson&#9;A&#9;C&#9;B&#10;Brandon Lee&#9;B&#9;C&#9;A"
                  rows={8}
                  className="w-full text-xs font-mono p-4 bg-slate-900/50 border border-white/5 rounded-2xl focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 h-[220px] overflow-x-auto whitespace-pre resize-none text-white placeholder-slate-700 transition-all custom-theme-scrollbar"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={handleParseCustomData}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-600/20 hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center gap-2 cursor-pointer"
              >
                <Upload size={16} />
                Build Analytics Report
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
