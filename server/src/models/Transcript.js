const mongoose = require("mongoose");

// One spoken line in a voice interview.
const transcriptSchema = new mongoose.Schema(
  {
    interview: { type: mongoose.Schema.Types.ObjectId, ref: "Interview", required: true },
    speaker: { type: String, enum: ["AI", "User"], required: true },
    text: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Transcript", transcriptSchema);
