import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

// Ballot Modal
content = content.replace(
  /<div className="fixed inset-0 z-50 overflow-y-auto bg-slate-50\/95 backdrop-blur-md p-4 md:p-8 flex flex-col items-center select-none text-black">\n\s*\{\/\* Embedded Custom Stylesheet for Print Mode \*\/\}/g,
  '<div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/95 backdrop-blur-md p-4 md:p-8 flex flex-col items-center select-none text-black">\n            {/* Embedded Custom Stylesheet for Print Mode */}'
);

const ballotHeaderRegex = /\{\/\* Navigation \/ Control Sticky Bar \*\/\}[\s\S]*?<\/div>\n            <\/div>/;
const ballotHeaderReplacement = `{/* Navigation / Control Sticky Bar */}
            <div className="no-print w-full max-w-[210mm] bg-slate-900 border border-slate-800 p-4 rounded-2xl text-white sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black flex items-center gap-2 truncate">
                  <Printer size={18} className="text-indigo-400 shrink-0" />
                  Official Ballot Print Preview (A4 - 4 per page)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5 hidden sm:block">
                  We recommend printing <strong>{Math.ceil(allStudents.length / 4) || 1} pages</strong> for {allStudents.length || 0} registered voters.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <div className="flex items-center gap-1.5 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800">
                  <span className="text-xs text-slate-400 font-bold whitespace-nowrap">Pages:</span>
                  <input 
                    type="number" 
                    min={1} 
                    max={200}
                    value={printPages}
                    onChange={(e) => setPrintPages(Math.max(1, parseInt(e.target.value) || 1))}
                    className="bg-transparent text-white font-bold text-xs w-12 text-center outline-none"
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
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>`;

content = content.replace(ballotHeaderRegex, ballotHeaderReplacement);

// Registry Modal
const registryHeaderRegex = /\{\/\* Sticky Navigation\/Control Bar \*\/\}[\s\S]*?<\/div>\n            <\/div>/;
const registryHeaderReplacement = `{/* Sticky Navigation/Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-slate-900 border border-slate-800 p-4 rounded-2xl text-white sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black flex items-center gap-2 truncate">
                  <Printer size={18} className="text-indigo-400 shrink-0" />
                  Official Voter Registry Print Preview
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5 hidden sm:block">
                  Ready to print signature sign-in lists formatted in professional high density A4 page layout.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-start md:justify-end shrink-0">
                <select 
                  value={printAreaId}
                  onChange={(e) => setPrintAreaId(e.target.value)}
                  className="bg-slate-950 text-white font-bold text-xs p-2 rounded-xl border border-slate-800 outline-none max-w-[250px] truncate"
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
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>`;

content = content.replace(registryHeaderRegex, registryHeaderReplacement);

// Warning tip
const warningTipRegex = /<div className="no-print w-full max-w-\[210mm\] bg-amber-50 border border-amber-200 text-amber-800 p-3 rounded-xl text-\[11px\] flex gap-2 items-start mb-6">\n\s*<AlertCircle size=\{16\} className="text-amber-600 flex-none mt-0\.5" \/>/;
const warningTipReplacement = `<div className="no-print w-full max-w-[210mm] bg-amber-500/10 border border-amber-500/20 text-amber-300 p-3 rounded-xl text-[11px] flex gap-2 items-start mb-6">
              <AlertCircle size={16} className="text-amber-400 flex-none mt-0.5" />`;

content = content.replace(warningTipRegex, warningTipReplacement);


// Oath Modal
const oathHeaderRegex = /\{\/\* Sticky Control Bar \*\/\}[\s\S]*?<\/div>\n            <\/div>/;
const oathHeaderReplacement = `{/* Sticky Control Bar */}
            <div className="no-print w-full max-w-[210mm] bg-slate-900 border border-slate-800 p-4 rounded-2xl text-white sticky top-0 z-20 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6 shadow-xl">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-black flex items-center gap-2 truncate">
                  <Award size={18} className="text-amber-400 shrink-0" />
                  Print Preview: Oath of Office
                </h3>
                <p className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">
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
                  className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl transition-all"
                >
                  <X size={16} />
                </button>
              </div>
            </div>`;

content = content.replace(oathHeaderRegex, oathHeaderReplacement);


fs.writeFileSync(file, content, 'utf8');
