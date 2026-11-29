// Write business data and the events it causes atomically.
//
//   await inTransaction(async (session) => {
//     await interview.save({ session });
//     await addEvent(session, TOPICS.INTERVIEW_COMPLETED, interview._id, { interviewId });
//   });
//
// If anything inside throws, MongoDB rolls back BOTH the data and the event,
// so no event is ever published for a change that didn't happen.

const mongoose = require("mongoose");
const OutboxEvent = require("../models/OutboxEvent");

// Mongoose retries the callback automatically on transient transaction errors.
// Note: MongoDB transactions need a replica set (MongoDB Atlas always is one).
const inTransaction = (fn) => mongoose.connection.transaction(fn);

const addEvent = async (session, topic, key, payload) => {
  if (!session) throw new Error("addEvent must be called inside inTransaction()");
  const [event] = await OutboxEvent.create([{ topic, key: String(key), payload }], { session });
  return event;
};

module.exports = { inTransaction, addEvent };
