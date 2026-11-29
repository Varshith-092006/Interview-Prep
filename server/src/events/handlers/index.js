// Which code runs for which job, plus a guard so a job never runs twice.

const ProcessedEvent = require("../../models/ProcessedEvent");
const { TOPICS } = require("../topics");

const handlers = {
  [TOPICS.RESUME_UPLOADED]: require("./resumeAnalyzer"),
  [TOPICS.INTERVIEW_COMPLETED]: require("./feedbackGenerator"),
  [TOPICS.VAPI_CLEANUP]: require("./vapiCleaner"),
  [TOPICS.FEEDBACK_GENERATED]: require("./notifier"),
};

// Run the job for one event. The same event can arrive twice (e.g. a retry after a
// crash), so we remember finished events in ProcessedEvent and skip repeats.
const runJob = async (event) => {
  const handler = handlers[event.topic];
  if (!handler) return;

  const doneId = `${handler.name}:${event.eventId}`;
  if (await ProcessedEvent.exists({ _id: doneId })) return; // already done

  await handler.run(event);
  await ProcessedEvent.create({ _id: doneId }).catch(() => {}); // ignore "already saved"
};

// Called when a job has failed too many times: let the user see it failed.
const jobFailed = async (event, error) => {
  console.error(`[jobs] giving up on ${event.topic} ${event.eventId}: ${error.message}`);
  await handlers[event.topic]?.onFail?.(event).catch(console.error);
};

module.exports = { handlers, runJob, jobFailed };
