import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, CheckCircle2, AlertCircle, HelpCircle, BookOpen, Link, Calendar } from 'lucide-react';
import { Classroom, Test } from '../types';

interface ClassTestMatchingModalProps {
  isOpen: boolean;
  onClose: () => void;
  classroom: Classroom | null;
  tests: Test[];
}

export default function ClassTestMatchingModal({ isOpen, onClose, classroom, tests }: ClassTestMatchingModalProps) {
  if (!classroom) return null;

  const columns = [
    { id: 'summative_1', label: 'Summative Test 1' },
    { id: 'summative_2', label: 'Summative Test 2' },
    { id: 'summative_3', label: 'Term Examination' },
  ];

  const matchingStatus = columns.map(col => {
    const linkedTest = tests.find(t => 
      t.testCategory === 'graded' && 
      t.linkedGradesheetColumn === col.id &&
      (t.subject || '').toLowerCase() === (classroom.subject || '').toLowerCase()
    );

    const fallbackTest = !linkedTest ? tests.find(t => 
      t.testCategory === 'graded' && 
      t.linkedGradesheetColumn === col.id
    ) : null;

    const subjectMismatch = fallbackTest && (fallbackTest.subject || '').toLowerCase() !== (classroom.subject || '').toLowerCase();

    return {
      ...col,
      test: linkedTest || fallbackTest,
      isPerfectMatch: !!linkedTest,
      isSubjectMismatch: subjectMismatch,
      isMissing: !linkedTest && !fallbackTest
    };
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200"
          >
            {/* Header */}
            <div className="bg-indigo-600 px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-white font-bold text-lg leading-tight">Class Consistency</h3>
                <p className="text-indigo-100 text-[10px] uppercase font-black tracking-widest opacity-80">Test Matching Status</p>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-white/10 rounded-full text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Classroom Info */}
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="w-12 h-12 rounded-xl bg-white shadow-sm flex items-center justify-center text-indigo-600 border border-slate-100">
                  <BookOpen size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900">{classroom.name}</h4>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] font-black text-indigo-600 uppercase tracking-wider">{classroom.subject}</span>
                    <span className="w-1 h-1 rounded-full bg-slate-300" />
                    <span className="text-[10px] font-bold text-slate-500 uppercase">{classroom.schoolYear}</span>
                  </div>
                </div>
              </div>

              {/* Status List */}
              <div className="space-y-3">
                <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1">Curriculum Alignment</p>
                
                {matchingStatus.map((status) => (
                  <div 
                    key={status.id}
                    className={`group relative p-4 rounded-2xl border transition-all duration-300 ${
                      status.isPerfectMatch 
                        ? 'bg-emerald-50/50 border-emerald-100' 
                        : status.isSubjectMismatch 
                          ? 'bg-amber-50/50 border-amber-100'
                          : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                          {status.label}
                        </span>
                        <h5 className="font-bold text-slate-900 text-sm">
                          {status.test ? status.test.title : 'No test linked'}
                        </h5>
                        
                        {status.test && (
                          <div className="flex items-center gap-3 mt-2">
                            <div className="flex items-center gap-1">
                              <BookOpen size={10} className={status.isSubjectMismatch ? 'text-amber-500' : 'text-emerald-500'} />
                              <span className={`text-[10px] font-bold ${status.isSubjectMismatch ? 'text-amber-700' : 'text-emerald-700'}`}>
                                {status.test.subject}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Calendar size={10} className="text-slate-400" />
                              <span className="text-[10px] font-bold text-slate-500">
                                {status.test.schoolYear}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        {status.isPerfectMatch ? (
                          <div className="flex items-center gap-1 text-emerald-600">
                            <CheckCircle2 size={16} />
                            <span className="text-[9px] font-black uppercase">Matched</span>
                          </div>
                        ) : status.isSubjectMismatch ? (
                          <div className="flex items-center gap-1 text-amber-600">
                            <AlertCircle size={16} />
                            <span className="text-[9px] font-black uppercase">Subject Mismatch</span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-slate-400">
                            <HelpCircle size={16} />
                            <span className="text-[9px] font-black uppercase">Missing</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {status.isSubjectMismatch && (
                      <div className="mt-3 pt-3 border-t border-amber-100/50">
                        <p className="text-[10px] text-amber-800 leading-relaxed font-medium">
                          Warning: This test belongs to <span className="font-bold underline">{status.test?.subject}</span> but is being used for <span className="font-bold underline">{classroom.subject}</span>.
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Action */}
              <button
                onClick={onClose}
                className="w-full py-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-all shadow-lg shadow-slate-200 active:scale-[0.98]"
              >
                Understood
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
