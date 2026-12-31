import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const footerHTML = `
          {/* Print Footer / Certifying Signatures */}
          <div className="hidden print:grid mt-12 pt-8 border-t-2 border-black grid-cols-2 gap-8 text-[11px] leading-tight text-black">
            <div>
              <p className="font-bold uppercase mb-8">CERTIFIED CORRECT BY:</p>
              <div className="inline-flex flex-col items-center min-w-[250px]">
                <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                  {config?.pollChairman || ''}
                </div>
                <p className="font-bold uppercase text-black mt-1 text-center w-full">Assigned Chairman of the Polling Area, Teacher to particular Polling Area</p>
                <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
              </div>
            </div>
            <div className="flex flex-col items-end">
              <div className="w-auto text-left">
                <p className="font-bold uppercase mb-8">ATTESTED BY:</p>
                <div className="inline-flex flex-col items-center min-w-[250px] max-w-[300px]">
                  <div className="border-b border-black w-full min-h-[20px] pb-0.5 px-4 font-black uppercase text-black text-center whitespace-nowrap text-[13px]">
                    {config?.schoolChairman || ''}
                  </div>
                  <p className="font-bold uppercase text-black mt-1 text-center w-full">Teacher assigned as Chairman of the Board of Election</p>
                  <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
`;

// Tally end
content = content.replace(
  /              \)\}\n            <\/div>\n          \)\}\n        <\/div>\n      \)\}/,
  `              )}\n            </div>\n          )}${footerHTML}`
);

// Tabulation end
content = content.replace(
  /                              <\/td>\n                            <\/tr>\n                          \);\n                        \}\)\}\n                      <\/tbody>\n                    <\/table>\n                  <\/div>\n                <\/div>\n              \);\n            \}\)\}\n        <\/div>\n      \)\}/,
  `                              </td>\n                            </tr>\n                          );\n                        })}\n                      </tbody>\n                    </table>\n                  </div>\n                </div>\n              );\n            })}${footerHTML}`
);

// Election Returns end
content = content.replace(
  /                                <\/div>\n                              <\/div>\n                            \);\n                          \}\)\}\n                        <\/div>\n                      <\/div>\n                    \);\n                  \}\)\}\n                <\/div>\n              <\/div>\n            \)\)\}\n          <\/div>\n        <\/div>\n      \)\}/,
  `                                </div>\n                              </div>\n                            );\n                          })}\n                        </div>\n                      </div>\n                    );\n                  })}\n                </div>\n              </div>\n            )))}\n          </div>${footerHTML}`
);

// Winners end
content = content.replace(
  /                  <\/div>\n                \);\n              \}\)\}\n            <\/div>\n          <\/div>\n        <\/div>\n      \)\}/,
  `                  </div>\n                );\n              })}\n            </div>\n          </div>${footerHTML}`
);

fs.writeFileSync(file, content, 'utf8');
console.log("Patched results footers");
