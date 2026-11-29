// The list of Kafka topics (think of each one as a named queue of jobs).
//
// partitions: how many workers can work on that topic at the same time.
// Each message also has a "key" (e.g. the interview ID). Messages with the same key
// always land in the same partition, so jobs for one interview run in order.

const TOPICS = {
  RESUME_UPLOADED: "resume.uploaded", //         job: analyze a new resume with Gemini
  INTERVIEW_COMPLETED: "interview.completed", // job: grade a finished interview with Gemini
  VAPI_CLEANUP: "vapi.cleanup", //               job: delete a used Vapi voice assistant
  FEEDBACK_GENERATED: "feedback.generated", //   job: email the user that their report is ready
};

const PARTITIONS = {
  [TOPICS.RESUME_UPLOADED]: 6,
  [TOPICS.INTERVIEW_COMPLETED]: 6,
  [TOPICS.VAPI_CLEANUP]: 3,
  [TOPICS.FEEDBACK_GENERATED]: 3,
};

module.exports = { TOPICS, PARTITIONS };
