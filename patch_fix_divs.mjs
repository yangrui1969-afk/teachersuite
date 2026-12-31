import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

// I will just find the `))} </div> </div>` part and ensure it's correct.
// Currently it is:
//                  </div>
//                  </div>
//                </div>
//              ))}
// Let's look at the surrounding code for map area.voters or pollAreaList.map

content = content.replace(
  /                  <\/div>\n                  <\/div>\n                <\/div>\n              \}\)\}/,
  '                </div>\n              ))}'
);

fs.writeFileSync(file, content, 'utf8');
console.log("Fixed divs");
