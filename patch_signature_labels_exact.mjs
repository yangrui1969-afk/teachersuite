import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /\{\/\* Footnote \/ Certifying Signatures \*\/\}[\s\S]*?<\/div>\n\s*<\/div>\n\s*<\/div>/;

const replacement = `{/* Footnote / Certifying Signatures */}
                  <div className="mt-8 pt-6 border-t border-gray-300 grid grid-cols-2 gap-8 text-[11px] leading-tight text-gray-700">
                    <div>
                      <p className="font-bold uppercase mb-6">CERTIFIED CORRECT BY:</p>
                      <div className="inline-flex flex-col items-center min-w-[250px]">
                        <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                          {config.pollChairman || ''}
                        </div>
                        <p className="font-bold uppercase text-black mt-1 text-center w-full">Assigned Chairman of the Polling Area, Teacher to particular Polling Area</p>
                        <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end">
                      <div className="w-auto text-left">
                        <p className="font-bold uppercase mb-6">ATTESTED BY:</p>
                        <div className="inline-flex flex-col items-center min-w-[250px] max-w-[300px]">
                          <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                            {config.schoolChairman || ''}
                          </div>
                          <p className="font-bold uppercase text-black mt-1 text-center w-full">Teacher assigned as Chairman of the Board of Election</p>
                          <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                        </div>
                      </div>
                    </div>
                  </div>`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Signature labels patched exactly.");
} else {
  console.log("Could not find signature labels to patch.");
}
