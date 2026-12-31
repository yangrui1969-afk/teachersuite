import express from "express";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import { PDFParse } from "pdf-parse";
import AdmZip from "adm-zip";

dotenv.config();

const upload = multer({ dest: "uploads/" });
const UPLOADS_DIR = "uploads";
const DATA_DIR = "data";
const BOW_FILE = path.join(DATA_DIR, "bow.txt");
const ILAW_TEMPLATE_FILE = path.join(DATA_DIR, "ilaw_template.txt");

async function readReferenceFile(filePath: string): Promise<string> {
  if (!fs.existsSync(filePath)) {
    return "";
  }
  try {
    const buffer = fs.readFileSync(filePath);
    // Check if the file is a PDF (starts with %PDF)
    if (buffer.length > 4 && buffer.slice(0, 4).toString() === "%PDF") {
      console.log(`Parsing PDF file to extract text: ${filePath}`);
      const parser = new PDFParse({ data: buffer });
      const data = await parser.getText();
      console.log(`Successfully parsed PDF: ${filePath}. Extracted ${data.text.length} characters.`);
      if (data.text.length > 120000) {
        console.warn(`Extracted PDF text is extremely long (${data.text.length} chars). Truncating to 120,000 chars to avoid rate limits.`);
        return data.text.slice(0, 120000) + "\n... [TRUNCATED DUE TO SIZE]";
      }
      return data.text;
    }
    
    // Otherwise, parse as normal UTF-8 text
    const text = buffer.toString("utf8");
    if (text.length > 120000) {
      console.warn(`Text file is extremely long (${text.length} chars). Truncating to 120,000 chars to avoid rate limits.`);
      return text.slice(0, 120000) + "\n... [TRUNCATED DUE TO SIZE]";
    }
    return text;
  } catch (err) {
    console.error(`Error parsing reference file ${filePath}:`, err);
    return "";
  }
}

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR);
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error("GEMINI_API_KEY is not configured in Secrets.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        timeout: 600000,
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

const FALLBACK_MODELS = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];

