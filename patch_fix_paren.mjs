import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(/\)\)\)\}/g, '))}');

fs.writeFileSync(file, content, 'utf8');
