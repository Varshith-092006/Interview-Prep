// Outbox relay: moves pending outbox events to the event bus.
//
// Every second it claims due events and publishes them. On failure the event goes
// back to "pending" with exponential backoff (2s, 4s, 8s… max 60s):
//   • Kafka mode — keeps retrying forever, so when the broker is down events simply
//     wait in MongoDB and flow out as soon as it is back. Nothing is lost.
//   • Inline mode — the handler runs here; after 5 failed attempts the event is
//     marked "failed" (our dead-letter) and the handler's onGiveUp runs.
//
// Several API instances can run the relay at once: claiming is an atomic
// findOneAndUpdate with a lock, so each event is taken by only one of them.

const OutboxEvent = require("../models/OutboxEvent");
const bus = require("./bus");

const POLL_INTERVAL_MS = 1000;
const CONCURRENCY = 5; // events delivered in parallel per round
const LOCK_MS = 2 * 60 * 1000; // a claim expires if this instance dies mid-delivery
const MAX_INLINE_ATTEMPTS = 5;

let running = false;
let loop;

const toEnvelope = (event) => ({
  eventId: String(event._id),
  topic: event.topic,
  key: event.key,
  data: event.payload,
  occurredAt: event.createdAt,
});

const backoffMs = (attempts) => Math.min(60_000, 1000 * 2 ** attempts);

// Atomically take one due event (or one whose previous claim expired).
const claimNext = () => {
  const now = new Date();
  return OutboxEvent.findOneAndUpdate(
    {
      $or: [
        { status: "pending", nextAttemptAt: { $lte: now } },
        { status: "processing", lockedUntil: { $lt: now } },
      ],
    },
    { $set: { status: "processing", lockedUntil: new Date(now.getTime() + LOCK_MS) } },
    { sort: { nextAttemptAt: 1 }, returnDocument: "after" }
  );
};

const deliver = async (event) => {
  try {
    await bus.publish(toEnvelope(event));
    await OutboxEvent.updateOne(
      { _id: event._id },
      { $set: { status: "published", publishedAt: new Date() }, $unset: { lockedUntil: 1, lastError: 1 } }
    );
  } catch (error) {
    const attempts = event.attempts + 1;
    const giveUp = bus.mode() === "inline" && attempts >= MAX_INLINE_ATTEMPTS;

    await OutboxEvent.updateOne(
      { _id: event._id },
      {
        $set: {
          status: giveUp ? "failed" : "pending",
          attempts,
          lastError: String(error.message).slice(0, 500),
          nextAttemptAt: new Date(Date.now() + backoffMs(attempts)),
        },
        $unset: { lockedUntil: 1 },
      }
    );
    console.warn(`[outbox] ${event.topic} ${event._id} attempt ${attempts} failed: ${error.message}`);
    if (giveUp) await bus.giveUp(toEnvelope(event), error);
  }
};

// Claim and deliver due events; returns how many were handled.
const runOnce = async () => {
  const batch = [];
  for (let i = 0; i < CONCURRENCY; i++) {
    const event = await claimNext();
    if (!event) break;
    batch.push(event);
  }
  await Promise.allSettled(batch.map(deliver));
  return batch.length;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const start = () => {
  if (running) return;
  running = true;
  console.log(`[outbox] relay started (event bus: ${bus.mode()})`);

  loop = (async () => {
    while (running) {
      try {
        const handled = await runOnce();
        if (handled === 0) await sleep(POLL_INTERVAL_MS); // idle: wait; busy: keep draining
      } catch (error) {
        console.error("[outbox] relay error:", error.message); // e.g. MongoDB unreachable
        await sleep(POLL_INTERVAL_MS * 5);
      }
    }
  })();
};

const stop = async () => {
  running = false;
  await loop;
};

module.exports = { start, stop, runOnce };
