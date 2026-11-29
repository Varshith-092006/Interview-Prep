// Grades a finished interview: transcript -> Gemini -> Feedback report data.
// Used by the feedback-generator event handler (events/handlers/feedbackGenerator.js).

const Transcript = require("../models/Transcript");
const { generateJSON } = require("../config/gemini");
const { isOutOf100, score10, text, strings, objects } = require("../utils/sanitize");

const MAX_TRANSCRIPT_CHARS = 60000;

const buildPrompt = (interview, transcriptText) => `
You are an expert AI interview evaluator.

Analyze this realtime ${interview.mode} interview transcript for a ${interview.seniority} ${interview.role} position (difficulty: ${interview.difficulty}).
"AI" lines are the interviewer, "User" lines are the candidate.

SCORING RULES:
- Every score is an integer from 0 to 10 (0 = no meaningful answer, 10 = outstanding).
- Judge only what the candidate actually said. If a question was not answered, score it 0.
- Include one perQuestionFeedback entry for each question the interviewer asked.

Return ONLY valid JSON in exactly this format:

{
  "technicalScore": 0,
  "communicationScore": 0,
  "confidenceScore": 0,
  "strengths": [],
  "weaknesses": [],
  "recommendations": [],
  "perQuestionFeedback": [
    {
      "question": "",
      "answerTranscript": "",
      "score": 0,
      "strengths": [],
      "weaknesses": [],
      "improvements": [],
      "feedback": ""
    }
  ],
  "overallFeedback": ""
}

TRANSCRIPT:
${transcriptText}
`;

// Turn Gemini's raw answer into a clean Feedback document.
const toFeedbackDoc = (interviewId, ai) => {
  // If Gemini used a 0–100 scale, convert the whole group consistently.
  const overall100 = isOutOf100([ai.technicalScore, ai.communicationScore, ai.confidenceScore]);
  const questions = Array.isArray(ai.perQuestionFeedback) ? ai.perQuestionFeedback : [];
  const questions100 = isOutOf100(questions.map((q) => q?.score));

  return {
    interview: interviewId,
    technicalScore: score10(ai.technicalScore, overall100),
    communicationScore: score10(ai.communicationScore, overall100),
    confidenceScore: score10(ai.confidenceScore, overall100),
    strengths: strings(ai.strengths),
    weaknesses: strings(ai.weaknesses),
    recommendations: strings(ai.recommendations),
    overallFeedback: text(ai.overallFeedback, 5000),
    perQuestionFeedback: objects(questions, (q) => ({
      question: text(q.question, 1000),
      answerTranscript: text(q.answerTranscript, 5000),
      score: score10(q.score, questions100),
      strengths: strings(q.strengths),
      weaknesses: strings(q.weaknesses),
      improvements: strings(q.improvements),
      feedback: text(q.feedback),
    })),
  };
};

const NO_ANSWERS_MESSAGE =
  "No answers were recorded in this interview, so there is nothing to grade. Start a new interview and answer at least one question.";

// Grade an interview's transcript with Gemini.
// Returns { feedback, score } ready to save, or { noAnswers, message } if the candidate never spoke.
// Throws on Gemini/network errors so the event can be retried.
const gradeInterview = async (interview) => {
  const transcripts = await Transcript.find({ interview: interview._id }).sort({ createdAt: 1 });

  // Nothing the candidate said means nothing to grade; don't invent a score.
  if (!transcripts.some((t) => t.speaker === "User" && t.text.trim())) {
    return { noAnswers: true, message: NO_ANSWERS_MESSAGE };
  }

  const transcriptText = transcripts
    .map((t) => `${t.speaker}: ${t.text}`)
    .join("\n")
    .slice(-MAX_TRANSCRIPT_CHARS);

  const feedback = toFeedbackDoc(interview._id, await generateJSON(buildPrompt(interview, transcriptText)));

  // The interview's overall score is the mean of the three category scores.
  const mean = (feedback.technicalScore + feedback.communicationScore + feedback.confidenceScore) / 3;
  return { feedback, score: Math.round(mean * 10) / 10 };
};

module.exports = { gradeInterview };
