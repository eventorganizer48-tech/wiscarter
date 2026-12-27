const OWNER_EMAIL = 'akunspekgabut@gmail.com';
const REVIEW_SHEET_NAME = 'Ulasan Disetujui';
const PENDING_REVIEW_SHEET = 'Ulasan Menunggu';
const ADMIN_SHEET_NAME = 'Akun Admin';
const PUBLIC_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbzuCNIBJ4yNOj3jgihWbajh7HgwEUpBzxa0NrsqMl0dXkF0wMZC3lntXl7-BSSNmz2w/exec';

function doGet(e) {
  const params = (e && e.parameter) || {};
  if (params.action === 'reviews') return publicReviews_(params.callback || '');
  if (params.action === 'admin-register-decision') return decideAdminRequest_(params.id || '', params.token || '', params.decision || '');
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
  const sheet = pendingReviewSheet_();
  sheet.appendRow([Utilities.getUuid(), new Date(review.submittedAt), review.name, review.city, review.rating, review.comment, 'Menunggu']);
  return HtmlService.createHtmlOutput('<p>Ulasan sudah masuk ke antrean. Admin akan meninjaunya sebelum tampil di website. Terima kasih.</p>');
}

function requestAdminAccess_(email) {
  email = clean_(email, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return HtmlService.createHtmlOutput('<p>Alamat Gmail tidak valid.</p>');
  const sheet = adminSheet_();
  const existing = findEmailRow_(sheet, email);
  if (existing) {
    const status = String(sheet.getRange(existing, 2).getValue());
    if (status === 'Disetujui') return HtmlService.createHtmlOutput('<p>Akun ini sudah terdaftar sebagai admin.</p>');
    if (status === 'Menunggu') return HtmlService.createHtmlOutput('<p>Permintaan untuk akun ini sudah menunggu persetujuan.</p>');
  }
  const id = Utilities.getUuid();
  const token = Utilities.getUuid() + Utilities.getUuid();
  if (existing) sheet.getRange(existing, 2, 1, 4).setValues([['Menunggu', new Date(), token, id]]);
  else sheet.appendRow([email, 'Menunggu', new Date(), token, id]);
  const approveUrl = PUBLIC_WEB_APP_URL + '?action=admin-register-decision&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(token) + '&decision=approve';
  const rejectUrl = PUBLIC_WEB_APP_URL + '?action=admin-register-decision&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(token) + '&decision=reject';
  const subject = 'Permintaan akses admin Wis Rentcar';
  const body = 'Permintaan akses admin baru untuk Wis Rentcar.\n\nAkun Google: ' + email + '\n\nSetujui: ' + approveUrl + '\nTolak: ' + rejectUrl;
  const html = '<h2>Permintaan akses admin Wis Rentcar</h2><p><b>Akun Google:</b> ' + escapeHtml_(email) + '</p><p><a href="' + escapeHtml_(approveUrl) + '" style="display:inline-block;padding:12px 18px;background:#075dff;color:#fff;border-radius:8px;text-decoration:none">Setujui admin</a> &nbsp; <a href="' + escapeHtml_(rejectUrl) + '">Tolak permintaan</a></p><p>Jika disetujui, akun ini dapat melihat serta menyetujui atau menolak ulasan pelanggan.</p>';
  MailApp.sendEmail({ to: OWNER_EMAIL, subject: subject, body: body, htmlBody: html });
  return HtmlService.createHtmlOutput('<p>Permintaan akses admin sudah dikirim untuk persetujuan.</p>');
}

function decideAdminRequest_(id, token, decision) {
  const sheet = adminSheet_();
  const row = findAdminIdRow_(sheet, id);
  if (!row || ['approve', 'reject'].indexOf(decision) < 0 || String(sheet.getRange(row, 4).getValue()) !== token) {
    return HtmlService.createHtmlOutput('<p>Permintaan ini sudah diproses atau tautannya tidak valid.</p>');
  }
  const email = String(sheet.getRange(row, 1).getValue()).toLowerCase();
  if (decision === 'approve') {
    try {
      database_().addEditor(email);
    } catch (error) {
      return HtmlService.createHtmlOutput('<p>Akses spreadsheet belum bisa diberikan. Periksa alamat akun lalu coba lagi dari email persetujuan.</p>');
    }
    sheet.getRange(row, 2).setValue('Disetujui');
  } else {
    sheet.getRange(row, 2).setValue('Ditolak');
  }
  sheet.getRange(row, 4).clearContent();
  return HtmlService.createHtmlOutput('<!doctype html><html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font:16px Arial,sans-serif;max-width:620px;margin:40px auto;padding:20px;color:#102a43"><h1>Wis Rentcar</h1><p>' + (decision === 'approve' ? 'Admin ' + escapeHtml_(email) + ' sudah disetujui dan diberi akses ke database.' : 'Permintaan admin sudah ditolak.') + '</p></body></html>');
}

function adminListPending() {
  requireAdmin_();
  const sheet = pendingReviewSheet_();
  if (sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  return rows.filter(function(row) { return row[6] === 'Menunggu'; }).map(function(row) {
    return { id: String(row[0]), review: { submittedAt: row[1] instanceof Date ? row[1].toISOString() : String(row[1] || ''), name: String(row[2] || ''), city: String(row[3] || ''), rating: Number(row[4]) || 0, comment: String(row[5] || '') } };
  }).reverse();
}

function adminDecide(id, decision) {
  requireAdmin_();
  if (!/^[a-f0-9-]{36}$/i.test(id || '') || ['approve', 'reject'].indexOf(decision) < 0) throw new Error('Permintaan keputusan tidak valid.');
  const pending = pendingReviewSheet_();
  const row = findReviewRow_(pending, id);
  if (!row || pending.getRange(row, 7).getValue() !== 'Menunggu') throw new Error('Ulasan ini sudah diproses atau tidak ditemukan.');
  const values = pending.getRange(row, 1, 1, 7).getValues()[0];
  if (decision === 'approve') approvedSheet_().appendRow([new Date(), values[2], values[3], values[4], values[5]]);
  pending.getRange(row, 7).setValue(decision === 'approve' ? 'Disetujui' : 'Ditolak');
  return decision === 'approve' ? 'Ulasan disetujui dan dipublikasikan.' : 'Ulasan ditolak.';
}

function getAdminIdentity() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  return { email: email, isAdmin: Boolean(email && isAdmin_(email)), ownerEmail: OWNER_EMAIL };
}

function requireAdmin_() {
  const email = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!email || !isAdmin_(email)) throw new Error('Akses belum tersedia. Login dengan akun Google yang sudah disetujui pemilik.');
}

