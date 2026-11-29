// Job for topic "vapi.cleanup": delete a finished interview's Vapi assistant.

const { deleteAssistant } = require("../../services/vapiService");

module.exports = {
  name: "vapi-cleaner",

  async run({ data }) {
    await deleteAssistant(data.assistantId); // throws on failure → retried; "not found" counts as done
  },
};
