const router = require("express").Router();
const auth = require("../middleware/auth");
const upload = require("../middleware/upload");
const rateLimit = require("../middleware/rateLimit");
const c = require("../controllers/resumeController");

// Each upload costs a Gemini call.
const uploadLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: "Upload limit reached. Please try again later.",
});

router.post("/", auth, uploadLimit, upload.single("resume"), c.uploadResume);
router.get("/", auth, c.getMyResumes);
router.get("/:id", auth, c.getResume); // poll analysis status

module.exports = router;