function isAdmin_(email) {
  const sheet = adminSheet_();
  return Boolean(findApprovedAdminRow_(sheet, String(email || '').toLowerCase()));
}

function publicReviews_(callback) {
  if (!/^[A-Za-z_$][A-Za-z0-9_$]{0,63}$/.test(callback)) callback = 'wisReviewsCallback';
  const sheet = existingSheet_(REVIEW_SHEET_NAME);
  const reviews = [];
  if (sheet && sheet.getLastRow() > 1) {
    const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 5).getValues();
    rows.slice(-100).reverse().forEach(function(row) {
      reviews.push({ name: String(row[1] || ''), city: String(row[2] || ''), rating: Number(row[3]) || 0, comment: String(row[4] || '') });
    });
  }
  return ContentService.createTextOutput(callback + '(' + JSON.stringify(reviews) + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function database_() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty('REVIEW_SPREADSHEET_ID');
  let spreadsheet;
  if (id) spreadsheet = SpreadsheetApp.openById(id);
  else {
    spreadsheet = SpreadsheetApp.create('Wis Rentcar - Database Ulasan dan Admin');
    id = spreadsheet.getId();
    properties.setProperty('REVIEW_SPREADSHEET_ID', id);
    try { spreadsheet.addEditor(OWNER_EMAIL); } catch (_) {}
  }
  ensureSheet_(spreadsheet, REVIEW_SHEET_NAME, ['Waktu disetujui', 'Nama', 'Kota asal', 'Bintang', 'Komentar']);
  ensureSheet_(spreadsheet, PENDING_REVIEW_SHEET, ['ID', 'Waktu dikirim', 'Nama', 'Kota asal', 'Bintang', 'Komentar', 'Status']);
  const admins = ensureSheet_(spreadsheet, ADMIN_SHEET_NAME, ['Email', 'Status', 'Waktu daftar', 'Token persetujuan', 'ID permintaan']);
  if (!findEmailRow_(admins, OWNER_EMAIL)) admins.appendRow([OWNER_EMAIL, 'Disetujui', new Date(), '', '']);
  return spreadsheet;
}

function ensureSheet_(spreadsheet, name, headers) {
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) sheet = spreadsheet.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  return sheet;
}

function approvedSheet_() { return database_().getSheetByName(REVIEW_SHEET_NAME); }
function pendingReviewSheet_() { return database_().getSheetByName(PENDING_REVIEW_SHEET); }
function adminSheet_() { return database_().getSheetByName(ADMIN_SHEET_NAME); }

function existingSheet_(name) {
  const id = PropertiesService.getScriptProperties().getProperty('REVIEW_SPREADSHEET_ID');
  if (!id) return null;
  return SpreadsheetApp.openById(id).getSheetByName(name);
}

function findEmailRow_(sheet, email) {
  if (sheet.getLastRow() < 2) return 0;
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < rows.length; i++) if (String(rows[i][0] || '').toLowerCase() === email) return i + 2;
  return 0;
}

function findApprovedAdminRow_(sheet, email) {
  const row = findEmailRow_(sheet, email);
  return row && sheet.getRange(row, 2).getValue() === 'Disetujui' ? row : 0;
}

function findAdminIdRow_(sheet, id) {
  if (sheet.getLastRow() < 2) return 0;
  const ids = sheet.getRange(2, 5, sheet.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function findReviewRow_(sheet, id) {
  if (sheet.getLastRow() < 2) return 0;
  const ids = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function clean_(value, maxLength) {
  return String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLength);
}

function escapeHtml_(value) {
  return String(value).replace(/[&<>"']/g, function(char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}

