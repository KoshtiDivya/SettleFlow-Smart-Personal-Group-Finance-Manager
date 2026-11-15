/**
 * Email Service Interface
 * Handles transactional emails such as password reset notifications.
 * Can be connected to SendGrid, Resend, AWS SES, or Nodemailer SMTP when credentials are provided.
 */
export const sendPasswordResetEmail = async ({ email, resetToken, resetUrl }) => {
  // If SMTP or an email provider API is configured, dispatch the email here.
  // In development, safely log the action without exposing credentials.
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n📬 [DEV EMAIL SERVICE] Password reset requested for: ${email}`);
    console.log(`🔗 Reset URL: ${resetUrl}`);
    console.log(`🔑 Token: ${resetToken}\n`);
  }

  // Future integration point:
  // e.g. await transporter.sendMail({ to: email, subject: 'Password Reset', html: ... })

  return { success: true };
};

