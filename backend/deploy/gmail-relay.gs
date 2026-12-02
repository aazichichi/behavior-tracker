// Gmail relay for the Behavior Tracker API (Google Apps Script).
//
// Why: DigitalOcean blocks outgoing email ports on droplets, so the API can't
// log in to Gmail over SMTP. This script runs on Google's side, inside the
// Gmail account that sends the emails, and the API calls it over HTTPS.
//
// Setup (once, signed in as the sending Gmail account):
//   1. script.google.com -> New project -> paste this file over Code.gs
//   2. Project Settings (gear) -> Script Properties -> Add script property
//        Property: SECRET   Value: a long random string (same as EMAIL_WEBHOOK_SECRET in .env)
//   3. Deploy -> New deployment -> type "Web app"
//        Execute as: Me    Who has access: Anyone
//      -> Deploy -> Authorize access (allow Gmail) -> copy the Web app URL
//   4. On the server, in .env:
//        EMAIL_WEBHOOK_URL=<the Web app URL>
//        EMAIL_WEBHOOK_SECRET=<the same SECRET>
//      then: pm2 restart api --update-env
//
// After editing this script, use Deploy -> Manage deployments -> edit (pencil)
// -> Version: New version, so the same URL keeps working.

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('SECRET');

    if (!secret || req.secret !== secret) return reply({ ok: false, error: 'bad secret' });
    if (!req.to || !req.subject || !req.text) return reply({ ok: false, error: 'to, subject and text are required' });

    GmailApp.sendEmail(String(req.to), String(req.subject), String(req.text), {
      name: 'Behavior Tracker'
    });
    return reply({ ok: true });
  } catch (err) {
    return reply({ ok: false, error: String(err) });
  }
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
