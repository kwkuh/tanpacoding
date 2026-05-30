import { Resend } from "resend";

let _resend: Resend | null = null;

export function getResend(): Resend {
  if (!_resend) {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) throw new Error("RESEND_API_KEY not configured");
    _resend = new Resend(apiKey);
  }
  return _resend;
}

const FROM_EMAIL = process.env.FROM_EMAIL || "TanpaCoding <noreply@tanpacoding.com>";

export async function sendVerificationEmail(email: string, token: string) {
  const resend = getResend();
  const verifyUrl = `${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/api/auth/verify?token=${token}`;

  return resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "Verify your TanpaCoding email",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a2e;">Welcome to TanpaCoding!</h2>
        <p>Click the button below to verify your email address:</p>
        <a href="${verifyUrl}" style="display: inline-block; padding: 12px 24px; background: #6c63ff; color: #fff; text-decoration: none; border-radius: 8px; margin: 16px 0;">
          Verify Email
        </a>
        <p style="color: #666; font-size: 14px;">Or copy this link: ${verifyUrl}</p>
        <p style="color: #999; font-size: 12px;">This link expires in 24 hours.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(email: string, token: string) {
  const resend = getResend();
  const resetUrl = `${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/reset-password?token=${token}`;

  return resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "Reset your TanpaCoding password",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a2e;">Password Reset</h2>
        <p>You requested a password reset. Click below to set a new password:</p>
        <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background: #6c63ff; color: #fff; text-decoration: none; border-radius: 8px; margin: 16px 0;">
          Reset Password
        </a>
        <p style="color: #666; font-size: 14px;">Or copy this link: ${resetUrl}</p>
        <p style="color: #999; font-size: 12px;">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
      </div>
    `,
  });
}

export async function sendSubscriptionConfirmEmail(email: string, planName: string) {
  const resend = getResend();
  return resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: `TanpaCoding — ${planName} plan activated!`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a2e;">Subscription Confirmed! 🎉</h2>
        <p>Your <strong>${planName}</strong> plan is now active.</p>
        <p>You can manage your subscription anytime from your dashboard.</p>
        <a href="${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/settings" style="display: inline-block; padding: 12px 24px; background: #6c63ff; color: #fff; text-decoration: none; border-radius: 8px; margin: 16px 0;">
          Go to Dashboard
        </a>
      </div>
    `,
  });
}

export async function sendCancellationEmail(email: string, planName: string) {
  const resend = getResend();
  return resend.emails.send({
    from: FROM_EMAIL,
    to: email,
    subject: "TanpaCoding — Subscription cancelled",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1a1a2e;">Subscription Cancelled</h2>
        <p>Your <strong>${planName}</strong> plan has been cancelled.</p>
        <p>You can still use your plan until the end of the current billing period.</p>
        <p>We'd love to have you back anytime!</p>
        <a href="${process.env.NEXTAUTH_URL || "https://tanpacoding.com"}/pricing" style="display: inline-block; padding: 12px 24px; background: #6c63ff; color: #fff; text-decoration: none; border-radius: 8px; margin: 16px 0;">
          View Plans
        </a>
      </div>
    `,
  });
}
