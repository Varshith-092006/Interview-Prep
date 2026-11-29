const mongoose = require("mongoose");
const { MODES, DIFFICULTIES, SENIORITIES } = require("../constants");

const interviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    resume: { type: mongoose.Schema.Types.ObjectId, ref: "Resume" }, // optional

    title: { type: String, required: true },
    role: { type: String, required: true },
    mode: { type: String, enum: MODES, default: "Technical" },
    seniority: { type: String, enum: SENIORITIES, default: "Junior" },
    difficulty: { type: String, enum: DIFFICULTIES, default: "Medium" },
    totalQuestions: { type: Number, default: 5, min: 1, max: 20 },

    status: { type: String, enum: ["Pending", "Active", "Completed"], default: "Pending" },
    score: { type: Number, default: 0 }, // 0–10, set when feedback is generated
    bookmarked: { type: Boolean, default: false },

    // Grading runs in the background (interview.completed event).
    feedbackStatus: {
      type: String,
      enum: ["none", "pending", "ready", "failed", "no_answers"],
      default: "none",
    },
    feedbackError: { type: String, default: "" },

    // Vapi assistant created for this interview; deleted when it ends.
    vapiAssistantId: { type: String, default: "", select: false },

    startedAt: Date,
    endedAt: Date,
  },
  { timestamps: true }
);

// Find an interview only if it belongs to this user (null otherwise, or for a bad ID).
// Every interview lookup goes through this so users can never reach each other's data.
interviewSchema.statics.findOwned = async function (id, userId, select = "") {
  if (!mongoose.isValidObjectId(id)) return null;
  return this.findOne({ _id: id, user: userId }).select(select);
};

module.exports = mongoose.model("Interview", interviewSchema);
