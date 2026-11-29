// Everything that talks to Kafka. Only used when EVENT_BUS=kafka.
//
//   sendToKafka()    → used by relay.js to put a job message into a topic
//   createTopics()   → creates the topics with their partition counts (safe to repeat)
//   startConsumers() → used by worker.js to read jobs from the topics and run them

const { Kafka, logLevel } = require("kafkajs");
const { PARTITIONS } = require("./topics");
const { handlers, runJob, jobFailed } = require("./handlers");

const useKafka = () => process.env.EVENT_BUS === "kafka";

// ---------- Connection ----------

let kafka;
const getKafka = () => {
  if (!kafka) {
    const username = process.env.KAFKA_USERNAME; // only for hosted Kafka (Confluent, Aiven, ...)
    kafka = new Kafka({
      clientId: "prepwise",
      brokers: (process.env.KAFKA_BROKERS || "localhost:9092").split(","),
      ssl: Boolean(username),
      sasl: username ? { mechanism: "plain", username, password: process.env.KAFKA_PASSWORD } : undefined,
      logLevel: logLevel.ERROR,
    });
  }
  return kafka;
};

// ---------- Sending (producer) ----------

let producer;
const sendToKafka = async (topic, key, message) => {
  if (!producer) {
    producer = getKafka().producer({ allowAutoTopicCreation: false });
    await producer.connect();
  }
  // The key decides the partition: same key → same partition → kept in order.
  await producer.send({ topic, messages: [{ key, value: JSON.stringify(message) }] });
};

const disconnect = async () => {
  if (producer) await producer.disconnect().catch(() => {});
  producer = undefined;
};

// ---------- Topics ----------

const createTopics = async () => {
  const admin = getKafka().admin();
  await admin.connect();
  try {
    await admin.createTopics({
      waitForLeaders: true,
      topics: Object.entries(PARTITIONS).map(([topic, numPartitions]) => ({ topic, numPartitions })),
    });
  } finally {
    await admin.disconnect();
  }
};

// ---------- Reading (consumers) ----------

const MAX_TRIES = 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const consumers = [];

// One consumer group per topic. If you start several workers, Kafka splits each
// topic's partitions between them, so they share the work.
const startConsumers = async () => {
  for (const [topic, handler] of Object.entries(handlers)) {
    // sessionTimeout: how long Kafka waits before deciding a busy worker is dead.
    // Gemini can be slow, so we give it 5 minutes.
    const consumer = getKafka().consumer({ groupId: handler.name, sessionTimeout: 5 * 60 * 1000 });
    await consumer.connect();
    await consumer.subscribe({ topic, fromBeginning: true });

    await consumer.run({
      eachMessage: async ({ message }) => {
        const event = JSON.parse(message.value.toString());

        // Try the job up to 3 times (waiting 2s, then 4s), then mark it failed.
        for (let attempt = 1; attempt <= MAX_TRIES; attempt++) {
          try {
            return await runJob(event);
          } catch (error) {
            console.warn(`[${handler.name}] attempt ${attempt} failed: ${error.message}`);
            if (attempt === MAX_TRIES) return jobFailed(event, error);
            await sleep(1000 * 2 ** attempt);
          }
        }
      },
    });

    consumers.push(consumer);
    console.log(`[worker] "${handler.name}" is listening on ${topic}`);
  }
};

const stopConsumers = () => Promise.allSettled(consumers.map((c) => c.disconnect()));

module.exports = { useKafka, sendToKafka, disconnect, createTopics, startConsumers, stopConsumers };
