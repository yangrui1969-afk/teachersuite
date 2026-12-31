import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex1 = /    if \(clusteredSections\.length > 0\) \{\n\s*\/\/ Clustered Poll Area for sections of the same grade with <= 50 voters\n\s*const areaId = `area_\$\{grade\.replace\(\/\[\^a-zA-Z0-9\]\/g, ''\)\}_clustered`;\n\s*const sectionsList = clusteredSections\.join\(', '\);\n\s*pollAreas\[areaId\] = \{\n\s*id: areaId,\n\s*name: `Voting Area: \$\{grade\} - Clustered \(\$\{sectionsList\}\)`,\n\s*gradeLevel: grade,\n\s*sections: clusteredSections,\n\s*voters: clusteredVoters,\n\s*isClustered: true\n\s*\};\n\s*clusteredVoters\.forEach\(v => \{\n\s*studentPollAreaIdMap\[`\$\{v\.id\}-\$\{v\.gradeLevel\}-\$\{v\.section\}`\] = areaId;\n\s*\}\);\n\s*\}/;

const replacement1 = `    if (clusteredSections.length > 0) {
      // Clustered Poll Area for sections of the same grade with <= 50 voters
      const areaId = \`area_\${grade.replace(/[^a-zA-Z0-9]/g, '')}_\${clusteredSections.length > 1 ? 'clustered' : clusteredSections[0].replace(/[^a-zA-Z0-9]/g, '')}\`;
      const sectionsList = clusteredSections.join(', ');
      const isClustered = clusteredSections.length > 1;
      pollAreas[areaId] = {
        id: areaId,
        name: isClustered ? \`Voting Area: \${grade} - Clustered (\${sectionsList})\` : \`Voting Area: \${grade} - \${sectionsList}\`,
        gradeLevel: grade,
        sections: clusteredSections,
        voters: clusteredVoters,
        isClustered: isClustered
      };
      clusteredVoters.forEach(v => {
        studentPollAreaIdMap[\`\${v.id}-\${v.gradeLevel}-\${v.section}\`] = areaId;
      });
    }`;

if (regex1.test(content)) {
  content = content.replace(regex1, replacement1);
  console.log("Replaced regex1");
} else {
  console.log("Failed regex1");
}

const regex2 = /const pollAreaList = useMemo\(\(\) => Object\.values\(pollAreas\), \[pollAreas\]\);/g;
const replacement2 = `const pollAreaList = useMemo(() => {
    const list = Object.values(pollAreas);
    list.sort((a: any, b: any) => {
      const gradeOrder = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
      const indexA = gradeOrder.indexOf(a.gradeLevel);
      const indexB = gradeOrder.indexOf(b.gradeLevel);
      if (indexA !== indexB) {
        if (indexA === -1) return 1;
        if (indexB === -1) return -1;
        return indexA - indexB;
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [pollAreas]);`;

if (regex2.test(content)) {
  content = content.replace(regex2, replacement2);
  console.log("Replaced regex2");
} else {
  console.log("Failed regex2");
}

fs.writeFileSync(file, content, 'utf8');
