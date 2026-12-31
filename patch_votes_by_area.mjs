import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /  \/\/ Compute votes per candidate per polling area\n  const votesByArea = useMemo\(\(\) => \{[\s\S]*?  \}, \[votes, candidates, allStudents, studentPollAreaIdMap, pollAreaList\]\);/;

const replacement = `  // Compute votes per candidate per polling area
  const votesByArea = useMemo(() => {
    const map: Record<string, Record<string, number>> = {};
    
    // Initialize map
    candidates.forEach((cand: any) => {
      map[cand.id] = {};
      pollAreaList.forEach(area => {
        map[cand.id][area.id] = 0;
      });
      map[cand.id]['unknown'] = 0;
    });

    // Add digital votes
    votes.forEach((v: any) => {
      const student = allStudents.find((s: any) => s.id === v.voterId);
      let areaId = 'unknown';
      if (student) {
        areaId = studentPollAreaIdMap[\`\${student.id}-\${student.gradeLevel}-\${student.section}\`] || 'unknown';
      }

      Object.values(v.selections).forEach((selectedIds: any) => {
        selectedIds.forEach((id: string) => {
          if (map[id] && map[id][areaId] !== undefined) {
            map[id][areaId]++;
          }
        });
      });
    });

    // Add manual returns
    if (manualReturns) {
      Object.entries(manualReturns).forEach(([areaId, areaVotes]) => {
        Object.entries(areaVotes).forEach(([candId, count]) => {
          if (map[candId] && map[candId][areaId] !== undefined) {
            map[candId][areaId] += (count || 0);
          }
        });
      });
    }

    return map;
  }, [votes, candidates, allStudents, studentPollAreaIdMap, pollAreaList, manualReturns]);`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Patched votesByArea");
} else {
  console.log("Failed to patch votesByArea");
}
