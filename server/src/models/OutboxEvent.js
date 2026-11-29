const mongoose = require("mongoose");

// Transactional outbox: an event waiting to be published.
// It is written in the SAME MongoDB transaction as the business change, so either
// both are saved or neither is. The outbox relay then publishes it, retrying until
// the broker accepts it — an event is never lost because Kafka was down.
const outboxEventSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    key: { type: String, required: true }, // Kafka message key → decides the partition
    payload: { type: mongoose.Schema.Types.Mixed, required: true },

    status: {
      type: String,
      enum: ["pending", "processing", "published", "failed"],
      default: "pending",
    },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: Date.now },
    lockedUntil: Date, // a relay instance owns this event until then
    lastError: String,
    publishedAt: Date,
  },
  { timestamps: true }
);

// The relay looks for due events in creation order.
outboxEventSchema.index({ status: 1, nextAttemptAt: 1 });
// Published events are deleted automatically after 7 days.
outboxEventSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

module.exports = mongoose.model("OutboxEvent", outboxEventSchema);
