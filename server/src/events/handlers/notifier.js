// Job for topic "feedback.generated": email the user that their report is ready.
// Only runs when real SMTP is configured. New features (badges, webhooks...) can
// listen to this topic too without touching the grading code.

const User = require("../../models/User");
const { sendReportReadyEmail } = require("../../utils/email");

module.exports = {
  name: "notifier",

  async run({ data }) {
    if (!process.env.SMTP_HOST) return; // no email configured: nothing to do

    const user = await User.findById(data.userId).select("email name");
    if (!user) return;

    const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";
    await sendReportReadyEmail(
      user.email,
      user.name,
      `${clientUrl}/feedback/${data.interviewId}`,
      data.score
    );
  },
};
