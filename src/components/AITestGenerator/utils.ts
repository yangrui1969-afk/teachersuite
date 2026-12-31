export const getSuggestedCompetencies = (sub: string): string[] => {
  const s = sub.toLowerCase();
  if (s.includes('biolog') || s.includes('scienc') || s.includes('chem') || s.includes('phys')) {
    return [
      "Identify parts of a cell and their respective functions",
      "Explain the key stages of photosynthesis and cellular respiration",
      "Differentiate between asexual and sexual reproduction mechanisms",
      "Analyze the impact of human activities on local ecosystem biodiversity"
    ];
  }
  if (s.includes('math') || s.includes('algebr') || s.includes('geometr') || s.includes('calc')) {
    return [
      "Solve linear equations and inequalities in one variable",
      "Graph linear equations and identify the slope and intercepts",
      "Apply the Pythagorean theorem to calculate missing side lengths",
      "Formulate and solve real-world problems using systems of equations"
    ];
  }
  if (s.includes('tle') || s.includes('ict') || s.includes('css') || s.includes('techno') || s.includes('comput')) {
    return [
      "Identify various computer hardware tools and safe handling procedures",
      "Differentiate network topologies (star, bus, ring, mesh)",
      "Configure standard IP addressing and subnet masks for a local network",
      "Apply troubleshooting steps to resolve basic hardware boot failures"
    ];
  }
  if (s.includes('ap') || s.includes('social') || s.includes('hist') || s.includes('governance')) {
    return [
      "Suriin ang mga dahilan at epekto ng climate change sa bansa",
      "Ipaliwanag ang kahalagahan ng aktibong pagkamamamayan (active citizenship)",
      "Suriin ang mga karapatang pantao at ang mga paglabag sa mga ito",
      "Talakayin ang mga anyo at epekto ng korapsyon sa lipunan"
    ];
  }
  return [
    `Identify core terminology and primary concepts in ${sub}`,
    `Explain the major theoretical frameworks governing ${sub}`,
    `Apply specialized rules and formulas to solve practical problems in ${sub}`,
    `Analyze and synthesize real-world case studies relating to ${sub}`
  ];
};
