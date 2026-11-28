const mongoose = require("mongoose");
const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const { sendServerError, badRequest, notFound } = require("../utils/http");

// POST /api/interviews
exports.createInterview = async (req, res) => {
  try {
    const { role, seniority, difficulty, mode, totalQuestions, resumeId } = req.body;

    // A resume can only be attached if it belongs to the current user.
    if (resumeId) {
      const owned =
        mongoose.isValidObjectId(resumeId) && (await Resume.exists({ _id: resumeId, user: req.user._id }));
      if (!owned) return notFound(res, "Resume");
    }

    const interview = await Interview.create({
      user: req.user._id,
      resume: resumeId || undefined,
      title: `${role} Interview`,
      role,
      seniority,
      difficulty,
      mode,
      totalQuestions: Math.min(Math.max(parseInt(totalQuestions, 10) || 5, 1), 20),
      status: "Pending",
    });

    res.status(201).json({ success: true, interview });
  } catch (error) {
    if (error.name === "ValidationError") return badRequest(res, "Invalid interview details");
    sendServerError(res, error);
  }
};

// GET /api/interviews
exports.getMyInterviews = async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate("resume", "originalName atsScore");

    res.status(200).json({ success: true, interviews });
  } catch (error) {
    sendServerError(res, error);
  }
};

// GET /api/interviews/:id
exports.getInterview = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.id, req.user._id);
    if (!interview) return notFound(res, "Interview");

    res.status(200).json({ success: true, interview });
  } catch (error) {
    sendServerError(res, error);
  }
};

// PUT /api/interviews/:id/bookmark
exports.toggleBookmark = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.id, req.user._id);
    if (!interview) return notFound(res, "Interview");

    interview.bookmarked = !interview.bookmarked;
    await interview.save();

    res.status(200).json({ success: true, bookmarked: interview.bookmarked });
  } catch (error) {
    sendServerError(res, error);
  }
};
