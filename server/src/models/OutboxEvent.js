const mongoose = require("mongoose");

// A job waiting to be sent (the "outbox").
// It is saved together with the data change (see events/outbox.js), and relay.js
// sends it on. If sending fails it stays "pending" and is retried later.
const outboxEventSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true }, // which job, e.g. "interview.completed"
    key: { type: String, required: true }, // e.g. the interview ID (decides the Kafka partition)
    payload: { type: mongoose.Schema.Types.Mixed, required: true }, // data the job needs

    status: { type: String, enum: ["pending", "published", "failed"], default: "pending" },
    attempts: { type: Number, default: 0 }, // how many times sending has failed
    nextAttemptAt: { type: Date, default: Date.now }, // don't retry before this time
    lastError: String,
    publishedAt: Date,
  },
  { timestamps: true }
);

outboxEventSchema.index({ status: 1, nextAttemptAt: 1 });
// Sent jobs are deleted automatically after 7 days.
outboxEventSchema.index({ publishedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

module.exports = mongoose.model("OutboxEvent", outboxEventSchema);
