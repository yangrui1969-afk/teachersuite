import { Question } from '../../types';

export type AIStep = 'config' | 'generating' | 'review' | 'linking' | 'complete';

export type GenPhase = 'idle' | 'tos_build' | 'tos_parse' | 'exam_build' | 'exam_parse' | 'finalizing';

export type LinkPhase = 'idle' | 'tos_build' | 'tos_parse' | 'tos_link' | 'item_gen' | 'item_parse' | 'item_link' | 'key_gen' | 'key_parse' | 'key_link' | 'finalizing';

export interface AIExamConfig {
  subject: string;
  topics: string;
  examType: string;
  itemCount: string;
  startNumber?: string;
  term: string;
  schoolYear?: string;
  additionalInstructions: string;
  testCategory?: 'graded' | 'non-graded';
  title?: string;
  linkToClassroomColumn?: string;
}

// Internal representation for the AI generator's UI
export interface AIQuestion {
  id: string;
  text: string;
  choices: {
    A: string;
    B: string;
    C: string;
    D: string;
  };
  answer: string;
  correctResponse?: string; // Standard key
  topic?: string;
  bloomCategory?: 'Remembering' | 'Understanding' | 'Applying' | 'Analyzing' | 'Evaluating' | 'Creating';
}

export interface AIParsedResult {
  id?: string;
  title: string;
  subject: string;
  gradingPeriod: string;
  questions: AIQuestion[];
  rawMarkdown?: string;
  startNumber?: number;
}
