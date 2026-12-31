import re

with open('src/components/UserManagement.tsx', 'r') as f:
    content = f.read()

# Default newPersonnel
content = content.replace("employeeNumber: '',", "employeeNumber: '',\n    facultyId: '',")

# Mapping new personnel
content = content.replace("employeeNumber: newPersonnel.employeeNumber || null,", "employeeNumber: newPersonnel.employeeNumber || null,\n        facultyId: newPersonnel.facultyId || null,")

# Default editForm
content = content.replace("employeeNumber: personnel.employeeNumber || '',", "employeeNumber: personnel.employeeNumber || '',\n                          facultyId: personnel.facultyId || '',")

# Mapping edit personnel
content = content.replace("employeeNumber: editForm.employeeNumber || null,", "employeeNumber: editForm.employeeNumber || null,\n        facultyId: editForm.facultyId || null,")

# Add input in Add modal
new_add_input = """<div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={newPersonnel.employeeNumber} onChange={(e) => setNewPersonnel({...newPersonnel, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Faculty ID</label>
                      <input type="text" value={newPersonnel.facultyId || ''} onChange={(e) => setNewPersonnel({...newPersonnel, facultyId: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>"""
content = content.replace("""<div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={newPersonnel.employeeNumber} onChange={(e) => setNewPersonnel({...newPersonnel, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>""", new_add_input)

# Add input in Edit modal
new_edit_input = """<div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={editForm.employeeNumber || ''} onChange={(e) => setEditForm({...editForm, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Faculty ID</label>
                      <input type="text" value={editForm.facultyId || ''} onChange={(e) => setEditForm({...editForm, facultyId: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>"""
content = content.replace("""<div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Employee Number</label>
                      <input type="text" value={editForm.employeeNumber || ''} onChange={(e) => setEditForm({...editForm, employeeNumber: e.target.value})} className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-sm text-white focus:outline-none focus:border-indigo-500" />
                    </div>""", new_edit_input)

# Add output in Details modal
new_details_output = """<div><span className="text-[10px] text-slate-500 uppercase font-black">Employee No:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.employeeNumber || 'N/A'}</span></div>
                      <div><span className="text-[10px] text-slate-500 uppercase font-black">Faculty ID:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.facultyId || 'N/A'}</span></div>"""
content = content.replace("""<div><span className="text-[10px] text-slate-500 uppercase font-black">Employee No:</span> <span className="text-sm font-bold text-slate-200">{selectedPersonnelDetail.employeeNumber || 'N/A'}</span></div>""", new_details_output)

with open('src/components/UserManagement.tsx', 'w') as f:
    f.write(content)
