import fs from 'fs';

const file = 'src/components/ElectionModule.tsx';
let content = fs.readFileSync(file, 'utf8');

const regex = /  const \[votes, setVotes\] = useState<CastVote\[\]>\(\(\) => \{[\s\S]*?  \}\);\n/;
const replacement = `  const [votes, setVotes] = useState<CastVote[]>(() => {
    try {
      const saved = localStorage.getItem('tm_election_votes');
      return saved ? JSON.parse(saved) : [];
    } catch (e) {
      return [];
    }
  });

  const [manualReturns, setManualReturns] = useState<Record<string, Record<string, number>>>(() => {
    try {
      const saved = localStorage.getItem('tm_election_manual_returns');
      return saved ? JSON.parse(saved) : {};
    } catch (e) {
      return {};
    }
  });
`;

if (regex.test(content)) {
  content = content.replace(regex, replacement);
}

const effectRegex = /  useEffect\(\(\) => \{\n    localStorage\.setItem\('tm_election_config', JSON\.stringify\(config\)\);\n  \}, \[config\]\);/;
const effectReplacement = `  useEffect(() => {
    localStorage.setItem('tm_election_config', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    localStorage.setItem('tm_election_manual_returns', JSON.stringify(manualReturns));
  }, [manualReturns]);`;

if (effectRegex.test(content)) {
  content = content.replace(effectRegex, effectReplacement);
}

const resultsRegex = /<ResultsTab config=\{config\} positions=\{positions\} candidates=\{candidates\} votes=\{votes\} allStudents=\{allStudents\} voterRecords=\{voterRecords\} showConfirm=\{showConfirm\} \/>/;
const resultsReplacement = `<ResultsTab config={config} positions={positions} candidates={candidates} votes={votes} allStudents={allStudents} voterRecords={voterRecords} manualReturns={manualReturns} setManualReturns={setManualReturns} showConfirm={showConfirm} />`;

if (resultsRegex.test(content)) {
  content = content.replace(resultsRegex, resultsReplacement);
}

fs.writeFileSync(file, content, 'utf8');
