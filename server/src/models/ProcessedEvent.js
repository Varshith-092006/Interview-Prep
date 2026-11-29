const mongoose = require("mongoose");

// Remembers which jobs are already done, so a job that arrives twice is skipped.
// _id looks like "feedback-generator:<eventId>". Rows are deleted after 30 days.
const processedEventSchema = new mongoose.Schema({
  _id: { type: String },
  processedAt: { type: Date, default: Date.now, expires: 30 * 24 * 60 * 60 },
});

module.exports = mongoose.model("ProcessedEvent", processedEventSchema);
