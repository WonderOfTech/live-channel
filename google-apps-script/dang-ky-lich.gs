/**
 * Kênh Live — ghi đăng ký ca trực vào Google Sheet worklog.
 *
 * Cài đặt (xem README, mục "Đăng ký lịch"):
 * 1. Mở sheet > Extensions > Apps Script, dán toàn bộ file này vào Code.gs.
 * 2. Project Settings > Script Properties: thêm SECRET = <chuỗi ngẫu nhiên dài>.
 * 3. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 * 4. Đặt secret Supabase SHEET_SCRIPT_URL (link /exec) và SHEET_SCRIPT_SECRET (cùng giá trị SECRET).
 *
 * Chỉ Supabase function `register-shift` gọi tới đây (sau khi đã kiểm tra mã team);
 * script chỉ tin request có đúng SECRET.
 */

var HEADER_LABEL = "Khung giờ / Ca";
var UMADAY_LABEL = "Umaday của tuần này:";

/**
 * Tìm ô của (khung giờ, ngày) trong bảng giá trị hiển thị của tab tuần.
 * Trả về { row, col } (0-based) hoặc { error }.
 */
function locateCell(values, day, slot) {
  var first = function (r) { return String((r && r[0]) || "").trim(); };
  var header = -1;
  for (var i = 0; i < values.length; i++) {
    var f = first(values[i]);
    if (f === HEADER_LABEL || f.slice(-HEADER_LABEL.length) === HEADER_LABEL) { header = i; break; }
  }
  if (header < 0) return { error: "no_header" };
  var col = day + 1;
  if (!String(values[header][col] || "").trim()) return { error: "no_day" };
  for (var r = header + 1; r < values.length; r++) {
    var row = values[r];
    var blank = row.every(function (c) { return String(c).trim() === ""; });
    if (blank || first(row) === UMADAY_LABEL) break;
    if (first(row) === slot) return { row: r, col: col };
  }
  return { error: "no_slot" };
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return reply({ error: "bad_request" }); }
  var secret = PropertiesService.getScriptProperties().getProperty("SECRET");
  if (!secret || body.secret !== secret) return reply({ error: "unauthorized" });

  var tab = String(body.tab || "");
  var day = Number(body.day);
  var slot = String(body.slot || "").trim();
  var name = String(body.name || "").trim();
  if (!tab || !slot || !name || !(day >= 0 && day <= 6) || /^[=+\-@]/.test(name)) return reply({ error: "bad_request" });

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return reply({ error: "busy" });
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
    if (!sheet) return reply({ error: "no_tab" });
    var values = sheet.getDataRange().getDisplayValues();
    var found = locateCell(values, day, slot);
    if (found.error) return reply({ error: found.error });
    var current = String(values[found.row][found.col] || "").trim();
    if (current) return reply({ error: "taken", current: current });
    sheet.getRange(found.row + 1, found.col + 1).setValue(name);
    SpreadsheetApp.flush();
    return reply({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
