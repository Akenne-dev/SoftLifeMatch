import "server-only";
import { env } from "@/server/env";
import { reportError } from "./observability";

/**
 * Transactional email over HTTPS: Brevo (works with a single verified sender
 * address, no domain needed) or Resend (needs a verified domain). Free hosting
 * often blocks ordinary SMTP, so neither uses it. Without a key nothing is sent
 * and the caller is told so.
 */
export interface EmailResult {
  configured: boolean;
  delivered: boolean;
}

/** "Name <address>" or a bare address. */
export function parseSender(from: string): { name: string; email: string } {
  const match = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from);
  return match ? { name: match[1] || "SoftLifeMatch", email: match[2]! } : { name: "SoftLifeMatch", email: from.trim() };
}

export async function sendEmail(to: string, subject: string, html: string, text: string): Promise<EmailResult> {
  const e = env();
  if (!e.emailConfigured) {
    if (e.NODE_ENV !== "production") console.info(`[email:not-configured] to=${to} subject="${subject}"\n${text}`);
    return { configured: false, delivered: false };
  }
  try {
    const res = e.BREVO_API_KEY
      ? await fetch("https://api.brevo.com/v3/smtp/email", {
          method: "POST",
          headers: { "api-key": e.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ sender: parseSender(e.EMAIL_FROM), to: [{ email: to }], subject, htmlContent: html, textContent: text }),
        })
      : await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from: e.EMAIL_FROM, to: [to], subject, html, text }),
        });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      reportError(new Error(`Email provider responded ${res.status}: ${detail}`), { area: "email" });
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
    ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:#E8B866;color:#3A0A16;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">${cta.label}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#F8EBDD;font-family:Arial,sans-serif;color:#3A0A16">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="font-size:20px;font-weight:700;color:#4A0D1C;margin:0 0 24px">SoftLifeMatch</p>
    <h1 style="font-size:22px;color:#3A0A16;margin:0 0 12px">${title}</h1>
    <div style="font-size:15px;line-height:1.6">${body}</div>${button}
    <p style="font-size:12px;color:#6B3641;margin-top:32px">If you didn't request this, you can ignore this email.</p>
  </div></body></html>`;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const emailTemplates = {
  /** Every in-app notification, by email: a friendly letter with one button. */
  notification: (n: { name: string; title: string; body: string | null; buttonLabel: string; url: string; settingsUrl: string }) => ({
    subject: n.title.replace(/\s+/g, " ").slice(0, 120),
    html: `<!doctype html><html><body style="margin:0;background:#F8EBDD;font-family:Arial,sans-serif;color:#3A0A16">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="font-size:22px;font-weight:700;color:#4A0D1C;margin:0 0 24px">SoftLifeMatch</p>
    <div style="background:#ffffff;border-radius:18px;padding:28px 24px">
      <p style="font-size:16px;margin:0 0 14px">Dear ${esc(n.name)},</p>
      <p style="font-size:18px;font-weight:700;line-height:1.4;margin:0 0 10px">${esc(n.title)}</p>
      ${n.body ? `<p style="font-size:15px;line-height:1.6;margin:0 0 10px;color:#4A2530">“${esc(n.body)}”</p>` : ""}
      <p style="font-size:15px;line-height:1.6;margin:0">Please tap the button below to take a look.</p>
      <p style="margin:26px 0"><a href="${n.url}" style="background:#E8B866;color:#3A0A16;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:700;display:inline-block">${esc(n.buttonLabel)}</a></p>
      <p style="font-size:15px;line-height:1.6;margin:0">We hope you find your person on SoftLifeMatch.</p>
      <p style="font-size:15px;line-height:1.6;margin:18px 0 0">Best regards,<br>The SoftLifeMatch Team</p>
    </div>
    <p style="font-size:12px;color:#6B3641;margin-top:22px;line-height:1.5">You get this email because email notifications are on for your account. You can turn them off any time in <a href="${n.settingsUrl}" style="color:#6B3641">Settings</a>.</p>
  </div></body></html>`,
    text: `Dear ${n.name},\n\n${n.title}\n${n.body ? `"${n.body}"\n` : ""}\n${n.buttonLabel}: ${n.url}\n\nWe hope you find your person on SoftLifeMatch.\n\nBest regards,\nThe SoftLifeMatch Team\n\nTurn these emails off in Settings: ${n.settingsUrl}`,
  }),

  /** "We miss you": what is waiting for someone who has been away for a while. Only true, non-zero facts are listed. */
  comeback: (n: { name: string; facts: string[]; url: string; settingsUrl: string }) => ({
    subject: `${n.name}, people are waiting for you on SoftLifeMatch`,
    html: `<!doctype html><html><body style="margin:0;background:#F8EBDD;font-family:Arial,sans-serif;color:#3A0A16">
  <div style="max-width:520px;margin:0 auto;padding:32px 24px">
    <p style="font-size:22px;font-weight:700;color:#4A0D1C;margin:0 0 24px">SoftLifeMatch</p>
    <div style="background:#ffffff;border-radius:18px;padding:28px 24px">
      <p style="font-size:16px;margin:0 0 14px">Dear ${esc(n.name)},</p>
      <p style="font-size:18px;font-weight:700;line-height:1.4;margin:0 0 10px">We've missed you 💛</p>
      <p style="font-size:15px;line-height:1.6;margin:0 0 8px">It's been about a week since you last visited. Here's what's waiting for you:</p>
      <ul style="font-size:15px;line-height:1.7;margin:0 0 6px;padding-left:20px;color:#4A2530">${n.facts.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
      <p style="margin:26px 0"><a href="${n.url}" style="background:#E8B866;color:#3A0A16;padding:13px 26px;border-radius:999px;text-decoration:none;font-weight:700;display:inline-block">Come back to SoftLifeMatch</a></p>
      <p style="font-size:15px;line-height:1.6;margin:0">We hope you find your person on SoftLifeMatch.</p>
      <p style="font-size:15px;line-height:1.6;margin:18px 0 0">Best regards,<br>The SoftLifeMatch Team</p>
    </div>
    <p style="font-size:12px;color:#6B3641;margin-top:22px;line-height:1.5">You get this email because email notifications are on for your account. You can turn them off any time in <a href="${n.settingsUrl}" style="color:#6B3641">Settings</a>.</p>
  </div></body></html>`,
    text: `Dear ${n.name},\n\nWe've missed you. It's been about a week since you last visited. Here's what's waiting:\n${n.facts.map((f) => `- ${f}`).join("\n")}\n\nCome back to SoftLifeMatch: ${n.url}\n\nBest regards,\nThe SoftLifeMatch Team\n\nTurn these emails off in Settings: ${n.settingsUrl}`,
  }),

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
