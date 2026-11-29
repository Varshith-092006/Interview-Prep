// Express app: global middleware + one router per feature.

const express = require("express");
const cors = require("cors");
const errorHandler = require("./middleware/errorHandler");

const app = express();

app.disable("x-powered-by");

// Behind a hosting proxy (Render, Railway, ...) this makes req.ip the real
// client IP, which the rate limiter relies on.
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

app.use(
  cors({
    origin: process.env.NODE_ENV === "production" ? process.env.CLIENT_URL : "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "100kb" }));

// Health check: database state and the outbox backlog (pending = waiting for the broker).
app.get("/api/health", async (req, res) => {
  const mongoose = require("mongoose");
  const OutboxEvent = require("./models/OutboxEvent");
  const dbUp = mongoose.connection.readyState === 1;
  const [pending, failed] = dbUp
    ? await Promise.all([
        OutboxEvent.countDocuments({ status: "pending" }),
        OutboxEvent.countDocuments({ status: "failed" }),
      ])
    : [null, null];
  res.status(dbUp ? 200 : 503).json({
    status: dbUp ? "ok" : "degraded",
    database: dbUp ? "connected" : "disconnected",
    eventBus: require("./events/kafka").useKafka() ? "kafka" : "inline",
    outbox: { pending, failed },
  });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/resumes", require("./routes/resumeRoutes"));
app.use("/api/interviews", require("./routes/interviewRoutes"));
app.use("/api/voice", require("./routes/voiceRoutes"));
app.use("/api/feedback", require("./routes/feedbackRoutes"));
app.use("/api/analytics", require("./routes/analyticsRoutes"));

app.use(errorHandler);

module.exports = app;
