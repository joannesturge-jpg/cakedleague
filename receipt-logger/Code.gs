/**
 * RECEIPT LOGGER
 *
 * The only line you need to change is the PIN just below.
 * Pick 6 or more digits and keep the quote marks, like: '123456'
 */
const PIN = 'CHANGE-ME';

const FOLDER_NAME = 'Business Receipts';
const SHEET_NAME = 'Receipt Log';

// ---------------------------------------------------------------------------
// You don't need to change anything below this line.
// Functions ending in _ are private: the web page can't call them.
// ---------------------------------------------------------------------------

const HEADERS = ['Date', 'Business', 'Expense', 'Amount', 'Notes', 'Photos', 'Logged at', 'Entry ID'];
const ID_COLUMN = 8;
const MAX_PHOTOS = 10;
const MAX_PIN_TRIES = 10;
const LOCKOUT_SECONDS = 15 * 60;
const PHOTO_TYPES = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif'
};

/** Run this once from the editor. Safe to run again: it won't make duplicates. */
function setup() {
  if (!pinIsSet_()) {
    throw new Error('Please set your PIN first: change CHANGE-ME near the top to at least 6 digits, save, then run setup again.');
  }
  const props = PropertiesService.getScriptProperties();

  let folder = null;
  try {
    folder = DriveApp.getFolderById(props.getProperty('FOLDER_ID'));
    if (folder.isTrashed()) folder = null;
  } catch (e) { folder = null; }
  if (!folder) {
    folder = DriveApp.createFolder(FOLDER_NAME);
    props.setProperty('FOLDER_ID', folder.getId());
  }

  let book = null;
  try {
    const id = props.getProperty('SHEET_ID');
    if (!DriveApp.getFileById(id).isTrashed()) book = SpreadsheetApp.openById(id);
  } catch (e) { book = null; }
  if (!book) {
    book = SpreadsheetApp.create(SHEET_NAME);
    const sheet = book.getSheets()[0];
    sheet.setName('Receipts');
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sheet.setFrozenRows(1);
    [100, 180, 220, 100, 260, 160, 150].forEach(function (w, i) { sheet.setColumnWidth(i + 1, w); });
    sheet.hideColumns(ID_COLUMN);
    DriveApp.getFileById(book.getId()).moveTo(folder);
    props.setProperty('SHEET_ID', book.getId());
  }

  console.log('All set! Your receipts folder: ' + folder.getUrl());
  console.log('Your receipt log: ' + book.getUrl());
}

/** Shows the page. */
function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Receipts')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Called by the page to check the PIN. */
function checkPin(pin) {
  return pinProblem_(pin) || { ok: true };
}

/** Called by the page to save one receipt. */
function saveReceipt(pin, entry) {
  const problem = pinProblem_(pin);
  if (problem) return problem;

  const checked = validate_(entry || {});
  if (checked.error) return fail_('INVALID', checked.error);

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return fail_('BUSY', 'Another receipt is still saving. Please try again.');

  const files = [];
  let sheet = null;
  let row = 0;
  try {
    const props = PropertiesService.getScriptProperties();
    const folderId = props.getProperty('FOLDER_ID');
    const sheetId = props.getProperty('SHEET_ID');
    if (!folderId || !sheetId) return fail_('SETUP', 'The app isn\'t set up yet. Joanne needs to run setup.');

    sheet = SpreadsheetApp.openById(sheetId).getSheetByName('Receipts');

    // A retry after a dropped connection must not log the same receipt twice.
    if (sheet.getLastRow() > 1) {
      const seen = sheet.getRange(2, ID_COLUMN, sheet.getLastRow() - 1, 1).getValues();
      if (seen.some(function (row) { return row[0] === checked.id; })) return { ok: true, duplicate: true };
    }

    if (checked.photos.length) {
      const month = monthFolder_(DriveApp.getFolderById(folderId), checked.date);
      checked.photos.forEach(function (photo, i) {
        const name = photoName_(checked, i, checked.photos.length, PHOTO_TYPES[photo.type]);
        const blob = Utilities.newBlob(Utilities.base64Decode(photo.data), photo.type, name);
        files.push(month.createFile(blob));
      });
    }

    row = sheet.getLastRow() + 1;
    if (row > sheet.getMaxRows()) sheet.insertRowAfter(sheet.getMaxRows());
    if (files.length) sheet.getRange(row, 6).setRichTextValue(photoLinks_(files));
    sheet.getRange(row, 1).setNumberFormat('yyyy-mm-dd');
    sheet.getRange(row, 4).setNumberFormat('$#,##0.00');
    sheet.getRange(row, 7).setNumberFormat('yyyy-mm-dd h:mm am/pm').setValue(new Date());
    sheet.getRange(row, 1, 1, 5).setValues([[
      checked.date, text_(checked.business), text_(checked.expense), checked.amount, text_(checked.notes)
    ]]);
    // Written last: an Entry ID means the whole row made it.
    sheet.getRange(row, ID_COLUMN).setValue(text_(checked.id));
    SpreadsheetApp.flush();
    return { ok: true };
  } catch (e) {
    console.error(e);
    // Undo anything half-saved so a retry starts clean.
    if (row) { try { sheet.getRange(row, 1, 1, HEADERS.length).clearContent(); } catch (ignored) {} }
    files.forEach(function (f) { try { f.setTrashed(true); } catch (ignored) {} });
    return fail_('ERROR', 'Google couldn\'t save that. Please try again.');
  } finally {
    lock.releaseLock();
  }
}

