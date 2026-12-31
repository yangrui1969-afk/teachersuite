import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let lines = fs.readFileSync(file, 'utf8').split('\n');

// Find the line with `))} ` around line 2400
for (let i = 2390; i < 2410; i++) {
  if (lines[i] && lines[i].includes('))}')) {
    // Check lines above
    if (lines[i-1].includes('</div>') && lines[i-2].includes('</div>') && lines[i-3].includes('</div>')) {
      // Remove line i-1
      lines.splice(i-1, 1);
      break;
    }
  }
}

fs.writeFileSync(file, lines.join('\n'), 'utf8');
console.log("Fixed divs 4");
