import nodemailer from 'nodemailer';

export interface EmailDeliveryResult {
  mode: 'smtp' | 'local_preview';
  delivered: boolean;
  previewNote?: string;
}

function getSmtpConfig() {
  const host = process.env['SMTP_HOST']?.trim() || '';
  const port = Number(process.env['SMTP_PORT'] || 587);
  const user = process.env['SMTP_USER']?.trim() || '';
  const pass = process.env['SMTP_PASS']?.trim() || '';
  const from = process.env['SMTP_FROM']?.trim() || user || 'no-reply@nexus-ai.local';
  if (!host || !user || !pass) return null;
  return { host, port, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailDeliveryResult> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    // Zero-cost local fallback when no free SMTP provider is configured yet
    console.log(`[NEXUS AI Email Preview -> ${params.to}] ${params.subject}\n${params.text}`);
    return {
      mode: 'local_preview',
      delivered: false,
      previewNote: 'SMTP is not configured (₹0 local preview mode). Use the verification/reset link provided in this response or configure free SMTP (Gmail App Password / Brevo Free).',
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
  });

  await transporter.sendMail({
    from: cfg.from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });

  return {
    mode: 'smtp',
    delivered: true,
  };
}
