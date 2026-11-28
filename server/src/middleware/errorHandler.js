// Last-resort error handler for anything a controller did not handle itself.

const multer = require("multer");

// eslint-disable-next-line no-unused-vars
const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  // Upload problems (file too large, too many files, ...) are the client's to fix.
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 5 MB)" : "Invalid file upload";
    return res.status(400).json({ success: false, message });
  }

  // Malformed JSON body.
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Invalid request body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body is too large" });
  }

  const status = err.status || err.statusCode || 500;

  res.status(status).json({
    success: false,
    // Only show messages that were explicitly marked safe; never leak internals.
    message: err.expose ? err.message : "Server Error",
  });
};

module.exports = errorMiddleware;
