import React from 'react';
import { X, Layers } from 'lucide-react';

export const MatrixModal = ({ 
  isOpen, 
  onClose, 
  kinderSections = [],
  elementarySections = [],
  jhsSections = [], 
  shsSections = [], 
  kinderGradedSubjects = [],
  elementaryGradedSubjects = [],
  jhsGradedSubjects = [], 
  shsGradedSubjects = [], 
  templates, 
  setTemplates, 
  handleCreateTemplateFromPreset,
  isLocked,
  showNotice,
  KINDER_SUBJECTS = [],
  ELEM_SUBJECTS = [],
  JHS_SUBJECTS = [],
  SHS_SUBJECTS = []
}: any) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm p-6 overflow-auto">
      <div className="bg-slate-950 border border-slate-800 rounded-3xl p-8 max-w-[95vw] mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Layers size={22} className="text-indigo-400" />
            Section-Subject Teacher Matrix
          </h2>
          <button
            onClick={onClose}
            className="p-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-xl transition-all cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* KINDER MATRIX */}
        {kinderSections.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800/50"></div>
              <span className="text-[10px] font-black text-pink-400/80 uppercase tracking-[0.2em]">Kindergarten (Kinder)</span>
              <div className="h-px flex-1 bg-slate-800/50"></div>
            </div>
            <div className="overflow-auto max-h-[70vh] w-full border border-slate-800 rounded-2xl bg-slate-950/50 custom-scrollbar relative">
              <table className="w-full text-left text-sm whitespace-nowrap border-separate border-spacing-0">
                <thead className="sticky top-0 z-30">
                  <tr className="bg-slate-900 border-b border-slate-800 font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                    <th className="p-4 font-bold sticky top-0 left-0 bg-slate-900 z-40 border-r border-b border-slate-800 shadow-[2px_2px_5px_rgba(0,0,0,0.3)]">Section</th>
                    {kinderGradedSubjects.map((subj: string) => (
                      <th key={subj} className="p-4 font-bold text-center border-r border-b border-slate-800/50 min-w-[150px] bg-slate-900 sticky top-0 z-30">{subj}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {kinderSections.map((section: string) => (
                    <tr key={section} className="hover:bg-slate-900/40 transition-colors">
                      <td className="p-4 font-bold text-white sticky left-0 bg-slate-950/95 backdrop-blur-md z-10 border-r border-slate-800 shadow-[2px_0_5px_rgba(0,0,0,0.2)]">
                        {section}
                      </td>
                      {kinderGradedSubjects.map((subj: string) => {
                        const template = templates.find((t: any) => {
                          if (t.type !== 'graded') return false;
                          if (t.subject.trim().toLowerCase() !== subj.trim().toLowerCase()) return false;
                          if (t.gradeSection !== section) return false;
                          return true;
                        });
                        
                        if (!template) {
                          return (
                            <td key={subj} className="p-4 text-center">
                              {!isLocked && (
                                <button
                                  onClick={() => {
                                    const preset = KINDER_SUBJECTS.find((p: any) => p.name.trim().toLowerCase() === subj.trim().toLowerCase());
                                    if (preset) {
                                      handleCreateTemplateFromPreset(preset, section);
                                    } else {
                                      const newId = `custom-${subj.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
                                      setTemplates((prev: any) => [...prev, {
                                        id: newId,
                                        type: 'graded',
                                        subject: subj,
                                        gradeSection: section,
                                        color: 'sky',
                                        maxRecurrence: 4,
                                        durationMode: '1h'
                                      }]);
                                      showNotice(`Added ${subj} tile for ${section}`);
                                    }
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-500 hover:text-indigo-400 rounded-lg transition-all cursor-pointer font-bold uppercase tracking-widest"
                                >
                                  + Add
                                </button>
                              )}
                              {isLocked && <span className="text-slate-900 font-mono text-[10px]">-</span>}
                            </td>
                          );
                        }
                        
                        return (
                          <td key={subj} className="p-2 text-center">
                            <div className="flex flex-col gap-1.5 min-w-[140px]">
                              <div className="relative group">
                                <input
                                  type="text"
                                  list="teacher-list"
                                  value={template.teacher || ''}
                                  placeholder="Assign Teacher"
                                  onChange={(e) => {
                                    const newTeacher = e.target.value;
                                    setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: newTeacher } : t));
                                  }}
                                  className={`w-full rounded-lg px-2 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all outline-none focus:ring-1 focus:ring-indigo-500/50 ${
                                    template.teacher && template.teacher.trim() 
                                      ? 'bg-slate-900/50 text-slate-200 border border-slate-800/50 hover:border-slate-700' 
                                      : 'bg-slate-950/50 text-slate-700 border border-slate-900 hover:border-slate-800 italic font-mono'
                                  }`}
                                />
                                {!isLocked && template.teacher && (
                                  <button
                                    onClick={() => setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: '' } : t))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-450 transition-all cursor-pointer"
                                    title="Clear teacher"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ELEMENTARY MATRIX */}
        {elementarySections.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800/50"></div>
              <span className="text-[10px] font-black text-emerald-400/80 uppercase tracking-[0.2em]">Elementary</span>
              <div className="h-px flex-1 bg-slate-800/50"></div>
            </div>
            <div className="overflow-auto max-h-[70vh] w-full border border-slate-800 rounded-2xl bg-slate-950/50 custom-scrollbar relative">
              <table className="w-full text-left text-sm whitespace-nowrap border-separate border-spacing-0">
                <thead className="sticky top-0 z-30">
                  <tr className="bg-slate-900 border-b border-slate-800 font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                    <th className="p-4 font-bold sticky top-0 left-0 bg-slate-900 z-40 border-r border-b border-slate-800 shadow-[2px_2px_5px_rgba(0,0,0,0.3)]">Section</th>
                    {elementaryGradedSubjects.map((subj: string) => (
                      <th key={subj} className="p-4 font-bold text-center border-r border-b border-slate-800/50 min-w-[150px] bg-slate-900 sticky top-0 z-30">{subj}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {elementarySections.map((section: string) => (
                    <tr key={section} className="hover:bg-slate-900/40 transition-colors">
                      <td className="p-4 font-bold text-white sticky left-0 bg-slate-950/95 backdrop-blur-md z-10 border-r border-slate-800 shadow-[2px_0_5px_rgba(0,0,0,0.2)]">
                        {section}
                      </td>
                      {elementaryGradedSubjects.map((subj: string) => {
                        const template = templates.find((t: any) => {
                          if (t.type !== 'graded') return false;
                          if (t.subject.trim().toLowerCase() !== subj.trim().toLowerCase()) return false;
                          if (t.gradeSection !== section) return false;
                          return true;
                        });
                        
                        if (!template) {
                          return (
                            <td key={subj} className="p-4 text-center">
                              {!isLocked && (
                                <button
                                  onClick={() => {
                                    const preset = ELEM_SUBJECTS.find((p: any) => p.name.trim().toLowerCase() === subj.trim().toLowerCase());
                                    if (preset) {
                                      handleCreateTemplateFromPreset(preset, section);
                                    } else {
                                      const newId = `custom-${subj.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
                                      setTemplates((prev: any) => [...prev, {
                                        id: newId,
                                        type: 'graded',
                                        subject: subj,
                                        gradeSection: section,
                                        color: 'sky',
                                        maxRecurrence: 4,
                                        durationMode: '1h'
                                      }]);
                                      showNotice(`Added ${subj} tile for ${section}`);
                                    }
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-500 hover:text-indigo-400 rounded-lg transition-all cursor-pointer font-bold uppercase tracking-widest"
                                >
                                  + Add
                                </button>
                              )}
                              {isLocked && <span className="text-slate-900 font-mono text-[10px]">-</span>}
                            </td>
                          );
                        }
                        
                        return (
                          <td key={subj} className="p-2 text-center">
                            <div className="flex flex-col gap-1.5 min-w-[140px]">
                              <div className="relative group">
                                <input
                                  type="text"
                                  list="teacher-list"
                                  value={template.teacher || ''}
                                  placeholder="Assign Teacher"
                                  onChange={(e) => {
                                    const newTeacher = e.target.value;
                                    setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: newTeacher } : t));
                                  }}
                                  className={`w-full rounded-lg px-2 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all outline-none focus:ring-1 focus:ring-indigo-500/50 ${
                                    template.teacher && template.teacher.trim() 
                                      ? 'bg-slate-900/50 text-slate-200 border border-slate-800/50 hover:border-slate-700' 
                                      : 'bg-slate-950/50 text-slate-700 border border-slate-900 hover:border-slate-800 italic font-mono'
                                  }`}
                                />
                                {!isLocked && template.teacher && (
                                  <button
                                    onClick={() => setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: '' } : t))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-450 transition-all cursor-pointer"
                                    title="Clear teacher"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* JHS MATRIX */}
        {jhsSections.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800/50"></div>
              <span className="text-[10px] font-black text-indigo-400/80 uppercase tracking-[0.2em]">Junior High School (Grades 7-10)</span>
              <div className="h-px flex-1 bg-slate-800/50"></div>
            </div>
            <div className="overflow-auto max-h-[70vh] w-full border border-slate-800 rounded-2xl bg-slate-950/50 custom-scrollbar relative">
              <table className="w-full text-left text-sm whitespace-nowrap border-separate border-spacing-0">
                <thead className="sticky top-0 z-30">
                  <tr className="bg-slate-900 border-b border-slate-800 font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                    <th className="p-4 font-bold sticky top-0 left-0 bg-slate-900 z-40 border-r border-b border-slate-800 shadow-[2px_2px_5px_rgba(0,0,0,0.3)]">Section</th>
                    {jhsGradedSubjects.map((subj: string) => (
                      <th key={subj} className="p-4 font-bold text-center border-r border-b border-slate-800/50 min-w-[150px] bg-slate-900 sticky top-0 z-30">{subj}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {jhsSections.map((section: string) => (
                    <tr key={section} className="hover:bg-slate-900/40 transition-colors">
                      <td className="p-4 font-bold text-white sticky left-0 bg-slate-950/95 backdrop-blur-md z-10 border-r border-slate-800 shadow-[2px_0_5px_rgba(0,0,0,0.2)]">
                        {section}
                      </td>
                      {jhsGradedSubjects.map((subj: string) => {
                        const template = templates.find((t: any) => {
                          if (t.type !== 'graded') return false;
                          if (t.subject.trim().toLowerCase() !== subj.trim().toLowerCase()) return false;
                          if (t.gradeSection !== section) return false;
                          if (t.level && t.level !== 'JHS') return false; // Filter JHS
                          return true;
                        });
                        
                        if (!template) {
                          return (
                            <td key={subj} className="p-4 text-center">
                              {!isLocked && (
                                <button
                                  onClick={() => {
                                    const preset = JHS_SUBJECTS.find((p: any) => p.name.trim().toLowerCase() === subj.trim().toLowerCase());
                                    if (preset) {
                                      handleCreateTemplateFromPreset(preset, section);
                                    } else {
                                      const newId = `custom-${subj.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
                                      setTemplates((prev: any) => [...prev, {
                                        id: newId,
                                        type: 'graded',
                                        subject: subj,
                                        gradeSection: section,
                                        level: 'JHS',
                                        color: 'sky',
                                        maxRecurrence: 4,
                                        durationMode: '1h'
                                      }]);
                                      showNotice(`Added ${subj} tile for ${section}`);
                                    }
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-500 hover:text-indigo-400 rounded-lg transition-all cursor-pointer font-bold uppercase tracking-widest"
                                >
                                  + Add
                                </button>
                              )}
                              {isLocked && <span className="text-slate-900 font-mono text-[10px]">-</span>}
                            </td>
                          );
                        }
                        
                        const isTle = subj.toUpperCase().includes('TLE');
                        
                        return (
                          <td key={subj} className="p-2 text-center">
                            <div className="flex flex-col gap-1.5 min-w-[140px]">
                              <div className="relative group">
                                <input
                                  type="text"
                                  list="teacher-list"
                                  value={template.teacher || ''}
                                  placeholder="Assign Teacher"
                                  onChange={(e) => {
                                    const newTeacher = e.target.value;
                                    setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: newTeacher } : t));
                                  }}
                                  className={`w-full rounded-lg px-2 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all outline-none focus:ring-1 focus:ring-indigo-500/50 ${
                                    template.teacher && template.teacher.trim() 
                                      ? 'bg-slate-900/50 text-slate-200 border border-slate-800/50 hover:border-slate-700' 
                                      : 'bg-slate-950/50 text-slate-700 border border-slate-900 hover:border-slate-800 italic font-mono'
                                  }`}
                                />
                                {!isLocked && template.teacher && (
                                  <button
                                    onClick={() => setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: '' } : t))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-450 transition-all cursor-pointer"
                                    title="Clear teacher"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                              {isTle && (
                                <div className="relative group">
                                  <input
                                    type="text"
                                    list="teacher-list"
                                    value={template.teacher2 || ''}
                                    placeholder="Co-Teacher"
                                    onChange={(e) => {
                                      const newTeacher = e.target.value;
                                      setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher2: newTeacher } : t));
                                    }}
                                    className={`w-full rounded-lg px-2 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all outline-none focus:ring-1 focus:ring-indigo-500/50 ${
                                      template.teacher2 && template.teacher2.trim() 
                                        ? 'bg-slate-900/30 text-slate-400 border border-slate-800/30 hover:border-slate-700' 
                                        : 'bg-slate-950/30 text-slate-800 border border-slate-900 hover:border-slate-800 italic font-mono'
                                    }`}
                                  />
                                  {!isLocked && template.teacher2 && (
                                    <button
                                      onClick={() => setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher2: '' } : t))}
                                      className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-slate-700 hover:text-rose-450 transition-all cursor-pointer"
                                      title="Clear co-teacher"
                                    >
                                      <X size={10} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SHS MATRIX */}
        {shsSections.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-800/50"></div>
              <span className="text-[10px] font-black text-amber-400/80 uppercase tracking-[0.2em]">Senior High School (Grades 11-12)</span>
              <div className="h-px flex-1 bg-slate-800/50"></div>
            </div>
            <div className="overflow-auto max-h-[70vh] w-full border border-slate-800 rounded-2xl bg-slate-950/50 custom-scrollbar relative">
              <table className="w-full text-left text-sm whitespace-nowrap border-separate border-spacing-0">
                <thead className="sticky top-0 z-30">
                  <tr className="bg-slate-900 border-b border-slate-800 font-mono text-[10px] text-slate-400 uppercase tracking-widest">
                    <th className="p-4 font-bold sticky top-0 left-0 bg-slate-900 z-40 border-r border-b border-slate-800 shadow-[2px_2px_5px_rgba(0,0,0,0.3)]">Section</th>
                    {shsGradedSubjects.map((subj: string) => (
                      <th key={subj} className="p-4 font-bold text-center border-r border-b border-slate-800/50 min-w-[150px] bg-slate-900 sticky top-0 z-30">{subj}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {shsSections.map((section: string) => (
                    <tr key={section} className="hover:bg-slate-900/40 transition-colors">
                      <td className="p-4 font-bold text-white sticky left-0 bg-slate-950/95 backdrop-blur-md z-10 border-r border-slate-800 shadow-[2px_0_5px_rgba(0,0,0,0.2)]">
                        {section}
                      </td>
                      {shsGradedSubjects.map((subj: string) => {
                        const template = templates.find((t: any) => {
                          if (t.type !== 'graded') return false;
                          if (t.subject.trim().toLowerCase() !== subj.trim().toLowerCase()) return false;
                          if (t.gradeSection !== section) return false;
                          if (t.level && t.level !== 'SHS') return false; // Filter SHS
                          return true;
                        });
                        
                        if (!template) {
                          return (
                            <td key={subj} className="p-4 text-center">
                              {!isLocked && (
                                <button
                                  onClick={() => {
                                    const preset = SHS_SUBJECTS.find((p: any) => p.name.trim().toLowerCase() === subj.trim().toLowerCase());
                                    if (preset) {
                                      handleCreateTemplateFromPreset(preset, section);
                                    } else {
                                      const newId = `custom-${subj.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}`;
                                      setTemplates((prev: any) => [...prev, {
                                        id: newId,
                                        type: 'graded',
                                        subject: subj,
                                        gradeSection: section,
                                        level: 'SHS',
                                        color: 'sky',
                                        maxRecurrence: 4,
                                        durationMode: '1h'
                                      }]);
                                      showNotice(`Added ${subj} tile for ${section}`);
                                    }
                                  }}
                                  className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-[9px] text-slate-500 hover:text-indigo-400 rounded-lg transition-all cursor-pointer font-bold uppercase tracking-widest"
                                >
                                  + Add
                                </button>
                              )}
                              {isLocked && <span className="text-slate-900 font-mono text-[10px]">-</span>}
                            </td>
                          );
                        }
                        
                        return (
                          <td key={subj} className="p-2 text-center">
                            <div className="flex flex-col gap-1.5 min-w-[140px]">
                              <div className="relative group">
                                <input
                                  type="text"
                                  list="teacher-list"
                                  value={template.teacher || ''}
                                  placeholder="Assign Teacher"
                                  onChange={(e) => {
                                    const newTeacher = e.target.value;
                                    setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: newTeacher } : t));
                                  }}
                                  className={`w-full rounded-lg px-2 py-1.5 text-[10px] uppercase font-bold tracking-widest transition-all outline-none focus:ring-1 focus:ring-indigo-500/50 ${
                                    template.teacher && template.teacher.trim() 
                                      ? 'bg-slate-900/50 text-slate-200 border border-slate-800/50 hover:border-slate-700' 
                                      : 'bg-slate-950/50 text-slate-700 border border-slate-900 hover:border-slate-800 italic font-mono'
                                  }`}
                                />
                                {!isLocked && template.teacher && (
                                  <button
                                    onClick={() => setTemplates((prev: any) => prev.map((t: any) => t.id === template.id ? { ...t, teacher: '' } : t))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 text-slate-600 hover:text-rose-450 transition-all cursor-pointer"
                                    title="Clear teacher"
                                  >
                                    <X size={10} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
