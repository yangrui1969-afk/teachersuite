import React, { useState, useMemo } from 'react';
import { Test, Question } from '../types';
import { AIExamConfig } from './AITestGenerator/types';
import { 
  FileSpreadsheet, 
  Printer, 
  HelpCircle, 
  Sparkles, 
  CheckCircle, 
  Bookmark, 
  ArrowRight, 
  Info,
  RefreshCw,
  Edit3,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  FileText,
  FileCode
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  Table as DocxTable, 
  TableRow as DocxTableRow, 
  TableCell as DocxTableCell, 
  WidthType, 
  BorderStyle, 
  AlignmentType,
  HeadingLevel
} from 'docx';
import { saveAs } from 'file-saver';

interface TOSBuilderProps {
  tests: Test[];
  selectedTest: Test | null;
  onSelectTest: (test: Test) => void;
  onUpdateTests: (newTests: Test[]) => void;
  onSwitchToAIGen?: (config: Partial<AIExamConfig>) => void;
}

const BLOOM_CATEGORIES = [
  'Remembering',
  'Understanding',
  'Applying',
  'Analyzing',
  'Evaluating',
  'Creating'
] as const;

type BloomType = typeof BLOOM_CATEGORIES[number];

export default function TOSBuilder({
  tests,
  selectedTest,
  onSelectTest,
  onUpdateTests,
  onSwitchToAIGen
}: TOSBuilderProps) {
  const [printMode, setPrintMode] = useState(false);
  const [editingQId, setEditingQId] = useState<string | null>(null);

  // Sorting state variables
  const [sortField, setSortField] = useState<'id' | 'default'>('default');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Extracts numeral sequence from Q1, Q11, etc for natural numerical sorting instead of lex
  const extractIdNumber = (str: string): number => {
    const match = str.match(/\d+/);
    return match ? parseInt(match[0], 10) : Number.MAX_SAFE_INTEGER;
  };

  // Computes sorted questions dynamically
  const sortedQuestions = useMemo(() => {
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
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [selectedTest, sortField, sortDirection]);

  // Programmatic fallback to ensure every question has a Bloom's Taxonomy category assigned
  const questionsWithBloom = useMemo(() => {
    if (!selectedTest) return [];
    
    return sortedQuestions.map((q, idx) => {
      if (q.bloomCategory) return q;
      
      // Seed nice balanced categories if not explicitly set
      let defaultLevel: BloomType = 'Remembering';
      const mod = idx % 6;
      if (mod === 0) defaultLevel = 'Remembering';
      else if (mod === 1) defaultLevel = 'Understanding';
      else if (mod === 2) defaultLevel = 'Applying';
      else if (mod === 3) defaultLevel = 'Analyzing';
      else if (mod === 4) defaultLevel = 'Evaluating';
      else defaultLevel = 'Creating';

      return {
        ...q,
        bloomCategory: defaultLevel
      };
    });
  }, [sortedQuestions]);

  // Aggregate questions by topic to compute the table rows
  const tosData = useMemo(() => {
    if (questionsWithBloom.length === 0) return [];

    // Group items by topic
    const topicGroups: Record<string, {
      topic: string;
      items: { itemNo: number; bloom: BloomType; qId: string }[];
    }> = {};

    questionsWithBloom.forEach((q, idx) => {
      // Clean fallback topic if none is defined
      const topicName = q.topic || 'General Competency / Foundation';
      if (!topicGroups[topicName]) {
        topicGroups[topicName] = { topic: topicName, items: [] };
      }
      topicGroups[topicName].items.push({
        itemNo: idx + 1,
        bloom: q.bloomCategory || 'Remembering',
        qId: q.id
      });
    });

    const totalCount = questionsWithBloom.length;

    // Convert to list with stats
    return Object.values(topicGroups).map(group => {
      const groupCount = group.items.length;
      const pctValue = totalCount > 0 ? (groupCount / totalCount) * 100 : 0;

      // Count per Bloom's category and map their placement
      const bloomDetails = BLOOM_CATEGORIES.reduce((acc, cat) => {
        const filtered = group.items.filter(item => item.bloom === cat);
        acc[cat] = {
          count: filtered.length,
          placement: filtered.map(item => item.itemNo).join(', ')
        };
        return acc;
      }, {} as Record<BloomType, { count: number; placement: string }>);

      return {
        topic: group.topic,
        itemCount: groupCount,
        percentage: pctValue,
        bloom: bloomDetails
      };
    });
  }, [questionsWithBloom]);

  // Calculations for total numbers
  const totalItems = questionsWithBloom.length;
  const bloomTotals = useMemo(() => {
    const counts = BLOOM_CATEGORIES.reduce((acc, cat) => {
      acc[cat] = questionsWithBloom.filter(q => q.bloomCategory === cat).length;
      return acc;
    }, {} as Record<BloomType, number>);
    return counts;
  }, [questionsWithBloom]);

  // Helper cognitive levels percentages
  const cognitveGroupPercentages = useMemo(() => {
    if (totalItems === 0) return { lots: 0, mots: 0, hots: 0 };
    const rememberingCount = bloomTotals['Remembering'];
    const understandingCount = bloomTotals['Understanding'];
    const applyingCount = bloomTotals['Applying'];
    const analyzingCount = bloomTotals['Analyzing'];
    const evaluatingCount = bloomTotals['Evaluating'];
    const creatingCount = bloomTotals['Creating'];

    const lots = ((rememberingCount + understandingCount) / totalItems) * 100; // Lower Order Thinking Skills
    const mots = (applyingCount / totalItems) * 100; // Middle Order Thinking Skills
    const hots = ((analyzingCount + evaluatingCount + creatingCount) / totalItems) * 100; // Higher Order Thinking Skills

    return { lots, mots, hots };
  }, [bloomTotals, totalItems]);

  // Update a single question's category
  const handleUpdateBloom = (qId: string, newBloom: BloomType) => {
    if (!selectedTest) return;

    const updatedQuestions = selectedTest.questions.map(q => {
      if (q.id === qId) {
        return { ...q, bloomCategory: newBloom };
      }
      return q;
    });

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  // Update a single question's topic
  const handleUpdateTopic = (qId: string, newTopic: string) => {
    if (!selectedTest) return;

    const updatedQuestions = selectedTest.questions.map(q => {
      if (q.id === qId) {
        return { ...q, topic: newTopic.trim() };
      }
      return q;
    });

    const updatedTest = { ...selectedTest, questions: updatedQuestions };

    const updatedTests = tests.map(t => 
      t.id === selectedTest.id ? updatedTest : t
    );

    onUpdateTests(updatedTests);
    onSelectTest(updatedTest);
  };

  // Export TOS Table data as CSV
  const handleExportCSV = () => {
    if (tosData.length === 0) return;

    let csvContent = 'Topic/Competency,Remembering (Count),Remembering (Placement),Understanding (Count),Understanding (Placement),Applying (Count),Applying (Placement),Analyzing (Count),Analyzing (Placement),Evaluating (Count),Evaluating (Placement),Creating (Count),Creating (Placement),Total Items,Percentage (%)\n';

    tosData.forEach((row) => {
      csvContent += `"${row.topic.replace(/"/g, '""')}",` +
        `${row.bloom['Remembering'].count},"${row.bloom['Remembering'].placement}",` +
        `${row.bloom['Understanding'].count},"${row.bloom['Understanding'].placement}",` +
        `${row.bloom['Applying'].count},"${row.bloom['Applying'].placement}",` +
        `${row.bloom['Analyzing'].count},"${row.bloom['Analyzing'].placement}",` +
        `${row.bloom['Evaluating'].count},"${row.bloom['Evaluating'].placement}",` +
        `${row.bloom['Creating'].count},"${row.bloom['Creating'].placement}",` +
        `${row.itemCount},${row.percentage.toFixed(1)}%\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `TOS_Table_of_Specifications_${selectedTest?.title.replace(/\s+/g, "_")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export TOS as PDF
  const handleExportPDF = () => {
    if (!selectedTest || tosData.length === 0) return;

    const doc = new jsPDF('l', 'mm', 'a4');
    
    // Header
    doc.setFontSize(16);
    doc.text('TABLE OF SPECIFICATIONS', 148.5, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Subject: ${selectedTest.subject} | Term: ${selectedTest.title}`, 148.5, 28, { align: 'center' });
    doc.text(`School Year: 2025 - 2026`, 148.5, 34, { align: 'center' });

    // Table Data
    const tableHeaders = [
      'Topics / Competencies',
      'Rem (R)', 'Und (U)', 'App (Ap)', 'Ana (An)', 'Eva (E)', 'Cre (C)',
      'Total', 'Weight'
    ];

    const tableRows = tosData.map(row => [
      row.topic,
      `${row.bloom['Remembering'].count}\n(${row.bloom['Remembering'].placement || '-'})`,
      `${row.bloom['Understanding'].count}\n(${row.bloom['Understanding'].placement || '-'})`,
      `${row.bloom['Applying'].count}\n(${row.bloom['Applying'].placement || '-'})`,
      `${row.bloom['Analyzing'].count}\n(${row.bloom['Analyzing'].placement || '-'})`,
      `${row.bloom['Evaluating'].count}\n(${row.bloom['Evaluating'].placement || '-'})`,
      `${row.bloom['Creating'].count}\n(${row.bloom['Creating'].placement || '-'})`,
      row.itemCount,
      `${row.percentage.toFixed(1)}%`
    ]);

    // Summary Row
    tableRows.push([
      'TOTAL',
      bloomTotals['Remembering'],
      bloomTotals['Understanding'],
      bloomTotals['Applying'],
      bloomTotals['Analyzing'],
      bloomTotals['Evaluating'],
      bloomTotals['Creating'],
      totalItems,
      '100%'
    ]);

    autoTable(doc, {
      startY: 40,
      head: [tableHeaders],
      body: tableRows,
      theme: 'grid',
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8, halign: 'center' },
      columnStyles: {
        0: { cellWidth: 80 },
        7: { halign: 'center', fontStyle: 'bold' },
        8: { halign: 'right', fontStyle: 'bold' }
      },
      styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
      didParseCell: (data) => {
        if (data.row.index === tableRows.length - 1) {
          data.cell.styles.fillColor = [241, 245, 249];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    doc.save(`TOS_${selectedTest.title.replace(/\s+/g, "_")}.pdf`);
  };

  // Export TOS as Word
  const handleExportWord = async () => {
    if (!selectedTest || tosData.length === 0) return;

    const tableRows = [
      new DocxTableRow({
        children: [
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Topics / Competencies', bold: true })] })], rowSpan: 2, verticalAlign: AlignmentType.CENTER }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Cognitive Dimensions', bold: true })], alignment: AlignmentType.CENTER })], columnSpan: 6 }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Total', bold: true })] })], rowSpan: 2, verticalAlign: AlignmentType.CENTER }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Weight', bold: true })] })], rowSpan: 2, verticalAlign: AlignmentType.CENTER }),
        ],
      }),
      new DocxTableRow({
        children: [
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'R', bold: true })] })] }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'U', bold: true })] })] }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Ap', bold: true })] })] }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'An', bold: true })] })] }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'E', bold: true })] })] }),
          new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'C', bold: true })] })] }),
        ],
      }),
    ];

    tosData.forEach(row => {
      tableRows.push(new DocxTableRow({
        children: [
          new DocxTableCell({ children: [new Paragraph({ text: row.topic })] }),
          ...BLOOM_CATEGORIES.map(cat => new DocxTableCell({ 
            children: [
              new Paragraph({ text: `${row.bloom[cat].count}` }),
              new Paragraph({ children: [new TextRun({ text: row.bloom[cat].placement ? `(${row.bloom[cat].placement})` : '-', size: 16 })] })
            ] 
          })),
          new DocxTableCell({ children: [new Paragraph({ text: `${row.itemCount}` })] }),
          new DocxTableCell({ children: [new Paragraph({ text: `${row.percentage.toFixed(1)}%` })] }),
        ]
      }));
    });

    // Summary row
    tableRows.push(new DocxTableRow({
      children: [
        new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'TOTAL', bold: true })] })], shading: { fill: "F1F5F9" } }),
        ...BLOOM_CATEGORIES.map(cat => new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${bloomTotals[cat]}`, bold: true })] })], shading: { fill: "F1F5F9" } })),
        new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: `${totalItems}`, bold: true })] })], shading: { fill: "F1F5F9" } }),
        new DocxTableCell({ children: [new Paragraph({ children: [new TextRun({ text: '100%', bold: true })] })], shading: { fill: "F1F5F9" } }),
      ]
    }));

    const doc = new Document({
      sections: [{
        properties: { page: { size: { width: 16838, height: 11906 } } }, // Landscape A4
        children: [
          new Paragraph({ text: 'TABLE OF SPECIFICATIONS', heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER }),
          new Paragraph({ text: `Subject: ${selectedTest.subject} | Term: ${selectedTest.title}`, alignment: AlignmentType.CENTER }),
          new Paragraph({ text: '' }),
          new DocxTable({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      }],
    });

    const blob = await Packer.toBlob(doc);
    saveAs(blob, `TOS_${selectedTest.title.replace(/\s+/g, "_")}.docx`);
  };

  const handleAIGenerateFromTOS = () => {
    if (!onSwitchToAIGen) return;
    
    // Extract unique topics from tosData
    const topics = tosData.map(d => d.topic).join(', ');
    const itemCount = questionsWithBloom.length.toString();
    
    onSwitchToAIGen({
      subject: selectedTest?.subject || '',
      topics: topics,
      itemCount: itemCount,
      startNumber: '1',
      additionalInstructions: `Generate an exam that strictly follows the TOS matrix for these topics: ${topics}. Total items: ${itemCount}.`
    });
  };

  if (!selectedTest) {
    return (
      <div className="space-y-6">
        <div className="bg-surface-theme rounded-2xl shadow-2xl border border-white/5 p-12 text-center">
          <HelpCircle size={48} className="mx-auto text-slate-700 mb-4" />
          <p className="text-slate-500 font-bold">Please select a valid test to generate a Table of Specifications.</p>
        </div>

        {onSwitchToAIGen && (
          <div className="bg-emerald-500/10 rounded-2xl border border-emerald-500/20 p-8 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 rounded-full -translate-x-8 -translate-y-8 blur-2xl group-hover:scale-110 transition-transform duration-500" />
            <div className="flex flex-col md:flex-row items-center gap-6 relative z-10">
              <div className="bg-emerald-500/20 p-4 rounded-2xl text-emerald-400 border border-emerald-500/30">
                <Sparkles size={32} />
              </div>
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-lg font-black text-white uppercase tracking-tight">AI TOS & Exam Architect</h3>
                <p className="text-sm text-slate-400 mt-2 font-medium max-w-xl">Accelerate your workflow with our generative engine. Create both structured TOS matrices and aligned exam items from scratch in seconds.</p>
              </div>
              <button 
                onClick={() => onSwitchToAIGen({})}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 py-3 rounded-xl text-sm font-black transition-all shadow-lg shadow-emerald-600/20 flex items-center gap-2 group-hover:scale-105 active:scale-95"
              >
                Go to AI Builder <ArrowRight size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-6 text-white ${printMode ? 'print:space-y-4 font-sans bg-white text-black p-4' : ''}`}>
      
      {/* Top action block */}
      <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 print:hidden">
        <div>
          <h2 className="text-lg font-black text-white tracking-tight flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/20">
              <FileSpreadsheet size={20} />
            </div>
            Table of Specifications (TOS) Builder
          </h2>
          <p className="text-xs text-slate-500 mt-2 font-medium">
            Generate DepEd-aligned specification grids mapping cognitive taxonomy levels and correct patterns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-stretch md:self-auto">
          {onSwitchToAIGen && (
            <button
              onClick={handleAIGenerateFromTOS}
              className="px-4 py-2 rounded-xl text-xs font-black bg-indigo-600 text-white border border-indigo-500/50 hover:bg-indigo-500 flex items-center gap-2 cursor-pointer shadow-lg shadow-indigo-600/20 transition-all active:scale-95"
            >
              <Sparkles size={14} />
              <span>Generate with AI</span>
            </button>
          )}

          <button
            onClick={() => setPrintMode(!printMode)}
            className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 cursor-pointer transition-all border border-white/5 ${
              printMode 
                ? 'bg-slate-700 text-white' 
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <Printer size={14} />
            <span>{printMode ? "Standard View" : "Report Format"}</span>
          </button>

          <div className="flex items-center gap-1.5 p-1 bg-black/20 rounded-xl border border-white/5 ml-1">
            <button
              onClick={handleExportWord}
              className="p-2 rounded-lg text-xs font-bold text-blue-400 hover:bg-blue-500/10 transition-all"
              title="Export as Word"
            >
              <FileText size={16} />
            </button>

            <button
              onClick={handleExportPDF}
              className="p-2 rounded-lg text-xs font-bold text-rose-400 hover:bg-rose-500/10 transition-all"
              title="Export as PDF"
            >
              <FileCode size={16} />
            </button>

            <button
              onClick={handleExportCSV}
              className="p-2 rounded-lg text-xs font-bold text-emerald-400 hover:bg-emerald-500/10 transition-all"
              title="Export as CSV"
            >
              <FileSpreadsheet size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Header Info Sheet */}
      <div className="bg-surface-theme rounded-2xl border border-white/5 p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-emerald-500 to-purple-500 opacity-50" />
        
        <div className="pb-6 text-center space-y-2 border-b border-white/5">
          <span className="text-[10px] font-black uppercase text-indigo-400 tracking-[0.2em] font-mono block">SCHOOL EXAMINATION FRAMEWORK</span>
          <h3 className="text-2xl font-black text-white uppercase tracking-tight">{selectedTest.subject}</h3>
          <p className="text-sm text-slate-400 font-bold">
            Academic Term Plan: <span className="text-white">{selectedTest.title}</span> • Full Assessment Matrix
          </p>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/5 text-[10px] text-slate-500 font-black mt-2">
            SY 2025 - 2026
          </div>
        </div>

        {/* Cognitive Balance KPI Pill */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8 print:hidden">
          <div className="bg-white/2 border border-white/5 p-6 rounded-2xl flex flex-col justify-between shadow-xl group hover:bg-white/5 transition-all">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Lower-Order (LOTS)</span>
            <div className="flex items-end justify-between mt-3">
              <span className="text-3xl font-black text-white font-mono leading-none">
                {cognitveGroupPercentages.lots.toFixed(0)}<span className="text-lg text-slate-500">%</span>
              </span>
              <span className="text-[10px] text-indigo-400 font-black bg-indigo-500/10 px-3 py-1.5 rounded-lg border border-indigo-500/20">
                Rem & Und
              </span>
            </div>
            <div className="w-full bg-black/20 h-2 rounded-full mt-5 overflow-hidden p-[1px] border border-white/5">
              <div 
                className="bg-indigo-500 h-full rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)] transition-all duration-1000" 
                style={{ width: `${cognitveGroupPercentages.lots}%` }}
              />
            </div>
          </div>

          <div className="bg-white/2 border border-white/5 p-6 rounded-2xl flex flex-col justify-between shadow-xl group hover:bg-white/5 transition-all">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Medium-Order (MOTS)</span>
            <div className="flex items-end justify-between mt-3">
              <span className="text-3xl font-black text-white font-mono leading-none">
                {cognitveGroupPercentages.mots.toFixed(0)}<span className="text-lg text-slate-500">%</span>
              </span>
              <span className="text-[10px] text-emerald-400 font-black bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                Applying
              </span>
            </div>
            <div className="w-full bg-black/20 h-2 rounded-full mt-5 overflow-hidden p-[1px] border border-white/5">
              <div 
                className="bg-emerald-500 h-full rounded-full shadow-[0_0_10px_rgba(16,185,129,0.5)] transition-all duration-1000" 
                style={{ width: `${cognitveGroupPercentages.mots}%` }}
              />
            </div>
          </div>

          <div className="bg-white/2 border border-white/5 p-6 rounded-2xl flex flex-col justify-between shadow-xl group hover:bg-white/5 transition-all">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Higher-Order (HOTS)</span>
            <div className="flex items-end justify-between mt-3">
              <span className="text-3xl font-black text-white font-mono leading-none">
                {cognitveGroupPercentages.hots.toFixed(0)}<span className="text-lg text-slate-500">%</span>
              </span>
              <span className="text-[10px] text-purple-400 font-black bg-purple-500/10 px-3 py-1.5 rounded-lg border border-purple-500/20">
                Ana, Eva & Cre
              </span>
            </div>
            <div className="w-full bg-black/20 h-2 rounded-full mt-5 overflow-hidden p-[1px] border border-white/5">
              <div 
                className="bg-purple-500 h-full rounded-full shadow-[0_0_10px_rgba(168,85,247,0.5)] transition-all duration-1000" 
                style={{ width: `${cognitveGroupPercentages.hots}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* THE MAIN DOUBLE-ENTRY TABLE GRID */}
      <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl overflow-hidden">
        <div className="bg-header-theme text-white px-6 py-4 flex items-center justify-between print:bg-slate-100 print:text-black print:border-b">
          <h4 className="text-[10px] font-black uppercase tracking-widest font-mono text-slate-400">Cognitive Process Dimension Matrix (TOS Grid)</h4>
          <span className="text-[10px] font-black tracking-widest text-indigo-400 font-mono">ITEMS: {totalItems}</span>
        </div>

        <div className="overflow-x-auto custom-theme-scrollbar">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-white/2 text-slate-400 border-b border-white/5 font-black text-[9px] uppercase tracking-widest">
                <th className="py-4 px-6 border-r border-white/5 w-1/3 min-w-[220px] text-white align-middle" rowSpan={2}>Topics / Competencies Covered</th>
                <th className="py-3 px-1 text-center border-r border-white/5 bg-indigo-600/10 text-indigo-400 font-black tracking-[0.2em] text-[10px]" colSpan={2}>LOTS (Easy)</th>
                <th className="py-3 px-1 text-center border-r border-white/5 bg-emerald-600/10 text-emerald-400 font-black tracking-[0.2em] text-[10px]" colSpan={1}>MOTS (Med)</th>
                <th className="py-3 px-1 text-center border-r border-white/5 bg-purple-600/10 text-purple-400 font-black tracking-[0.2em] text-[10px]" colSpan={3}>HOTS (Diff)</th>
                <th className="py-4 px-3 text-center border-r border-white/5 w-20 text-white align-middle" rowSpan={2}>Total</th>
                <th className="py-4 px-3 text-right w-20 text-white align-middle pr-6" rowSpan={2}>Weight</th>
              </tr>
              <tr className="bg-black/20 border-b border-white/5 font-black text-[8px] uppercase tracking-widest text-slate-500">
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Remembering</th>
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Understanding</th>
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Applying</th>
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Analyzing</th>
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Evaluating</th>
                <th className="py-3 px-1 text-center border-r border-white/5 w-14 font-black">Creating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {tosData.map((row, idx) => (
                <tr key={idx} className="hover:bg-white/2 transition-colors border-b border-white/5">
                  <td className="py-5 px-6 font-bold text-white border-r border-white/5">
                    {row.topic}
                  </td>
                  
                  {/* Remembering cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Remembering'].count || '-'}</div>
                    {row.bloom['Remembering'].placement && (
                      <div className="text-[8px] text-indigo-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Remembering'].placement}
                      </div>
                    )}
                  </td>

                  {/* Understanding cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Understanding'].count || '-'}</div>
                    {row.bloom['Understanding'].placement && (
                      <div className="text-[8px] text-teal-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Understanding'].placement}
                      </div>
                    )}
                  </td>

                  {/* Applying cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Applying'].count || '-'}</div>
                    {row.bloom['Applying'].placement && (
                      <div className="text-[8px] text-amber-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Applying'].placement}
                      </div>
                    )}
                  </td>

                  {/* Analyzing cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Analyzing'].count || '-'}</div>
                    {row.bloom['Analyzing'].placement && (
                      <div className="text-[8px] text-sky-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Analyzing'].placement}
                      </div>
                    )}
                  </td>

                  {/* Evaluating cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Evaluating'].count || '-'}</div>
                    {row.bloom['Evaluating'].placement && (
                      <div className="text-[8px] text-indigo-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Evaluating'].placement}
                      </div>
                    )}
                  </td>

                  {/* Creating cell */}
                  <td className="py-3 px-1.5 text-center border-r border-white/5 min-w-[70px]">
                    <div className="font-black text-white text-[11px]">{row.bloom['Creating'].count || '-'}</div>
                    {row.bloom['Creating'].placement && (
                      <div className="text-[8px] text-purple-400 font-black font-mono mt-1 uppercase tracking-tighter">
                        Items: {row.bloom['Creating'].placement}
                      </div>
                    )}
                  </td>

                  {/* Totals & Percent */}
                  <td className="py-3 px-3 text-center font-black text-white border-r border-white/5 bg-white/2">
                    {row.itemCount}
                  </td>
                  <td className="py-3 px-3 text-right font-black text-slate-400 bg-white/2 font-mono pr-6">
                    {row.percentage.toFixed(1)}%
                  </td>
                </tr>
              ))}

              {/* Total Summary Row */}
              <tr className="bg-header-theme font-black text-white font-mono border-t border-white/5">
                <td className="py-4 px-6 uppercase text-[9px] tracking-widest border-r border-white/5 text-slate-400">Total Summary Matrix</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Remembering']}</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Understanding']}</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Applying']}</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Analyzing']}</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Evaluating']}</td>
                <td className="py-2 text-center border-r border-white/5 font-mono text-[11px] tabular-nums">{bloomTotals['Creating']}</td>
                <td className="py-4 text-center border-r border-white/5 bg-indigo-600/10 font-mono text-[12px] text-indigo-400">{totalItems}</td>
                <td className="py-4 text-right bg-indigo-600/10 font-mono text-[12px] text-indigo-400 pr-6">100.0%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* KEY TO CORRECTION PANEL */}
      <div className="bg-surface-theme rounded-2xl border border-white/5 shadow-2xl overflow-hidden transition-all duration-300">
        {/* Panel Header */}
        <div className="bg-header-theme text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 print:bg-slate-100 print:text-black print:border-b">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20 shadow-xl print:hidden">
              <CheckCircle size={18} />
            </div>
            <div>
              <h4 className="text-[10px] font-black uppercase tracking-widest font-mono text-slate-400 print:text-black">
                Official Test Key to Correction (Validation Matrix)
              </h4>
              <p className="text-xs text-white font-black tracking-tight print:hidden">
                Classroom validation grid & answer keys pattern
              </p>
            </div>
          </div>
          <span className="text-[9.5px] uppercase font-black tracking-widest px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono shadow-xl print:hidden">
            ✓ Correct Keys Synchronized
          </span>
        </div>

        <div className="p-8 space-y-8">
          {/* Section A: Complete Official Answer Key Matrix Board */}
          <div className="bg-black/20 p-6 rounded-2xl border border-white/5 shadow-inner print:border print:border-slate-300 print:bg-white print:text-black">
            <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5 print:border-slate-300">
              <div>
                <h5 className="text-[11px] uppercase tracking-widest font-black text-amber-400 font-mono print:text-black">
                  Interactive Answer Key Matrix Board
                </h5>
                <p className="text-[10px] text-slate-500 font-medium mt-1 print:hidden">
                  Scannable correction matrix representing standard exam answer keys template.
                </p>
              </div>
              <span className="hidden sm:inline-block px-3 py-1 rounded-lg text-[10px] font-mono font-black bg-black/40 text-slate-400 border border-white/5 print:text-black">
                TOTAL: {questionsWithBloom.length} ITEMS
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-3">
              {questionsWithBloom.map((q, idx) => {
                const opt = q.correctResponse?.toUpperCase() || 'A';
                let colorClass = '';
                if (opt === 'A') colorClass = 'bg-blue-500/10 text-blue-400 border-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]';
                else if (opt === 'B') colorClass = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 shadow-[0_0_15px_rgba(16,185,129,0.1)]';
                else if (opt === 'C') colorClass = 'bg-purple-500/10 text-purple-400 border-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.1)]';
                else if (opt === 'D') colorClass = 'bg-amber-500/10 text-amber-400 border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.1)]';
                else colorClass = 'bg-white/5 text-slate-300 border-white/5';

                return (
                  <div 
                    key={`compact-k-${q.id}`} 
                    className="flex flex-col items-center bg-white/2 border border-white/5 rounded-xl py-3 px-1.5 hover:bg-white/5 hover:scale-105 transition-all duration-300 print:bg-white print:border-slate-300"
                  >
                    <span className="text-[8px] font-black text-slate-500 font-mono mb-2 uppercase tracking-widest print:text-slate-500">
                      ITEM {idx + 1}
                    </span>
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-black font-mono text-xs border ${colorClass}`}>
                      {opt}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section B: Detailed Item-by-Item Specification Validation Dictionary */}
          <div>
            <div className="mb-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/5" />
              <h5 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 font-mono">
                Cognition Validation Registry
              </h5>
              <div className="h-px flex-1 bg-white/5" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {questionsWithBloom.map((q, idx) => {
                const opt = q.correctResponse?.toUpperCase() || 'A';
                let labelStyle = '';
                if (opt === 'A') labelStyle = 'bg-blue-500/10 text-blue-400 border-blue-500/20';
                else if (opt === 'B') labelStyle = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
                else if (opt === 'C') labelStyle = 'bg-purple-500/10 text-purple-400 border-purple-500/20';
                else if (opt === 'D') labelStyle = 'bg-amber-500/10 text-amber-400 border-amber-500/20';
                else labelStyle = 'bg-white/5 text-slate-300 border-white/5';

                const bloom = q.bloomCategory || 'Remembering';
                let bloomBadge = 'bg-slate-500/10 text-slate-400 border-white/5';
                if (bloom === 'Remembering' || bloom === 'Understanding') {
                  bloomBadge = 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
                } else if (bloom === 'Applying' || bloom === 'Analyzing') {
                  bloomBadge = 'bg-sky-500/10 text-sky-400 border-sky-500/20';
                } else {
                  bloomBadge = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
                }

                return (
                  <div 
                    key={q.id} 
                    className="flex items-center justify-between p-4 rounded-2xl border border-white/5 bg-white/2 hover:bg-white/5 hover:border-white/10 transition-all shadow-xl group"
                  >
                    <div className="flex items-center gap-4 truncate pr-3">
                      <div className="w-7 h-7 rounded-lg bg-black/40 border border-white/5 text-slate-500 flex items-center justify-center font-black font-mono text-[10px] shadow-inner shrink-0 group-hover:text-white transition-colors">
                        {idx + 1}
                      </div>
                      <div className="truncate">
                        <p className="font-black text-white text-xs truncate mb-1.5" title={q.text}>
                          {q.text}
                        </p>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[9px] text-slate-500 uppercase tracking-widest font-black truncate max-w-[120px]">
                            {q.topic || 'General Competency'}
                          </span>
                          <span className="text-[8px] text-white/10">•</span>
                          <span className={`text-[9px] font-black tracking-widest uppercase px-2 py-0.5 rounded-lg border ${bloomBadge}`}>
                            {bloom}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[8px] font-black text-slate-600 font-mono tracking-widest uppercase">KEY</span>
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-black text-xs shadow-xl ${labelStyle}`}>
                        {opt}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* DETAILED QUESTION ASSIGNMENT WORKSPACE (Print-hidden manual overrides) */}
      <div className="bg-surface-theme rounded-2xl border border-white/5 p-8 shadow-2xl print:hidden">
        <div className="border-b border-white/5 pb-6 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-black uppercase tracking-tight text-white flex items-center gap-3 font-sans">
              <div className="p-2 bg-indigo-500/10 rounded-lg text-indigo-400 border border-indigo-500/20">
                <Edit3 size={16} />
              </div>
              TOS Interactive Specification Editor
            </h4>
            <p className="text-[11px] text-slate-500 mt-2 font-medium">
              Click individual items below to refine, tag competencies, or change cognitive Bloom's Taxonomy dimensions directly.
            </p>
          </div>
          <button
            onClick={() => {
              if (sortField === 'default') {
                setSortField('id');
                setSortDirection('asc');
              } else {
                setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
              }
            }}
            className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl border border-white/5 bg-white/2 hover:bg-white/5 text-slate-300 cursor-pointer transition-all active:scale-95 shadow-xl"
          >
            {sortField === 'id' ? (
              sortDirection === 'asc' ? <ArrowUp size={14} className="text-indigo-400" /> : <ArrowDown size={14} className="text-indigo-400" />
            ) : <ArrowUpDown size={14} />}
            <span>Sort Matrix</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {questionsWithBloom.map((q, idx) => {
            const isEditing = editingQId === q.id;

            return (
              <div 
                key={q.id}
                className={`p-5 rounded-2xl border transition-all duration-300 ${
                  isEditing 
                    ? 'border-indigo-500 bg-indigo-500/5 shadow-[0_0_40px_rgba(99,102,241,0.1)]' 
                    : 'border-white/5 hover:border-white/10 bg-white/2 hover:bg-white/5 shadow-xl'
                }`}
              >
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
                  <div className="flex items-start gap-4 truncate w-full">
                    <span className="w-6 h-6 rounded-lg bg-black/40 border border-white/5 font-black text-slate-500 font-mono text-[10px] flex items-center justify-center mt-0.5 shadow-inner">
                      {idx + 1}
                    </span>
                    <div className="truncate w-full">
                      <p className="text-white font-bold text-xs break-words whitespace-normal leading-relaxed">
                        {q.text}
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5 mt-3">
                        <span className="bg-black/40 border border-white/5 px-2 py-1 rounded-lg font-black font-mono text-[9px] text-slate-500 uppercase tracking-widest">
                          ID: {q.id}
                        </span>
                        <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-1 rounded-lg font-black font-mono text-[9px] uppercase tracking-widest">
                          Key: {q.correctResponse}
                        </span>
                        <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-1 rounded-lg font-black font-mono text-[9px] uppercase tracking-widest">
                          {q.bloomCategory || 'Remembering'}
                        </span>
                        {q.topic && (
                          <span className="bg-teal-500/10 text-teal-400 border border-teal-500/20 px-2 py-1 rounded-lg font-black text-[9px] uppercase tracking-widest truncate max-w-xs">
                            {q.topic}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setEditingQId(isEditing ? null : q.id)}
                    className={`shrink-0 text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl transition-all shadow-xl active:scale-95 ${
                      isEditing 
                        ? 'bg-indigo-600 text-white hover:bg-indigo-500' 
                        : 'bg-white/5 text-slate-400 border border-white/5 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <span>{isEditing ? "Apply Changes" : "Classify Item"}</span>
                  </button>
                </div>

                {isEditing && (
                  <div className="mt-6 pt-6 border-t border-white/5 grid grid-cols-1 lg:grid-cols-2 gap-8 animate-fadeIn">
                    <div>
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 block mb-3">Cognitive Taxonomy Dimension</label>
                      <div className="grid grid-cols-3 gap-2">
                        {BLOOM_CATEGORIES.map(level => (
                          <button
                            key={level}
                            type="button"
                            onClick={() => handleUpdateBloom(q.id, level)}
                            className={`px-3 py-2.5 rounded-xl text-[9px] font-black uppercase tracking-widest text-center border cursor-pointer transition-all shadow-xl active:scale-95 ${
                              q.bloomCategory === level 
                                ? 'bg-indigo-600 border-indigo-500 text-white' 
                                : 'bg-white/5 hover:bg-white/10 text-slate-500 border-white/5'
                            }`}
                          >
                            {level}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col">
                      <label className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 block mb-3">Learning Topic / Competency</label>
                      <input
                        type="text"
                        defaultValue={q.topic || ''}
                        placeholder="Enter syllabus topic..."
                        onBlur={(e) => handleUpdateTopic(q.id, e.target.value)}
                        className="w-full text-xs bg-black/20 border border-white/5 rounded-xl px-4 py-3 text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all shadow-inner font-bold"
                      />
                      <div className="flex items-center gap-2 mt-3">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                        <span className="text-[9px] text-slate-600 font-black uppercase tracking-widest">
                          Matrix auto-updates on focus shift
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
