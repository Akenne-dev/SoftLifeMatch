import "server-only";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * Transactional email via Resend's HTTP API (https://resend.com/docs/api-reference).
 * Without RESEND_API_KEY nothing is sent and the caller is told so; in demo
 * mode the caller may show the link on screen, clearly labelled.
 */
export interface EmailResult {
  configured: boolean;
  delivered: boolean;
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  const e = env();
  if (!e.RESEND_API_KEY) {
    if (e.NODE_ENV !== "production") console.info(`[email:not-configured] to=${to} subject="${subject}"\n${text}`);
    return { configured: false, delivered: false };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to: [to], subject, html, text }),
    });
    if (!res.ok) {
      reportError(new Error(`Resend responded ${res.status}`), { area: "email" });
      return { configured: true, delivered: false };
    }
    return { configured: true, delivered: true };
  } catch (error) {
    reportError(error, { area: "email" });
    return { configured: true, delivered: false };
  }
}

function layout(title: string, body: string, cta?: { label: string; url: string }): string {
  const button = cta
    ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:#E3B46B;color:#2B050C;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${cta.label}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F6ECEB;font-family:Arial,sans-serif;color:#241E26">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="font-size:20px;font-weight:700;color:#6A1626;margin:0 0 24px">SoftLifeMatch</p>
    <h1 style="font-size:22px;color:#2D142C;margin:0 0 12px">${title}</h1>
    <div style="font-size:15px;line-height:1.6">${body}</div>${button}
    <p style="font-size:12px;color:#6b5d6e;margin-top:32px">If you didn't request this, you can ignore this email.</p>
  </div></body></html>`;
}

export const emailTemplates = {
  verifyEmail: (url: string) => ({
    subject: "Confirm your email for SoftLifeMatch",
    html: layout("Confirm your email", "<p>Tap the button below to confirm your email address. The link expires in 24 hours.</p>", { label: "Confirm email", url }),
    text: `Confirm your email for SoftLifeMatch: ${url}\nThe link expires in 24 hours.`,
  }),
  passwordReset: (url: string) => ({
    subject: "Reset your SoftLifeMatch password",
    html: layout("Reset your password", "<p>Use the button below to choose a new password. The link expires in 1 hour.</p>", { label: "Reset password", url }),
    text: `Reset your SoftLifeMatch password: ${url}\nThe link expires in 1 hour.`,
  }),
  safetyCheckinMissed: (contactName: string, userName: string, label: string) => ({
    subject: `${userName} missed a safety check-in on SoftLifeMatch`,
    html: layout(
      "A safety check-in was missed",
      `<p>Hi ${contactName}, ${userName} listed you as a trusted contact and scheduled a check-in for "${label}", but hasn't confirmed they're safe yet.</p><p>Consider reaching out to them directly. If you believe they're in danger, contact local emergency services.</p>`,
    ),
    text: `Hi ${contactName}, ${userName} listed you as a trusted contact and missed a scheduled check-in for "${label}". Consider reaching out to them directly. If you believe they're in danger, contact local emergency services.`,
  }),
};
