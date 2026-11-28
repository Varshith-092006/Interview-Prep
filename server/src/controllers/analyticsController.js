const Interview = require("../models/Interview");
const Feedback = require("../models/Feedback");
const { buildAnalytics } = require("../services/analyticsService");
const { sendServerError } = require("../utils/http");

// GET /api/analytics
exports.getAnalytics = async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id }).sort({ createdAt: 1 }).lean();
    const feedbacks = await Feedback.find({
      interview: { $in: interviews.map((i) => i._id) },
    }).lean();

    res.status(200).json({ success: true, analytics: buildAnalytics(interviews, feedbacks) });
  } catch (error) {
    sendServerError(res, error);
  }
};
