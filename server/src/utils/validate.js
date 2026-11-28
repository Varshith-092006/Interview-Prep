// Input validation for auth forms.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128; // bcrypt only uses the first 72 bytes anyway

// Only accept plain strings, so objects like {"$ne": null} can never reach a database query.
const str = (value) => (typeof value === "string" ? value.trim() : "");

const normalizeEmail = (value) => str(value).toLowerCase();

const isValidEmail = (email) => email.length <= 254 && EMAIL_RE.test(email);

// Returns an error message, or null if the password is acceptable.
const passwordError = (password) => {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) {
    return `Password must be at least ${MIN_PASSWORD} characters`;
  }
  if (password.length > MAX_PASSWORD) {
    return `Password must be at most ${MAX_PASSWORD} characters`;
  }
  return null;
};

module.exports = { str, normalizeEmail, isValidEmail, passwordError };