async function generateContentWithRetry(options: any, maxRetries = 5) {
  const client = getAiClient();
  const primaryModel = options.model || "gemini-4-hydrogen";
  const modelCandidates = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));

  // Standardize options.input to modern contents array/value for models.generateContentStream
  let contents: any[] = [];
  if (typeof options.input === "string") {
    contents = [options.input];
  } else if (Array.isArray(options.input)) {
    contents = options.input.map((part: any) => {
      if (part && typeof part === "object") {
        if (part.inline_data) {
          return {
            inlineData: {
              mimeType: part.inline_data.mime_type,
              data: part.inline_data.data
            }
          };
        }
        if (part.inlineData) {
          return {
            inlineData: {
              mimeType: part.inlineData.mimeType,
              data: part.inlineData.data
            }
          };
        }
        if (part.text) {
          return { text: part.text };
        }
      }
      return part;
    });
  } else if (options.input) {
    contents = [options.input];
  }

  let lastError: any = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const currentModel = modelCandidates[attempt % modelCandidates.length];
    try {
      console.log(`Calling client.models.generateContentStream (model: ${currentModel}, attempt: ${attempt + 1}/${maxRetries + 1})`);
      
      const config: any = {};

      if (options.system_instruction) {
        config.systemInstruction = options.system_instruction;
      }

      if (options.response_format) {
        config.responseMimeType = "application/json";
        config.responseSchema = options.response_format;
      }

      if (currentModel === "gemini-4-hydrogen") {
        config.thinkingConfig = {
          thinkingLevel: options.thinkingLevel || ThinkingLevel.LOW
        };
      }

      const streamResponse = await client.models.generateContentStream({
        model: currentModel,
        contents: contents,
        config: config
      });

      let fullText = "";
      for await (const chunk of streamResponse) {
        if (chunk?.text) {
          fullText += chunk.text;
        }
      }

      if (!fullText.trim()) {
        throw new Error("Empty response from Gemini API");
      }

      return { text: fullText };
    } catch (err: any) {
      lastError = err;
      const status = err?.status || err?.error?.code;
      const msg = (err?.message || "").toUpperCase();
      const causeMsg = (err?.cause?.message || "").toUpperCase();
      const isTemporary = status === 503 || status === 429 || status === 500 || status === 504 ||
                          msg.includes("UNAVAILABLE") || msg.includes("DEMAND") || 
                          msg.includes("EXHAUSTED") || msg.includes("TEMPORARY") || 
                          msg.includes("RATE_LIMIT") || msg.includes("HIGH DEMAND") ||
                          msg.includes("503") || msg.includes("BUSY") || msg.includes("OVERLOADED") ||
                          msg.includes("TIMEOUT") || msg.includes("FETCH FAILED") || msg.includes("UND_ERR") ||
                          msg.includes("ECONNRESET") || msg.includes("ETIMEDOUT") ||
                          causeMsg.includes("TIMEOUT") || causeMsg.includes("UND_ERR") ||
                          err?.name === 'HeadersTimeoutError' || err?.code === 'UND_ERR_HEADERS_TIMEOUT' ||
                          err?.cause?.name === 'HeadersTimeoutError' || err?.cause?.code === 'UND_ERR_HEADERS_TIMEOUT';
      
      if (attempt < maxRetries && isTemporary) {
        const nextModel = modelCandidates[(attempt + 1) % modelCandidates.length];
        const isSwitchingModel = nextModel !== currentModel;
        const baseDelay = isSwitchingModel ? 250 : (status === 429 ? 2500 : 1000);
        const delay = isSwitchingModel
          ? baseDelay
          : Math.pow(1.5, attempt) * baseDelay + Math.random() * 500;
        console.log(`Gemini model ${currentModel} busy (status ${status || 'network'}, attempt ${attempt + 1}/${maxRetries + 1}). Retrying with ${nextModel} in ${Math.round(delay)}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      
      if (status === 403 || msg.includes("PERMISSION_DENIED") || msg.includes("API_KEY_INVALID")) {
        throw new Error("Gemini API key error. Please check your GEMINI_API_KEY in Settings > Secrets.");
      }
      if (status === 429) {
        throw new Error("Gemini API Rate Limit Exceeded. The system is currently busy. Please wait a moment before trying again.");
      }
      if (isTemporary) {
        throw new Error("Gemini AI service timed out or is currently experiencing high demand. Please try again in a few moments.");
      }
      throw err;
    }
  }

  throw lastError || new Error("Gemini API requests failed after retries.");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '20mb' }));

  // API routes
  app.post("/api/omr/recognize", upload.single("image"), async (req: any, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No image uploaded" });

      const imageBuffer = fs.readFileSync(req.file.path);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = req.file.mimetype;

      // Clean up uploaded file
      fs.unlinkSync(req.file.path);

      const prompt = `
        You are an expert Optical Mark Recognition (OMR) system. 
        Your task is to identify the shaded answers from the provided student answer sheet image.
        
        ### REQUIREMENTS:
        1. Identify the question numbers (e.g., 1, 2, 3...).
        2. Identify the selected letter (A, B, C, or D) for each question.
        3. If multiple bubbles are shaded or no bubble is shaded for a question, mark it as "INVALID".
        4. Provide the result as a structured JSON object where keys are strings of question numbers and values are the selected letters.
        
        ### EXAMPLE OUTPUT:
        {
          "1": "A",
          "2": "C",
          "3": "B",
          "4": "D"
        }
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen", // Using 3.5 Flash for vision
        input: [
          { text: prompt },
          { 
            inline_data: {
              mime_type: mimeType,
              data: base64Image
            }
          }
        ],
        system_instruction: "You are a specialized OMR vision system designed to extract test answers from images of shaded answer sheets.",
        response_format: {
          type: Type.OBJECT,
          properties: {
            answers: {
              type: Type.OBJECT,
              additionalProperties: { type: Type.STRING }
            }
          },
          required: ["answers"]
        }
      });

      if (!result || !result.text) {
        throw new Error("Failed to extract answers from image.");
      }

      let answers = {};
      try {
        const parsed = JSON.parse(result.text);
        answers = parsed.answers || parsed;
      } catch (e) {
        // Fallback for non-structured response
        const jsonMatch = result.text.match(/\{.*\}/s);
        if (jsonMatch) {
          answers = JSON.parse(jsonMatch[0]);
        }
      }

      res.json({ answers });
    } catch (error: any) {
      console.error("OMR Recognition error:", error);
      res.status(500).json({ error: error?.message || "Failed to recognize answer sheet" });
    }
  });
  app.post("/api/upload-reference", upload.single("file"), (req: any, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const { type } = req.body;
    const targetPath = type === 'bow' ? BOW_FILE : ILAW_TEMPLATE_FILE;
    
    fs.copyFileSync(req.file.path, targetPath);
    fs.unlinkSync(req.file.path);
    res.json({ message: `${type.toUpperCase()} uploaded successfully` });
  });

  app.get("/api/reference-status", (req, res) => {
    res.json({
      bow: fs.existsSync(BOW_FILE),
      template: fs.existsSync(ILAW_TEMPLATE_FILE)
    });
  });

  app.post("/api/generate-lesson-plan", async (req, res) => {
    try {
      const { competency, term, week, medium, startDate, endDate, selectedDays, duration, evaluation, additionalInstructions, dateRangeType, lessonModel, objectiveType, cotAlignment } = req.body;
      
      if (!competency) {
        return res.status(400).json({ error: "Competency is required" });
      }

      const bowContent = await readReferenceFile(BOW_FILE);
      const templateContent = await readReferenceFile(ILAW_TEMPLATE_FILE);

      const prompt = `
        Generate a detailed lesson plan in the ${lessonModel || 'ILAW'} format for the following competency: "${competency}".
        
        ${cotAlignment ? `### COT ALIGNMENT INSTRUCTION:
        Research the latest Official DepEd COT guidelines, indicators, and observation protocols, Then create a COT-ready Lesson Plan for the Subject, Grade Level, Competency, Topic, Duration, and Student Output. Align the details well in the Lesson Objectives/Intentions.
        ` : ''}
        ### LESSON PARAMETERS:
        - Term: ${term || "N/A"}
        - Week: ${week || "N/A"}
        - Date Range: ${dateRangeType === 'Today Only' ? 'Today Only (Complete Lesson)' : `${startDate || "N/A"} to ${endDate || "N/A"}`}
        - Selected Days: ${selectedDays?.join(', ') || "None"}
        - Medium of Instruction: ${medium === 'Auto-detect' ? 'Auto-detect from Competency/Subject' : medium || "English"}
        - Duration: ${duration || "1 hour"}
        - Lesson Model: ${lessonModel || "ILAW"}
        - Objective Type: ${objectiveType || "Standard"} ${objectiveType === 'KSA' ? '(Knowledge, Skills, Attitudes)' : ''}
        - Evaluation Method: ${evaluation || "Short Quiz"}
        ${evaluation?.includes('Group Activity') ? `
        ### MATATAG GROUP ACTIVITY EVALUATION INSTRUCTIONS:
        Make use of the appropriate MATATAG cooperative/collaborative group learning strategy (e.g., Jigsaw, Think-Pair-Share, Carousel, Roundtable, or Differentiated Group Task). Provide enhanced instructional detail for the group setup, step-by-step procedures, and the expected Student Output. Include a well-designed, comprehensive Rubric (evaluating criteria like Collaboration, Content Accuracy, Presentation, and Timeliness) for grading the Student Output.
        ` : '(Ensure to include a "Key to Correction" section for the quiz)'}
        ${additionalInstructions ? `- Additional Instructions: ${additionalInstructions}` : ""}
        
        ${bowContent ? `### BUDGET OF WORK CONTEXT:\n${bowContent}\n` : ""}
        ${templateContent && (!lessonModel || lessonModel === 'ILAW') ? `### ILAW TEMPLATE REQUIREMENTS:\n${templateContent}\n` : `
        Please structure the lesson plan strictly according to the ${lessonModel || 'ILAW'} format.
        `}
        
        Please format the output in Markdown with clear headers for each section. Use the specified medium of instruction (${medium === 'Auto-detect' ? 'the natural language of the competency' : medium || "English"}).
        Ensure that the objectives follow the ${objectiveType || 'Standard'} structure.
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are a professional curriculum developer specializing in ILAW-formatted lesson plans."
      });

      if (!result || !result.text) {
        throw new Error("Failed to generate content from Gemini");
      }

      res.json({ lessonPlan: result.text });
    } catch (error) {
      console.error("Gemini error:", error);
      res.status(500).json({ error: "Failed to generate lesson plan" });
    }
  });

  app.post("/api/generate-lesson-extension", async (req, res) => {
    try {
      const { lessonPlan, type, medium } = req.body;
      
      if (!lessonPlan || !type) {
        return res.status(400).json({ error: "Lesson plan and type are required" });
      }

      const prompt = type === 'script' 
        ? `Based on the following lesson plan, generate a detailed **Lesson Script**. 
           The script should include what the teacher says and expected student interactions/responses.
           Keep it engaging and aligned with the lesson objectives.
           
           Medium of Instruction: ${medium || "English"}
           
           LESSON PLAN:
           ${lessonPlan}`
        : `Based on the following lesson plan, generate a **Storyboard** for a presentation or visual aid.
           Describe each "slide" or "frame" including:
           1. Visual Description
           2. Key Text/Content
           3. Teacher's Explanation
           
           Medium of Instruction: ${medium || "English"}
           
           LESSON PLAN:
           ${lessonPlan}`;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: `You are an expert instructional designer. You are creating a ${type === 'script' ? 'detailed teaching script' : 'visual storyboard'} based on an existing lesson plan.`
      });

      if (!result || !result.text) {
        throw new Error("Failed to generate content from Gemini");
      }

      res.json({ content: result.text });
    } catch (error) {
      console.error("Gemini extension error:", error);
      res.status(500).json({ error: `Failed to generate ${req.body.type}` });
    }
  });

  app.post("/api/generate-test", async (req, res) => {
    try {
      const { subject, topics, examType, itemCount, term, additionalInstructions, startNumber } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        console.error("Missing GEMINI_API_KEY");
        return res.status(500).json({ error: "Gemini API key is not configured in Secrets." });
      }

      if (!topics) {
        return res.status(400).json({ error: "Topics/Competencies are required" });
      }

      console.log(`Generating ${examType} exam for Subject: ${subject || 'Biology'} with ${itemCount} items for topics: ${topics.substring(0, 50)}...`);

      const startNum = parseInt(startNumber || '1') || 1;
      const prompt = `
        You are an expert educator. Generate a Table of Specifications (TOS) and a Multiple Choice Exam based on the following:
        - Subject Area / Course: ${subject || "Biology"}
        - Topics/Competencies: ${topics}
        - Exam Type: ${examType}
        - Total Items: ${itemCount}
        - Term: ${term}
        - Start Numbering From: ${startNum}
        ${additionalInstructions ? `- Additional Instructions: ${additionalInstructions}` : ""}

        ### LANGUAGE REQUIREMENT:
        - **CRITICAL: You MUST detect the language used in the "Topics/Competencies" section.**
        - If the topics are in **Filipino (Tagalog)**, the entire Exam and TOS MUST be written in **Filipino**.
        - If the topics are in **English**, the entire Exam and TOS MUST be written in **English**.
        - Maintain consistency: do not mix languages unless the subject explicitly requires a bilingual approach.

        ### MANDATORY ORDER OF PRECEDENCE:
        1. **Table of Specifications (TOS)**: Create this FIRST. It must be a Markdown table showing:
           - Topic/Competency
           - Level of Cognition (Bloom's Taxonomy: Remembering, Understanding, Applying, Analyzing, Evaluating, Creating)
           - Number of Items
           - Item Placement (e.g., Questions ${startNum}-${startNum + parseInt(itemCount) - 1})
        2. **Multiple Choice Exam**: Create this SECOND. 
           - **CRITICAL: Ensure the questions are auto-numbered sequentially starting from ${startNum} (e.g., ${startNum}., ${startNum + 1}., ${startNum + 2}.).**
           - Every question MUST strictly align with the cognitive levels and item placement defined in your TOS.
           - **CRITICAL: You MUST include the Level of Cognition (Bloom's Taxonomy) in brackets next to each question number.** (e.g., "${startNum}. [Analyzing] What is the...").
           - **CRITICAL: Each question MUST have exactly 4 full and clear text options (A, B, C, D). Provide actual answer text (e.g., "A. Mitochondria", "B. Nucleus"). NEVER use generic placeholders like "A. A", "B. B", or just "A.", "B.".**
        3. **Key to Correction**: Create this LAST.

        ### OUTPUT STRUCTURE (Markdown):
        - # Table of Specifications
        - # Multiple Choice Examination
        - # Key to Correction

        Please ensure the questions are high-quality, pedagogically sound, and demonstrate strict reliance on the TOS for cognitive complexity.
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are an expert educator and assessment specialist. You excel at creating balanced Tables of Specifications (TOS) and high-quality Multiple Choice Questions (MCQs). When generating a TOS, ALWAYS use standard Markdown table format with clear pipes and alignment. Ensure the TOS matrix maps Topics to cognitive levels (Remembering, Understanding, Applying, Analyzing, Evaluating, Creating) correctly."
      });

      if (!result || !result.text) {
        console.error("Gemini returned empty result:", result);
        throw new Error("Failed to generate content from Gemini - empty response");
      }

      console.log("Exam generation successful");
      res.json({ testContent: result.text });
    } catch (error: any) {
      console.error("Gemini Test Gen error:", error);
      const errorMessage = error?.message || "Failed to generate exam and TOS";
      res.status(500).json({ error: errorMessage });
    }
  });

  app.post("/api/generate-quiz", async (req, res) => {
    try {
      const { topic, itemCount, language, additionalInstructions } = req.body;
      
      if (!topic) {
        return res.status(400).json({ error: "Topic/Objectives content is required" });
      }

      const count = parseInt(itemCount || '5') || 5;
      const lang = language || 'Detect';

      console.log(`Generating AI Quiz of ${count} items. Language: ${lang}. Topic sample: ${topic.substring(0, 50)}...`);

      const prompt = `
        You are an expert AI Quiz Master. Your task is to generate a high-quality formative assessment quiz.
        
        ### QUIZ CONFIGURATION:
        - Topic or pasted Lesson Objectives / ILAW Intentions: "${topic}"
        - Number of questions: ${count}
        - Output Language: ${lang} (If 'Detect', analyze the input language of the Topic/Objectives and generate the quiz in that exact language, e.g., English, Filipino/Tagalog, Spanish, etc.)
        ${additionalInstructions ? `- Additional Instructions: ${additionalInstructions}` : ""}

        ### GENERATION REQUIREMENTS:
        1. Generate exactly ${count} multiple choice questions matching the specified topic or objectives.
        2. Each question must have exactly 4 choices/options.
        3. Options must be clear, plausible, and grammatically consistent.
        4. Avoid "All of the above" or "None of the above" options if possible.
        5. Correct answers must be strictly designated as "A", "B", "C", or "D".
        6. Map each question to a level of cognition from Bloom's Taxonomy (Remembering, Understanding, Applying, Analyzing, Evaluating, Creating).
        7. Detect the language used in the topic/objectives if the requested language is 'Detect' and output the quiz in that language.
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are an expert school assessment designer. You generate balanced multiple-choice quizzes (formative assessments) in JSON format aligning with curriculum objectives.",
        response_format: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: { type: Type.STRING },
            quizTitle: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  text: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Exactly 4 strings containing option texts. Do NOT include letters like 'A. ' prefix, just the clean choice text."
                  },
                  correctResponse: { 
                    type: Type.STRING, 
                    description: "Single uppercase character representing the correct option, must be 'A', 'B', 'C', or 'D'"
                  },
                  bloomCategory: { 
                    type: Type.STRING,
                    description: "Remembering, Understanding, Applying, Analyzing, Evaluating, or Creating"
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "A brief, clear explanation of why this answer is correct in the output language."
                  }
                },
                required: ["id", "text", "options", "correctResponse"]
              }
            }
          },
          required: ["quizTitle", "questions"]
        }
      });

      if (!result || !result.text) {
        throw new Error("Failed to generate quiz - empty response from Gemini");
      }

      let parsedQuiz = {};
      try {
        parsedQuiz = JSON.parse(result.text);
      } catch (e) {
        const jsonMatch = result.text.match(/\{.*\}/s);
        if (jsonMatch) {
          parsedQuiz = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("Failed to parse structured JSON from Gemini response.");
        }
      }

      res.json(parsedQuiz);
    } catch (error: any) {
      console.error("AI Quiz Master Gen error:", error);
      res.status(500).json({ error: error?.message || "Failed to generate AI Quiz" });
    }
  });

  app.post("/api/generate-assessment-task", async (req, res) => {
    try {
      const { topic, strategy, category, requiresRubric, language } = req.body;
      
      if (!topic) {
        return res.status(400).json({ error: "Topic/Objectives content is required" });
      }

      const prompt = `
        You are an expert curriculum designer specializing in the MATATAG Curriculum Framework.
        Your task is to design a specific **${strategy}** assessment task based on the following topic/objectives:
        
        ### TOPIC/OBJECTIVES:
        "${topic}"
        
        ### ASSESSMENT PARAMETERS:
        - Strategy Category: ${category}
        - Strategy Type: ${strategy}
        - Output Language: ${language}
        - Shifting beyond traditional paper-and-pen tests to performance-based and authentic assessment.
        
        ### GENERATION REQUIREMENTS:
        1. Create a clear, engaging "Task Title".
        2. Write detailed "Instructions for Learners" explaining exactly what they need to do, the materials required, and the expected output.
        ${requiresRubric ? `3. Develop a detailed "Analytic Rubric" with at least 3-4 criteria. For each criterion, provide descriptors for three levels: Excellent (4), Proficient (3), and Basic (2-1).` : `3. Provide a brief "Implementation Tip" for the teacher instead of a rubric.`}
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are an expert assessment specialist. You create high-quality performance tasks and rubrics aligned with 21st-century skills.",
        response_format: {
          type: Type.OBJECT,
          properties: {
            taskTitle: { type: Type.STRING },
            instructions: { type: Type.STRING },
            rubric: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  criteria: { type: Type.STRING },
                  excellent: { type: Type.STRING },
                  proficient: { type: Type.STRING },
                  basic: { type: Type.STRING }
                },
                required: ["criteria", "excellent", "proficient", "basic"]
              }
            }
          },
          required: ["taskTitle", "instructions"]
        }
      });

      if (!result || !result.text) {
        throw new Error("Failed to generate task - empty response from Gemini");
      }

      let parsedTask = JSON.parse(result.text);
      res.json(parsedTask);
    } catch (error: any) {
      console.error("AI Task Gen error:", error);
      res.status(500).json({ error: error?.message || "Failed to generate AI Task" });
    }
  });

  function parseMarkdownWithRegex(markdown: string): any[] {
    if (!markdown) return [];
    const lines = markdown.split('\n');
    const questions: any[] = [];
    let currentQuestion: any = null;

    // Helper to strip markdown asterisks (bolding/italics), backticks, and underscores
    const cleanLineForMatching = (lineStr: string) => {
      return lineStr.replace(/[\*`_]/g, "").trim();
    };

    // Question pattern, e.g., "1. [Analyzing] What is...", "- 1) What is...", "* Q1: What is..."
    const questionRegex = /^\s*(?:[-*]\s*)?(?:Q|q)?(\d+)\s*[-.)\s:]+\s*(?:\[([^\]]+)\])?\s*(.*)$/i;
    
    // Option pattern, e.g., "A. Choice text", "A) Choice", "- A. Choice", "* A) Choice"
    const optionRegex = /^\s*(?:[-*]\s*)?\[?([A-D])\b\]?\s*[-.)\s:]+\s*(.*)$/i;

    for (let line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      // Skip headers
      if (trimmedLine.startsWith('#')) {
        if (currentQuestion) {
          questions.push(currentQuestion);
          currentQuestion = null;
        }
        continue;
      }

      const cleanLine = cleanLineForMatching(line);

      const optMatch = cleanLine.match(optionRegex);
      if (optMatch) {
        if (currentQuestion) {
          const optLetter = optMatch[1].toUpperCase();
          const optText = optMatch[2].trim();
          currentQuestion.options.push(optText);
        }
        continue;
      }

      const qMatch = cleanLine.match(questionRegex);
      if (qMatch) {
        const isOptionPrefix = /^\s*(?:[-*]\s*)?[A-D]\b\s*[-.)\s:]+/i.test(cleanLine);
        if (!isOptionPrefix) {
          if (currentQuestion) {
            questions.push(currentQuestion);
          }
          currentQuestion = {
            id: qMatch[1],
            bloomCategory: qMatch[2] || undefined,
            text: qMatch[3].trim(),
            options: [],
            correctResponse: 'A'
          };
          continue;
        }
      }

      // Append multi-line question text
      if (currentQuestion && currentQuestion.options.length === 0) {
        currentQuestion.text += ' ' + trimmedLine;
      }
    }

    if (currentQuestion) {
      questions.push(currentQuestion);
    }

    // Parse Key to Correction
    let inKeySection = false;
    const keyLineRegex = /^\s*(?:Q|q)?(\d+)\s*[-.)\s:]+\s*(?:\[[^\]]+\])?\s*(?:Answer:\s*)?([A-D])(?:\s|[-.)\s:]|$)/i;

    for (let line of lines) {
      const trimmedLine = line.trim();
      if (!trimmedLine) continue;

      const cleanLine = cleanLineForMatching(line);

      if (cleanLine.toLowerCase().includes('key to correction') || 
          cleanLine.toLowerCase().includes('answer key') ||
          cleanLine.toLowerCase().includes('key matrix')) {
        inKeySection = true;
        continue;
      }

      if (inKeySection && trimmedLine.startsWith('#') && 
          !cleanLine.toLowerCase().includes('key') && 
          !cleanLine.toLowerCase().includes('answer')) {
        inKeySection = false;
      }

      const keyMatch = cleanLine.match(keyLineRegex);
      if (keyMatch) {
        const qId = keyMatch[1];
        const ans = keyMatch[2].toUpperCase();
        const q = questions.find(item => item.id === qId);
        if (q) {
          if (inKeySection || q.options.length === 0) {
            q.correctResponse = ans;
          }
        }
      }
    }

    const hasAnswers = questions.some(q => q.correctResponse && q.correctResponse !== 'A');
    if (!hasAnswers) {
      for (let line of lines) {
        const trimmedLine = line.trim();
        const cleanLine = cleanLineForMatching(line);
        const keyMatch = cleanLine.match(keyLineRegex);
        if (keyMatch) {
          const qId = keyMatch[1];
          const ans = keyMatch[2].toUpperCase();
          const q = questions.find(item => item.id === qId);
          if (q && !cleanLine.includes(q.text)) {
            q.correctResponse = ans;
          }
        }
      }
    }

    return questions;
  }

  app.post("/api/parse-test-markdown", async (req, res) => {
    try {
      const { markdown, examType } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        console.error("Missing GEMINI_API_KEY");
        return res.status(500).json({ error: "Gemini API key is not configured in Secrets." });
      }

      if (!markdown) {
        return res.status(400).json({ error: "Markdown content is required" });
      }

      console.log(`Parsing generated ${examType} markdown into structured JSON...`);

      const prompt = `
        You are an expert data extractor. I have a generated multiple-choice exam in Markdown format. 
        I need you to parse it into a structured JSON array of Question objects.
        
        The JSON must be an array of objects matching this TypeScript interface exactly:
        export interface Question {
          id: string; // The question number as a string (e.g., "1", "2")
          text: string; // The actual question text (excluding the number and bracketed Bloom's taxonomy)
          correctResponse: string; // The single letter of the correct answer (must be exactly "A", "B", "C", or "D")
          options: string[]; // Always exactly 4 items containing the actual choice/option text (e.g., ["Mitochondria", "Cell wall", "Chloroplast", "Cytoplasm"]). NEVER return ["A", "B", "C", "D"] or ["A. A", "B. B", "C. C", "D. D"]. Extract the actual full option texts from the markdown!
          choicesContent?: string; // The full text of the options like "A. ...\\nB. ...\\nC. ...\\nD. ..."
          topic?: string; // Infer from the TOS section if possible, otherwise leave empty
          bloomCategory?: 'Remembering' | 'Understanding' | 'Applying' | 'Analyzing' | 'Evaluating' | 'Creating'; // Extract from the bracketed text next to the question number, e.g., "[Analyzing]"
        }

        Here is the markdown content:
        \`\`\`markdown
        ${markdown}
        \`\`\`

        Please output ONLY valid JSON containing the array of parsed Questions. Do not wrap in markdown \`\`\`json blocks or add any other text.
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are a professional assessment parser. Extract questions into a structured JSON format. Make sure you extract the actual, full text of each option choice rather than just returning option letters or 'A', 'B', 'C', 'D'.",
        response_format: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  text: { type: Type.STRING },
                  correctResponse: { 
                    type: Type.STRING,
                    description: "The single letter of the correct answer, must be exactly A, B, C, or D"
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Exactly 4 strings containing the actual text of options A, B, C, and D (e.g., ['Cell wall', 'Cytoplasm', 'Nucleus', 'Mitochondria']). Do NOT return letters like ['A', 'B', 'C', 'D'] or ['A. A', 'B. B', 'C. C', 'D. D']."
                  },
                  topic: { type: Type.STRING },
                  bloomCategory: { 
                    type: Type.STRING,
                    description: "Remembering, Understanding, Applying, Analyzing, Evaluating, or Creating"
                  }
                },
                required: ["id", "text", "correctResponse", "options"]
              }
            }
          },
          required: ["questions"]
        }
      });

      if (!result || !result.text) {
        throw new Error("Failed to parse content from Gemini - empty response");
      }

      let parsedQuestions = [];
      try {
        const parsed = JSON.parse(result.text);
        parsedQuestions = Array.isArray(parsed) ? parsed : (parsed.questions || []);
      } catch (e) {
        console.error("JSON Parse Error on text:", result.text);
        // Fallback: try to extract JSON with regex if model ignored response_format
        const jsonMatch = result.text.match(/\[\s*\{.*\}\s*\]/s) || result.text.match(/\{\s*"questions".*\}/s);
        if (jsonMatch) {
          try {
            const extracted = JSON.parse(jsonMatch[0]);
            parsedQuestions = Array.isArray(extracted) ? extracted : (extracted.questions || []);
          } catch (e2) {
            throw new Error("Failed to parse structured JSON from Gemini response.");
          }
        } else {
          throw new Error("Failed to parse structured JSON from Gemini response.");
        }
      }

      if (!Array.isArray(parsedQuestions)) {
        throw new Error("Gemini failed to return a valid question array.");
      }

      // Robust local regex parser to recover actual options and correct responses if Gemini failed
      const regexParsedQuestions = parseMarkdownWithRegex(markdown);
      
      parsedQuestions = parsedQuestions.map((q: any) => {
        const regexQ = regexParsedQuestions.find((rq: any) => rq.id === q.id);
        if (regexQ) {
          // If Gemini returned generic letters like ["A", "B", "C", "D"] or ["A. A", "B. B", ...]
          // or if options array is empty/short, use the regex parsed option texts
          const isGeneric = !q.options || q.options.length < 4 || q.options.some((opt: string) => {
            const o = opt.trim().toUpperCase();
            return o === 'A' || o === 'B' || o === 'C' || o === 'D' || o === 'A. A' || o === 'B. B' || o === 'C. C' || o === 'D. D';
          });
          if (isGeneric && regexQ.options && regexQ.options.length === 4) {
            console.log(`Enhancing options for question ${q.id} with regex-parsed options:`, regexQ.options);
            q.options = regexQ.options;
          }
          // Also check correctResponse
          if (!q.correctResponse || q.correctResponse.trim().length === 0 || q.correctResponse === 'A') {
            if (regexQ.correctResponse && regexQ.correctResponse !== 'A') {
              console.log(`Enhancing correctResponse for question ${q.id} with regex-parsed answer:`, regexQ.correctResponse);
              q.correctResponse = regexQ.correctResponse;
            }
          }
        }
        return q;
      });

      console.log(`Successfully parsed ${parsedQuestions.length} questions`);
      res.json({ questions: parsedQuestions });
    } catch (error: any) {
      console.error("Gemini Parse error:", error);
      res.status(500).json({ error: error?.message || "Failed to parse exam" });
    }
  });

  app.post("/api/ai/extract-text-from-file", upload.single("file"), async (req: any, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No file uploaded" });
      
      console.log(`Extracting text from uploaded file: ${req.file.originalname}`);
      const text = await readReferenceFile(req.file.path);
      
      // Cleanup
      fs.unlinkSync(req.file.path);

      if (!text) {
        throw new Error("Could not extract text from the provided file.");
      }

      console.log(`Extraction successful (${text.length} chars). Summarizing for competencies...`);

      // Use AI to extract clean competencies from the text
      const prompt = `
        I have extracted the following text from a document. Please identify and extract a clear list of learning competencies or topics that could be used for an examination.
        
        DOCUMENT TEXT:
        ${text.substring(0, 50000)}
        
        OUTPUT FORMAT:
        Please provide ONLY the list of competencies, one per line. No other text or formatting.
      `;

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: prompt,
        system_instruction: "You are an expert curriculum analyst. Your task is to extract clear, concise learning objectives and topics from source documents."
      });

      res.json({ text: result?.text || "" });
    } catch (error: any) {
      console.error("Extraction error:", error);
      res.status(500).json({ error: error?.message || "Failed to process document" });
    }
  });

  app.post("/api/generate-idlar-logs", async (req, res) => {
    try {
      const {
        teacherName,
        position,
        department,
        schoolName,
        reportWeek,
        arrangement,
        daysCount,
        startDate,
        focusPrompt,
        mode,
        existingNotes,
        existingMovs,
        attachment
      } = req.body || {};

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "Gemini API key is not configured in Secrets." });
      }

      const validArrangements = [
        "Work-From-Home (WFH)",
        "Modular Distance Learning",
        "Online / Asynchronous Classes",
        "On-Site / In-Person",
        "Blended Learning"
      ];

      const isRefineMode = mode === "refine";
      const safeCount = isRefineMode ? 1 : Math.min(10, Math.max(1, parseInt(String(daysCount || 5), 10) || 5));
      const baseDate = startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
        ? startDate
        : new Date().toISOString().split("T")[0];

      const promptText = isRefineMode
        ? `
          Refine and complete a single DepEd Individual Daily Log and Accomplishment Report (IDLAR) entry based on the teacher's details, rough notes, and any attached verification proof.

          ### CONTEXT:
          - Teacher: ${teacherName || "Teacher"} (${position || "Teacher"})
          - Department / Grade Level: ${department || "General Education"}
          - School: ${schoolName || "Public School"}
          - Date: ${baseDate}
          - Work Arrangement: ${arrangement || "Work-From-Home (WFH)"}
          - Rough Accomplishment Notes: ${existingNotes || focusPrompt || "Regular instructional delivery, student monitoring, and checking of outputs."}
          - Existing MOV Notes: ${existingMovs || "None provided"}
          ${attachment?.name ? `- Attached MOV File Name: ${attachment.name}` : ""}

          ### REQUIREMENTS:
          1. Return exactly 1 log object in the "logs" array.
          2. Format "accomplishments" as 2-4 clear, action-oriented DepEd-standard bullet points starting with "• " separated by newlines (e.g., "• Facilitated...\n• Evaluated...").
          3. Format "movs" as 2-3 specific Means of Verification bullet points starting with "• " separated by newlines matching the accomplishments and any attached proof.
          4. Keep "date" as "${baseDate}", and set realistic "timeIn" (e.g. "08:00 AM") and "timeOut" (e.g. "05:00 PM").
          5. "arrangement" MUST be one of: ${validArrangements.join(", ")}.
        `
        : `
          Generate ${safeCount} realistic, detailed DepEd Individual Daily Log and Accomplishment Report (IDLAR) entries.

          ### TEACHER & REPORT CONTEXT:
          - Teacher: ${teacherName || "Teacher"} (${position || "Teacher"})
          - Department / Grade Level / Subject: ${department || "General Education"}
          - School: ${schoolName || "Public School"}
          - Reporting Period: ${reportWeek || "Current Week"}
          - Starting Date: ${baseDate} (advance sequentially across weekdays/school days for each entry)
          - Requested Work Arrangement: ${arrangement && arrangement !== "Auto-Mix" ? arrangement : "Mix appropriate arrangements from Work-From-Home (WFH), Modular Distance Learning, Online / Asynchronous Classes, On-Site / In-Person, Blended Learning"}
          - Teacher's Activity Focus / Notes / Topics: ${focusPrompt || "Regular classroom/online instruction, lesson planning, module preparation, checking student outputs, learner consultation, and assessment recording."}

          ### REQUIREMENTS:
          1. Generate exactly ${safeCount} distinct daily log entries in chronological order starting from ${baseDate} (skipping Saturdays/Sundays unless needed).
          2. Each entry must have specific, non-repetitive, DepEd-compliant bullet points in "accomplishments" (3-4 bullets starting with "• " separated by "\\n") tailored to ${department || "the teacher's subject"} and the teacher's notes.
          3. Each entry must have matching, concrete "movs" (2-3 bullets starting with "• " separated by "\\n", e.g., screenshots, DLL, attendance log, checked quizzes, encoded ECR).
          4. "timeIn" and "timeOut" should be standard school schedule strings like "08:00 AM" and "05:00 PM".
          5. "arrangement" MUST strictly match one of: ${validArrangements.join(", ")}.
          6. Write in the same language as the teacher's notes if specified, otherwise clean professional English.
        `;

      const inputParts: any[] = [{ text: promptText }];
      if (
        attachment &&
        typeof attachment.dataUrl === "string" &&
        attachment.dataUrl.startsWith("data:")
      ) {
        const match = attachment.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          const mimeType = match[1];
          const base64Data = match[2];
          if (mimeType.startsWith("image/") || mimeType === "application/pdf") {
            inputParts.push({
              inline_data: {
                mime_type: mimeType,
                data: base64Data
              }
            });
          }
        }
      }

      const result = await generateContentWithRetry({
        model: "gemini-4-hydrogen",
        input: inputParts,
        system_instruction:
          "You are an expert Philippine DepEd instructional supervisor and administrative assistant specializing in Individual Daily Log and Accomplishment Reports (IDLAR) and Means of Verification (MOVs). Output clean structured JSON.",
        response_format: {
          type: Type.OBJECT,
          properties: {
            logs: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: { type: Type.STRING, description: "YYYY-MM-DD format" },
                  timeIn: { type: Type.STRING, description: "e.g., 08:00 AM" },
                  timeOut: { type: Type.STRING, description: "e.g., 05:00 PM" },
                  arrangement: {
                    type: Type.STRING,
                    description:
                      "One of: Work-From-Home (WFH), Modular Distance Learning, Online / Asynchronous Classes, On-Site / In-Person, Blended Learning"
                  },
                  accomplishments: {
                    type: Type.STRING,
                    description: "Bullet-pointed accomplishments separated by newlines"
                  },
                  movs: {
                    type: Type.STRING,
                    description: "Bullet-pointed Means of Verification separated by newlines"
                  }
                },
                required: ["date", "timeIn", "timeOut", "arrangement", "accomplishments", "movs"]
              }
            }
          },
          required: ["logs"]
        }
      });

      if (!result || !result.text) {
        throw new Error("Empty response from Gemini AI.");
      }

      let parsed: any = {};
      try {
        parsed = JSON.parse(result.text);
      } catch {
        const match = result.text.match(/\{[\s\S]*\}/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          throw new Error("Failed to parse generated IDLAR logs from Gemini AI.");
        }
      }

      const rawLogs = Array.isArray(parsed?.logs) ? parsed.logs : [];
      const sanitizedLogs = rawLogs.map((entry: any, idx: number) => ({
        date: typeof entry?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : baseDate,
        timeIn: typeof entry?.timeIn === "string" && entry.timeIn.trim() ? entry.timeIn.trim() : "08:00 AM",
        timeOut: typeof entry?.timeOut === "string" && entry.timeOut.trim() ? entry.timeOut.trim() : "05:00 PM",
        arrangement: validArrangements.includes(entry?.arrangement)
          ? entry.arrangement
          : validArrangements.includes(arrangement)
            ? arrangement
            : "Work-From-Home (WFH)",
        accomplishments: String(entry?.accomplishments || "").trim(),
        movs: String(entry?.movs || "").trim(),
        _idx: idx
      })).map(({ _idx, ...rest }: any) => rest);

      if (sanitizedLogs.length === 0) {
        throw new Error("Gemini AI did not return any log entries. Please try again with more details.");
      }

      res.json({ logs: sanitizedLogs });
    } catch (error: any) {
      console.error("Gemini IDLAR Gen error:", error);
      res.status(500).json({ error: error?.message || "Failed to generate IDLAR logs with Gemini AI." });
    }
  });

  // Serve offline installer and standalone HTML dynamically on-the-fly (avoiding static build size bloat and empty artifact uploader errors)
  app.get("/teachers_suite_offline_installer.zip", (req, res) => {
    try {
      const distDir = path.resolve("./dist");
      if (!fs.existsSync(distDir)) {
        return res.status(404).send("Build output 'dist' directory not found. Please compile the app first.");
      }
      const zip = new AdmZip();
      
      // 1. Add README
      const readmeContent = `# Teacher's Suite Standalone Offline Desktop App\n\nOptimized for offline use. Launch via the included scripts.`;
      zip.addFile('README.txt', Buffer.from(readmeContent, 'utf8'));

      // 2. Add Launchers
      const winLauncher = `@echo off\necho Starting Offline Server...\npython -m http.server 8080\npause`;
      const linuxLauncher = `#!/bin/bash\npython3 -m http.server 8080`;
      zip.addFile('Launch_App_Windows.bat', Buffer.from(winLauncher, 'utf8'));
      zip.addFile('Launch_App_Linux.sh', Buffer.from(linuxLauncher, 'utf8'));

      // 3. Add App Files (from dist)
      const files = fs.readdirSync(distDir);
      files.forEach(file => {
        if (file === "server.cjs" || file === "server.cjs.map" || file === "teachers_suite_offline_installer.zip" || file === "standalone_offline_app.html") {
          return;
        }
        const filePath = path.join(distDir, file);
        const stat = fs.statSync(filePath);
        if (stat.isDirectory()) {
          zip.addLocalFolder(filePath, path.join('app', file));
        } else {
          zip.addLocalFile(filePath, 'app');
        }
      });

      const zipBuffer = zip.toBuffer();
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename=teachers_suite_offline_installer.zip');
      res.send(zipBuffer);
    } catch (err: any) {
      console.error("Failed to generate dynamic offline ZIP:", err);
      res.status(500).send("Error generating offline installer: " + err.message);
    }
  });

  app.get("/standalone_offline_app.html", (req, res) => {
    const indexHtmlPath = path.join(path.resolve("./dist"), "index.html");
    if (fs.existsSync(indexHtmlPath)) {
      res.setHeader('Content-Type', 'text/html');
      res.sendFile(indexHtmlPath);
    } else {
      res.status(404).send("Standalone offline app template (index.html) not found.");
    }
  });

  // Explicit 404 handler for unmatched /api requests to return JSON instead of HTML SPA
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: `API route ${req.method} ${req.originalUrl} not found.` });
  });

  // Global express error handler to ensure JSON responses
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error("Unhandled server error:", err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: err?.message || "An unexpected server error occurred." });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
  httpServer.requestTimeout = 600000;
  httpServer.headersTimeout = 600000;
}

startServer();
