import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\{\/\* Footnote \/ Certifying Signatures \*\/\}[\s\S]*?<\/div>\n\s*<\/div>\n\s*<\/div>/;

const replacement = `{/* Footnote / Certifying Signatures */}
                  <div className="mt-8 pt-6 border-t border-gray-300 grid grid-cols-2 gap-8 text-[11px] leading-tight text-gray-700">
                    <div>
                      <p className="font-bold uppercase mb-6">CERTIFIED CORRECT BY:</p>
                      <div className="inline-flex flex-col items-center min-w-[220px]">
                        <div className="border-b border-black w-full pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                          {config.pollChairman || ''}
                        </div>
                        <p className="font-bold uppercase text-black mt-1">Precinct / Poll Chairman</p>
                        <p className="text-gray-500 font-mono text-[9px] mt-0.5">(Signature Over Printed Name)</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold uppercase mb-6">ATTESTED BY:</p>
                      <div className="inline-flex flex-col items-center min-w-[220px]">
                        <div className="border-b border-black w-full pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                          {config.schoolChairman || ''}
                        </div>
                        <p className="font-bold uppercase text-black mt-1">School Chairman of the Board</p>
                        <p className="text-gray-500 font-mono text-[9px] mt-0.5">(Signature Over Printed Name)</p>
                      </div>
                    </div>
                  </div>`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Signatures patched successfully.");
} else {
  console.log("Could not find signatures to patch.");
}
