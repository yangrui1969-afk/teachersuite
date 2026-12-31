import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

// Replace tally wrapper
content = content.replace(
  /\{resultsSubTab === 'tally' && \(\n\s*<div className="space-y-6">/g,
  `{resultsSubTab === 'tally' && (
        <div className="space-y-6 printable-results">
          {/* Print Header */}
          <div className="hidden print:block text-center border-b-2 border-black pb-3 mb-6">
            <h5 className="font-bold text-[10px] tracking-widest text-gray-500 uppercase leading-none">Republic of the Philippines</h5>
            <h4 className="font-extrabold text-[12px] tracking-wide text-gray-800 uppercase my-1">Department of Education</h4>
            <h3 className="font-black text-[14px] uppercase text-black leading-tight tracking-normal">SUMMARY OF VOTES OBTAINED</h3>
            <div className="flex justify-between items-center text-[9px] text-gray-500 font-mono mt-2 font-bold px-4">
              <span>ORGANIZATION: {config?.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}</span>
              <span>SCHOOL YEAR: {config?.academicYear || '2025-2026'}</span>
            </div>
          </div>`
);

// Replace tabulation wrapper
content = content.replace(
  /\{resultsSubTab === 'tabulation' && \(\n\s*<div className="space-y-8">/g,
  `{resultsSubTab === 'tabulation' && (
        <div className="space-y-8 printable-results">
          {/* Print Header */}
          <div className="hidden print:block text-center border-b-2 border-black pb-3 mb-6">
            <h5 className="font-bold text-[10px] tracking-widest text-gray-500 uppercase leading-none">Republic of the Philippines</h5>
            <h4 className="font-extrabold text-[12px] tracking-wide text-gray-800 uppercase my-1">Department of Education</h4>
            <h3 className="font-black text-[14px] uppercase text-black leading-tight tracking-normal">ELECTRONIC TALLY BOARD PER POLLING AREA</h3>
            <div className="flex justify-between items-center text-[9px] text-gray-500 font-mono mt-2 font-bold px-4">
              <span>ORGANIZATION: {config?.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}</span>
              <span>SCHOOL YEAR: {config?.academicYear || '2025-2026'}</span>
            </div>
          </div>`
);

// Replace election-returns wrapper
content = content.replace(
  /\{resultsSubTab === 'election-returns' && \(\n\s*<div className="space-y-8">/g,
  `{resultsSubTab === 'election-returns' && (
        <div className="space-y-8 printable-results">
          {/* Print Header */}
          <div className="hidden print:block text-center border-b-2 border-black pb-3 mb-6">
            <h5 className="font-bold text-[10px] tracking-widest text-gray-500 uppercase leading-none">Republic of the Philippines</h5>
            <h4 className="font-extrabold text-[12px] tracking-wide text-gray-800 uppercase my-1">Department of Education</h4>
            <h3 className="font-black text-[14px] uppercase text-black leading-tight tracking-normal">ELECTRONIC TALLY FOR ELECTION RETURNS</h3>
            <div className="flex justify-between items-center text-[9px] text-gray-500 font-mono mt-2 font-bold px-4">
              <span>ORGANIZATION: {config?.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}</span>
              <span>SCHOOL YEAR: {config?.academicYear || '2025-2026'}</span>
            </div>
          </div>`
);

// Replace winners wrapper
content = content.replace(
  /\{resultsSubTab === 'winners' && \(\n\s*<div className="space-y-6">/g,
  `{resultsSubTab === 'winners' && (
        <div className="space-y-6 printable-results">
          {/* Print Header */}
          <div className="hidden print:block text-center border-b-2 border-black pb-3 mb-6">
            <h5 className="font-bold text-[10px] tracking-widest text-gray-500 uppercase leading-none">Republic of the Philippines</h5>
            <h4 className="font-extrabold text-[12px] tracking-wide text-gray-800 uppercase my-1">Department of Education</h4>
            <h3 className="font-black text-[14px] uppercase text-black leading-tight tracking-normal">CERTIFIED WINNERS (FOR PROCLAMATION)</h3>
            <div className="flex justify-between items-center text-[9px] text-gray-500 font-mono mt-2 font-bold px-4">
              <span>ORGANIZATION: {config?.eventName || 'SUPREME SECONDARY LEARNER GOVERNMENT'}</span>
              <span>SCHOOL YEAR: {config?.academicYear || '2025-2026'}</span>
            </div>
          </div>`
);

fs.writeFileSync(file, content, 'utf8');
console.log("Patched printable-results classes");
