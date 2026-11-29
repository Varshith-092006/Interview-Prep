// The live voice interview: start the Vapi call, save transcript lines, finish.

const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const Transcript = require("../models/Transcript");
const { createAssistant } = require("../services/vapiService");
const { inTransaction, addEvent } = require("../events/outbox");
const { TOPICS } = require("../events/topics");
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

    const previousAssistantId = interview.vapiAssistantId;
    const assistantId = await createAssistant(interview, resume?.parsedData);

    await inTransaction(async (session) => {
      interview.vapiAssistantId = assistantId;
      interview.status = "Active";
      interview.startedAt = interview.startedAt || new Date();
      await interview.save({ session });

      // An assistant left over from a previous attempt is deleted in the background.
      if (previousAssistantId) {
        await addEvent(session, TOPICS.VAPI_CLEANUP, interview._id, { assistantId: previousAssistantId });
      }
    });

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
// Marks the interview complete and, in the SAME transaction, queues grading and
// assistant cleanup. Responds immediately; the feedback page polls for the report.
exports.completeSession = async (req, res) => {
  try {
    const interview = await Interview.findOwned(req.params.id, req.user._id, "+vapiAssistantId");
    if (!interview) return notFound(res, "Interview");

    // Calling complete twice (End button + call-end) must not queue grading twice.
    if (interview.status === "Completed") {
      return res.status(200).json({ success: true, feedbackStatus: interview.feedbackStatus });
    }

    const assistantId = interview.vapiAssistantId;

    await inTransaction(async (session) => {
      interview.set({
        status: "Completed",
        endedAt: new Date(),
        vapiAssistantId: "",
        feedbackStatus: "pending",
        feedbackError: "",
      });
      await interview.save({ session });

      await addEvent(session, TOPICS.INTERVIEW_COMPLETED, interview._id, {
        interviewId: String(interview._id),
      });
      if (assistantId) {
        await addEvent(session, TOPICS.VAPI_CLEANUP, interview._id, { assistantId });
      }
    });

    res.status(200).json({ success: true, feedbackStatus: "pending" });
  } catch (error) {
    sendServerError(res, error);
  }
};
