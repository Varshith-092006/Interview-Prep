// Every Kafka topic in the system, in one place.
//
// partitions = the most consumer instances that can work on a topic in parallel.
//   The two Gemini-heavy topics get 6 so up to 6 workers can share the load.
// key = what the message key is; all events with the same key go to the same
//   partition, so they are processed in order (e.g. everything for one interview).

const TOPICS = {
  RESUME_UPLOADED: "resume.uploaded",
  INTERVIEW_COMPLETED: "interview.completed",
  VAPI_CLEANUP: "vapi.cleanup",
  FEEDBACK_GENERATED: "feedback.generated",
  DEAD_LETTER: "dead-letter",
};

const TOPIC_CONFIG = [
  { name: TOPICS.RESUME_UPLOADED, partitions: 6, key: "userId" },
  { name: TOPICS.INTERVIEW_COMPLETED, partitions: 6, key: "interviewId" },
  { name: TOPICS.VAPI_CLEANUP, partitions: 3, key: "interviewId" },
  { name: TOPICS.FEEDBACK_GENERATED, partitions: 3, key: "userId" },
  { name: TOPICS.DEAD_LETTER, partitions: 3, key: "original key" },
];

module.exports = { TOPICS, TOPIC_CONFIG };
