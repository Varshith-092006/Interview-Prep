const router = require("express").Router();
const auth = require("../middleware/auth");
const c = require("../controllers/analyticsController");

router.get("/", auth, c.getAnalytics);

module.exports = router;
