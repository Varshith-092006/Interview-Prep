// Which handler (consumer group) processes which topic.
const { TOPICS } = require("../topics");

module.exports = {
  [TOPICS.RESUME_UPLOADED]: require("./resumeAnalyzer"),
  [TOPICS.INTERVIEW_COMPLETED]: require("./feedbackGenerator"),
  [TOPICS.VAPI_CLEANUP]: require("./vapiCleaner"),
  [TOPICS.FEEDBACK_GENERATED]: require("./notifier"),
};
