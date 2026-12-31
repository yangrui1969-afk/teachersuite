import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /      \{\/\* RENDER CONTENT BASED ON SUB-TAB \*\/\}/;

const replacement = `      {/* RENDER CONTENT BASED ON SUB-TAB */}
      <style dangerouslySetInnerHTML={{__html: \`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .printable-results, .printable-results * {
            visibility: visible !important;
            color: black !important;
          }
          .printable-results {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: white !important;
            margin: 0 !important;
            padding: 20mm !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            margin: 0 !important;
          }
          .bg-slate-900, .bg-slate-950, .bg-indigo-950\\/40, .bg-slate-950\\/80, .bg-slate-850\\/25 {
            background: transparent !important;
            background-color: transparent !important;
          }
          .border-slate-800, .border-slate-850\\/60, .border-slate-850\\/80, .border-slate-700 {
            border-color: #cbd5e1 !important;
          }
          .text-white, .text-slate-400, .text-indigo-400 {
            color: black !important;
          }
        }
      \`}} />`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Added Results print styles");
} else {
  console.log("Could not find Results RENDER block");
}
