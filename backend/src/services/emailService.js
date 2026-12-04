import nodemailer from 'nodemailer';
import ApiError from '../utils/ApiError.js';

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Build branded HTML and plain-text content for the Password Reset email.
 */
const buildPasswordResetEmailContent = ({ name, resetUrl }) => {
  const displayName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(resetUrl);

  const subject = 'Reset your SettleFlow password';
  const text = [
    `Hi ${name || 'there'},`,
    '',
    'We received a request to reset your SettleFlow account password.',
    `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
    '',
    'If you did not request this, you can safely ignore this email.',
    '',
    '— SettleFlow Security Team',
  ].join('\n');

  const html = `
    <div style="margin:0;padding:24px;background-color:#0b1120;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#f1f5f9;">
      <div style="max-width:520px;margin:0 auto;background-color:#151f32;border:1px solid #1e293b;border-radius:16px;padding:32px;">
        <div style="margin-bottom:24px;">
          <span style="display:inline-block;padding:6px 12px;border-radius:8px;background-color:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.35);color:#10b981;font-weight:700;font-size:14px;">
            SettleFlow
          </span>
        </div>
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#f1f5f9;">
          Reset your password
        </h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#94a3b8;">
          Hi ${displayName},
        </p>
        <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#94a3b8;">
          We received a request to reset your SettleFlow password. Click the button below to choose a new password. This link will expire in <strong style="color:#f1f5f9;">15 minutes</strong>.
        </p>
        <div style="margin:0 0 24px;text-align:center;">
          <a href="${safeUrl}" style="display:inline-block;padding:12px 24px;border-radius:10px;background-color:#10b981;color:#0b1120;font-weight:700;font-size:14px;text-decoration:none;">
            Reset My Password
          </a>
        </div>
        <p style="margin:0 0 8px;font-size:12px;line-height:1.5;color:#64748b;">
          Or copy and paste this link into your browser:
        </p>
        <p style="margin:0 0 24px;font-size:12px;line-height:1.5;word-break:break-all;color:#2dd4bf;">
          ${safeUrl}
        </p>
        <hr style="border:none;border-top:1px solid #1e293b;margin:0 0 16px;" />
        <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
          If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
        </p>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
};

/**
 * Send email via EmailJS REST API (server-side, keeps reset token private).
 */
const sendViaEmailJS = async ({ to, name, resetUrl, subject }) => {
  const payload = {
    service_id: process.env.EMAILJS_SERVICE_ID.trim(),
    template_id: process.env.EMAILJS_TEMPLATE_ID.trim(),
    user_id: process.env.EMAILJS_PUBLIC_KEY.trim(),
    ...(process.env.EMAILJS_PRIVATE_KEY
      ? { accessToken: process.env.EMAILJS_PRIVATE_KEY.trim() }
      : {}),
    template_params: {
      to_email: to,
      email: to,
      user_email: to,
      to_name: name || 'User',
      name: name || 'User',
      user_name: name || 'User',
      from_name: process.env.EMAIL_FROM_NAME || 'SettleFlow',
      subject,
      reset_link: resetUrl,
      reset_url: resetUrl,
      link: resetUrl,
      message: `Reset your SettleFlow password using this link (valid for 15 minutes): ${resetUrl}`,
    },
  };

  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`EmailJS API error (${response.status}): ${errBody}`);
  }

  return { ok: true };
};

/**
 * Send email via Brevo free HTTPS REST API (300 emails/day free, works on Render Free Tier).
 */
