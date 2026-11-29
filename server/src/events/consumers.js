// Kafka consumers: one consumer group per handler (runs in the worker process).
//
// For each message: run the handler (skipping events already processed). On error,
// retry up to 3 times with backoff; if it still fails, send the message to the
// "dead-letter" topic and move on, so one bad message can't block its partition.
// The offset is only committed after this finishes, so a crash means redelivery.

const { getKafka, publish } = require("./kafka");
const handlers = require("./handlers");
const bus = require("./bus");
const { TOPICS } = require("./topics");

const MAX_ATTEMPTS = 3;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const consumers = [];

const sendToDeadLetter = (message, topic, groupId, error) =>
  publish(TOPICS.DEAD_LETTER, message.key?.toString() || "unknown", JSON.parse(message.value || "{}"), {
    "original-topic": topic,
    "consumer-group": groupId,
    error: String(error.message).slice(0, 500),
    "failed-at": new Date().toISOString(),
  });

const processMessage = async ({ topic, message, heartbeat }, groupId) => {
  let envelope;
  try {
    envelope = JSON.parse(message.value.toString());
  } catch (error) {
    await sendToDeadLetter(message, topic, groupId, new Error(`Malformed message: ${error.message}`));
    return;
  }

  // Gemini calls can be slow; keep telling Kafka this consumer is alive.
  const keepAlive = setInterval(() => heartbeat().catch(() => {}), 3000);
  try {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        await bus.handle(envelope);
        return;
      } catch (error) {
        console.warn(`[${groupId}] ${envelope.eventId} attempt ${attempt} failed: ${error.message}`);
        if (attempt === MAX_ATTEMPTS) {
          await sendToDeadLetter(message, topic, groupId, error); // throws if the broker is down → redelivered
          await bus.giveUp(envelope, error);
          return;
        }
        await sleep(1000 * 2 ** attempt);
      }
    }
  } finally {
    clearInterval(keepAlive);
  }
};

const startConsumers = async () => {
  const kafka = getKafka();

  for (const [topic, handler] of Object.entries(handlers)) {
    const groupId = handler.consumer;
    const consumer = kafka.consumer({ groupId, sessionTimeout: 60_000 });
    await consumer.connect();
    // fromBeginning only matters the first time a group starts; afterwards it
    // resumes from its committed offset. Duplicates are skipped by runOnce.
    await consumer.subscribe({ topic, fromBeginning: true });
    await consumer.run({ eachMessage: (payload) => processMessage(payload, groupId) });
    consumers.push(consumer);
    console.log(`[worker] consumer group "${groupId}" listening on ${topic}`);
  }
};

const stopConsumers = () => Promise.allSettled(consumers.map((c) => c.disconnect()));

module.exports = { startConsumers, stopConsumers };
