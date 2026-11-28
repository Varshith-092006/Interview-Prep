// Creates and deletes Vapi voice assistants using the PRIVATE Vapi key.
// The interviewer prompt stays on the server; the browser only gets the assistant ID.

const { buildSystemPrompt, buildFirstMessage } = require("./interviewPrompt");
const { clientError } = require("../utils/http");

const VAPI_API = "https://api.vapi.ai";

const vapiRequest = async (path, options = {}) => {
  if (!process.env.VAPI_API_KEY) {
    throw clientError("Voice interviews are not configured on the server.", 500);
  }

  const response = await fetch(`${VAPI_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${process.env.VAPI_API_KEY}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Vapi ${options.method || "GET"} ${path} failed (${response.status}): ${body}`);
  }
  return response.status === 204 ? null : response.json();
};

// Returns the new assistant's ID.
const createAssistant = async (interview, resumeData) => {
  const assistant = await vapiRequest("/assistant", {
    method: "POST",
    body: JSON.stringify({
      name: `${interview.role || "AI"} Interviewer`.slice(0, 40),
      firstMessage: buildFirstMessage(interview),
      model: {
        provider: process.env.VAPI_MODEL_PROVIDER || "openai",
        model: process.env.VAPI_MODEL || "gpt-4o-mini",
        messages: [{ role: "system", content: buildSystemPrompt(interview, resumeData) }],
      },
      voice: {
        provider: process.env.VAPI_VOICE_PROVIDER || "openai",
        voiceId: process.env.VAPI_VOICE_ID || "alloy",
      },
      endCallFunctionEnabled: true, // lets the AI hang up after the last question
    }),
  });
  return assistant.id;
};

// Best effort: a failed cleanup must never block the user.
const deleteAssistant = async (assistantId) => {
  if (!assistantId) return;
  try {
    await vapiRequest(`/assistant/${encodeURIComponent(assistantId)}`, { method: "DELETE" });
  } catch (error) {
    console.error("Failed to delete Vapi assistant:", error.message);
  }
};

module.exports = { createAssistant, deleteAssistant };
