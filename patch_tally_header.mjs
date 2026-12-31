import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\{resultsSubTab === 'tally' && \(\n\s*<div className="space-y-6">/;

const replacement = `{resultsSubTab === 'tally' && (
        <div className="space-y-6">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 no-print">
            <h4 className="text-sm font-bold text-white mb-2">Summary of Votes Obtained</h4>
            <p className="text-xs text-slate-400">
              The real-time summary of votes obtained by candidates across all polling areas.
            </p>
          </div>`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Patched tally header");
} else {
  console.log("Failed to patch tally header");
}
