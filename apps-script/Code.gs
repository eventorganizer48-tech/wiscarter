const OWNER_EMAIL = 'akunspekgabut@gmail.com';
const REVIEW_SHEET_NAME = 'Ulasan Disetujui';
const PENDING_PREFIX = 'review-pending-';
const ADMIN_REQUEST_PREFIX = 'admin-request-';
const PUBLIC_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbzuCNIBJ4yNOj3jgihWbajh7HgwEUpBzxa0NrsqMl0dXkF0wMZC3lntXl7-BSSNmz2w/exec';

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.action === 'reviews') return publicReviews_(params.callback || '');
  if (params.action === 'admin-register-decision') return decideAdminRequest_(params.token || '', params.decision || '');
  if (params.page === 'admin') {
    return HtmlService.createHtmlOutputFromFile('Admin')
      .setTitle('Admin Wis Rentcar | Persetujuan Ulasan')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutput('<p>Layanan ulasan Wis Rentcar aktif.</p>');
}

function doPost(e) {
  const params = (e && e.parameter) || {};
  if (params.action === 'submit') return submitReview_(params);
  if (params.action === 'admin-request') return requestAdminAccess_(params.email || '');
  return HtmlService.createHtmlOutput('<p>Permintaan tidak dikenal.</p>');
}

function requestAdminAccess_(email) {
  email = clean_(email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return HtmlService.createHtmlOutput('<p>Alamat Gmail tidak valid.</p>');
  }
  if (isAdmin_(email)) return HtmlService.createHtmlOutput('<p>Akun ini sudah terdaftar sebagai admin.</p>');
  const properties = PropertiesService.getScriptProperties();
  const found = properties.getKeys().some(function(key) {
    if (key.indexOf(ADMIN_REQUEST_PREFIX) !== 0) return false;
    try { return JSON.parse(properties.getProperty(key) || '{}').email === email; } catch (_) { return false; }
  });
  if (found) return HtmlService.createHtmlOutput('<p>Permintaan untuk akun ini sudah menunggu persetujuan.</p>');

  const token = Utilities.getUuid() + Utilities.getUuid();
  properties.setProperty(ADMIN_REQUEST_PREFIX + token, JSON.stringify({ email: email, requestedAt: new Date().toISOString() }));
  const approveUrl = PUBLIC_WEB_APP_URL + '?action=admin-register-decision&token=' + encodeURIComponent(token) + '&decision=approve';
  const rejectUrl = PUBLIC_WEB_APP_URL + '?action=admin-register-decision&token=' + encodeURIComponent(token) + '&decision=reject';
  const subject = 'Permintaan akses admin Wis Rentcar';
  const body = 'Permintaan akses admin baru untuk Wis Rentcar.\n\nAkun: ' + email + '\n\nSetujui: ' + approveUrl + '\nTolak: ' + rejectUrl;
  const html = '<h2>Permintaan akses admin Wis Rentcar</h2><p><b>Akun Google:</b> ' + escapeHtml_(email) + '</p><p><a href="' + escapeHtml_(approveUrl) + '" style="display:inline-block;padding:12px 18px;background:#075dff;color:#fff;border-radius:8px;text-decoration:none">Setujui admin</a> &nbsp; <a href="' + escapeHtml_(rejectUrl) + '">Tolak permintaan</a></p><p>Jika disetujui, akun ini dapat melihat serta menyetujui atau menolak ulasan pelanggan.</p>';
  MailApp.sendEmail({ to: OWNER_EMAIL, subject: subject, body: body, htmlBody: html });
  return HtmlService.createHtmlOutput('<p>Permintaan akses admin sudah dikirim untuk persetujuan.</p>');
}

function decideAdminRequest_(token, decision) {
  const key = ADMIN_REQUEST_PREFIX + String(token || '');
  const properties = PropertiesService.getScriptProperties();
  const raw = properties.getProperty(key);
  if (!raw || ['approve', 'reject'].indexOf(decision) < 0) {
    return HtmlService.createHtmlOutput('<p>Permintaan ini sudah diproses atau tautannya tidak valid.</p>');
  }
  const request = JSON.parse(raw);
  if (decision === 'approve') {
    const approved = getAdminEmails_();
    if (approved.indexOf(String(request.email).toLowerCase()) < 0) approved.push(String(request.email).toLowerCase());
    properties.setProperty('ADMIN_EMAILS', JSON.stringify(approved));
  }
  properties.deleteProperty(key);
  return HtmlService.createHtmlOutput('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px Arial,sans-serif;max-width:620px;margin:40px auto;padding:20px;color:#102a43"><h1>Wis Rentcar</h1><p>' + (decision === 'approve' ? 'Admin ' + escapeHtml_(request.email) + ' sudah disetujui.' : 'Permintaan admin sudah ditolak.') + '</p></body></html>');
}

