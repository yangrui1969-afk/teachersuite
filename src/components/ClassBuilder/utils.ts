import * as XLSX from 'xlsx';
import { Student } from '../../types';

export const getInitials = (name: string) => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
};

export const getAvatarGradient = (id: string) => {
  const gradients = [
    'bg-gradient-to-br from-indigo-150 to-indigo-100 text-indigo-805',
    'bg-gradient-to-br from-emerald-150 to-emerald-100 text-emerald-805',
    'bg-gradient-to-br from-amber-150 to-amber-100 text-amber-805',
    'bg-gradient-to-br from-sky-150 to-sky-100 text-sky-805',
    'bg-gradient-to-br from-rose-150 to-rose-100 text-rose-805',
    'bg-gradient-to-br from-purple-150 to-purple-100 text-purple-805',
  ];
  let sum = 0;
  for (let i = 0; i < id.length; i++) {
    sum += id.charCodeAt(i);
  }
  return gradients[sum % gradients.length];
};

export const parseSplitStudentName = (fullName: string) => {
  const cleanName = fullName.trim();
  const result = {
    lastName: '',
    firstName: '',
    middleName: '',
    extensionName: ''
  };

  if (!cleanName) return result;

  const extensions = ['Jr.', 'Jr', 'Sr.', 'Sr', 'III', 'II', 'IV', 'V', 'Ph.D.', 'MD'];

  if (cleanName.includes(',')) {
    const parts = cleanName.split(',');
    result.lastName = parts[0].trim();
    
    let remainder = parts[1].trim();
    
    extensions.forEach(ext => {
      const regex = new RegExp(`\\b${ext}\\b`, 'i');
      if (regex.test(remainder)) {
        result.extensionName = ext;
        remainder = remainder.replace(regex, '').trim();
      }
    });

    const firstMiddleParts = remainder.split(/\s+/);
    if (firstMiddleParts.length >= 2) {
      result.middleName = firstMiddleParts.pop() || '';
      result.firstName = firstMiddleParts.join(' ');
    } else {
      result.firstName = remainder;
      result.middleName = '';
    }
  } else {
    let remainder = cleanName;
    
    extensions.forEach(ext => {
      const regex = new RegExp(`\\b${ext}\\b`, 'i');
      if (regex.test(remainder)) {
        result.extensionName = ext;
        remainder = remainder.replace(regex, '').trim();
      }
    });

    const words = remainder.split(/\s+/);
    if (words.length >= 3) {
      result.lastName = words.pop() || '';
      result.middleName = words.pop() || '';
      result.firstName = words.join(' ');
    } else if (words.length === 2) {
      result.lastName = words.pop() || '';
      result.firstName = words.join(' ');
    } else {
      result.firstName = remainder;
    }
  }

  return result;
};

