import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const newSection = `
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h3 className="text-lg font-black text-white mb-6">Election Board & Officials</h3>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">School Chairman of the Board</label>
            <select 
              value={config.schoolChairman || ''}
              onChange={(e) => setConfig({...config, schoolChairman: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Teacher...</option>
              {teachers?.map((t: any) => (
                <option key={t.uid} value={t.displayName}>{t.displayName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Precinct / Poll Chairman</label>
            <select 
              value={config.pollChairman || ''}
              onChange={(e) => setConfig({...config, pollChairman: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Teacher...</option>
              {teachers?.map((t: any) => (
                <option key={t.uid} value={t.displayName}>{t.displayName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Poll Clerk</label>
            <select 
              value={config.pollClerk || ''}
              onChange={(e) => setConfig({...config, pollClerk: e.target.value})}
              className="w-full bg-slate-950 border border-slate-800 text-white px-4 py-2.5 rounded-xl outline-none focus:border-indigo-500"
            >
              <option value="">Select Student...</option>
              {parsedStudents?.map((s: any) => (
                <option key={s.lrn || s.id} value={s.lastName ? s.lastName + ', ' + s.firstName : s.name}>{s.lastName ? s.lastName + ', ' + s.firstName : s.name} ({s.gradeLevel} - {s.section})</option>
              ))}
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
              {parsedStudents?.map((s: any) => (
                <option key={s.lrn || s.id} value={s.lastName ? s.lastName + ', ' + s.firstName : s.name}>{s.lastName ? s.lastName + ', ' + s.firstName : s.name} ({s.gradeLevel} - {s.section})</option>
              ))}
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
              {parsedStudents?.map((s: any) => (
                <option key={s.lrn || s.id} value={s.lastName ? s.lastName + ', ' + s.firstName : s.name}>{s.lastName ? s.lastName + ', ' + s.firstName : s.name} ({s.gradeLevel} - {s.section})</option>
              ))}
            </select>
          </div>
        </div>
      </div>
`;

content = content.replace('      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">\n        <h3 className="text-lg font-black text-white mb-6">Registered Parties</h3>', newSection + '\n      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">\n        <h3 className="text-lg font-black text-white mb-6">Registered Parties</h3>');

fs.writeFileSync(file, content, 'utf8');
