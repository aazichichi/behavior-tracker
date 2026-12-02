const nodemailer = require('nodemailer');

// sends the account emails (verify your email, reset password) through any SMTP
// server: SendGrid, Mailgun, Brevo, a gmail app password, whatever.
//
// if SMTP_HOST isn't set in .env, nothing actually gets sent. the email just gets
// printed to the server log instead (see it with `pm2 logs api`), which is good
// enough for testing the flows / demoing
const {
  SMTP_HOST = 'smtp.gmail.com',
  SMTP_PORT = '587',
  SMTP_USER,
  SMTP_PASS,
  EMAIL_FROM = 'Behavior Tracker <no-reply@example.com>'
} = process.env;

const transporter = SMTP_HOST
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT),
      secure: SMTP_PORT === '465',
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined
    })
  : null;

// where the links in the emails go.
// APP_URL = our react site, which needs /verify-email and /reset-password pages
// that grab ?token= from the url and send it to the API.
// if APP_URL isn't set, the verify link just goes straight to the API instead
// (GET /api/auth/verify-email?token=...), so it works even without a front end
const appUrl = () => (process.env.APP_URL || '').replace(/\/$/, '');

// option 2: a Google Apps Script "web app" on our gmail account (deploy/gmail-relay.gs).
// DigitalOcean blocks outgoing SMTP ports (25/465/587) on droplets, so the SMTP
// option above can't reach gmail from there. the script runs on google's side and
// we call it over plain HTTPS, which isn't blocked. set both of these to use it;
// they win over SMTP_HOST
const { EMAIL_WEBHOOK_URL, EMAIL_WEBHOOK_SECRET } = process.env;
const WEBHOOK_TIMEOUT_MS = 15 * 1000;

async function sendViaWebhook(to, subject, text) {
  const res = await fetch(EMAIL_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: EMAIL_WEBHOOK_SECRET, to, subject, text }),
    redirect: 'follow', // apps script answers with a redirect to the real response
    signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS)
  });
  const body = await res.text();
  let reply = {};
  try {
    reply = JSON.parse(body);
  } catch {
    // not json = usually the script isn't deployed with access "Anyone"
  }
  if (!res.ok || !reply.ok) {
    throw new Error(`email webhook failed (${res.status}): ${reply.error || body.slice(0, 200)}`);
  }
}

async function send(to, subject, text) {
  if (EMAIL_WEBHOOK_URL && EMAIL_WEBHOOK_SECRET) {
    return sendViaWebhook(to, subject, text);
  }
  if (!transporter) {
    console.log(`\n[email not sent: SMTP_HOST is not set]\nTo: ${to}\nSubject: ${subject}\n\n${text}\n`);
    return;
  }
  await transporter.sendMail({ from: EMAIL_FROM, to, subject, text });
}

exports.sendVerificationEmail = (user, code) => {
  // const link = appUrl()
  //   ? `${appUrl()}/verify-email?token=${token}`
  //   : `${apiBase}/api/auth/verify-email?token=${token}`;

  return send(
    user.email,
    `Verify your Behavior Tracker account: ${code}`,
    `Hi ${user.firstName} (${user.login}),\n\nPlease confirm your email address by entering this code on the registration page:\n${code}\n\n` +
      "If you didn't create a Behavior Tracker account, you can ignore this email."
  );
};

exports.sendPasswordResetEmail = (user, code) =>
  send(
    user.email,
    `Your Behavior Tracker reset code: ${code}`,
    `Hi ${user.firstName} (${user.login}),\n\nYour password reset code is:\n\n    ${code}\n\n` +
      'Enter it in the app along with your new password. It expires in 15 minutes.\n\n' +
      "If you didn't ask to reset your password, you can ignore this email. Your password won't change."
  );

// figures out the API's public address from the incoming request
exports.apiBaseFrom = (req) => `${req.protocol}://${req.get('host')}`;
