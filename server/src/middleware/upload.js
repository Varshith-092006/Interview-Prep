const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { clientError } = require("../utils/http");

// server/uploads (absolute path, so it works no matter where the server is started).
// Files only live here while being parsed; the resume controller deletes them.
const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

// Only formats the parser can actually read. Extension AND mimetype must match.
const ALLOWED = {
  ".pdf": ["application/pdf"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  // Random server-chosen name; never trust the client's filename.
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeTypes = ALLOWED[ext];

  if (mimeTypes && mimeTypes.includes(file.mimetype)) {
    return cb(null, true);
  }

  cb(clientError("Only PDF or DOCX files are allowed"));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE, files: 1 },
});

module.exports = upload;
