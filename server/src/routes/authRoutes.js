const router = require("express").Router();
const auth = require("../middleware/auth");
const rateLimit = require("../middleware/rateLimit");
const c = require("../controllers/authController");

const MINUTE = 60 * 1000;
const loginLimit = rateLimit({
  windowMs: 15 * MINUTE,
  max: 10,
  message: "Too many login attempts. Please try again in 15 minutes.",
});
const registerLimit = rateLimit({ windowMs: 60 * MINUTE, max: 10 });
const resetLimit = rateLimit({
  windowMs: 15 * MINUTE,
  max: 5,
  message: "Too many password reset requests. Please try again later.",
});

router.post("/register", registerLimit, c.register);
router.post("/login", loginLimit, c.login);
router.post("/forgot-password", resetLimit, c.forgotPassword);
router.post("/reset-password/:resetToken", resetLimit, c.resetPassword);

router.get("/me", auth, c.getCurrentUser);
router.put("/me", auth, c.updateProfile);

module.exports = router;
