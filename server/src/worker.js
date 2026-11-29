// Worker (only for EVENT_BUS=kafka): reads jobs from Kafka and runs them.
// Start as many copies as you like with `npm run worker`; Kafka shares the work between them.

require("dotenv").config();
const mongoose = require("mongoose");
const kafka = require("./events/kafka");

const start = async () => {
  if (!kafka.useKafka()) {
    console.log("EVENT_BUS is not 'kafka': jobs run inside the API, no worker needed.");
    process.exit(0);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("[worker] MongoDB connected");

  await kafka.createTopics();
  await kafka.startConsumers();

  const shutdown = async () => {
    console.log("[worker] shutting down...");
    await kafka.stopConsumers();
    await kafka.disconnect();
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
