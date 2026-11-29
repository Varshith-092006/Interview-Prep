const Feedback = require("../models/Feedback");
const Interview = require("../models/Interview");
const { inTransaction, addEvent } = require("../events/outbox");
const { TOPICS } = require("../events/topics");
const { sendServerError, badRequest, notFound } = require("../utils/http");

// GET /api/feedback/:interviewId
// → { feedback, status, message }   status: none | pending | ready | failed | no_answers
exports.getFeedback = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.interviewId, req.user._id);
    if (!interview) return notFound(res, "Interview");

    const feedback = await Feedback.findOne({ interview: interview._id });
    res.status(200).json({
      success: true,
      feedback,
      status: feedback ? "ready" : interview.feedbackStatus || "none",
      message: interview.feedbackError || "",
    });
  } catch (error) {
    sendServerError(res, error);
  }
};

// POST /api/feedback/:interviewId   — (re)queue grading, e.g. after a failure.
exports.generateFeedback = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.interviewId, req.user._id);
    if (!interview) return notFound(res, "Interview");
    if (interview.status !== "Completed") return badRequest(res, "Finish the interview first");

    if (await Feedback.exists({ interview: interview._id })) {
      return res.status(200).json({ success: true, status: "ready" });
    }
    if (interview.feedbackStatus === "pending") {
      return res.status(202).json({ success: true, status: "pending" });
    }

    await inTransaction(async (session) => {
      interview.set({ feedbackStatus: "pending", feedbackError: "" });
      await interview.save({ session });
      await addEvent(session, TOPICS.INTERVIEW_COMPLETED, interview._id, {
        interviewId: String(interview._id),
      });
    });

    res.status(202).json({ success: true, status: "pending" });
  } catch (error) {
    sendServerError(res, error);
  }
};
