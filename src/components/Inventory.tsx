import React, { useState, useMemo } from 'react';
import { Test, LessonPlan } from '../types';
import { 
  FileText, Folder, CheckSquare, BookOpen, Trash2, Edit3, 
  ChevronRight, Calendar, Search, Filter, Book, Layers, Download,
  Settings, Wrench, AlertTriangle, CheckCircle2, X, RefreshCw
} from 'lucide-react';
import { saveAs } from 'file-saver';
import { motion, AnimatePresence } from 'motion/react';

interface InventoryProps {
  tests: Test[];
  lessonPlans: LessonPlan[];
  onOpenTest: (testId: string) => void;
  onDeleteLesson: (id: string) => void;
  onDeleteTest: (id: string) => void;
  onBulkDeleteTests?: (ids: string[]) => void;
  onBulkDeleteLessons?: (ids: string[]) => void;
  defaultSubject?: string;
}

export default function Inventory({ 
  tests, 
  lessonPlans, 
  onOpenTest, 
  onDeleteLesson, 
  onDeleteTest, 
  onBulkDeleteTests, 
  onBulkDeleteLessons,
  defaultSubject
}: InventoryProps) {
  const [activeMainTab, setActiveMainTab] = useState<'lessons' | 'tests'>('lessons');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBySubject, setFilterBySubject] = useState(true);
  const [showMaintenance, setShowMaintenance] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Maintenance Logic - Tests Redundancies
  const redundancies = useMemo(() => {
    const groups: Record<string, Test[]> = {};
    tests.forEach(t => {
      if (!t) return;
      const title = (t.title || '').trim().toLowerCase();
      const subject = (t.subject || '').trim().toLowerCase();
      const key = `${title}|${subject}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(t);
    });

    const redundantList: { original: Test, duplicates: Test[] }[] = [];
    Object.values(groups).forEach(group => {
      if (group.length > 1) {
        // Sort by createdAt desc (newest first)
        const sorted = [...group].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        redundantList.push({
          original: sorted[0],
          duplicates: sorted.slice(1)
        });
      }
    });
    return redundantList;
  }, [tests]);

  const totalRedundantTests = redundancies.reduce((acc, curr) => acc + curr.duplicates.length, 0);

  // Maintenance Logic - Lesson Plans Redundancies
  const lessonRedundancies = useMemo(() => {
    const groups: Record<string, LessonPlan[]> = {};
    lessonPlans.forEach(lp => {
      if (!lp) return;
      const title = (lp.title || '').trim().toLowerCase();
      const subject = (lp.subject || '').trim().toLowerCase();
      const key = `${title}|${subject}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(lp);
    });

    const redundantList: { original: LessonPlan, duplicates: LessonPlan[] }[] = [];
    Object.values(groups).forEach(group => {
      if (group.length > 1) {
        // Sort by createdAt desc (newest first)
        const sorted = [...group].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        redundantList.push({
          original: sorted[0],
          duplicates: sorted.slice(1)
        });
      }
    });
    return redundantList;
  }, [lessonPlans]);

  const totalRedundantLessons = lessonRedundancies.reduce((acc, curr) => acc + curr.duplicates.length, 0);

  const totalRedundant = totalRedundantTests + totalRedundantLessons;

  const handleMaintenanceCleanup = () => {
    const testIdsToDelete = redundancies.flatMap(r => r.duplicates.map(d => d.id));
    const lessonIdsToDelete = lessonRedundancies.flatMap(r => r.duplicates.map(d => d.id));
    
    if (testIdsToDelete.length === 0 && lessonIdsToDelete.length === 0) return;

    let confirmMsg = 'Are you sure you want to delete ';
    if (testIdsToDelete.length > 0 && lessonIdsToDelete.length > 0) {
      confirmMsg += `${testIdsToDelete.length} redundant tests and ${lessonIdsToDelete.length} redundant lesson plans?`;
    } else if (testIdsToDelete.length > 0) {
      confirmMsg += `${testIdsToDelete.length} redundant tests?`;
    } else {
      confirmMsg += `${lessonIdsToDelete.length} redundant lesson plans?`;
    }
    confirmMsg += ' This action cannot be undone and will overwrite your previous versions while keeping the newest copy intact.';

    setConfirmState({
      title: 'Clean Up Redundant Files',
      message: confirmMsg,
      onConfirm: () => {
        if (testIdsToDelete.length > 0 && onBulkDeleteTests) {
          onBulkDeleteTests(testIdsToDelete);
        }
        if (lessonIdsToDelete.length > 0 && onBulkDeleteLessons) {
          onBulkDeleteLessons(lessonIdsToDelete);
        }
        setShowMaintenance(false);
        setConfirmState(null);
      }
    });
  };

  const handleIndividualDelete = (type: 'test' | 'lesson', id: string, title: string) => {
    setConfirmState({
      title: 'Delete Redundant Version',
      message: `Are you sure you want to delete the redundant version "${title}"? This action cannot be undone.`,
      onConfirm: () => {
        if (type === 'test') {
          onDeleteTest(id);
        } else {
          onDeleteLesson(id);
        }
        setConfirmState(null);
      }
    });
  };

  // Tests organization state
  const [selectedTestSubject, setSelectedTestSubject] = useState<string | null>(defaultSubject || null);
  const [selectedTestTerm, setSelectedTestTerm] = useState<string | null>(null);

  // Lesson Plans organization state
  const [selectedLessonSubject, setSelectedLessonSubject] = useState<string | null>(defaultSubject || null);
  const [selectedLessonTerm, setSelectedLessonTerm] = useState<string | null>(null);

  // Group Lesson Plans
  const lessonSubjects = useMemo(() => Array.from(new Set(lessonPlans.map(lp => lp.subject || 'Uncategorized'))).sort(), [lessonPlans]);
  const lessonTerms = useMemo(() => {
    if (!selectedLessonSubject) return [];
    return Array.from(new Set(lessonPlans.filter(lp => (lp.subject || 'Uncategorized') === selectedLessonSubject).map(lp => lp.term || '1'))).sort();
  }, [lessonPlans, selectedLessonSubject]);

  const filteredLessonPlans = useMemo(() => {
    return lessonPlans.filter(lp => {
      const matchSubject = selectedLessonSubject ? (lp.subject || 'Uncategorized') === selectedLessonSubject : true;
      const matchTerm = selectedLessonTerm ? (lp.term || '1') === selectedLessonTerm : true;
      const matchSearch = lp.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSubject && matchTerm && matchSearch;
    }).sort((a, b) => b.createdAt - a.createdAt);
  }, [lessonPlans, selectedLessonSubject, selectedLessonTerm, searchQuery]);

  // Group Tests
  const testSubjects = useMemo(() => Array.from(new Set(tests.map(t => t.subject || 'Uncategorized'))).sort(), [tests]);
  const testTerms = useMemo(() => {
    if (!selectedTestSubject) return [];
    return Array.from(new Set(tests.filter(t => (t.subject || 'Uncategorized') === selectedTestSubject).map(t => t.gradingPeriod || 'Uncategorized'))).sort();
  }, [tests, selectedTestSubject]);

  const filteredTests = useMemo(() => {
    return tests.filter(t => {
      const matchSubject = selectedTestSubject ? (t.subject || 'Uncategorized') === selectedTestSubject : true;
      const matchTerm = selectedTestTerm ? (t.gradingPeriod || 'Uncategorized') === selectedTestTerm : true;
      const matchSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase());
      return matchSubject && matchTerm && matchSearch;
    }).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [tests, selectedTestSubject, selectedTestTerm, searchQuery]);

  const downloadText = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    saveAs(blob, filename);
  };

  return (
    <div className="h-full flex flex-col space-y-6 relative">
      <AnimatePresence>
        {showMaintenance && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-200">
                    <Wrench size={20} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-slate-800 tracking-tight">Database Maintenance</h3>
                    <p className="text-xs text-slate-500 font-medium">Clean up redundant and duplicate assessment files.</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowMaintenance(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-xl transition-all"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
                {totalRedundant > 0 ? (
                  <>
                    <div className="bg-amber-50 border border-amber-200 p-4 rounded-2xl flex items-start gap-4">
                      <div className="p-2 bg-amber-100 text-amber-600 rounded-lg">
                        <AlertTriangle size={20} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-amber-900">Found {totalRedundant} Redundant Files</h4>
                        <p className="text-xs text-amber-700 leading-relaxed font-medium">
                          These files have identical titles and subjects. Our maintenance engine has automatically identified older versions while preserving the most recent ones.
                        </p>
                      </div>
                    </div>

                    {/* REDUNDANT TESTS SECTION */}
                    {totalRedundantTests > 0 && (
                      <div className="space-y-4">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Duplicate Tests & Assessments ({totalRedundantTests})</h4>
                        {redundancies.map((group, idx) => (
                          <div key={idx} className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                            <div className="bg-slate-50 p-3 px-4 border-b border-slate-200 flex justify-between items-center">
                              <span className="text-xs font-black text-slate-500 uppercase tracking-widest">{group.original.subject}</span>
                              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{group.duplicates.length + 1} Versions</span>
                            </div>
                            <div className="p-4 space-y-3">
                              <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                                  <CheckCircle2 size={16} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h5 className="text-sm font-bold text-slate-800 truncate">{group.original.title}</h5>
                                    <span className="text-[10px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded">KEEPING NEWEST</span>
                                  </div>
                                  <p className="text-[10px] text-slate-500 mt-0.5">Modified: {group.original.createdAt ? new Date(group.original.createdAt).toLocaleString() : 'Original'}</p>
                                </div>
                              </div>
                              
                              <div className="ml-4 pl-4 border-l-2 border-slate-100 space-y-2">
                                {group.duplicates.map(dup => (
                                  <div key={dup.id} className="flex items-center gap-3">
                                    <button 
                                      onClick={() => handleIndividualDelete('test', dup.id, dup.title)}
                                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                      title="Delete this redundant version"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-xs font-medium text-slate-400 truncate">{dup.title}</p>
                                        <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">REDUNDANT</span>
                                      </div>
                                      <p className="text-[9px] text-slate-400">Created: {dup.createdAt ? new Date(dup.createdAt).toLocaleString() : 'Old version'}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* REDUNDANT LESSON PLANS SECTION */}
                    {totalRedundantLessons > 0 && (
                      <div className="space-y-4">
                        <h4 className="text-xs font-black text-slate-400 uppercase tracking-wider">Duplicate Lesson Plans & Scripts ({totalRedundantLessons})</h4>
                        {lessonRedundancies.map((group, idx) => (
                          <div key={idx} className="border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                            <div className="bg-slate-50 p-3 px-4 border-b border-slate-200 flex justify-between items-center">
                              <span className="text-xs font-black text-slate-500 uppercase tracking-widest">{group.original.subject}</span>
                              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">{group.duplicates.length + 1} Versions</span>
                            </div>
                            <div className="p-4 space-y-3">
                              <div className="flex items-center gap-3">
                                <div className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                                  <CheckCircle2 size={16} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <h5 className="text-sm font-bold text-slate-800 truncate">{group.original.title}</h5>
                                    <span className="text-[10px] font-black bg-emerald-600 text-white px-1.5 py-0.5 rounded">KEEPING NEWEST</span>
                                  </div>
                                  <p className="text-[10px] text-slate-500 mt-0.5">Modified: {group.original.createdAt ? new Date(group.original.createdAt).toLocaleString() : 'Original'}</p>
                                </div>
                              </div>
                              
                              <div className="ml-4 pl-4 border-l-2 border-slate-100 space-y-2">
                                {group.duplicates.map(dup => (
                                  <div key={dup.id} className="flex items-center gap-3">
                                    <button 
                                      onClick={() => handleIndividualDelete('lesson', dup.id, dup.title)}
                                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors"
                                      title="Delete this redundant version"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <p className="text-xs font-medium text-slate-400 truncate">{dup.title}</p>
                                        <span className="text-[9px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">REDUNDANT</span>
                                      </div>
                                      <p className="text-[9px] text-slate-400">Created: {dup.createdAt ? new Date(dup.createdAt).toLocaleString() : 'Old version'}</p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="py-20 text-center space-y-4">
                    <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mx-auto shadow-inner">
                      <CheckCircle2 size={40} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-800">Database is Clean</h3>
                      <p className="text-sm text-slate-500 max-w-xs mx-auto mt-1">No redundant or duplicate files were detected in your inventory.</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-3">
                <button 
                  onClick={() => setShowMaintenance(false)}
                  className="flex-1 py-3 bg-white border border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-2xl hover:bg-slate-50 transition-all"
                >
                  Close
                </button>
                {totalRedundant > 0 && (
                  <button 
                    onClick={handleMaintenanceCleanup}
                    className="flex-1 py-3 bg-rose-600 text-white text-xs font-black uppercase tracking-widest rounded-2xl hover:bg-rose-500 transition-all shadow-lg shadow-rose-200 flex items-center justify-center gap-2"
                  >
                    <Trash2 size={16} />
                    Clean Up Redundant Files
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Teacher&apos;s Made Lesson Plan and Test Bank</h2>
          <p className="text-sm text-slate-500 mt-1 font-medium">Manage and retrieve all your locally saved educational materials.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowMaintenance(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-widest rounded-xl transition-all border border-slate-200 relative"
          >
            <Settings size={16} />
            Maintenance
            {totalRedundant > 0 && (
              <span className="absolute -top-2 -right-2 w-5 h-5 bg-rose-500 text-white text-[10px] font-black flex items-center justify-center rounded-full border-2 border-white shadow-sm animate-bounce">
                {totalRedundant}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="flex-1 bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col min-h-0">
        {/* Main Tabs */}
        <div className="flex items-center justify-between border-b border-slate-200 mb-6">
          <div className="flex space-x-8">
            <button
              onClick={() => setActiveMainTab('lessons')}
              className={`pb-3 font-semibold text-sm transition-colors border-b-2 ${
                activeMainTab === 'lessons'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              } flex items-center gap-2`}
            >
              <BookOpen size={18} />
              Lesson Plans & Scripts
            </button>
            <button
              onClick={() => setActiveMainTab('tests')}
              className={`pb-3 font-semibold text-sm transition-colors border-b-2 ${
                activeMainTab === 'tests'
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              } flex items-center gap-2`}
            >
              <CheckSquare size={18} />
              Tests & Assessments
            </button>
          </div>
          <div className="relative pb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input 
              type="text" 
              placeholder="Search materials..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/50 w-64"
            />
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex gap-6 min-h-0 overflow-hidden">
          {/* Sidebar Navigation for Categories */}
          <div className="w-64 flex flex-col gap-4 overflow-y-auto pr-2 custom-scrollbar">
            {activeMainTab === 'lessons' && (
              <>
                <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Filter size={14} /> Filter by Subject
                </div>
                <button
                  onClick={() => { setSelectedLessonSubject(null); setSelectedLessonTerm(null); }}
                  className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                    !selectedLessonSubject ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Subjects
                </button>
                {lessonSubjects.map(sub => (
                  <div key={sub} className="flex flex-col gap-1">
                    <button
                      onClick={() => {
                        setSelectedLessonSubject(sub);
                        if (selectedLessonSubject !== sub) setSelectedLessonTerm(null);
                      }}
                      className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-all flex justify-between items-center ${
                        selectedLessonSubject === sub ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{sub}</span>
                      <ChevronRight size={14} className={selectedLessonSubject === sub ? 'rotate-90 transition-transform' : ''} />
                    </button>
                    {selectedLessonSubject === sub && lessonTerms.map(term => (
                      <button
                        key={term}
                        onClick={() => setSelectedLessonTerm(term)}
                        className={`text-left pl-8 pr-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                          selectedLessonTerm === term ? 'bg-indigo-100 text-indigo-800' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Term {term}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            )}

            {activeMainTab === 'tests' && (
              <>
                <div className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-2">
                  <Filter size={14} /> Filter by Subject
                </div>
                <button
                  onClick={() => { setSelectedTestSubject(null); setSelectedTestTerm(null); }}
                  className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                    !selectedTestSubject ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Subjects
                </button>
                {testSubjects.map(sub => (
                  <div key={sub} className="flex flex-col gap-1">
                    <button
                      onClick={() => {
                        setSelectedTestSubject(sub);
                        if (selectedTestSubject !== sub) setSelectedTestTerm(null);
                      }}
                      className={`text-left px-3 py-2 rounded-lg text-sm font-semibold transition-all flex justify-between items-center ${
                        selectedTestSubject === sub ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{sub}</span>
                      <ChevronRight size={14} className={selectedTestSubject === sub ? 'rotate-90 transition-transform' : ''} />
                    </button>
                    {selectedTestSubject === sub && testTerms.map(term => (
                      <button
                        key={term}
                        onClick={() => setSelectedTestTerm(term)}
                        className={`text-left pl-8 pr-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                          selectedTestTerm === term ? 'bg-indigo-100 text-indigo-800' : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            )}
          </div>

          {/* List View */}
          <div className="flex-1 overflow-y-auto custom-scrollbar border-l border-slate-200 pl-6 space-y-4">
            {activeMainTab === 'lessons' && (
              <>
                {filteredLessonPlans.length === 0 ? (
                  <div className="text-center py-20">
                    <Book size={48} className="mx-auto mb-4 text-slate-300" />
                    <h3 className="text-lg font-bold text-slate-700">No Lesson Plans Found</h3>
                    <p className="text-slate-500 mt-1">Generate and save lesson plans to see them here.</p>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {filteredLessonPlans.map(lp => (
                      <div key={lp.id} className="bg-white border border-slate-200 hover:border-indigo-300 rounded-xl p-4 transition-all hover:shadow-md group">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="bg-indigo-100 text-indigo-700 text-[10px] font-black uppercase px-2 py-0.5 rounded">
                                {lp.type}
                              </span>
                              <span className="text-xs text-slate-500 font-medium">
                                Term {lp.term} • Week {lp.week} • Session {lp.daySession}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-800 mb-1">{lp.title}</h3>
                            <p className="text-sm text-slate-500 truncate max-w-lg">{lp.subject}</p>
                          </div>
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => downloadText(lp.content, `${lp.title}.txt`)}
                              className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="Download Text"
                            >
                              <Download size={16} />
                            </button>
                            <button
                              onClick={() => {
                                setConfirmState({
                                  title: 'Delete Lesson Plan',
                                  message: `Are you sure you want to delete "${lp.title}"? This action cannot be undone and will permanently remove this lesson plan.`,
                                  onConfirm: () => {
                                    onDeleteLesson(lp.id);
                                    setConfirmState(null);
                                  }
                                });
                              }}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {activeMainTab === 'tests' && (
              <>
                {filteredTests.length === 0 ? (
                  <div className="text-center py-20">
                    <Layers size={48} className="mx-auto mb-4 text-slate-300" />
                    <h3 className="text-lg font-bold text-slate-700">No Tests Found</h3>
                    <p className="text-slate-500 mt-1">Create and save tests to see them here.</p>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {filteredTests.map(test => (
                      <div key={test.id} className="bg-white border border-slate-200 hover:border-emerald-300 rounded-xl p-4 transition-all hover:shadow-md group">
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="bg-emerald-100 text-emerald-700 text-[10px] font-black uppercase px-2 py-0.5 rounded">
                                {test.questions.length} Items
                              </span>
                              <span className="text-xs text-slate-500 font-medium">
                                {test.gradingPeriod} {test.schoolYear ? `• ${test.schoolYear}` : ''}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-800 mb-1">{test.title}</h3>
                            <p className="text-sm text-slate-500">{test.subject}</p>
                          </div>
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => onOpenTest(test.id)}
                              className="px-3 py-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors flex items-center gap-2"
                              title="Open in Test Builder for Reparsing / Editing"
                            >
                              <Edit3 size={14} /> Open in Test Builder
                            </button>
                            <button
                              onClick={() => {
                                setConfirmState({
                                  title: 'Delete Test',
                                  message: `Are you sure you want to delete "${test.title}"? This action cannot be undone and will permanently remove this test.`,
                                  onConfirm: () => {
                                    onDeleteTest(test.id);
                                    setConfirmState(null);
                                  }
                                });
                              }}
                              className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {confirmState && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-md p-6 overflow-hidden"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 bg-rose-100 text-rose-600 rounded-xl">
                  <AlertTriangle size={24} />
                </div>
                <h3 className="text-lg font-black text-slate-800 tracking-tight">{confirmState.title}</h3>
              </div>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed font-medium">
                {confirmState.message}
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmState(null)}
                  className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black uppercase tracking-widest rounded-2xl transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmState.onConfirm}
                  className="flex-1 py-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-black uppercase tracking-widest rounded-2xl transition-all shadow-lg shadow-rose-200 flex items-center justify-center gap-2"
                >
                  <Trash2 size={14} />
                  Confirm Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
