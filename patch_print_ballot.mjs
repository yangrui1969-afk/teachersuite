import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const replacement = `
      {/* PRINT PREVIEW OVERLAY MODAL */}
      <AnimatePresence>
        {isPrintModalOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50/95 backdrop-blur-md p-4 md:p-8 flex flex-col items-center select-none text-black">
            {/* Embedded Custom Stylesheet for Print Mode */}
            <style dangerouslySetInnerHTML={{__html: \`
              @media print {
                body * {
                  visibility: hidden !important;
                }
                .printable-pages, .printable-pages * {
                  visibility: visible !important;
                }
                .printable-pages {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 210mm !important;
                  background: white !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
                .no-print {
                  display: none !important;
                }
                @page {
                  size: A4;
                  margin: 0 !important;
                }
                .A4-sheet {
                  box-shadow: none !important;
                  border: none !important;
                  margin-bottom: 0 !important;
                  page-break-after: always !important;
                  break-after: page !important;
                }
              }
            \`}} />

            {/* Navigation / Control Sticky Bar */}
            <div className="no-print w-full max-w-[210mm] bg-white border border-slate-200 p-4 rounded-2xl text-slate-900 sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black flex items-center gap-2 truncate">
                  <Printer size={18} className="text-indigo-600 shrink-0" />
                  Official Ballot Print Preview (A4 - 4 per page)
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
                  We recommend printing <strong>{Math.ceil(allStudents.length / 4) || 1} pages</strong> for {allStudents.length || 0} registered voters.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                  <span className="text-xs text-slate-500 font-bold whitespace-nowrap">Pages:</span>
                  <input 
                    type="number" 
                    min={1} 
                    max={200}
                    value={printPages}
                    onChange={(e) => setPrintPages(Math.max(1, parseInt(e.target.value) || 1))}
                    className="bg-transparent text-slate-900 font-bold text-xs w-12 text-center outline-none"
                  />
                </div>
                <button 
                  onClick={handlePrintTrigger}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all whitespace-nowrap"
                >
                  <Printer size={14} /> Print Now
                </button>
                <button 
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
`;

const regex = /      \{\/\* PRINT PREVIEW OVERLAY MODAL \*\/\}[\s\S]*?<\/button>\n              <\/div>\n            <\/div>/m;

if (regex.test(content)) {
  content = content.replace(regex, replacement.trim());
  fs.writeFileSync(file, content, 'utf8');
  console.log("Ballot modal patched successfully.");
} else {
  console.log("Could not find ballot modal to patch.");
}
