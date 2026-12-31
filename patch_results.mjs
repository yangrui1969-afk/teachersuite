import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /  \/\/ Compute Results \(Tally\)\n  const results = useMemo\(\(\) => \{[\s\S]*?  \}, \[votes, candidates\]\);/;

const replacement = `  // Compute Results (Tally)
  const results = useMemo(() => {
    const tally: Record<string, number> = {};
    candidates.forEach((c: any) => { tally[c.id] = 0; });
    
    votes.forEach((v: any) => {
      Object.values(v.selections).forEach((selectedIds: any) => {
        selectedIds.forEach((id: string) => {
          if (tally[id] !== undefined) {
            tally[id]++;
          }
        });
      });
    });

    if (manualReturns) {
      Object.values(manualReturns).forEach((areaVotes: any) => {
        Object.entries(areaVotes).forEach(([candId, count]: any) => {
          if (tally[candId] !== undefined) {
            tally[candId] += (count || 0);
          }
        });
      });
    }

    return tally;
  }, [votes, candidates, manualReturns]);`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Patched results");
} else {
  console.log("Failed to patch results");
}
