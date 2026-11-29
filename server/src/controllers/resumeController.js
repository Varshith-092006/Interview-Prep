const fs = require("fs/promises");
const mongoose = require("mongoose");
const Resume = require("../models/Resume");
const { extractText } = require("../services/resumeService");
const { inTransaction, addEvent } = require("../events/outbox");
const { TOPICS } = require("../events/topics");
const { sendServerError, badRequest, notFound } = require("../utils/http");

// POST /api/resumes   (multipart form field "resume")
// Extracts the text now (fast), then queues the slow Gemini analysis as an event.
// Responds 202 right away; the client polls GET /api/resumes/:id until status is "ready".
exports.uploadResume = async (req, res) => {
  if (!req.file) return badRequest(res, "Please choose a resume file");

  try {
    const extractedText = await extractText(req.file.path);

    let resume;
    await inTransaction(async (session) => {
      [resume] = await Resume.create(
        [
          {
            user: req.user._id,
            originalName: req.file.originalname.slice(0, 255),
            extractedText,
            status: "processing",
          },
        ],
        { session }
      );
      await addEvent(session, TOPICS.RESUME_UPLOADED, req.user._id, { resumeId: String(resume._id) });
    });

    res.status(202).json({ success: true, resume: { _id: resume._id, status: resume.status } });
  } catch (error) {
    sendServerError(res, error, "Could not upload this resume. Please try again.");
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

// GET /api/resumes/:id   (status: processing | ready | failed)
exports.getResume = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res, "Resume");
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id }).select("-extractedText");
    if (!resume) return notFound(res, "Resume");
    res.status(200).json({ success: true, resume });
  } catch (error) {
    sendServerError(res, error);
  }
};
