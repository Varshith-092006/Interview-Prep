// Save data AND the job it needs in one go, so they can never get out of sync.
//
//   await inTransaction(async (session) => {
//     await interview.save({ session });                                          // the data
//     await addEvent(session, TOPICS.INTERVIEW_COMPLETED, interview._id, {...});   // the job
//   });
//
// "Transaction" = MongoDB saves everything inside it together, or nothing at all.
// The job is only a row in the OutboxEvent collection; relay.js sends it on later.

const mongoose = require("mongoose");
const OutboxEvent = require("../models/OutboxEvent");

// Mongoose creates the `session` and passes it to your function.
// Every save that should be part of the transaction must be given that session.
const inTransaction = (fn) => mongoose.connection.transaction(fn);

const addEvent = (session, topic, key, payload) =>
  OutboxEvent.create([{ topic, key: String(key), payload }], { session });

module.exports = { inTransaction, addEvent };
