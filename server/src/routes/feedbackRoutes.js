const router = require("express").Router();
const auth = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const c = require("../controllers/feedbackController");

// Each generation costs a Gemini call.
const generateLimit = rateLimit({ windowMs: 60 * 60 * 1000, max: 30 });

router.get("/:interviewId", auth, c.getFeedback);
router.post("/:interviewId", auth, generateLimit, c.generateFeedback);

module.exports = router;
