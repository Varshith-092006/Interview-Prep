// Run a consumer's work at most once per event.
//
// Kafka guarantees "at least once" delivery: after a crash before the offset is
// committed, the same message comes again. We remember handled event IDs and skip repeats.
// The handlers themselves are also written to be safe to repeat (e.g. "create feedback
// unless it exists"), so a crash between the work and the record is harmless too.

const ProcessedEvent = require("../models/ProcessedEvent");

const runOnce = async (consumer, eventId, work) => {
  const id = `${consumer}:${eventId}`;
  if (await ProcessedEvent.exists({ _id: id })) return { skipped: true };

  await work();

  try {
    await ProcessedEvent.create({ _id: id });
  } catch (error) {
    if (error.code !== 11000) throw error; // 11000 = another instance recorded it first
  }
  return { skipped: false };
};

module.exports = { runOnce };
