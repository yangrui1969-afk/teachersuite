import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\{ id: 'tally', label: 'Summary of Votes Obtained', icon: BarChart3 \},\n\s*\{ id: 'tabulation', label: 'Electronic Tally Board per Polling Area', icon: LayoutDashboard \},\n\s*\{ id: 'election-returns', label: 'Electronic Tally for Election Returns', icon: FileText \},\n\s*\{ id: 'winners', label: 'Certified Winners', icon: Award \},\n\s*\{ id: 'oath', label: 'Oath of Office Certificates', icon: FileText \}/;

const replacement = `{ id: 'tally', label: 'Summary of Votes Obtained', icon: BarChart3 },
          { id: 'tabulation', label: 'Electronic Tally Board per Polling Area', icon: LayoutDashboard },
          { id: 'election-returns', label: 'Electronic Tally for Election Returns (Manual)', icon: FileText },
          { id: 'winners', label: 'Certified Winners', icon: Award },
          { id: 'oath', label: 'Oath of Office Certificates', icon: FileText }`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
}
