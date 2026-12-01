const BREVO_EMAIL_API_URL = "https://api.brevo.com/v3/smtp/email";

const getEmailConfig = () => {
  const required = ["BREVO_API_KEY", "EMAIL_FROM", "FRONTEND_URL"];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Missing required email configuration: ${missing.join(", ")}`
    );
  }

  return {
    apiKey: process.env.BREVO_API_KEY,
    senderEmail: process.env.EMAIL_FROM,
    frontendUrl: process.env.FRONTEND_URL.replace(/\/+$/, ""),
  };
};

const sendEmail = async (config, { to, subject, htmlContent }) => {
  const { apiKey, senderEmail } = config;
  const response = await fetch(BREVO_EMAIL_API_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "Eventify", email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(
      `Brevo email API request failed (${response.status}): ${details}`
    );
  }

  const result = await response.json();
  console.log("Email sent successfully:", result.messageId);
  return result;
};

export const sendVerificationEmail = async (email, token) => {
  const config = getEmailConfig();

  return sendEmail(config, {
    to: email,
    subject: "Email Verification",
    htmlContent: `
      <h1>Verify Your Email for Eventify</h1>
      <p>Click the link below to verify your email:</p>
      <a href="${config.frontendUrl}/verify/${token}">Verify Email</a>
    `,
  });
};

export const sendPasswordResetEmail = async (email, token) => {
  const config = getEmailConfig();
  const resetUrl = `${config.frontendUrl}/reset-password/${token}`;

  return sendEmail(config, {
    to: email,
    subject: "Password Reset Request",
    htmlContent: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h1 style="color: #333; text-align: center;">Password Reset Request</h1>
        <p style="color: #666; line-height: 1.6;">
          You requested a password reset for your Eventify account. Click the button below to reset your password:
        </p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}"
             style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">
            Reset Password
          </a>
        </div>
        <p style="color: #666; line-height: 1.6;">
          If you didn't request this password reset, please ignore this email. This link will expire in 1 hour.
        </p>
        <p style="color: #999; font-size: 12px; margin-top: 30px;">
          If the button doesn't work, copy and paste this link into your browser:<br>
          ${resetUrl}
        </p>
      </div>
    `,
  });
};