export const parseSF1Workbook = (workbook: XLSX.WorkBook): Student[] => {
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rawRows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
  
  if (!rawRows || rawRows.length === 0) return [];

  let headerRowIndex = -1;
  let colIndices: Record<string, number> = {};

  for (let r = 0; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || !Array.isArray(row)) continue;

    let matchCount = 0;
    const tempIndices: Record<string, number> = {};

    row.forEach((cell, c) => {
      if (cell === undefined || cell === null) return;
      const val = String(cell).toLowerCase().trim();

      if (val === 'lrn' || val.includes("learner reference") || val.includes("lrn/")) {
        tempIndices['lrn'] = c;
        matchCount++;
      } else if (val === 'last name' || val === 'lastname' || val === 'surname' || val === 'surnames' || val === 'last_name') {
        tempIndices['lastName'] = c;
        matchCount++;
      } else if (val === 'first name' || val === 'firstname' || val === 'given name' || val === 'first_name') {
        tempIndices['firstName'] = c;
        matchCount++;
      } else if (val === 'middle name' || val === 'middlename' || val === 'middle_name') {
        tempIndices['middleName'] = c;
        matchCount++;
      } else if (val === 'extension' || val === 'extension name' || val === 'suffix' || val.includes('extension name')) {
        tempIndices['extensionName'] = c;
        matchCount++;
      } else if (val === 'sex' || val === 'gender' || val === 'sex (male/female)') {
        tempIndices['gender'] = c;
        matchCount++;
      } else if (val === 'birthdate' || val === 'birth date' || val.includes('date of birth') || val === 'dob' || val.includes('birthdate')) {
        tempIndices['birthdate'] = c;
        matchCount++;
      } else if (val.includes('mother tongue') || val === 'tongue') {
        tempIndices['motherTongue'] = c;
        matchCount++;
      } else if (val.includes('ethnic group') || val.includes('ethnicity') || val === 'ip' || val.includes('ip (')) {
        tempIndices['ethnicGroup'] = c;
        matchCount++;
      } else if (val === 'religion') {
        tempIndices['religion'] = c;
        matchCount++;
      } else if (val.includes('house address') || val === 'address' || val.includes('street')) {
        tempIndices['houseAddress'] = c;
        matchCount++;
      } else if (val === 'barangay') {
        tempIndices['barangay'] = c;
        matchCount++;
      } else if (val.includes('municipality') || val === 'city' || val === 'city/municipality') {
        tempIndices['municipality'] = c;
        matchCount++;
      } else if (val === 'province') {
        tempIndices['province'] = c;
        matchCount++;
      } else if (val.includes("father's name") || val.includes("father name") || val === 'father') {
        tempIndices['fatherName'] = c;
        matchCount++;
      } else if (val.includes("mother") || val.includes("maiden")) {
        tempIndices['motherMaidenName'] = c;
        matchCount++;
      } else if (val.includes("guardian") || val.includes("guardian's name")) {
        tempIndices['guardianName'] = c;
        matchCount++;
      } else if (val.includes("relationship") || val === 'relation') {
        tempIndices['guardianRelationship'] = c;
        matchCount++;
      } else if (val.includes("contact") || val.includes("phone") || val.includes("mobile")) {
        tempIndices['contactNumber'] = c;
        matchCount++;
      } else if (val.includes("cct") || val.includes("4ps") || val.includes("beneficiary")) {
        tempIndices['cctBeneficiary'] = c;
        matchCount++;
      } else if (val.includes("household") || val.includes("hh id")) {
        tempIndices['cctHouseholdId'] = c;
        matchCount++;
      } else if (val.includes("remarks") || val.includes("status")) {
        tempIndices['remarks'] = c;
        matchCount++;
      } else if (val === 'student name' || val === "learner's name" || val === 'name' || val === 'full name' || val === 'fullname' || val.includes("learner's name")) {
        tempIndices['name'] = c;
        matchCount++;
      }
    });

    if (matchCount >= 2) {
      headerRowIndex = r;
      colIndices = tempIndices;
      break;
    }
  }

  if (headerRowIndex === -1) {
    headerRowIndex = 4;
    colIndices = {
      lrn: 0,
      lastName: 1,
      firstName: 2,
      middleName: 3,
      extensionName: 4,
      gender: 5,
      birthdate: 6,
      motherTongue: 8,
      ethnicGroup: 9,
      religion: 10,
      houseAddress: 11,
      barangay: 12,
      municipality: 13,
      province: 14,
      fatherName: 15,
      motherMaidenName: 16,
      guardianName: 17,
      guardianRelationship: 18,
      contactNumber: 19,
      cctBeneficiary: 20,
      cctHouseholdId: 21,
      remarks: 22
    };
  }

  const parsedStudents: Student[] = [];

  for (let r = headerRowIndex + 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!row || !Array.isArray(row) || row.length === 0) continue;

    let lastName = '';
    let firstName = '';
    let middleName = '';
    let extensionName = '';
    let fullName = '';

    if (colIndices['lastName'] !== undefined && row[colIndices['lastName']] !== undefined) {
      lastName = String(row[colIndices['lastName']]).trim();
    }
    if (colIndices['firstName'] !== undefined && row[colIndices['firstName']] !== undefined) {
      firstName = String(row[colIndices['firstName']]).trim();
    }
    if (colIndices['middleName'] !== undefined && row[colIndices['middleName']] !== undefined) {
      middleName = String(row[colIndices['middleName']]).trim();
    }
    if (colIndices['extensionName'] !== undefined && row[colIndices['extensionName']] !== undefined) {
      extensionName = String(row[colIndices['extensionName']]).trim();
    }

    if (colIndices['name'] !== undefined && row[colIndices['name']] !== undefined) {
      fullName = String(row[colIndices['name']]).trim();
    }

    if ((lastName || firstName) && !fullName) {
      const mid = middleName ? ` ${middleName}` : '';
      const ext = extensionName ? ` ${extensionName}` : '';
      fullName = `${lastName}, ${firstName}${mid}${ext}`;
    } else if (fullName && !lastName && !firstName) {
      const parsed = parseSplitStudentName(fullName);
      lastName = parsed.lastName;
      firstName = parsed.firstName;
      middleName = parsed.middleName;
      extensionName = parsed.extensionName;
    }

    if (!fullName && !lastName && !firstName) {
      continue;
    }

    let lrnVal = '';
    if (colIndices['lrn'] !== undefined && row[colIndices['lrn']] !== undefined) {
      lrnVal = String(row[colIndices['lrn']]).trim();
    }

    let genderVal: 'Male' | 'Female' = 'Male';
    if (colIndices['gender'] !== undefined && row[colIndices['gender']] !== undefined) {
      const g = String(row[colIndices['gender']]).trim().toLowerCase();
      if (g === 'f' || g === 'female' || g === 'girl' || g === '2' || g === '♀' || g.startsWith('fe')) {
        genderVal = 'Female';
      }
    }

    let birthdateVal = '';
    if (colIndices['birthdate'] !== undefined && row[colIndices['birthdate']] !== undefined) {
      const bdObj = row[colIndices['birthdate']];
      if (bdObj instanceof Date) {
        const m = String(bdObj.getMonth() + 1).padStart(2, '0');
        const d = String(bdObj.getDate()).padStart(2, '0');
        const y = bdObj.getFullYear();
        birthdateVal = `${m}/${d}/${y}`;
      } else {
        birthdateVal = String(bdObj).trim();
      }
    }

    let motherTongueVal = '';
    if (colIndices['motherTongue'] !== undefined && row[colIndices['motherTongue']] !== undefined) {
      motherTongueVal = String(row[colIndices['motherTongue']]).trim();
    }

    let ethnicGroupVal = '';
    if (colIndices['ethnicGroup'] !== undefined && row[colIndices['ethnicGroup']] !== undefined) {
      ethnicGroupVal = String(row[colIndices['ethnicGroup']]).trim();
    }

    let religionVal = '';
    if (colIndices['religion'] !== undefined && row[colIndices['religion']] !== undefined) {
      religionVal = String(row[colIndices['religion']]).trim();
    }

    let houseAddressVal = '';
    if (colIndices['houseAddress'] !== undefined && row[colIndices['houseAddress']] !== undefined) {
      houseAddressVal = String(row[colIndices['houseAddress']]).trim();
    }

    let barangayVal = '';
    if (colIndices['barangay'] !== undefined && row[colIndices['barangay']] !== undefined) {
      barangayVal = String(row[colIndices['barangay']]).trim();
    }

    let municipalityVal = '';
    if (colIndices['municipality'] !== undefined && row[colIndices['municipality']] !== undefined) {
      municipalityVal = String(row[colIndices['municipality']]).trim();
    }

    let provinceVal = '';
    if (colIndices['province'] !== undefined && row[colIndices['province']] !== undefined) {
      provinceVal = String(row[colIndices['province']]).trim();
    }

    let fatherNameVal = '';
    if (colIndices['fatherName'] !== undefined && row[colIndices['fatherName']] !== undefined) {
      fatherNameVal = String(row[colIndices['fatherName']]).trim();
    }

    let motherMaidenNameVal = '';
    if (colIndices['motherMaidenName'] !== undefined && row[colIndices['motherMaidenName']] !== undefined) {
      motherMaidenNameVal = String(row[colIndices['motherMaidenName']]).trim();
    }

    let guardianNameVal = '';
    if (colIndices['guardianName'] !== undefined && row[colIndices['guardianName']] !== undefined) {
      guardianNameVal = String(row[colIndices['guardianName']]).trim();
    }

    let guardianRelationshipVal = '';
    if (colIndices['guardianRelationship'] !== undefined && row[colIndices['guardianRelationship']] !== undefined) {
      guardianRelationshipVal = String(row[colIndices['guardianRelationship']]).trim();
    }

    let contactNumberVal = '';
    if (colIndices['contactNumber'] !== undefined && row[colIndices['contactNumber']] !== undefined) {
      contactNumberVal = String(row[colIndices['contactNumber']]).trim();
    }

    let cctBeneficiaryVal = false;
    if (colIndices['cctBeneficiary'] !== undefined && row[colIndices['cctBeneficiary']] !== undefined) {
      const c = String(row[colIndices['cctBeneficiary']]).trim().toLowerCase();
      if (c === 'yes' || c === 'y' || c === '1' || c === 'true' || c === '4ps') {
        cctBeneficiaryVal = true;
      }
    }

    let cctHouseholdIdVal = '';
    if (colIndices['cctHouseholdId'] !== undefined && row[colIndices['cctHouseholdId']] !== undefined) {
      cctHouseholdIdVal = String(row[colIndices['cctHouseholdId']]).trim();
    }

    let remarksVal = '';
    let remarksTypeVal: 'none' | 'transferred_in' | 'transferred_out' | 'dropped_out' = 'none';
    let remarksOriginSchoolVal = '';
    let remarksDestinationSchoolVal = '';
    let remarksDateVal = '';
    let remarksLfaReasonVal = '';

    if (colIndices['remarks'] !== undefined && row[colIndices['remarks']] !== undefined) {
      remarksVal = String(row[colIndices['remarks']]).trim();
      const rLower = remarksVal.toLowerCase();
      if (rLower.includes('transferred in') || rLower.includes('transfer in') || rLower.includes('t/i')) {
        remarksTypeVal = 'transferred_in';
        const dateMatch = remarksVal.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/);
        if (dateMatch) remarksDateVal = dateMatch[0];
        const schoolMatch = remarksVal.match(/from\s+([^,]+)/i);
        if (schoolMatch) remarksOriginSchoolVal = schoolMatch[1].trim();
      } else if (rLower.includes('transferred out') || rLower.includes('transfer out') || rLower.includes('t/o')) {
        remarksTypeVal = 'transferred_out';
        const dateMatch = remarksVal.match(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/);
        if (dateMatch) remarksDateVal = dateMatch[0];
        const schoolMatch = remarksVal.match(/to\s+([^,]+)/i);
        if (schoolMatch) remarksDestinationSchoolVal = schoolMatch[1].trim();
      } else if (rLower.includes('dropped') || rLower.includes('dropout') || rLower.includes('dropped out') || rLower.includes('lfa') || rLower.includes('absent')) {
        remarksTypeVal = 'dropped_out';
        remarksLfaReasonVal = remarksVal;
      }
    }

    parsedStudents.push({
      id: `S-sf1-${Date.now()}-${parsedStudents.length}`,
      name: fullName,
      lrn: lrnVal,
      lastName,
      firstName,
      middleName,
      extensionName,
      gender: genderVal,
      birthdate: birthdateVal,
      motherTongue: motherTongueVal,
      ethnicGroup: ethnicGroupVal,
      religion: religionVal,
      houseAddress: houseAddressVal,
      barangay: barangayVal,
      municipality: municipalityVal,
      province: provinceVal,
      fatherName: fatherNameVal,
      motherMaidenName: motherMaidenNameVal,
      guardianName: guardianNameVal,
      guardianRelationship: guardianRelationshipVal,
      contactNumber: contactNumberVal,
      cctBeneficiary: cctBeneficiaryVal,
      cctHouseholdId: cctHouseholdIdVal,
      remarksType: remarksTypeVal,
      remarksOriginSchool: remarksOriginSchoolVal,
      remarksDestinationSchool: remarksDestinationSchoolVal,
      remarksDate: remarksDateVal,
      remarksLfaReason: remarksLfaReasonVal,
      responses: {}
    });
  }

  return parsedStudents;
};

