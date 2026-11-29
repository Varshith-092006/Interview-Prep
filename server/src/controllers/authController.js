const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const { sendPasswordResetEmail } = require("../utils/email");
const { sendServerError, badRequest } = require("../utils/http");
const { str, normalizeEmail, isValidEmail, passwordError } = require("../utils/validate");

const createToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "7d", algorithm: "HS256" });

// The user fields the client sees (never the password hash).
const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email });

const hashResetToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const name = str(req.body.name);
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!name || name.length > 100) return badRequest(res, "Please enter your name");
    if (!isValidEmail(email)) return badRequest(res, "Please enter a valid email address");
    const pwError = passwordError(password);
    if (pwError) return badRequest(res, pwError);

    if (await User.exists({ email })) return badRequest(res, "User already exists");

    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });

    res.status(201).json({ success: true, token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    sendServerError(res, error);
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;

    if (!email || typeof password !== "string" || !password) {
      return badRequest(res, "Email and password are required");
    }

    const user = await User.findOne({ email });
    // Same message for "no such user" and "wrong password" so emails can't be probed.
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return badRequest(res, "Invalid credentials");
    }

    res.status(200).json({ success: true, token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    sendServerError(res, error);
  }
};

// GET /api/auth/me
exports.getCurrentUser = (req, res) => {
  res.status(200).json({ success: true, user: publicUser(req.user) });
};

// PUT /api/auth/update
exports.updateProfile = async (req, res) => {
  try {
    const name = str(req.body.name);
    const email = normalizeEmail(req.body.email);

    if (!name || !email) return badRequest(res, "Name and email are required");
    if (name.length > 100) return badRequest(res, "Name is too long");
    if (!isValidEmail(email)) return badRequest(res, "Please enter a valid email address");

    if (await User.exists({ email, _id: { $ne: req.user._id } })) {
      return badRequest(res, "Email is already in use by another account");
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name, email },
      { returnDocument: "after", runValidators: true }
    );

    res.status(200).json({ success: true, user: publicUser(user) });
  } catch (error) {
    sendServerError(res, error);
  }
};

// POST /api/auth/forgot-password
// Emails a one-time link. The response is the same whether or not the account exists.
exports.forgotPassword = async (req, res) => {
  const genericReply = "If an account with that email exists, a reset link has been sent.";
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmail(email)) return badRequest(res, "Please enter a valid email address");

    const user = await User.findOne({ email });
    if (!user) return res.status(200).json({ success: true, message: genericReply });

    // Email the raw token; store only its hash, valid for 10 minutes.
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = hashResetToken(resetToken);
    user.resetPasswordExpire = Date.now() + 10 * 60 * 1000;
    await user.save();

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    try {
      await sendPasswordResetEmail(user.email, `${clientUrl}/reset-password/${resetToken}`);
    } catch (error) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save();
      throw error;
    }

    res.status(200).json({ success: true, message: genericReply });
  } catch (error) {
    sendServerError(res, error, "Email could not be sent");
  }
};

// POST /api/auth/reset-password/:resetToken
exports.resetPassword = async (req, res) => {
  try {
    const pwError = passwordError(req.body.password);
    if (pwError) return badRequest(res, pwError);

    const token = req.params.resetToken || "";
    if (!/^[a-f0-9]{40,64}$/.test(token)) return badRequest(res, "Invalid or expired reset token");

    const user = await User.findOne({
      resetPasswordToken: hashResetToken(token),
      resetPasswordExpire: { $gt: Date.now() },
    });
    if (!user) return badRequest(res, "Invalid or expired reset token");

    user.password = await bcrypt.hash(req.body.password, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    res.status(200).json({ success: true, message: "Password updated successfully" });
  } catch (error) {
    sendServerError(res, error);
  }
};