function submitReview_(params) {
  const review = {
    name: clean_(params.name, 60),
    city: clean_(params.city, 60),
    rating: Number(params.rating),
    comment: clean_(params.comment, 700),
    submittedAt: new Date().toISOString()
  };
  if (!review.name || !review.city || !review.comment || review.rating < 1 || review.rating > 5 || !Number.isInteger(review.rating)) {
    return HtmlService.createHtmlOutput('<p>Data ulasan belum lengkap atau tidak valid.</p>');
  }
  const id = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty(PENDING_PREFIX + id, JSON.stringify({ review: review }));
  return HtmlService.createHtmlOutput('<p>Ulasan sudah masuk ke antrean. Admin akan meninjaunya sebelum tampil di website. Terima kasih.</p>');
}

// These functions are called only by the separate Admin.html deployment.
// That deployment must run as the visiting user so this identity check is meaningful.
function adminListPending() {
  requireAdmin_();
  const properties = PropertiesService.getScriptProperties();
  return properties.getKeys().filter(function(key) { return key.indexOf(PENDING_PREFIX) === 0; })
    .map(function(key) {
      const item = JSON.parse(properties.getProperty(key) || '{}');
      return { id: key.slice(PENDING_PREFIX.length), review: item.review || {} };
    })
    .sort(function(a, b) { return String(b.review.submittedAt || '').localeCompare(String(a.review.submittedAt || '')); });
}

function adminDecide(id, decision) {
  requireAdmin_();
  if (!/^[a-f0-9-]{36}$/i.test(id || '') || ['approve', 'reject'].indexOf(decision) < 0) {
    throw new Error('Permintaan keputusan tidak valid.');
  }
  const properties = PropertiesService.getScriptProperties();
  const key = PENDING_PREFIX + id;
  const raw = properties.getProperty(key);
  if (!raw) throw new Error('Ulasan ini sudah diproses atau tidak ditemukan.');
  const pending = JSON.parse(raw);
  if (decision === 'approve') {
    const r = pending.review || {};
    approvedSheet_().appendRow([new Date(), r.name || '', r.city || '', Number(r.rating) || 0, r.comment || '']);
  }
  properties.deleteProperty(key);
  return decision === 'approve' ? 'Ulasan disetujui dan dipublikasikan.' : 'Ulasan ditolak.';
}

function requireAdmin_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!email || !isAdmin_(email)) throw new Error('Akses belum tersedia. Login dengan akun Google yang sudah disetujui pemilik.');
}

function getAdminIdentity() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return { email: email, isAdmin: Boolean(email && isAdmin_(email)), ownerEmail: OWNER_EMAIL };
}

function isAdmin_(email) {
  return getAdminEmails_().indexOf(String(email || '').toLowerCase()) >= 0;
}

function getAdminEmails_() {
  const stored = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS');
  let emails = [];
  try { emails = stored ? JSON.parse(stored) : []; } catch (_) { emails = []; }
  if (emails.indexOf(OWNER_EMAIL) < 0) emails.push(OWNER_EMAIL);
  return emails.map(function(email) { return String(email).toLowerCase(); });
}

function publicReviews_(callback) {
  if (!/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/.test(callback)) callback = 'wisReviewsCallback';
  const sheet = existingApprovedSheet_();
  const reviews = [];
  if (sheet && sheet.getLastRow() > 1) {
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
    rows.slice(-100).reverse().forEach(function(row) {
      reviews.push({ name: String(row[1] || ''), city: String(row[2] || ''), rating: Number(row[3]) || 0, comment: String(row[4] || '') });
    });
  }
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(reviews) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function approvedSheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('REVIEW_SPREADSHEET_ID');
  let spreadsheet;
  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  } else {
    spreadsheet = SpreadsheetApp.create('Wis Rentcar - Ulasan Pelanggan');
    properties.setProperty('REVIEW_SPREADSHEET_ID', spreadsheet.getId());
  }
  let sheet = spreadsheet.getSheetByName(REVIEW_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(REVIEW_SHEET_NAME);
    sheet.appendRow(['Waktu disetujui', 'Nama', 'Kota asal', 'Bintang', 'Komentar']);
  }
  return sheet;
}

function existingApprovedSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('REVIEW_SPREADSHEET_ID');
  if (!id) return null;
  return SpreadsheetApp.openById(id).getSheetByName(REVIEW_SHEET_NAME);
}

function clean_(value, maxLength) {
  return String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLength);
}

function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, function(char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}