export const JHS_SUBJECTS = [
  { name: 'Science', desc: 'Taught via spiral progression covering integrated fields of Biology, Chemistry, Physics, and Earth & Space Science each year.' },
  { name: 'Mathematics', desc: 'Covering integrated tracks of Algebra, Geometry, Statistics, and Probability.' },
  { name: 'English', desc: 'Focuses on language proficiency, reading comprehension, research skills, and Anglo-American/World literature.' },
  { name: 'Filipino', desc: 'Covers language skills and classical literary texts per grade level (Ibong Adarna, Florante at Laura, Noli Me Tángere, and El Filibusterismo).' },
  { name: 'Araling Panlipunan (AP)', desc: 'Social Studies: G7-PH History, G8-World History, G9-Economics, G10-Contemporary Issues.' },
  { name: 'Values Education / GMRC', desc: 'Character development and ethics. Formalized as Values Education for Junior High (MATATAG).' },
  { name: 'MAPEH', desc: 'A composite subject: Music, Arts, Physical Education (PE), and Health.' },
  { name: 'TLE', desc: 'Technology and Livelihood Education: ICT, Agriculture & Fishery Arts, Home Economics, and Industrial Arts.' },
];

export const KINDER_SUBJECTS = [
  { name: 'Language, Literacy & Communication', desc: 'Expressive and receptive language, reading readiness, pre-writing, and early literacy.' },
  { name: 'Mathematics (Numerical Literacy)', desc: 'Developing number sense, logic, pattern recognition, and basic counting concepts.' },
  { name: 'Socio-Emotional Development', desc: 'Socio-emotional learning, understanding self and others, and active peer cooperation.' },
  { name: 'Physical Health & Motor Development', desc: 'Fine and gross motor skills, coordination, body awareness, hygiene, and safe playing.' },
  { name: 'Understanding Physical & Natural Environment', desc: 'Interactive exploration of the physical world, animals, weather, and sensory discoveries.' },
  { name: 'Kagandahang Asal (GMRC)', desc: 'Cultivating good manners, kindness, respect for elders, sharing, and self-discipline.' },
  { name: 'Creative/Aesthetic Development', desc: 'Fostering artistic expression through coloring, singing, dancing, and theatrical play.' }
];

