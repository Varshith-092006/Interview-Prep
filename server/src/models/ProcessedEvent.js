const mongoose = require("mongoose");

// Idempotent consumer ("inbox"): records which events a consumer already handled.
// Kafka delivers at-least-once, so after a crash or rebalance the same message can
// arrive again; this lets the consumer skip it instead of doing the work twice.
const processedEventSchema = new mongoose.Schema({
  _id: { type: String }, // "<consumer>:<eventId>"
  processedAt: { type: Date, default: Date.now, expires: 30 * 24 * 60 * 60 }, // kept 30 days
});

module.exports = mongoose.model("ProcessedEvent", processedEventSchema);
