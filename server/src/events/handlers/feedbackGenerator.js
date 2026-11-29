// Consumer group "feedback-generator" ← topic interview.completed
// Grades the transcript with Gemini, then saves the report, updates the interview
// and emits feedback.generated — all in ONE transaction (outbox pattern again).

const Feedback = require("../../models/Feedback");
const Interview = require("../../models/Interview");
const { gradeInterview } = require("../../services/feedbackService");
const { inTransaction, addEvent } = require("../outbox");
const { TOPICS } = require("../topics");

module.exports = {
  consumer: "feedback-generator",

  async handle({ data }) {
    const interview = await Interview.findById(data.interviewId);
    if (!interview) return;

    // Safe to repeat: if a report already exists, just make sure the status says so.
    if (await Feedback.exists({ interview: interview._id })) {
      await Interview.updateOne({ _id: interview._id }, { feedbackStatus: "ready", feedbackError: "" });
      return;
    }

    const result = await gradeInterview(interview); // throws on Gemini errors → retried

    if (result.noAnswers) {
      interview.set({ feedbackStatus: "no_answers", feedbackError: result.message });
      await interview.save();
      return;
    }

    try {
      await inTransaction(async (session) => {
        await Feedback.create([result.feedback], { session });
        interview.set({ score: result.score, feedbackStatus: "ready", feedbackError: "" });
        await interview.save({ session });
        await addEvent(session, TOPICS.FEEDBACK_GENERATED, interview.user, {
          interviewId: String(interview._id),
          userId: String(interview.user),
          score: result.score,
        });
      });
    } catch (error) {
      if (error.code !== 11000) throw error; // 11000: another worker saved the report first
    }
  },

  async onGiveUp({ data }) {
    await Interview.updateOne(
      { _id: data.interviewId, feedbackStatus: "pending" },
      { feedbackStatus: "failed", feedbackError: "Grading failed. Please try again." }
    );
  },
};
