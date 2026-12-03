import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Optional outgoing email for BizGuard's own messages (renewal reminders, change alerts).
 *
 * Supabase's built-in email only sends Supabase Auth emails (sign-up codes, password resets), so
 * app emails need SMTP. Until SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM are set in
 * server/.env, nothing is sent and notifications stay in the app's bell only.
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

let transport: Transporter | null | undefined;

export function mailerConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.MAIL_FROM);
}

function getTransport(): Transporter | null {
  if (transport !== undefined) return transport;
  if (!mailerConfigured()) return (transport = null);
  const port = Number(process.env.SMTP_PORT ?? 587);
  transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return transport;
}

/** Sends one email. Returns false (without throwing) when email is not configured or sending fails. */
export async function sendMail(msg: MailMessage): Promise<boolean> {
  const t = getTransport();
  if (!t) return false;
  try {
    await t.sendMail({ from: process.env.MAIL_FROM, to: msg.to, subject: msg.subject, text: msg.text, html: msg.html });
    return true;
  } catch (err) {
    console.warn('Email send failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A plain, light email in the BizGuard look (mint and purple), with one button. */
export function brandedEmail(opts: { heading: string; lines: string[]; buttonText: string; buttonUrl: string }): { text: string; html: string } {
  const text = `${opts.heading}\n\n${opts.lines.join('\n\n')}\n\n${opts.buttonText}: ${opts.buttonUrl}\n\nBizGuard shows readiness, not compliance. Check official sources before acting.`;
  const html = `<!doctype html><html><body style="margin:0;background:#d8ffe5;font-family:Arial,Helvetica,sans-serif;color:#301146">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;color:#481264;padding-bottom:16px">bizguard</td></tr>
<tr><td style="font-size:22px;font-weight:bold;padding-bottom:12px">${esc(opts.heading)}</td></tr>
${opts.lines.map((l) => `<tr><td style="font-size:15px;line-height:1.55;color:#5a4a6a;padding-bottom:10px">${esc(l)}</td></tr>`).join('')}
<tr><td style="padding:16px 0 20px"><a href="${esc(opts.buttonUrl)}" style="display:inline-block;background:#481264;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold">${esc(opts.buttonText)}</a></td></tr>
<tr><td style="font-size:12px;color:#7a6b88;border-top:1px solid #eee;padding-top:14px">BizGuard shows readiness, not compliance. Check official sources before acting.</td></tr>
</table></td></tr></table></body></html>`;
  return { text, html };
}
