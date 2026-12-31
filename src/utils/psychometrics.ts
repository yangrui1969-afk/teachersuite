import { Question, Student, ItemMetric, TestStatistics } from '../types';

/**
 * Calculates student total scores and rank.
 */
export function calculateStudentScores(questions: Question[], students: Student[]) {
  const scoresMap = students.map((student) => {
    let score = 0;
    
    questions.forEach((q) => {
      const resp = student.responses[q.id];
      if (resp && resp.trim().toUpperCase() === q.correctResponse.trim().toUpperCase()) {
        score += 1;
      }
    });

    return {
      studentId: student.id,
      studentName: student.name,
      score,
      correctResponsesCount: score,
      pctScore: questions.length > 0 ? (score / questions.length) * 100 : 0
    };
  });

  // Sort descending by score for ranking
  const sorted = [...scoresMap].sort((a, b) => b.score - a.score);
  
  return sorted.map((student, idx) => {
    // Basic ranking (1-indexed), handles ties simply
    return {
      ...student,
      rank: idx + 1
    };
  });
}

/**
 * Runs the full item and test analysis.
 */
export function performItemAnalysis(questions: Question[], students: Student[]): {
  metrics: ItemMetric[];
  statistics: TestStatistics;
} {
  const studentCount = students.length;
  const itemCount = questions.length;

  if (studentCount === 0 || itemCount === 0) {
    return {
      metrics: [],
      statistics: {
        studentCount,
        itemCount,
        meanScore: 0,
        medianScore: 0,
        maxScore: 0,
        minScore: 0,
        variance: 0,
        standardDeviation: 0,
        reliabilityIndex: 0,
        reliabilityLabel: 'N/A',
        reliabilityColor: 'text-gray-500 bg-gray-100',
        studentScores: []
      }
    };
  }

  // 1. Calculate individual student scores
  const scoreResults = calculateStudentScores(questions, students);
  const totalScoresList = scoreResults.map(s => s.score);

  // 2. Compute basic test descriptive statistics
  const sumScores = totalScoresList.reduce((sum, s) => sum + s, 0);
  const meanScore = sumScores / studentCount;

  // Median
  const sortedTotalScores = [...totalScoresList].sort((a, b) => a - b);
  const mid = Math.floor(sortedTotalScores.length / 2);
  const medianScore = sortedTotalScores.length % 2 !== 0 
    ? sortedTotalScores[mid] 
    : (sortedTotalScores[mid - 1] + sortedTotalScores[mid]) / 2;

  const maxScore = Math.max(...totalScoresList);
  const minScore = Math.min(...totalScoresList);

  // Variance & Standard Deviation
  const squaredDiffsSum = totalScoresList.reduce((sum, s) => sum + Math.pow(s - meanScore, 2), 0);
  const variance = studentCount > 1 ? squaredDiffsSum / (studentCount - 1) : 0;
  const standardDeviation = Math.sqrt(variance);

  // 3. Define Upper & Lower Groups for Discrimination Index (standard is 27%)
  // Sort students by total score descending to establish performance groups
  const sortedStudentsByPerformance = [...scoreResults].sort((a, b) => b.score - a.score);
  
  // Custom size determination: 27% is ideal, but handle very small classes
  let groupSize = Math.max(1, Math.round(studentCount * 0.27));
  // Keep groups safe from overlapping
  if (groupSize * 2 > studentCount) {
    groupSize = Math.floor(studentCount / 2);
  }
  if (groupSize < 1) groupSize = 1;

  const upperStudentIds = new Set(sortedStudentsByPerformance.slice(0, groupSize).map(s => s.studentId));
  const lowerStudentIds = new Set(sortedStudentsByPerformance.slice(-groupSize).map(s => s.studentId));

  // 4. Calculate individual item metrics
  let sumPq = 0; // Cumulative p * q for reliability index calculation
  
  const metrics: ItemMetric[] = questions.map((q) => {
    let rawCorrectCount = 0;
    let highGroupCorrectCount = 0;
    let lowGroupCorrectCount = 0;

    // Distractor analysis setup
    const distractorCounts: Record<string, number> = {};
    const distractorHighCounts: Record<string, number> = {};
    const distractorLowCounts: Record<string, number> = {};

    // Initialize option structures
    q.options.forEach(opt => {
      distractorCounts[opt] = 0;
      distractorHighCounts[opt] = 0;
      distractorLowCounts[opt] = 0;
    });
    // Add fallback for missing/unlisted responses
    distractorCounts['No Response'] = 0;
    distractorHighCounts['No Response'] = 0;
    distractorLowCounts['No Response'] = 0;

    // Iterate students to compile answer distribution
    students.forEach((student) => {
      let rawResp = student.responses[q.id] || '';
      rawResp = rawResp.trim().toUpperCase();

      // Determine clean selection option or mark 'No Response'
      let selectedOption = 'No Response';
      const alignedOpt = q.options.find(opt => opt.toUpperCase() === rawResp);
      if (alignedOpt) {
        selectedOption = alignedOpt;
      } else if (rawResp !== '') {
        // Handle arbitrary response strings if not in explicit list
        selectedOption = rawResp;
        if (!distractorCounts[selectedOption]) {
          distractorCounts[selectedOption] = 0;
          distractorHighCounts[selectedOption] = 0;
          distractorLowCounts[selectedOption] = 0;
        }
      }

      // Increment counts
      distractorCounts[selectedOption]++;
      
      const isCorrect = rawResp === q.correctResponse.toUpperCase();
      if (isCorrect) {
        rawCorrectCount++;
      }

      // Group counts
      if (upperStudentIds.has(student.id)) {
        distractorHighCounts[selectedOption]++;
        if (isCorrect) highGroupCorrectCount++;
      } else if (lowerStudentIds.has(student.id)) {
        distractorLowCounts[selectedOption]++;
        if (isCorrect) lowGroupCorrectCount++;
      }
    });

    // p-value: ratio of overall accuracy (0.0 to 1.0)
    const difficultyIndex = rawCorrectCount / studentCount;
    const qValue = 1 - difficultyIndex;
    sumPq += difficultyIndex * qValue;

    // Difficulty interpretations
    let difficultyLabel: 'Difficult' | 'Moderate' | 'Easy' = 'Moderate';
    let difficultyColor = 'text-amber-700 bg-amber-50 border-amber-200';
    if (difficultyIndex < 0.3) {
      difficultyLabel = 'Difficult';
      difficultyColor = 'text-rose-700 bg-rose-50 border-rose-200';
    } else if (difficultyIndex > 0.8) {
      difficultyLabel = 'Easy';
      difficultyColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
    }

    // Discrimination Index D = P(Upper) - P(Lower)
    const pUpper = highGroupCorrectCount / groupSize;
    const pLower = lowGroupCorrectCount / groupSize;
    const discriminationIndex = pUpper - pLower;

    // Discrimination qualitative benchmarks (Ebel standards)
    let discriminationLabel: 'Excellent' | 'Good' | 'Marginal' | 'Poor' = 'Excellent';
    let discriminationColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
    
    if (discriminationIndex >= 0.4) {
      discriminationLabel = 'Excellent';
      discriminationColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
    } else if (discriminationIndex >= 0.3) {
      discriminationLabel = 'Good';
      discriminationColor = 'text-indigo-700 bg-indigo-50 border-indigo-200';
    } else if (discriminationIndex >= 0.2) {
      discriminationLabel = 'Marginal';
      discriminationColor = 'text-amber-700 bg-amber-50 border-amber-200';
    } else {
      discriminationLabel = 'Poor';
      discriminationColor = 'text-rose-700 bg-rose-50 border-rose-200';
    }

    // Point-Biserial correlation r_pbi
    // r_pbi = ((M_correct - M_incorrect) / SD_total) * sqrt(p * q)
    let pointBiserial = 0;
    if (standardDeviation > 0 && rawCorrectCount > 0 && rawCorrectCount < studentCount) {
      const correctStudentIds = new Set(
        students.filter(s => (s.responses[q.id] || '').trim().toUpperCase() === q.correctResponse.toUpperCase())
        .map(s => s.id)
      );

      const correctScores = scoreResults.filter(s => correctStudentIds.has(s.studentId)).map(s => s.score);
      const incorrectScores = scoreResults.filter(s => !correctStudentIds.has(s.studentId)).map(s => s.score);

      const meanCorrect = correctScores.reduce((sum, s) => sum + s, 0) / correctScores.length;
      const meanIncorrect = incorrectScores.reduce((sum, s) => sum + s, 0) / incorrectScores.length;

      pointBiserial = ((meanCorrect - meanIncorrect) / standardDeviation) * Math.sqrt(difficultyIndex * qValue);
      if (isNaN(pointBiserial)) pointBiserial = 0;
    }

    // Diagnostics and detailed alerts
    const recommendations: string[] = [];
    let flagged = false;

    // Main status evaluations
    if (discriminationIndex < 0) {
      recommendations.push(
        "CRITICAL: Negative discrimination. Low-performing students scored higher on this item than high-performing students. This strongly suggests a keyed error (incorrect option designated as correct answer) or a highly confusing/ambiguous question wording."
      );
      flagged = true;
    } else if (discriminationIndex < 0.15) {
      recommendations.push(
        "Low discrimination. This question does not effectively differentiate between high and low overall performers. It requires review, revision, or potential discarding."
      );
      flagged = true;
    }

    if (difficultyIndex < 0.15) {
      recommendations.push(
        "Extremely Difficult: Less than 15% of the class answered this correctly. Review whether this material was adequately taught or if the item is overly complex."
      );
    } else if (difficultyIndex > 0.90) {
      recommendations.push(
        "Extremely Easy: Over 90% of students answered correctly. It provides little diagnostic info on student variation, but serves well as a basic mastery or gateway confidence-builder."
      );
    }

    // Distractor efficacy diagnosis
    const totalDistractorSum = Object.entries(distractorCounts).reduce((sum, [opt, val]) => {
      return (opt.toUpperCase() !== q.correctResponse.toUpperCase()) ? sum + val : sum;
    }, 0);

    if (totalDistractorSum > 0) {
      q.options.forEach(opt => {
        if (opt.toUpperCase() === q.correctResponse.toUpperCase()) return;
        
        const count = distractorCounts[opt] || 0;
        const pctOfDistractors = totalDistractorSum > 0 ? (count / totalDistractorSum) * 100 : 0;
        
        // Mark ineffective distractors (selected by 0 students or very low)
        if (count === 0 && students.length >= 8) {
          recommendations.push(
            `Ineffective Distractor: Option "${opt}" attracted 0 students. Consider replacing it with a more plausible, misconception-based alternative to increase item diagnostic depth.`
          );
        }

        // Misleading distractors (Reverse discrimination on a distractor)
        const optHighCount = distractorHighCounts[opt] || 0;
        const optLowCount = distractorLowCounts[opt] || 0;
        if (optHighCount > optLowCount && optHighCount >= 2) {
          recommendations.push(
            `Ambiguity Warning: Option "${opt}" (distractor) was selected more by high-performing students (${optHighCount}) than by low-performing students (${optLowCount}). This indicates high performers might have read another valid interpretation or overthought the item.`
          );
          flagged = true;
        }
      });
    }

    if (recommendations.length === 0) {
      recommendations.push("Excellent item metrics. Retain in your item bank without modifications.");
    }

    return {
      questionId: q.id,
      questionText: q.text,
      correctResponse: q.correctResponse,
      options: q.options,
      topic: q.topic || "Unassigned",
      difficultyIndex,
      difficultyLabel,
      difficultyColor,
      discriminationIndex,
      discriminationLabel,
      discriminationColor,
      pointBiserial,
      distractorCounts,
      distractorHighCounts,
      distractorLowCounts,
      recommendations,
      flagged
    };
  });

  // 5. Reliability Index (KR-20 for binary scored tests)
  // KR-20 = [K / (K - 1)] * [1 - sum(p * q) / Var_total]
  let reliabilityIndex = 0;
  if (itemCount > 1 && variance > 0) {
    const fraction = itemCount / (itemCount - 1);
    const quotient = 1 - (sumPq / variance);
    reliabilityIndex = fraction * quotient;
    // Cap index within reasonable boundaries [0, 1] for reliability labels unless it goes negative
    if (reliabilityIndex < 0) reliabilityIndex = 0;
    if (reliabilityIndex > 1) reliabilityIndex = 1;
  }

  // Reliability interpretation based on standard psychometric scales
  let reliabilityLabel = 'Poor/Unacceptable';
  let reliabilityColor = 'text-rose-700 bg-rose-50 border-rose-200';
  if (reliabilityIndex >= 0.9) {
    reliabilityLabel = 'Excellent (High Stakes Ready)';
    reliabilityColor = 'text-emerald-700 bg-emerald-50 border-emerald-200';
  } else if (reliabilityIndex >= 0.8) {
    reliabilityLabel = 'Very Good (Classroom Exam)';
    reliabilityColor = 'text-teal-700 bg-teal-50 border-teal-200';
  } else if (reliabilityIndex >= 0.7) {
    reliabilityLabel = 'Acceptable (Classroom Quiz)';
    reliabilityColor = 'text-indigo-700 bg-indigo-50 border-indigo-200';
  } else if (reliabilityIndex >= 0.6) {
    reliabilityLabel = 'Marginal/Needs Revision';
    reliabilityColor = 'text-amber-700 bg-amber-50 border-amber-200';
  }

  const finalStatistics: TestStatistics = {
    studentCount,
    itemCount,
    meanScore,
    medianScore,
    maxScore,
    minScore,
    variance,
    standardDeviation,
    reliabilityIndex,
    reliabilityLabel,
    reliabilityColor,
    studentScores: scoreResults
  };

  return {
    metrics,
    statistics: finalStatistics
  };
}

