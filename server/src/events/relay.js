// The relay: every second, take waiting jobs from the OutboxEvent collection and send them on.
//
//   EVENT_BUS=kafka  → send the job to its Kafka topic (worker.js runs it).
//   otherwise        → run the job right here (no Kafka needed, e.g. on Render).
//
// If sending fails, the job stays in MongoDB and is retried later (2s, 4s, 8s ... max 60s).
// So if Kafka is down, nothing is lost: jobs simply wait until it is back.

const OutboxEvent = require("../models/OutboxEvent");
const { useKafka, sendToKafka } = require("./kafka");
const { runJob, jobFailed } = require("./handlers");

const MAX_TRIES_WITHOUT_KAFKA = 5;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Send (or run) one job, then record the result on its outbox row.
const sendOne = async (row) => {
  const event = { eventId: String(row._id), topic: row.topic, key: row.key, data: row.payload };

  try {
    if (useKafka()) await sendToKafka(row.topic, row.key, event);
    else await runJob(event);

    await OutboxEvent.updateOne({ _id: row._id }, { status: "published", publishedAt: new Date() });
  } catch (error) {
    const attempts = row.attempts + 1;
    // With Kafka we keep retrying forever (Kafka being down is temporary).
    // Without Kafka the job itself failed (e.g. Gemini error), so stop after 5 tries.
    const giveUp = !useKafka() && attempts >= MAX_TRIES_WITHOUT_KAFKA;
    const waitSeconds = Math.min(60, 2 ** attempts);

    await OutboxEvent.updateOne(
      { _id: row._id },
      {
        status: giveUp ? "failed" : "pending",
        attempts,
        lastError: error.message,
        nextAttemptAt: new Date(Date.now() + waitSeconds * 1000),
      }
    );
    console.warn(`[relay] ${row.topic} attempt ${attempts} failed: ${error.message}`);
    if (giveUp) await jobFailed(event, error);
  }
};

let running = false;
let loop;

const start = () => {
  running = true;
  console.log(`[relay] started (${useKafka() ? "sending jobs to Kafka" : "running jobs here, no Kafka"})`);

  loop = (async () => {
    while (running) {
      try {
        // Up to 5 jobs whose retry time has come, oldest first, handled side by side.
        const rows = await OutboxEvent.find({ status: "pending", nextAttemptAt: { $lte: new Date() } })
          .sort({ createdAt: 1 })
          .limit(5);
        await Promise.all(rows.map(sendOne));
        if (rows.length === 0) await sleep(1000); // nothing to do: check again in 1 second
      } catch (error) {
        console.error("[relay] error:", error.message); // e.g. MongoDB unreachable
        await sleep(5000);
      }
    }
  })();
};

// Finish the current round, then stop (used when the server shuts down).
const stop = async () => {
  running = false;
  await loop;
};

module.exports = { start, stop };
