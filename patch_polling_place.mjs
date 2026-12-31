import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /<p className="text-gray-500 font-semibold uppercase text-\[9px\]">DESIGNATED POLLING PLACE<\/p>\n\s*<h4 className="font-black text-sm text-gray-950 mt-0\.5">\{area\.name\}<\/h4>/;

const replacement = `<p className="text-gray-500 font-semibold uppercase text-[9px]">DESIGNATED POLLING PLACE</p>
                      <h4 className="font-black text-sm text-gray-950 mt-0.5">{area.name} (Grade {area.gradeLevel} - {area.sections.join(', ')})</h4>`;

content = content.replace(regex, replacement);

fs.writeFileSync(file, content, 'utf8');
