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
    const error = new Error(`Vapi ${options.method || "GET"} ${path} failed (${response.status}): ${body}`);
    error.status = response.status;
    throw error;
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

// Delete an assistant. Throws on failure so the vapi.cleanup event is retried;
// an assistant that is already gone counts as success.
const deleteAssistant = async (assistantId) => {
  if (!assistantId) return;
  try {
    await vapiRequest(`/assistant/${encodeURIComponent(assistantId)}`, { method: "DELETE" });
  } catch (error) {
    if (error.status === 404) return;
    throw error;
  }
};

module.exports = { createAssistant, deleteAssistant };
