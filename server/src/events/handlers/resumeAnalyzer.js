// Consumer group "resume-analyzer" ← topic resume.uploaded
// Sends the extracted resume text to Gemini and stores the structured result.

const Resume = require("../../models/Resume");
const { analyzeText } = require("../../services/resumeService");

module.exports = {
  consumer: "resume-analyzer",

  async handle({ data }) {
    const resume = await Resume.findById(data.resumeId);
    if (!resume || resume.status === "ready") return; // deleted, or already analyzed

    try {
      const { atsScore, ...parsedData } = await analyzeText(resume.extractedText);
      resume.set({ parsedData, atsScore, status: "ready", error: "" });
    } catch (error) {
      if (!error.expose) throw error; // Gemini/network problem → retry
      resume.set({ status: "failed", error: error.message }); // e.g. no readable text: retrying won't help
    }
    await resume.save();
  },

  // Called once all retries are used up.
  async onGiveUp({ data }) {
    await Resume.updateOne(
      { _id: data.resumeId, status: "processing" },
      { status: "failed", error: "We couldn't analyze this resume. Please try uploading it again." }
    );
  },
};
