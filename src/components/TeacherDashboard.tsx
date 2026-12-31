import React from 'react';
import { Classroom, UserProfile } from '../types';
import { GraduationCap, Book, Layers, Users, ArrowRight, Sparkles, CalendarDays, ClipboardList } from 'lucide-react';
import { motion } from 'motion/react';

interface TeacherDashboardProps {
  profile: UserProfile;
  classes: Classroom[];
  onSelectClass: (classId: string) => void;
  onNavigate: (tab: any) => void;
}

export default function TeacherDashboard({ profile, classes, onSelectClass, onNavigate }: TeacherDashboardProps) {
  // Filter classes assigned to this teacher
  const assignedClasses = classes.filter(c => 
    c.teacherId === profile.uid || 
    c.teacherName === profile.displayName || 
    profile.role === 'system_admin' || 
    profile.role === 'admin'
  );

  return (
    <div className="space-y-6">
      <div className="bg-slate-900/50 border border-slate-800 p-8 rounded-3xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <GraduationCap size={120} className="text-indigo-500" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <span className="bg-indigo-500/10 text-indigo-400 text-[10px] font-black px-2.5 py-1 rounded-full border border-indigo-500/20 uppercase tracking-widest">
              Teacher Workspace
            </span>
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight">Welcome, Teacher {profile.displayName}</h1>
          <p className="text-slate-400 mt-2 text-lg">Manage your assigned classes, subjects, and sections from your personal dashboard.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {assignedClasses.length > 0 ? (
          assignedClasses.map((cls) => (
            <motion.div
              key={cls.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-900/80 border border-slate-800 p-6 rounded-2xl hover:border-indigo-500/50 transition-all group flex flex-col h-full"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="bg-indigo-500/10 p-3 rounded-xl border border-indigo-500/20 text-indigo-400">
                  <Book size={24} />
                </div>
                <span className="text-[10px] font-black px-2 py-1 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 rounded-lg uppercase tracking-widest">
                  {cls.gradeLevel ? `Grade ${cls.gradeLevel}` : 'No Grade'}
                </span>
              </div>
              
              <div className="flex-grow">
                <h3 className="text-xl font-black text-white leading-tight mb-1 group-hover:text-indigo-400 transition-colors">
                  {cls.subject || 'No Subject Set'}
                </h3>
                <p className="text-slate-400 font-bold uppercase tracking-wide text-xs">{cls.section || 'General Section'}</p>
                <p className="text-slate-500 text-[11px] mt-2 font-mono">{cls.name}</p>
              </div>
              
              <div className="mt-6 flex items-center justify-between border-t border-slate-800/50 pt-4">
                <div className="flex items-center gap-2 text-slate-500">
                  <Users size={14} />
                  <span className="text-xs font-bold">{cls.students?.length || 0} Students</span>
                </div>
                <button
                  onClick={() => {
                    onSelectClass(cls.id);
                    onNavigate('classes');
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  Manage <ArrowRight size={14} />
                </button>
              </div>
            </motion.div>
          ))
        ) : (
          <div className="col-span-full py-16 flex flex-col items-center justify-center bg-slate-950/50 border-2 border-dashed border-slate-800 rounded-3xl">
            <div className="bg-slate-900 p-4 rounded-full mb-4">
              <Layers size={48} className="text-slate-700" />
            </div>
            <p className="text-slate-400 font-black uppercase tracking-widest text-sm">No classes assigned to you</p>
            <p className="text-slate-500 text-xs mt-2 max-w-xs text-center leading-relaxed">
              Contact your system administrator or Yang Rui to assign your classes to this account.
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
        <button 
          onClick={() => onNavigate('lesson')}
          className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl hover:border-indigo-500/30 transition-all text-left group"
        >
          <div className="bg-indigo-500/10 w-10 h-10 rounded-xl flex items-center justify-center mb-4 text-indigo-400">
            <Sparkles size={18} />
          </div>
          <h3 className="text-white font-black uppercase tracking-tight text-sm">AI Lesson Planner</h3>
          <p className="text-slate-500 text-[10px] mt-1 font-medium leading-relaxed">Generate Matatag-aligned lesson plans with AI.</p>
        </button>

        <button 
          onClick={() => onNavigate('attendance')}
          className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl hover:border-emerald-500/30 transition-all text-left group"
        >
          <div className="bg-emerald-500/10 w-10 h-10 rounded-xl flex items-center justify-center mb-4 text-emerald-400">
            <CalendarDays size={18} />
          </div>
          <h3 className="text-white font-black uppercase tracking-tight text-sm">Class Attendance</h3>
          <p className="text-slate-500 text-[10px] mt-1 font-medium leading-relaxed">Track daily student attendance and absences.</p>
        </button>

        <button 
          onClick={() => onNavigate('tests')}
          className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl hover:border-amber-500/30 transition-all text-left group"
        >
          <div className="bg-amber-500/10 w-10 h-10 rounded-xl flex items-center justify-center mb-4 text-amber-400">
            <ClipboardList size={18} />
          </div>
          <h3 className="text-white font-black uppercase tracking-tight text-sm">Test Analysis</h3>
          <p className="text-slate-500 text-[10px] mt-1 font-medium leading-relaxed">Perform item analysis on your test results.</p>
        </button>

        <button 
          onClick={() => onNavigate('adviser-summary')}
          className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl hover:border-violet-500/30 transition-all text-left group"
        >
          <div className="bg-violet-500/10 w-10 h-10 rounded-xl flex items-center justify-center mb-4 text-violet-400">
            <Layers size={18} />
          </div>
          <h3 className="text-white font-black uppercase tracking-tight text-sm">Grade Summary</h3>
          <p className="text-slate-500 text-[10px] mt-1 font-medium leading-relaxed">View consolidated grades for your sections.</p>
        </button>
      </div>
    </div>
  );
}
