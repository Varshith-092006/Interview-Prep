// Google Gemini client. Everything we ask Gemini for is JSON, so we only expose generateJSON().

require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
if (!apiKey) {
  console.error("Missing GEMINI_API_KEY.");
  process.exit(1);
}

// JSON mode: Gemini is constrained to return a single valid JSON value.
const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
  model: "gemini-2.5-flash",
  generationConfig: { responseMimeType: "application/json" },
});

const parseJSON = (text) => {
  const cleaned = text.replace(/```json|```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Fall back to the outermost {...} block if anything surrounds it.
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) return JSON.parse(cleaned.slice(start, end + 1));
    throw new Error("Gemini returned invalid JSON");
  }
};

// Send a prompt and return the parsed JSON answer, retrying once on a bad response.
const generateJSON = async (prompt, attempts = 2) => {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      const result = await model.generateContent(prompt);
      return parseJSON(result.response.text());
    } catch (error) {
      lastError = error;
      console.error(`Gemini attempt ${i} failed:`, error.message);
    }
  }
  throw lastError;
};

module.exports = { generateJSON };
