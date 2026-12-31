import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const replacement = `
      {/* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL VOTERS REGISTRY */}
      <AnimatePresence>
        {isPrintRegistryOpen && (
          <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50/95 backdrop-blur-md p-4 md:p-8 flex flex-col items-center select-none text-black">
            {/* Embedded Custom Stylesheet for Print Mode */}
            <style dangerouslySetInnerHTML={{__html: \`
              @media print {
                body * {
                  visibility: hidden !important;
                }
                .printable-voters-pages, .printable-voters-pages * {
                  visibility: visible !important;
                }
                .printable-voters-pages {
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

            {/* Sticky Navigation/Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-white border border-slate-200 p-4 rounded-2xl text-slate-900 sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black flex items-center gap-2 truncate">
                  <Printer size={18} className="text-indigo-600 shrink-0" />
                  Official Voter Registry Print Preview
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5 hidden sm:block">
                  Ready to print signature sign-in lists formatted in professional high density A4 page layout.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <select 
                  value={printAreaId}
                  onChange={(e) => setPrintAreaId(e.target.value)}
                  className="bg-slate-50 text-slate-900 font-bold text-xs p-2 rounded-xl border border-slate-200 outline-none max-w-[250px] truncate"
                >
                  <option value="">All Polling Areas ({pollAreaList.length})</option>
                  {pollAreaList.map(area => (
                    <option key={area.id} value={area.id}>{area.name}</option>
                  ))}
                </select>
                <button 
                  onClick={handlePrintRegistry}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md transition-all whitespace-nowrap"
                >
                  <Printer size={14} /> Print Registry
                </button>
                <button 
                  onClick={() => setIsPrintRegistryOpen(false)}
                  className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Print Settings Warning Tip */}
            <div className="no-print w-full max-w-[210mm] bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl text-[11px] flex gap-2 items-start mb-6">
              <AlertCircle size={16} className="text-amber-600 flex-none mt-0.5" />
`;

const regex = /      \{\/\* PRINT PREVIEW OVERLAY MODAL FOR OFFICIAL VOTERS REGISTRY \*\/\}[\s\S]*?<AlertCircle size=\{16\} className="text-amber-400 flex-none mt-0.5" \/>/m;

if (regex.test(content)) {
  content = content.replace(regex, replacement.trim());
  fs.writeFileSync(file, content, 'utf8');
  console.log("Registry modal patched successfully.");
} else {
  console.log("Could not find registry modal to patch.");
}
