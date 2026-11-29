// Where published events go, chosen by EVENT_BUS:
//
//   inline (default) — the event is handled right away inside this process.
//                      No Kafka needed (simple hosting, local dev, tests).
//   kafka            — the event is sent to its Kafka topic; worker processes
//                      (npm run worker) consume it and can be scaled out.
//
// Either way the same handlers run, and the outbox guarantees delivery.

const handlers = require("./handlers");
const { runOnce } = require("./idempotency");

const mode = () => (process.env.EVENT_BUS === "kafka" ? "kafka" : "inline");

// Run the topic's handler once per event (shared by inline mode and Kafka consumers).
const handle = async (envelope) => {
  const handler = handlers[envelope.topic];
  if (!handler) return;
  await runOnce(handler.consumer, envelope.eventId, () => handler.handle(envelope));
};

const giveUp = async (envelope, error) => {
  const handler = handlers[envelope.topic];
  console.error(`[events] giving up on ${envelope.topic} ${envelope.eventId}:`, error.message);
  if (handler?.onGiveUp) await handler.onGiveUp(envelope, error).catch(console.error);
};

const publish = async (envelope) => {
  if (mode() === "kafka") {
    const { publish: sendToKafka } = require("./kafka");
    await sendToKafka(envelope.topic, envelope.key, envelope, { eventId: envelope.eventId });
  } else {
    await handle(envelope);
  }
};

module.exports = { mode, publish, handle, giveUp };
