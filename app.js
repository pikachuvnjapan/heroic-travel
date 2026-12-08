const destinations = [
  "TP. Hồ Chí Minh",
  "Sân bay Tân Sơn Nhất",
  "Mũi Né",
  "Đà Lạt",
  "Nha Trang",
  "Sân bay Cam Ranh",
  "Cam Ranh",
  "Vũng Tàu",
  "Hồ Tràm",
  "Bến Tre",
  "Cần Thơ",
  "Đà Nẵng",
  "Cảng Phú Mỹ"
];

const vehicles = {
  sedan: { name: "Sedan 4 chỗ", image: "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=500&q=75" },
  suv: { name: "SUV 7 chỗ", image: "https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=500&q=75" },
  minibus: { name: "Minibus 16 chỗ", image: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=500&q=75" },
  limousine: { name: "Limousine 9 chỗ", image: "https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=500&q=75" }
};

const rates = {
  "TP. Hồ Chí Minh|Mũi Né": { sedan: 1400000, suv: 1500000, minibus: 2500000, limousine: 3000000 },
  "TP. Hồ Chí Minh|Đà Lạt": { sedan: 2400000 },
  "TP. Hồ Chí Minh|Vũng Tàu": { sedan: 900000 },
  "Sân bay Cam Ranh|Nha Trang": { sedan: 400000 }
};

const pickup = document.getElementById("pickup");
const dropoff = document.getElementById("dropoff");
const pickupDate = document.getElementById("pickupDate");
const returnDate = document.getElementById("returnDate");
const returnDateWrap = document.getElementById("returnDateWrap");
const tripButtons = [...document.querySelectorAll(".trip-switch__button")];
const fleetGrid = document.getElementById("fleetGrid");
const fleetRoute = document.getElementById("fleetRoute");
const bookingDialog = document.getElementById("bookingDialog");
const toast = document.getElementById("toast");
let tripType = "oneway";
let activeTrip = null;
let selectedCar = null;
let toastTimer = null;

function fillSelect(element, values, selected) {
  element.innerHTML = values.map((item) => {
    const value = typeof item === "object" ? item.value : item;
    const label = typeof item === "object" ? item.label : item;
    return '<option value="' + value + '"' + (value === selected ? " selected" : "") + ">" + label + "</option>";
  }).join("");
}

function localDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function setInitialDates() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  pickupDate.min = localDate(new Date());
  pickupDate.value = localDate(tomorrow);
  returnDate.min = pickupDate.value;
  const dayAfter = new Date(tomorrow);
  dayAfter.setDate(dayAfter.getDate() + 1);
  returnDate.value = localDate(dayAfter);
}

