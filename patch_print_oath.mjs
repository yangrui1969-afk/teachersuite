import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const replacement = `
      {/* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL OATH OF OFFICE CERTIFICATE */}
      <AnimatePresence>
        {selectedOathWinner && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50/95 backdrop-blur-md p-4 md:p-8 flex flex-col items-center select-none text-black">
            {/* Embedded Custom Stylesheet for Certificate Print Mode */}
            <style dangerouslySetInnerHTML={{__html: \`
              @media print {
                body * {
                  visibility: hidden !important;
                }
                .printable-oath-pages, .printable-oath-pages * {
                  visibility: visible !important;
                }
                .printable-oath-pages {
                  position: absolute !important;
                  left: 0 !important;
                  top: 0 !important;
                  width: 210mm !important;
                  height: 297mm !important;
                  background: white !important;
                  margin: 0 !important;
                  padding: 0 !important;
                }
                .no-print {
                  display: none !important;
                }
                @page {
                  size: A4 portrait;
                  margin: 0 !important;
                }
              }
            \`}} />

            {/* Sticky Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-white border border-slate-200 p-4 rounded-2xl text-slate-900 sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-black flex items-center gap-2 truncate">
                  <Award size={18} className="text-amber-500 shrink-0" />
                  Print Preview: Oath of Office
                </h3>
                <p className="text-[10px] text-slate-500 mt-0.5 hidden sm:block">
                  Official certificate layout formatted for crisp high-resolution A4 printing.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <button 
                  onClick={printOath}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all whitespace-nowrap"
                >
                  <Printer size={14} /> Print Certificate
                </button>
                <button 
                  onClick={() => setSelectedOathWinner(null)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
`;

const regex = /      \{\/\* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL OATH OF OFFICE CERTIFICATE \*\/\}[\s\S]*?<\/button>\n              <\/div>\n            <\/div>/m;

if (regex.test(content)) {
  content = content.replace(regex, replacement.trim());
  fs.writeFileSync(file, content, 'utf8');
  console.log("Oath modal patched successfully.");
} else {
  console.log("Could not find oath modal to patch.");
}
