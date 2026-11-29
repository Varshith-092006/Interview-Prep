// Resume pipeline: read the uploaded file -> extract text -> ask Gemini to structure it.

const fs = require("fs/promises");
const path = require("path");
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");
const { generateJSON } = require("../config/gemini");
const { clientError } = require("../utils/http");
const { score100, text, strings, objects } = require("../utils/sanitize");

const MAX_RESUME_CHARS = 30000;

// ---------- 1. Extract plain text from a PDF or DOCX file ----------

const extractText = async (filePath) => {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".pdf") {
    try {
      // Give pdf-parse its own copy of the bytes. Small Node buffers live inside a shared
      // memory pool, and pdf-parse's bundled pdf.js reads the whole pool instead of just
      // this file's slice, which made small PDFs fail with "bad XRef entry".
      const data = await pdfParse(new Uint8Array(await fs.readFile(filePath)));
      return data.text;
    } catch (error) {
      if (error.message?.includes("bad XRef entry")) {
        throw clientError(
          "This PDF is corrupted or uses an unsupported format. Open it, use 'Print to PDF' or 'Export as PDF', and upload the new file."
        );
      }
      throw clientError("Could not read this PDF. Please make sure it is a text-based PDF.");
    }
  }

  if (ext === ".docx") {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  }

  throw clientError("Unsupported file format");
};

// ---------- 2. Ask Gemini for structured resume data ----------

const buildPrompt = (resumeText) => `
Analyze this resume.

Return ONLY valid JSON in exactly this format:

{
  "skills": ["skill1", "skill2"],
  "technologies": ["tech1", "tech2"],
  "projects": [{ "name": "Project Name", "summary": "Project summary and description" }],
  "experience": [
    { "company": "Company Name", "role": "Job Title", "duration": "Dates", "description": ["bullet 1", "bullet 2"] }
  ],
  "education": [
    { "degree": "Degree Name", "institution": "School", "location": "City", "gpa": "GPA if present", "years": "Dates" }
  ],
  "strengths": ["strength1", "strength2"],
  "weaknesses": ["weakness1", "weakness2"],
  "atsScore": 85
}

"atsScore" is an integer from 0 to 100. Use empty arrays for missing sections.

Resume:

${resumeText.slice(0, MAX_RESUME_CHARS)}
`;

const analyzeText = async (resumeText) => {
  const content = (resumeText || "").trim();

  if (content.length < 50) {
    throw clientError(
      "We couldn't find readable text in this file. If it's a scanned image, export it as a text-based PDF and try again."
    );
  }

  const raw = await generateJSON(buildPrompt(content));

  // Never trust AI output blindly: coerce every field to the expected shape.
  return {
    skills: strings(raw.skills, 50),
    technologies: strings(raw.technologies, 50),
    projects: objects(raw.projects, (p) => ({ name: text(p.name, 200), summary: text(p.summary) })),
    experience: objects(raw.experience, (e) => ({
      company: text(e.company, 200),
      role: text(e.role, 200),
      duration: text(e.duration, 100),
      description: strings(e.description),
    })),
    education: objects(raw.education, (e) => ({
      degree: text(e.degree, 200),
      institution: text(e.institution, 200),
      location: text(e.location, 200),
      gpa: text(e.gpa, 50),
      years: text(e.years, 100),
    })),
    strengths: strings(raw.strengths),
    weaknesses: strings(raw.weaknesses),
    atsScore: score100(raw.atsScore),
  };
};

module.exports = { extractText, analyzeText };
