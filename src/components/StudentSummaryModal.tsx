import React from 'react';
import { X, User } from 'lucide-react';
import { Classroom, Student } from '../types';
import StudentProgressGraph from './StudentProgressGraph';

interface StudentSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student | null;
  classroom: Classroom | null;
  t1: number;
  t2: number;
  t3: number;
}

export const StudentSummaryModal: React.FC<StudentSummaryModalProps> = ({
  isOpen,
  onClose,
  student,
  classroom,
  t1,
  t2,
  t3,
}) => {
  if (!isOpen || !student || !classroom) return null;

  const grades = [
    { label: 'TERM 1', value: t1 },
    { label: 'TERM 2', value: t2 },
    { label: 'TERM 3', value: t3 }
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-[95vw] lg:max-w-6xl w-full max-h-[90vh] overflow-y-auto flex flex-col">
        {/* Modal Header */}
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-indigo-400" />
            <h3 className="font-bold text-sm">Student Performance Summary</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6">
          <div className={`grid ${grades.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} gap-4 mb-6`}>
            {grades.map(item => (
              <div key={item.label} className="bg-black border-2 border-yellow-500 rounded-lg p-4 text-center">
                <div className="text-yellow-500 font-bold text-xs mb-1">{item.label}</div>
                <div className="text-yellow-400 font-black text-2xl">{item.value > 0 ? item.value.toFixed(1) : '-'}</div>
              </div>
            ))}
          </div>
          <StudentProgressGraph
            classroom={classroom}
            focusedStudentId={student.id}
            onSelectStudentId={() => {}}
            selectedTerm="Consolidated"
          />
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
