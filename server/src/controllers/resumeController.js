const fs = require("fs/promises");
const Resume = require("../models/Resume");
const { extractText, analyzeText } = require("../services/resumeService");
const { sendServerError, badRequest } = require("../utils/http");

// POST /api/resumes   (multipart form field "resume")
exports.uploadResume = async (req, res) => {
  if (!req.file) return badRequest(res, "Please choose a resume file");

  try {
    const extractedText = await extractText(req.file.path);
    const analysis = await analyzeText(extractedText);
    const { atsScore, ...parsedData } = analysis;

    const resume = await Resume.create({
      user: req.user._id,
      originalName: req.file.originalname.slice(0, 255),
      extractedText,
      parsedData,
      atsScore,
    });

    res.status(201).json({ success: true, resume, analysis });
  } catch (error) {
    sendServerError(res, error, "Could not analyze this resume. Please try again.");
  } finally {
    // The text is saved in the database, so don't keep the file (personal data) on disk.
    fs.unlink(req.file.path).catch((err) => console.error("Failed to delete upload:", err.message));
  }
};

// GET /api/resumes
exports.getMyResumes = async (req, res) => {
  try {
    const resumes = await Resume.find({ user: req.user._id }).select("-extractedText");
    res.status(200).json({ success: true, resumes });
  } catch (error) {
    sendServerError(res, error);
  }
};
