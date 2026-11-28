const router = require("express").Router();
const auth = require("../middleware/auth");
const c = require("../controllers/interviewController");

router.use(auth); // every interview route requires login

router.post("/", c.createInterview);
router.get("/", c.getMyInterviews);
router.get("/:id", c.getInterview);
router.put("/:id/bookmark", c.toggleBookmark);

module.exports = router;
