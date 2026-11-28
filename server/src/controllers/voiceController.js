// The live voice interview: start the Vapi call, save transcript lines, finish.

const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const Transcript = require("../models/Transcript");
const { createAssistant, deleteAssistant } = require("../services/vapiService");
const { sendServerError, notFound } = require("../utils/http");

// POST /api/voice/:id/start
// Creates a Vapi assistant for this interview and returns its ID to the browser.
exports.startSession = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.id, req.user._id, "+vapiAssistantId");
    if (!interview) return notFound(res, "Interview");

    // Personalize questions with the user's own resume, if one is attached.
    const resume = interview.resume
      ? await Resume.findOne({ _id: interview.resume, user: req.user._id }).lean()
      : null;

    // Replace any assistant left over from a previous attempt.
    await deleteAssistant(interview.vapiAssistantId);
    const assistantId = await createAssistant(interview, resume?.parsedData);

    interview.vapiAssistantId = assistantId;
    interview.status = "Active";
    interview.startedAt = interview.startedAt || new Date();
    await interview.save();

    res.status(200).json({
      success: true,
      assistantId,
      vapiPublicKey: process.env.VAPI_PUBLIC_KEY || "",
      totalQuestions: interview.totalQuestions,
    });
  } catch (error) {
    sendServerError(res, error, "Could not start the voice session. Please try again.");
  }
};

// POST /api/voice/:id/transcript   body: { speaker: "AI" | "User", text }
exports.saveTranscriptLine = async (req, res) => {
  try {
    const { speaker, text } = req.body;
    if (typeof text !== "string" || !text.trim()) {
      return res.status(200).json({ success: true, ignored: true });
    }

    const interview = await Interview.findOwned(req.params.id, req.user._id, "status");
    if (!interview) return notFound(res, "Interview");

    // Don't accept new lines once the interview is over.
    if (interview.status === "Completed") {
      return res.status(200).json({ success: true, ignored: true });
    }

    await Transcript.create({
      interview: interview._id,
      speaker: speaker === "AI" ? "AI" : "User",
      text: text.trim().slice(0, 5000),
    });

    res.status(200).json({ success: true });
  } catch (error) {
    sendServerError(res, error);
  }
};

// POST /api/voice/:id/complete
exports.completeSession = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.id, req.user._id, "+vapiAssistantId");
    if (!interview) return notFound(res, "Interview");

    await deleteAssistant(interview.vapiAssistantId);

    interview.status = "Completed";
    interview.endedAt = new Date();
    interview.vapiAssistantId = "";
    await interview.save();

    res.status(200).json({ success: true });
  } catch (error) {
    sendServerError(res, error);
  }
};