function setTripType(type) {
  tripType = type;
  tripButtons.forEach((button) => {
    const active = button.dataset.trip === type;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  returnDateWrap.hidden = type !== "roundtrip";
  returnDate.required = type === "roundtrip";
  document.getElementById("detailReturnWrap").hidden = type !== "roundtrip";
  document.getElementById("detailReturnDate").required = type === "roundtrip";
}

function routePrice(from, to, vehicle) {
  const key = from + "|" + to;
  const reverse = to + "|" + from;
  const route = rates[key] || rates[reverse];
  if (!route || tripType === "roundtrip") return null;
  return route[vehicle] || null;
}

function formatPrice(price) {
  return new Intl.NumberFormat("vi-VN").format(price) + "đ";
}

function currentTrip() {
  return {
    from: pickup.value,
    to: dropoff.value,
    date: pickupDate.value,
    time: document.getElementById("pickupTime").value,
    passengers: document.getElementById("passengers").value,
    bags: document.getElementById("bags").value,
    type: tripType,
    returnDate: returnDate.value
  };
}

function showFleet() {
  activeTrip = currentTrip();
  fleetRoute.innerHTML = '<span class="fleet-route__pin"></span>' + activeTrip.from + " → " + activeTrip.to + (tripType === "roundtrip" ? " · Khứ hồi" : " · Một chiều");
  Object.keys(vehicles).forEach((key) => {
    const price = routePrice(activeTrip.from, activeTrip.to, key);
    const priceElement = fleetGrid.querySelector('[data-price="' + key + '"]');
    priceElement.textContent = price ? formatPrice(price) : "Liên hệ báo giá";
  });
  document.querySelectorAll(".booking-steps__item").forEach((step) => step.classList.toggle("is-current", step.dataset.step === "2"));
  document.getElementById("fleet").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openBooking(vehicleKey) {
  if (!activeTrip) activeTrip = currentTrip();
  selectedCar = vehicleKey;
  const car = vehicles[vehicleKey];
  const price = routePrice(activeTrip.from, activeTrip.to, vehicleKey);
  document.getElementById("selectedVehicle").value = vehicleKey;
  document.getElementById("detailDate").value = activeTrip.date;
  document.getElementById("detailDate").min = pickupDate.min;
  document.getElementById("detailTime").value = activeTrip.time;
  document.getElementById("detailPassengers").value = activeTrip.passengers;
  document.getElementById("detailBags").value = activeTrip.bags;
  document.getElementById("detailReturnDate").value = activeTrip.returnDate;
  document.getElementById("exactPickup").value = activeTrip.from;
  document.getElementById("exactDropoff").value = activeTrip.to;
  document.getElementById("bookingSummary").innerHTML =
    '<img class="booking-summary__image" src="' + car.image + '" alt="" />' +
    '<div><div class="booking-summary__route">' + activeTrip.from + " → " + activeTrip.to + '</div>' +
    '<div class="booking-summary__vehicle">' + car.name + " · " + (activeTrip.type === "roundtrip" ? "Khứ hồi" : "Một chiều") + '</div>' +
    '<a class="booking-summary__edit" href="#fleet" id="editVehicle">Đổi xe</a></div>' +
    '<div class="booking-summary__price">' + (price ? formatPrice(price) : "Báo giá") + "</div>";
  document.getElementById("confirmationPanel").hidden = true;
  document.getElementById("dialogTitle").textContent = "Hoàn tất yêu cầu";
  document.querySelector(".dialog-submit").hidden = false;
  setTripType(activeTrip.type);
  document.getElementById("detailReturnDate").value = activeTrip.returnDate;
  document.querySelectorAll("[data-detail-trip]").forEach((button) => button.classList.toggle("is-active", button.dataset.detailTrip === activeTrip.type));
  document.querySelectorAll(".booking-steps__item").forEach((step) => step.classList.toggle("is-current", step.dataset.step === "3"));
  bookingDialog.showModal();
  document.body.classList.add("dialog-open");
  document.getElementById("editVehicle").addEventListener("click", () => bookingDialog.close(), { once: true });
}

function formatDate(value) {
  if (!value) return "";
  const parts = value.split("-");
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

function makeBookingMessage() {
  const price = routePrice(activeTrip.from, activeTrip.to, selectedCar);
  const car = vehicles[selectedCar];
  const lines = [
    "YÊU CẦU ĐẶT XE — HEROIC TRAVEL",
    "Họ tên: " + document.getElementById("customerName").value.trim(),
    "Điện thoại: " + document.getElementById("customerCountry").value + " " + document.getElementById("customerPhone").value.trim(),
    "Email: " + document.getElementById("customerEmail").value.trim(),
    "Tuyến: " + document.getElementById("exactPickup").value.trim() + " → " + document.getElementById("exactDropoff").value.trim(),
    "Ngày đón: " + formatDate(document.getElementById("detailDate").value) + " · " + document.getElementById("detailTime").value,
    "Loại chuyến: " + (activeTrip.type === "roundtrip" ? "Khứ hồi" : "Một chiều"),
    activeTrip.type === "roundtrip" ? "Ngày về: " + formatDate(document.getElementById("detailReturnDate").value) : "",
    "Loại xe: " + car.name,
    "Số khách: " + document.getElementById("detailPassengers").value,
    "Hành lý: " + document.getElementById("detailBags").value,
    document.getElementById("flightNumber").value.trim() ? "Số hiệu chuyến bay: " + document.getElementById("flightNumber").value.trim() : "",
    price ? "Giá tham khảo: " + formatPrice(price) : "Giá: vui lòng báo giá",
    document.getElementById("specialRequest").value.trim() ? "Yêu cầu thêm: " + document.getElementById("specialRequest").value.trim() : ""
  ];
  return lines.filter(Boolean).join("\n");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2700);
}

function contactLink(method, message) {
  const encoded = encodeURIComponent(message);
  if (method === "email") return { href: "mailto:nobiteo2000@gmail.com?subject=" + encodeURIComponent("Yêu cầu đặt xe Heroic Travel") + "&body=" + encoded, label: "Mở ứng dụng email" };
  if (method === "zalo") return { href: "https://zalo.me/0368727713?text=" + encoded, label: "Mở Zalo" };
  if (method === "phone") return { href: "tel:+84918870019", label: "Gọi hotline 0918 870 019" };
  return { href: "https://wa.me/84368727713?text=" + encoded, label: "Mở WhatsApp" };
}

function setup() {
  fillSelect(pickup, destinations, "TP. Hồ Chí Minh");
  fillSelect(dropoff, destinations, "Mũi Né");
  fillSelect(document.getElementById("passengers"), Array.from({ length: 16 }, (_, i) => ({ value: String(i + 1), label: (i + 1) + (i === 0 ? " khách" : " khách") })), "4");
  fillSelect(document.getElementById("bags"), Array.from({ length: 21 }, (_, i) => ({ value: String(i), label: i + " hành lý" })), "2");
  fillSelect(document.getElementById("detailPassengers"), Array.from({ length: 16 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), "4");
  fillSelect(document.getElementById("detailBags"), Array.from({ length: 21 }, (_, i) => ({ value: String(i), label: String(i) })), "2");
  setInitialDates();
  setTripType("oneway");
  document.getElementById("year").textContent = new Date().getFullYear();

  tripButtons.forEach((button) => button.addEventListener("click", () => setTripType(button.dataset.trip)));
  pickupDate.addEventListener("change", () => {
    returnDate.min = pickupDate.value;
    if (returnDate.value < pickupDate.value) returnDate.value = pickupDate.value;
  });
  document.getElementById("swapRoute").addEventListener("click", () => {
    const oldPickup = pickup.value;
    pickup.value = dropoff.value;
    dropoff.value = oldPickup;
  });
  document.getElementById("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (pickup.value === dropoff.value) {
      showToast("Hãy chọn điểm đón và điểm trả khác nhau.");
      return;
    }
    if (tripType === "roundtrip" && returnDate.value < pickupDate.value) {
      showToast("Ngày về cần bằng hoặc sau ngày đón.");
      return;
    }
    showFleet();
  });

  document.querySelectorAll(".route-select").forEach((button) => button.addEventListener("click", () => {
    pickup.value = button.dataset.pickup;
    dropoff.value = button.dataset.dropoff;
    document.getElementById("booking").scrollIntoView({ behavior: "smooth" });
    showToast("Đã chọn tuyến " + button.dataset.pickup + " → " + button.dataset.dropoff + ".");
  }));
  document.querySelectorAll(".choose-vehicle").forEach((button) => button.addEventListener("click", () => openBooking(button.dataset.vehicle)));
  document.querySelectorAll("[data-detail-trip]").forEach((button) => button.addEventListener("click", () => {
    activeTrip.type = button.dataset.detailTrip;
    tripType = activeTrip.type;
    setTripType(activeTrip.type);
    document.querySelectorAll("[data-detail-trip]").forEach((item) => item.classList.toggle("is-active", item === button));
    const price = routePrice(activeTrip.from, activeTrip.to, selectedCar);
    document.querySelector(".booking-summary__vehicle").textContent = vehicles[selectedCar].name + " · " + (activeTrip.type === "roundtrip" ? "Khứ hồi" : "Một chiều");
    document.querySelector(".booking-summary__price").textContent = price ? formatPrice(price) : "Báo giá";
  }));
  document.getElementById("dialogClose").addEventListener("click", () => bookingDialog.close());
  bookingDialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
  bookingDialog.addEventListener("click", (event) => {
    if (event.target === bookingDialog) bookingDialog.close();
  });
  bookingDialog.addEventListener("cancel", () => document.body.classList.remove("dialog-open"));
  document.getElementById("bookingForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const method = new FormData(event.currentTarget).get("contactMethod");
    const message = makeBookingMessage();
    const channel = contactLink(method, message);
    const link = document.getElementById("sendBookingLink");
    link.href = channel.href;
    link.textContent = channel.label + " ↗";
    document.getElementById("confirmationText").textContent = method === "phone"
      ? "Gọi cho Heroic Travel và đọc thông tin chuyến đi đã chuẩn bị."
      : "Nội dung chuyến đi đã được chuẩn bị. Mở kênh liên hệ để gửi yêu cầu trực tiếp.";
    document.getElementById("confirmationPanel").hidden = false;
    document.querySelector(".dialog-submit").hidden = true;
    document.getElementById("dialogTitle").textContent = "Yêu cầu đã sẵn sàng";
    document.getElementById("confirmationPanel").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  document.querySelectorAll(".gallery-filter").forEach((button) => button.addEventListener("click", () => {
    document.querySelectorAll(".gallery-filter").forEach((item) => item.classList.toggle("is-active", item === button));
    document.querySelectorAll(".gallery-item").forEach((item) => {
      item.hidden = button.dataset.filter !== "all" && item.dataset.category !== button.dataset.filter;
    });
  }));

  const menuToggle = document.getElementById("menuToggle");
  const mainNav = document.getElementById("mainNav");
  menuToggle.addEventListener("click", () => {
    const isOpen = mainNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });
  mainNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
    mainNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));
}

setup();