function fail_(code, message) {
  return { ok: false, code: code, message: message };
}

function pinIsSet_() {
  return /^\d{6,}$/.test(PIN);
}

/** Returns null if the PIN is right, otherwise what to tell the page. */
function pinProblem_(pin) {
  if (!pinIsSet_()) return fail_('SETUP', 'The app isn\'t set up yet. Joanne needs to choose a PIN.');
  const cache = CacheService.getScriptCache();
  const tries = Number(cache.get('pinTries') || 0);
  if (tries >= MAX_PIN_TRIES) return fail_('LOCKED', 'Too many wrong PINs. Please wait 15 minutes.');
  if (String(pin) === PIN) return null;
  cache.put('pinTries', String(tries + 1), LOCKOUT_SECONDS);
  return fail_('PIN', 'That PIN isn\'t right.');
}

function validate_(entry) {
  const clean = function (value, max) { return String(value == null ? '' : value).trim().slice(0, max); };
  const out = {
    id: clean(entry.id, 64),
    expense: clean(entry.expense, 100),
    business: clean(entry.business, 100),
    notes: clean(entry.notes, 1000),
    date: clean(entry.date, 10),
    amount: Number(entry.amount),
    photos: Array.isArray(entry.photos) ? entry.photos : []
  };
  if (!out.id) return { error: 'Something went wrong. Please reload the page.' };
  if (!out.expense) return { error: 'Please add an expense name.' };
  if (!out.business) return { error: 'Please add a business name.' };
  if (!(out.amount > 0 && out.amount < 10000000)) return { error: 'Please check the amount.' };
  out.amount = Math.round(out.amount * 100) / 100;
  const day = new Date(out.date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(out.date) || isNaN(day) || day.toISOString().slice(0, 10) !== out.date) {
    return { error: 'Please check the date.' };
  }
  if (out.photos.length > MAX_PHOTOS) return { error: 'Please use ' + MAX_PHOTOS + ' photos or fewer.' };
  if (out.photos.some(function (p) { return !p || !PHOTO_TYPES[p.type] || typeof p.data !== 'string' || !p.data; })) {
    return { error: 'One of the photos can\'t be used. Please remove it and try again.' };
  }
  return out;
}

/** Leading apostrophe makes Sheets keep typed text as text, never a formula or date. */
function text_(value) {
  return value ? '\'' + value : '';
}

/** "Best Buy" -> "BestBuy" */
function forFileName_(value) {
  return value.replace(/['\u2019]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(String)
    .map(function (word) { return word.charAt(0).toUpperCase() + word.slice(1); })
    .join('')
    .slice(0, 40) || 'Receipt';
}

/** 2026-12-29_BestBuy_Webcam_89.99.jpg, with _1, _2... when there are several photos. */
function photoName_(entry, index, total, extension) {
  return [entry.date, forFileName_(entry.business), forFileName_(entry.expense), entry.amount.toFixed(2)]
    .concat(total > 1 ? [index + 1] : [])
    .join('_') + '.' + extension;
}

/** Business Receipts / 2026 / 2026-12 */
function monthFolder_(root, date) {
  return [date.slice(0, 4), date.slice(0, 7)].reduce(function (parent, name) {
    const found = parent.getFoldersByName(name);
    return found.hasNext() ? found.next() : parent.createFolder(name);
  }, root);
}

function photoLinks_(files) {
  const labels = files.map(function (f, i) { return 'Photo ' + (i + 1); });
  const builder = SpreadsheetApp.newRichTextValue().setText(labels.join(', '));
  let start = 0;
  files.forEach(function (file, i) {
    builder.setLinkUrl(start, start + labels[i].length, file.getUrl());
    start += labels[i].length + 2;
  });
  return builder.build();
}
