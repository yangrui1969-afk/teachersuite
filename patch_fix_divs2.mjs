import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

// I will just replace the exact end of Footnote.
const oldStr = `                          <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}`;

const newStr = `                          <p className="text-gray-500 font-mono text-[9px] mt-0.5 text-center">(Signature Over Printed Name)</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}`;

content = content.replace(oldStr, newStr);

fs.writeFileSync(file, content, 'utf8');
console.log("Fixed divs 2");
