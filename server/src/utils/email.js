const nodemailer = require("nodemailer");

// Real SMTP if configured in .env, otherwise a free Ethereal test inbox
// (the preview link is printed in the server console).
const createTransport = async () => {
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }

  const testAccount = await nodemailer.createTestAccount();
  return nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: { user: testAccount.user, pass: testAccount.pass },
  });
};

const sendEmail = async ({ to, subject, text, html }) => {
  const transporter = await createTransport();

  const info = await transporter.sendMail({
    from: `${process.env.FROM_NAME || "PrepWise AI"} <${process.env.FROM_EMAIL || "noreply@prepwise.com"}>`,
    to,
    subject,
    text,
    html,
  });

  if (!process.env.SMTP_USER) {
    console.log("Mock email sent. Preview URL:", nodemailer.getTestMessageUrl(info));
  }
};

const sendPasswordResetEmail = (to, resetUrl) =>
  sendEmail({
    to,
    subject: "PrepWise Password Reset Request",
    text:
      `You requested a password reset for your PrepWise account.\n\n` +
      `Open this link to reset your password:\n${resetUrl}\n\n` +
      `This link expires in 10 minutes. If you did not request this, ignore this email.`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #6366f1; text-align: center;">PrepWise</h2>
        <p>Hello,</p>
        <p>You requested to reset your password. Click the button below to set a new password:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
        </div>
        <p style="color: #666; font-size: 13px;">This link expires in 10 minutes.</p>
        <p style="color: #999; font-size: 12px;">If you didn't request a password reset, you can safely ignore this email.</p>
      </div>`,
  });

const sendReportReadyEmail = (to, name, reportUrl, score) =>
  sendEmail({
    to,
    subject: "Your PrepWise interview report is ready",
    text: `Hi ${name},\n\nYour interview has been graded (overall ${score}/10).\nSee the full report: ${reportUrl}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #6366f1;">Your report is ready</h2>
        <p>Hi ${name}, your interview has been graded. Overall score: <strong>${score}/10</strong>.</p>
        <p><a href="${reportUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">View report</a></p>
      </div>`,
  });

module.exports = { sendPasswordResetEmail, sendReportReadyEmail };
