const router = require("express").Router();
const auth = require("../middleware/auth");
const c = require("../controllers/voiceController");

router.use(auth);

router.post("/:id/start", c.startSession);
router.post("/:id/transcript", c.saveTranscriptLine);
router.post("/:id/complete", c.completeSession);

module.exports = router;
