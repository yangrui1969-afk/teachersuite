import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /<label className="text-xs font-bold text-slate-400 uppercase mb-1\.5 block">Precinct \/ Poll Chairman<\/label>/g,
  '<label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Assigned Chairman of the Polling Area</label>'
);

content = content.replace(
  /<label className="text-xs font-bold text-slate-400 uppercase mb-1\.5 block">School Chairman of the Board<\/label>/g,
  '<label className="text-xs font-bold text-slate-400 uppercase mb-1.5 block">Teacher assigned as Chairman of the Board of Election</label>'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Settings labels patched");
