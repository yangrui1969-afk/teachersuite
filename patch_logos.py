import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

# Find the Official Logos & Identity section
target = """<div className="space-y-4 md:col-span-2 border-t border-slate-800 pt-6">
              <label className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">Official Logos & Identity</label>
              <p className="text-[11px] text-slate-400 mb-4">
                Upload official school and department logos to be used in report headers, official documents, and transcripts.
              </p>"""

replacement = """<div className="space-y-4 md:col-span-2 border-t border-slate-800 pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-xs font-black text-indigo-400 uppercase tracking-widest block mb-1">Official Logos & Identity</label>
                  <p className="text-[11px] text-slate-400">
                    Upload official school and department logos to be used in report headers, official documents, and transcripts.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={savingProfile}
                    onClick={handleSaveSchoolProfile}
                    className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-2 rounded-xl text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-indigo-900/20 active:scale-95 disabled:opacity-50"
                  >
                    <Save size={14} />
                    <span>{savingProfile ? 'Saving...' : 'Save Logos'}</span>
                  </button>
                </div>
              </div>"""

content = content.replace(target, replacement)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
