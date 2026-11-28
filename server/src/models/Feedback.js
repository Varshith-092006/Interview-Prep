const mongoose = require("mongoose");

// AI evaluation of one interview. All scores are 0–10.
const feedbackSchema = new mongoose.Schema(
  {
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
      unique: true, // one report per interview
    },

    technicalScore: { type: Number, default: 0 },
    communicationScore: { type: Number, default: 0 },
    confidenceScore: { type: Number, default: 0 },

    strengths: [String],
    weaknesses: [String],
    recommendations: [String],
    overallFeedback: { type: String, default: "" },

    perQuestionFeedback: [
      {
        question: String,
        answerTranscript: String,
        score: Number,
        strengths: [String],
        weaknesses: [String],
        improvements: [String],
        feedback: String,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
