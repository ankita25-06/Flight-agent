const FIREBASE_API_KEY = 'your-firebase-web-api-key'; // same as VITE_FIREBASE_API_KEY

function doPost(e) {
  const { credential } = JSON.parse(e.postData.contents);
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY, {
    method: 'post', contentType: 'application/json',
    payload: JSON.stringify({ idToken: credential }), muteHttpExceptions: true,
  });
  if (r.getResponseCode() !== 200) return ContentService.createTextOutput('invalid');
  const u = JSON.parse(r.getContentText()).users[0];
  const name = u.displayName || (u.email ? u.email.split('@')[0] : '');

  const sh = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sh.getLastRow() === 0) sh.appendRow(['Name', 'Email', 'Photo', 'First login', 'Last login', 'Logins']);
  const rows = sh.getDataRange().getValues();
  const now = new Date();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][1] === u.email) {
      sh.getRange(i + 1, 5).setValue(now);
      sh.getRange(i + 1, 6).setValue((rows[i][5] || 0) + 1);
      return ContentService.createTextOutput('ok');
    }
  }
  sh.appendRow([name, u.email, u.photoUrl || '', now, now, 1]);
  return ContentService.createTextOutput('ok');
}