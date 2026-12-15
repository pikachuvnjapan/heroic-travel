// Heroic Travel - nhận đơn đặt xe từ website
// Mỗi đơn: ghi 1 dòng vào Google Sheet + gửi email thông báo.
// Deploy: Triển khai > Ứng dụng web, Thực thi bằng: Tôi, Ai có quyền truy cập: Bất kỳ ai.

const SHEET_ID = "1y0qq2vszC4281_6CeKNkXW3iMRj4iBO8FGko72oANN4";
const NOTIFY_EMAIL = "nobiteo2000@gmail.com";
const HEADERS = ["Thời gian", "Mã đặt xe", "Họ tên", "Điện thoại", "Email", "Kênh liên hệ",
  "Tuyến", "Loại xe", "Loại chuyến", "Ngày đón", "Giờ đón", "Điểm đón", "Điểm trả",
  "Số khách", "Giá tham khảo", "Nội dung đầy đủ"];

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.website) return json_({ success: true }); // honeypot: bot điền ô ẩn
    if (!d.id || !d.name || !d.phone) return json_({ success: false, error: "missing fields" });

    const sheet = getSheet_();
    sheet.appendRow([new Date(), d.id, d.name, d.phone, d.email, d.contact, d.route, d.vehicle,
      d.tripType, d.date, d.time, d.pickup, d.dropoff, d.passengers, d.price, d.message].map(clean_));

    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: "Đơn đặt xe " + clean_(d.id) + " - " + clean_(d.name) + " - " + clean_(d.route),
      body: String(d.message || "").slice(0, 5000) + "\n\nXem tất cả đơn: https://docs.google.com/spreadsheets/d/" + SHEET_ID,
      replyTo: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || "") ? d.email : NOTIFY_EMAIL,
      name: "Heroic Travel - Đặt xe"
    });
    return json_({ success: true });
  } catch (err) {
    return json_({ success: false, error: String(err) });
  }
}

function doGet() {
  return json_({ ok: true, service: "Heroic Travel booking" });
}

function getSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const sheet = ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight("bold");
  }
  return sheet;
}

// Chặn công thức độc hại (=, +, -, @) và giới hạn độ dài.
function clean_(v) {
  let s = v == null ? "" : String(v).slice(0, 2000);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Chạy 1 lần trong trình soạn thảo để cấp quyền, tạo tiêu đề và gửi email thử.
function setup() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  ss.rename("Heroic Travel - Đơn đặt xe");
  getSheet_();
  MailApp.sendEmail(NOTIFY_EMAIL, "Heroic Travel - kết nối nhận đơn thành công",
    "Từ giờ mỗi đơn đặt xe trên heroictravel.com.vn sẽ gửi về email này và ghi vào: https://docs.google.com/spreadsheets/d/" + SHEET_ID);
}
