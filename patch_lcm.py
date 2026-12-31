with open('src/components/LoadComputationMatrix.tsx', 'r') as f:
    content = f.read()

content = content.replace("['Name:', p.displayName || 'N/A', 'Employee ID:', p.employeeNumber || 'N/A'],", "['Name:', p.displayName || 'N/A', 'Employee ID:', p.employeeNumber || 'N/A', 'Faculty ID:', p.facultyId || 'N/A'],")

content = content.replace("ID: {selectedTeacherProfile.employeeNumber || 'N/A'}", "ID: {selectedTeacherProfile.employeeNumber || 'N/A'} | Faculty ID: {selectedTeacherProfile.facultyId || 'N/A'}")

content = content.replace('<span className="font-mono text-slate-800">{p.employeeNumber || \'N/A\'}</span>', '<span className="font-mono text-slate-800">{p.employeeNumber || \'N/A\'}</span>\n                        <span className="font-mono text-slate-500 text-[10px] block mt-1">Faculty ID: {p.facultyId || \'N/A\'}</span>')

with open('src/components/LoadComputationMatrix.tsx', 'w') as f:
    f.write(content)
