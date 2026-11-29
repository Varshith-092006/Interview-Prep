// API entry point: check config, connect to MongoDB, start HTTP + the outbox relay.

require("dotenv").config();
const mongoose = require("mongoose");

// Refuse to start with a missing or easily guessable JWT secret.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be set and at least 32 characters long.");
  process.exit(1);
}

const app = require("./app");
const relay = require("./events/relay");
const kafka = require("./events/kafka");

const PORT = process.env.PORT || 5000;

const start = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  // With Kafka, make sure the topics exist. If Kafka is down the API still works;
  // jobs wait in MongoDB and the relay sends them once Kafka is back.
  if (kafka.useKafka()) {
    kafka.createTopics().catch((error) => console.warn("[kafka] could not create topics yet:", error.message));
  }

  relay.start();

  const shutdown = async () => {
    console.log("Shutting down...");
    server.close();
    await relay.stop();
    await kafka.disconnect();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
};

start();
