import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /<th className="border border-black p-2 text-left w-28">SECTION<\/th>\n\s*<th className="border border-black p-2 text-center w-40">AUTHENTICATION SIGNATURE<\/th>\n\s*<th className="border border-black p-2 text-center w-20">REMARKS<\/th>/;

const replacement = `<th className="border border-black p-2 text-center w-40">AUTHENTICATION SIGNATURE</th>
                          <th className="border border-black p-2 text-center w-32">REMARKS / THUMB MARK</th>`;

content = content.replace(regex, replacement);

const regexRow = /<td className="border border-black p-2\.5 text-gray-800 font-bold">\{v\.section\}<\/td>\n\s*<td className="border border-black p-2\.5 text-center relative">\n\s*<div className="border-b border-gray-400 h-5 w-full"><\/div>\n\s*<\/td>\n\s*<td className="border border-black p-2\.5 text-center text-\[9px\] text-gray-400 font-mono">\n\s*\[ ELIGIBLE \]\n\s*<\/td>/;

const replacementRow = `<td className="border border-black p-2.5 text-center relative">
                              <div className="border-b border-gray-400 h-5 w-full"></div>
                            </td>
                            <td className="border border-black p-2 text-center">
                              <div className="w-10 h-10 border border-gray-300 mx-auto rounded-sm"></div>
                            </td>`;

content = content.replace(regexRow, replacementRow);

fs.writeFileSync(file, content, 'utf8');