/**
 * Parses raw text input representing an Answer Key.
 * Expected format: Q1:A, Q2:B, Q3:C OR a line-based format or CSV
 */
export function parseAnswerKeys(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  
  // Clean text and split by line or comma
  const segments = text.split(/[\n,;]/);
  
  segments.forEach(segment => {
    // Look for colon, space or tab separated e.g. "Q1: A" or "1: A" or "Q1 A"
    const match = segment.match(/([a-zA-Z0-9_\-]+)\s*[:=\s\-]+([a-zA-Z0-9])/);
    if (match) {
      const qId = match[1].trim();
      const ans = match[2].trim().toUpperCase();
      result[qId] = ans;
    }
  });

  return result;
}

/**
 * Parses pasteboard spreadsheet / CSV data.
 * First column is assumed to be Student Name (or Student ID), subsequent columns are responses to items.
 * Headers must correspond to question IDs if they exist.
 */
export function parseCSVResponseData(csvText: string): {
  headers: string[];
  students: Student[];
} {
  const rows = csvText.split('\n')
    .map(row => row.trim())
    .filter(row => row.length > 0)
    .map(row => {
      // Handle tab-separated vs comma-separated values (excel paste is tab-separated)
      if (row.indexOf('\t') !== -1) {
        return row.split('\t');
      }
      // Simple CSV split (not handling escaped quotes, but robust enough for pasted tables)
      return row.split(',');
    });

  if (rows.length < 2) {
    return { headers: [], students: [] };
  }

  const headerRow = rows[0];
  const itemHeaders: string[] = [];
  let genderColIdx = -1;

  headerRow.forEach((h, i) => {
    const val = h.trim().toLowerCase();
    if (i === 0) return; // Skip name column
    if (val === 'sex' || val === 'gender') {
      genderColIdx = i;
    } else {
      itemHeaders.push(h.trim());
    }
  });

  const students: Student[] = [];
  
  for (let idx = 1; idx < rows.length; idx++) {
    const row = rows[idx];
    if (row.length === 0) continue;
    
    const name = row[0].trim();
    if (!name) continue;

    let gender: 'Male' | 'Female' | undefined = undefined;
    if (genderColIdx !== -1 && genderColIdx < row.length) {
      const g = row[genderColIdx].trim().toLowerCase();
      if (g.startsWith('m')) gender = 'Male';
      else if (g.startsWith('f')) gender = 'Female';
    }

    const responses: Record<string, string> = {};
    itemHeaders.forEach((qId) => {
      // Find the index of this qId in the original headerRow
      const colIdx = headerRow.findIndex(h => h.trim() === qId);
      if (colIdx !== -1 && colIdx < row.length) {
        responses[qId] = row[colIdx].trim().toUpperCase();
      } else {
        responses[qId] = ''; // blank response
      }
    });

    students.push({
      id: `S${idx}`,
      name,
      gender,
      responses
    });
  }

  return {
    headers: itemHeaders,
    students
  };
}
