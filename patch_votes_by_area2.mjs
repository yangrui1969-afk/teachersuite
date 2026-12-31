import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /  \/\/ Compute votes per candidate per polling area\n  const votesByArea = useMemo\(\(\) => \{[\s\S]*?  \}, \[votes, candidates, voterRecords, allStudents, pollAreaList, studentPollAreaIdMap\]\);/;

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

    // Match each cast vote to its voter's designated polling area
    const voteToAreaId: Record<string, string> = {};
    voterRecords.forEach((rec: any) => {
      if (rec.hasVoted && rec.receiptId) {
        const student = allStudents.find((s: any) => s.id === rec.studentId);
        if (student) {
          const studentKey = \`\${student.id}-\${student.gradeLevel}-\${student.section}\`;
          const areaId = studentPollAreaIdMap[studentKey];
          if (areaId) {
            voteToAreaId[rec.receiptId] = areaId;
          }
        }
      }
    });

    // Populate counts
    votes.forEach((v: any) => {
      const areaId = voteToAreaId[v.id] || 'unknown';
      Object.values(v.selections).forEach((selectedIds: any) => {
        selectedIds.forEach((candId: string) => {
          if (map[candId] !== undefined) {
            if (map[candId][areaId] === undefined) {
              map[candId][areaId] = 0;
            }
            map[candId][areaId]++;
          }
        });
      });
    });

    // Add manual returns
    if (manualReturns) {
      Object.entries(manualReturns).forEach(([areaId, areaVotes]: any) => {
        Object.entries(areaVotes).forEach(([candId, count]: any) => {
          if (map[candId] && map[candId][areaId] !== undefined) {
            map[candId][areaId] += (count || 0);
          }
        });
      });
    }

    return map;
  }, [votes, candidates, voterRecords, allStudents, pollAreaList, studentPollAreaIdMap, manualReturns]);`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
  fs.writeFileSync(file, content, 'utf8');
  console.log("Patched votesByArea 2");
} else {
  console.log("Failed to patch votesByArea 2");
}
