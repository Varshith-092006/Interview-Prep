// Consumer group "vapi-cleaner" ← topic vapi.cleanup
// Deletes a finished interview's Vapi assistant. Retried if Vapi is unreachable.

const { deleteAssistant } = require("../../services/vapiService");

module.exports = {
  consumer: "vapi-cleaner",

  async handle({ data }) {
    await deleteAssistant(data.assistantId); // throws on failure → retried; "not found" counts as done
  },
};
