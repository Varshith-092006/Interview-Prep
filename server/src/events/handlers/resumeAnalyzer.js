// Job for topic "resume.uploaded": send the resume text to Gemini and save the result.

const Resume = require("../../models/Resume");
const { analyzeText } = require("../../services/resumeService");

module.exports = {
  name: "resume-analyzer",

  async run({ data }) {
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

  // Called when every retry has failed.
  async onFail({ data }) {
    await Resume.updateOne(
      { _id: data.resumeId, status: "processing" },
      { status: "failed", error: "We couldn't analyze this resume. Please try uploading it again." }
    );
  },
};