const sendViaBrevo = async ({ to, subject, text, html, senderEmail, senderName }) => {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': process.env.BREVO_API_KEY.trim(),
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: to }],
      subject,
      htmlContent: html,
      textContent: text,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Brevo API error (${response.status}): ${errBody}`);
  }

  return response.json().catch(() => ({ ok: true }));
};

/**
 * Send email via Resend HTTPS REST API.
 */
const sendViaResend = async ({ to, subject, text, html, senderEmail, senderName }) => {
  const fromAddress = senderEmail.includes('<') ? senderEmail : `${senderName} <${senderEmail}>`;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromAddress,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(`Resend API error (${response.status}): ${errBody}`);
  }

  return response.json().catch(() => ({ ok: true }));
};

/**
 * Send email via Nodemailer SMTP (supports free Gmail App Password or any SMTP host).
 */
const sendViaSmtp = async ({ to, subject, text, html, senderEmail, senderName }) => {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === 'true'
    : port === 465;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.trim(),
    },
  });

  return transporter.sendMail({
    from: `"${senderName}" <${senderEmail}>`,
    to,
    subject,
    text,
    html,
  });
};

/**
 * Email Service Interface
 * Supports 100% free providers in priority order:
 * 1. Brevo HTTPS API (BREVO_API_KEY) — recommended for Render Free Tier (no blocked SMTP ports, no custom domain needed)
 * 2. Nodemailer SMTP (SMTP_USER + SMTP_PASS) — free with Gmail App Password
 * 3. Resend HTTPS API (RESEND_API_KEY)
 */
export const sendPasswordResetEmail = async ({ email, name, resetToken, resetUrl }) => {
  const { subject, text, html } = buildPasswordResetEmailContent({ name, resetUrl });
  const senderName = process.env.EMAIL_FROM_NAME || 'SettleFlow';
  const senderEmail =
    process.env.EMAIL_FROM || process.env.SMTP_USER || 'onboarding@resend.dev';

  if (
    process.env.EMAILJS_SERVICE_ID &&
    process.env.EMAILJS_TEMPLATE_ID &&
    process.env.EMAILJS_PUBLIC_KEY
  ) {
    try {
      await sendViaEmailJS({ to: email, name, resetUrl, subject });
      return { success: true, provider: 'emailjs' };
    } catch (err) {
      console.error('❌ EmailJS dispatch failed:', err.message);
      throw new ApiError(500, 'Unable to send password reset email right now. Please try again later.');
    }
  }

  if (process.env.BREVO_API_KEY) {
    if (!process.env.EMAIL_FROM && !process.env.SMTP_USER) {
      throw new ApiError(
        500,
        'EMAIL_FROM is required when sending via Brevo (must match your verified Brevo sender email).'
      );
    }
    try {
      await sendViaBrevo({ to: email, subject, text, html, senderEmail, senderName });
      return { success: true, provider: 'brevo' };
    } catch (err) {
      console.error('❌ Brevo email dispatch failed:', err.message);
      throw new ApiError(500, 'Unable to send password reset email right now. Please try again later.');
    }
  }

  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      await sendViaSmtp({ to: email, subject, text, html, senderEmail, senderName });
      return { success: true, provider: 'smtp' };
    } catch (err) {
      console.error('❌ SMTP email dispatch failed:', err.message);
      throw new ApiError(500, 'Unable to send password reset email right now. Please try again later.');
    }
  }

  if (process.env.RESEND_API_KEY) {
    try {
      await sendViaResend({ to: email, subject, text, html, senderEmail, senderName });
      return { success: true, provider: 'resend' };
    } catch (err) {
      console.error('❌ Resend email dispatch failed:', err.message);
      throw new ApiError(500, 'Unable to send password reset email right now. Please try again later.');
    }
  }

  // Fallback when no email provider is configured yet
  if (process.env.NODE_ENV !== 'production') {
    console.log(`\n📬 [DEV EMAIL SERVICE] Password reset requested for: ${email}`);
    console.log(`🔗 Reset URL: ${resetUrl}`);
    console.log(`🔑 Token: ${resetToken}\n`);
  } else {
    console.warn(
      '⚠️ No email provider configured (BREVO_API_KEY or SMTP_USER/SMTP_PASS). Password reset email was not sent.'
    );
  }

  return { success: true, provider: 'console-fallback' };
};
