import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const insertPos = content.indexOf("{resultsSubTab === 'winners' && (");

const newBlock = `      {resultsSubTab === 'election-returns' && (
        <div className="space-y-8">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h4 className="text-sm font-bold text-white mb-2">Electronic Tally for Election Returns</h4>
            <p className="text-xs text-slate-400">
              Input the manual summary of votes obtained for each candidate per Polling Area. This is used to encode manual Election Returns if voting was done on paper.
            </p>
          </div>

          <div className="space-y-6">
            {pollAreaList.map(area => (
              <div key={area.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
                <h4 className="text-sm font-black text-indigo-400 uppercase tracking-widest border-b border-slate-800 pb-3 mb-4">
                  {area.name}
                </h4>
                
                <div className="grid grid-cols-1 gap-6">
                  {positions.sort((a: any, b: any) => a.order - b.order).map((pos: any) => {
                    const posCandidates = candidates.filter((c: any) => c.positionId === pos.id);
                    if (posCandidates.length === 0) return null;
                    return (
                      <div key={pos.id} className="border border-slate-800 rounded-xl overflow-hidden">
                        <div className="bg-slate-950 px-4 py-2 border-b border-slate-800">
                          <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{pos.name}</h5>
                        </div>
                        <div className="divide-y divide-slate-800">
                          {posCandidates.map((cand: any) => {
                            const student = allStudents.find((s: any) => s.id === cand.studentId);
                            if (!student) return null;
                            const manualVal = (manualReturns && manualReturns[area.id] && manualReturns[area.id][cand.id]) || 0;
                            return (
                              <div key={cand.id} className="flex justify-between items-center p-3 hover:bg-slate-800/30">
                                <div className="flex-1">
                                  <h6 className="text-xs font-bold text-white">{student.lastName.toUpperCase()}, {student.firstName}</h6>
                                  <p className="text-[10px] text-slate-500 uppercase">{cand.party}</p>
                                </div>
                                <div className="w-24">
                                  <input 
                                    type="number"
                                    min={0}
                                    value={manualVal === 0 ? '' : manualVal}
                                    placeholder="0"
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value) || 0;
                                      setManualReturns((prev: any) => ({
                                        ...prev,
                                        [area.id]: {
                                          ...(prev[area.id] || {}),
                                          [cand.id]: val
                                        }
                                      }));
                                    }}
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white text-right font-mono font-bold text-sm focus:outline-none focus:border-indigo-500"
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      `;

if (insertPos !== -1) {
  content = content.slice(0, insertPos) + newBlock + content.slice(insertPos);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Inserted election returns tab");
} else {
  console.log("Could not find insertion point for election returns tab");
}
