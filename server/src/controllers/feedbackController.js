const Feedback = require("../models/Feedback");
const Interview = require("../models/Interview");
const { getOrCreateFeedback } = require("../services/feedbackService");
const { sendServerError, notFound } = require("../utils/http");

// GET /api/feedback/:interviewId   (feedback is null if not generated yet)
exports.getFeedback = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.interviewId, req.user._id);
    if (!interview) return notFound(res, "Interview");

    const feedback = await Feedback.findOne({ interview: interview._id });
    res.status(200).json({ success: true, feedback });
  } catch (error) {
    sendServerError(res, error);
  }
};

// POST /api/feedback/:interviewId   (generates it with Gemini, or returns the existing one)
exports.generateFeedback = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.interviewId, req.user._id);
    if (!interview) return notFound(res, "Interview");

    const { feedback, created } = await getOrCreateFeedback(interview);
    res.status(created ? 201 : 200).json({ success: true, feedback });
  } catch (error) {
    sendServerError(res, error, "Could not generate feedback. Please try again.");
  }
};
