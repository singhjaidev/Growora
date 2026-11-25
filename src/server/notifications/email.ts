import { randomUUID } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export type EmailPayload = {
  to: string;
  subject: string;
  title: string;
  summary: string;
  details: { label: string; value: string }[];
  actionLabel: string;
  actionUrl: string;
  workspaceName: string;
};

export function renderEmail(payload: EmailPayload): { html: string; text: string } {
  const detailRowsHtml = payload.details
    .map(
      (d) => `
      <tr>
        <td style="padding: 6px 0; color: #56695f; font-size: 13px; font-weight: 500; width: 140px; vertical-align: top;">${escapeHtml(d.label)}</td>
        <td style="padding: 6px 0; color: #193d30; font-size: 14px; font-weight: 600; vertical-align: top;">${escapeHtml(d.value)}</td>
      </tr>`,
    )
    .join('');

  const detailRowsText = payload.details.map((d) => `${d.label}: ${d.value}`).join('\n');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(payload.subject)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f5f6ef; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #193d30;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f6ef; padding: 32px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 580px; background-color: #fcfdf8; border: 1px solid #d3ded1; border-radius: 12px; overflow: hidden; box-shadow: 0 2px 8px rgba(25, 61, 48, 0.04);">
          <!-- Header -->
          <tr>
            <td style="padding: 24px 32px; background-color: #17432b; color: #ffffff;">
              <span style="font-size: 20px; font-weight: 700; letter-spacing: -0.02em;">growora.</span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 32px;">
              <h1 style="margin: 0 0 12px; font-size: 20px; font-weight: 700; color: #17432b; line-height: 1.3;">${escapeHtml(payload.title)}</h1>
              <p style="margin: 0 0 24px; font-size: 14px; color: #56695f; line-height: 1.5;">${escapeHtml(payload.summary)}</p>
              
              <!-- Details card -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f6ef; border-radius: 8px; padding: 16px; margin-bottom: 28px;">
                ${detailRowsHtml}
              </table>

              <!-- Button -->
              <table cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="border-radius: 8px; background-color: #17432b;">
                    <a href="${escapeHtml(payload.actionUrl)}" target="_blank" style="display: inline-block; padding: 12px 24px; font-size: 14px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">
                      ${escapeHtml(payload.actionLabel)}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 32px; background-color: #f5f6ef; border-top: 1px solid #d3ded1; font-size: 12px; color: #56695f; line-height: 1.4;">
              <p style="margin: 0 0 6px;">Notification sent for <strong>${escapeHtml(payload.workspaceName)}</strong>.</p>
              <p style="margin: 0;">You can update your notification preferences in your <a href="${escapeHtml(new URL('/dashboard/settings/notifications', payload.actionUrl).href)}" style="color: #17432b; text-decoration: underline;">account settings</a>.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${payload.title}
${'='.repeat(payload.title.length)}

${payload.summary}

${detailRowsText}

View details:
${payload.actionUrl}

---
Workspace: ${payload.workspaceName}
Manage preferences: ${new URL('/dashboard/settings/notifications', payload.actionUrl).href}
`;

  return { html, text };
}

export async function sendNotificationEmail(payload: EmailPayload): Promise<void> {
  const localInbox =
    process.env.NODE_ENV === 'development' && process.env.GROWORA_LOCAL_INBOX === '1';
  const rendered = renderEmail(payload);

  if (localInbox || !process.env.SMTP_HOST) {
    const filename = Date.now() + '-notification-' + randomUUID() + '.txt';
    const inboxDir = path.join(process.cwd(), '.growora-local', 'inbox');
    await mkdir(inboxDir, { recursive: true });
    await writeFile(
      path.join(inboxDir, filename),
      'To: ' + payload.to + '\nSubject: ' + payload.subject + '\n\n' + rendered.text + '\n',
    );
    return;
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const from = process.env.MAIL_FROM || 'no-reply@growora.test';
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465 && host !== '127.0.0.1',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 10000,
    socketTimeout: 15000,
  });

  await transport.sendMail({
    from,
    to: payload.to,
    subject: payload.subject,
    text: rendered.text,
    html: rendered.html,
  });
}
