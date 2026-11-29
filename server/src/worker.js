// Worker entry point (EVENT_BUS=kafka): runs the Kafka consumer groups.
// Start as many copies as you like — Kafka spreads each topic's partitions across them.
//   npm run worker

require("dotenv").config();
const mongoose = require("mongoose");
const bus = require("./events/bus");

const start = async () => {
  if (bus.mode() !== "kafka") {
    console.log("EVENT_BUS is not 'kafka': events are handled inside the API process, no worker needed.");
    process.exit(0);
  }

  const { ensureTopics, disconnectProducer } = require("./events/kafka");
  const { startConsumers, stopConsumers } = require("./events/consumers");

  await mongoose.connect(process.env.MONGO_URI);
  console.log("[worker] MongoDB connected");

  await ensureTopics();
  await startConsumers();

  const shutdown = async () => {
    console.log("[worker] shutting down...");
    await stopConsumers();
    await disconnectProducer();
    await mongoose.disconnect();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
};

start().catch((error) => {
  console.error("[worker] failed to start:", error.message);
  process.exit(1);
});
