import { Resend } from "resend";
import { emailConfigured, env } from "./env";

/**
 * Email delivery abstraction.
 *
 * Integration boundary: when RESEND_API_KEY is configured, email is sent via
 * Resend. When it is not, messages are logged to the server console (so the
 * developer can still follow links) and the app relies on in-app
 * notifications instead. No fake "sent" state is ever reported.
 */

let resendClient: Resend | null = null;
function client() {
  if (!resendClient && emailConfigured) {
    resendClient = new Resend(env.RESEND_API_KEY);
  }
  return resendClient;
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(message: EmailMessage): Promise<boolean> {
  const c = client();
  if (!c) {
    // Development fallback — log rather than pretend.
    console.log(
      `\n[email:dev] To: ${message.to}\n[email:dev] Subject: ${message.subject}\n[email:dev] (Set RESEND_API_KEY to send real email)\n`
    );
    return false;
  }
  try {
    const { error } = await c.emails.send({
      from: env.EMAIL_FROM,
      to: message.to,
      subject: message.subject,
      html: message.html,
    });
    if (error) {
      console.error("[email] Resend error:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[email] Failed to send:", err);
    return false;
  }
}

export function emailShell(title: string, bodyHtml: string) {
  return `
  <div style="background:#fbfaf8;padding:40px 16px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1c1917">
    <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e7e5e4;border-radius:14px;overflow:hidden">
      <div style="padding:22px 28px;border-bottom:1px solid #f0efec">
        <span style="font-size:17px;font-weight:700;letter-spacing:-0.02em">Timely Tutors</span>
      </div>
      <div style="padding:28px">
        <h1 style="font-size:19px;font-weight:650;margin:0 0 14px;letter-spacing:-0.02em">${title}</h1>
        ${bodyHtml}
      </div>
      <div style="padding:18px 28px;border-top:1px solid #f0efec;color:#78716c;font-size:12px">
        The right tutor, at the right time. &mdash; Timely Tutors
      </div>
    </div>
  </div>`;
}

export function emailButton(href: string, label: string) {
  return `<a href="${href}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 22px;border-radius:9px">${label}</a>`;
}
