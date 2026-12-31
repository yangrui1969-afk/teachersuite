import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const replacement = `
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Clerk</label>
            <select 
              value={config.pollClerk || ''}
              onChange={(e) => setConfig({...config, pollClerk: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Third Member</label>
            <select 
              value={config.thirdMember || ''}
              onChange={(e) => setConfig({...config, thirdMember: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Watcher</label>
            <select 
              value={config.pollWatcher || ''}
              onChange={(e) => setConfig({...config, pollWatcher: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'].map(grade => {
                const studentsInGrade = parsedStudents?.filter((s: any) => s.gradeLevel === grade || s.gradeLevel === grade.replace('Grade ', '')) || [];
                if (studentsInGrade.length === 0) return null;
                return (
                  <optgroup key={grade} label={grade}>
                    {studentsInGrade.map((s: any) => {
                      const name = s.lastName ? s.lastName + ', ' + s.firstName : s.name;
                      return <option key={s.lrn || s.id} value={name}>{name} ({s.section})</option>
                    })}
                  </optgroup>
                );
              })}
            </select>
          </div>
`;

const regex = /          <div>\n            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Clerk<\/label>[\s\S]*?<\/select>\n          <\/div>\n        <\/div>/;

content = content.replace(regex, replacement.trim() + '\n        </div>');

fs.writeFileSync(file, content, 'utf8');
