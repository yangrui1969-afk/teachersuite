import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

content = content.replace(
  /                  <\/div>\n                  <\/div>\n                <\/div>\n              \}\)\}/g,
  '                  </div>\n                </div>\n              ))}'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Fixed divs 3");