export const ELEMENTARY_SUBJECTS = [
  { name: 'Mother Tongue (MTB-MLE)', desc: 'Language literacy in the native tongue for grades 1-3 to build early comprehension.' },
  { name: 'English', desc: 'Reading, spelling, oral language proficiency, grammar, and early vocabulary.' },
  { name: 'Filipino', desc: 'Pambansang wika: pagbasa, balarila, at sining ng pakikipagtalastasan.' },
  { name: 'Mathematics', desc: 'Arithmetic, simple fractions, measurement, geometric shapes, and problem solving.' },
  { name: 'Science', desc: 'Grade 3-6: Basic inquiry on life, systems, energy, force, weather, and space.' },
  { name: 'Araling Panlipunan (AP)', desc: 'Social Studies: Family, school, community, local history, and geography of the Philippines.' },
  { name: 'EsP / GMRC', desc: 'Edukasyon sa Pagpapakatao: Core values, ethical behavior, citizenship, and moral character.' },
  { name: 'MAPEH', desc: 'Integrated Music, Art, Physical Education, and Health modules.' },
  { name: 'EPP', desc: 'Grade 4-6: Edukasyong Pantahanan at Pangkabuhayan (ICT, Agriculture, Home Econ, Industrial Arts).' }
];

export const SHS_SUBJECTS = [
  { name: 'Effective Communication', desc: 'Mabisang Komunikasyon: Development of academic reading, writing, listening and speaking skills.', type: 'Core' },
  { name: 'General Mathematics', desc: 'Functions, business math, and propositional logic aligned with college readiness.', type: 'Core' },
  { name: 'General Science', desc: 'Foundational chemistry, physics, and biology concepts for work and college readiness.', type: 'Core' },
  { name: 'Life and Career Skills', desc: 'Focuses on Work Ethics, Readiness, self-development, and career pathways.', type: 'Core' },
  { name: 'Philippine History and Society', desc: 'Pag-aaral ng Kasaysayan at Lipunang Pilipino: Anthropological and political study of society.', type: 'Core' },
  { name: 'Arts, Social Sciences, and Humanities', desc: 'Academic Elective: Includes Contemporary Literature, Introduction to Philosophy, and Philippine Governance.', type: 'Applied/Specialized', tracks: ['Academic'] },
  { name: 'Business and Entrepreneurship', desc: 'Academic Elective: Includes Basic Accounting, Business Economics, and Marketing.', type: 'Applied/Specialized', tracks: ['Academic'] },
  { name: 'STEM Electives', desc: 'Academic Elective: Includes Finite Mathematics, Earth and Space Science, Biology, Chemistry, and Physics.', type: 'Applied/Specialized', tracks: ['Academic'] },
  { name: 'Sports, Health, and Wellness', desc: 'Academic Elective: Includes Human Movement, Sports Coaching, and Fitness and Recreation.', type: 'Applied/Specialized', tracks: ['Academic'] },
  { name: 'Field Experience', desc: 'Academic Elective: Expanded work immersion and practical application.', type: 'Applied/Specialized', tracks: ['Academic'] },
  { name: 'Construction and Building Tech', desc: 'Tech-Pro Elective: Carpentry, Welding, and Technical Drafting.', type: 'Applied/Specialized', tracks: ['TVL', 'Tech-Pro'] },
  { name: 'Hospitality and Tourism', desc: 'Tech-Pro Elective: Food and Beverage Operation, Kitchen Operations, and Tourism Services.', type: 'Applied/Specialized', tracks: ['TVL', 'Tech-Pro'] },
  { name: 'Agri-Fishery Business', desc: 'Tech-Pro Elective: Agricultural Crops Production and Aquaculture.', type: 'Applied/Specialized', tracks: ['TVL', 'Tech-Pro'] },
  { name: 'ICT and Computer Programming', desc: 'Tech-Pro Elective: Java/Oracle Programming and Computer Systems Servicing.', type: 'Applied/Specialized', tracks: ['TVL', 'Tech-Pro'] },
  { name: 'Advanced Electives', desc: 'Grade 12 focused specialized industry subjects.', type: 'Work Immersion/Research' },
  { name: 'Work Immersion (Extended)', desc: 'Hands-on experience or work simulation with extended hours for Grade 12.', type: 'Work Immersion/Research' },
  { name: 'Research Project', desc: 'Culminating research study or capstone project.', type: 'Work Immersion/Research' },
];
