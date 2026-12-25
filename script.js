const KEY = "mom_work_shifts_v2";
const SETTINGS_KEY = "mom_work_settings_v1";
const WD = new Array("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс");
const MO = new Array("Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь");
const MO_SHORT = new Array("Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек");
const STATUS_LABELS = {
  piece: "💰 Подработка",
  vacation: "🏖️ Отпуск",
  sick: "🤒 Больничный",
  dayoff: "🏠 Отгул"
};
const MOOD_ICONS = {
  easy: "😊",
  norm: "😐",
  hard: "😫"
};
const RU_HOLIDAYS = new Set(new Array(
  "01-01", "01-02", "01-03", "01-04", "01-05", "01-06", "01-07", "01-08",
  "02-23", "03-08", "05-01", "05-09", "06-12", "11-04"
));
const MOM_BIRTHDAY = ""; // Впишите день рождения мамы в формате "ММ-ДД", например "07-24"

let cfg = {
  rate: 174.58,
  lunch: 60,
  net: false,
  dark: false,
  palette: "emerald",
  pin: "",
  vacPay: 0,
  sickPay: 0,
  goalTitle: "На отпуск",
  goalTarget: 80000,
  paid: {}
};

try {
  const savedCfg = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
  if (Number(savedCfg.rate) > 0) cfg.rate = Number(savedCfg.rate);
  if (savedCfg.lunch !== undefined && Number(savedCfg.lunch) >= 0) cfg.lunch = Number(savedCfg.lunch);
  cfg.net = Boolean(savedCfg.net);
  cfg.dark = Boolean(savedCfg.dark);
  if (savedCfg.palette) cfg.palette = String(savedCfg.palette);
  if (savedCfg.pin) cfg.pin = String(savedCfg.pin);
  if (Number(savedCfg.vacPay) >= 0) cfg.vacPay = Number(savedCfg.vacPay);
  if (Number(savedCfg.sickPay) >= 0) cfg.sickPay = Number(savedCfg.sickPay);
  if (savedCfg.goalTitle) cfg.goalTitle = String(savedCfg.goalTitle);
  if (Number(savedCfg.goalTarget) >= 0) cfg.goalTarget = Number(savedCfg.goalTarget);
  if (savedCfg.paid && typeof savedCfg.paid === "object") cfg.paid = savedCfg.paid;
} catch (e) {}

let shifts = {};
try {
  shifts = JSON.parse(localStorage.getItem(KEY) || "{}");
} catch (e) {}

let view = "month";
let cur = new Date();
let sel = new Set();
let drag = null;
let currentStatus = "work";
let currentMood = "";
let hideMoney = false;
let rainTimer = null;
let introTimer = null;

function $(id) {
  return document.getElementById(id);
}

function saveCfg() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg));
  } catch (e) {}
}

function getHolidayInfo() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const mmdd = String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0");

  if (MOM_BIRTHDAY && mmdd === MOM_BIRTHDAY) {
    return {
      key: "bday",
      palette: "peach",
      icons: new Array("🎂", "🎈", "🎉", "💐", "✨"),
      slide1: "С Днём рождения, Марин! 🎂🥳",
      banner: "🎉 С Днём рождения, любимая Марина! Здоровья, счастья, улыбок и исполнения всех желаний! 💖"
    };
  }
  if (m === 3 && d >= 7 && d <= 9) {
    return {
      key: "march8",
      palette: "lavender",
      icons: new Array("🌷", "🌸", "💐", "🌺", "💖"),
      slide1: "С 8 Марта, Марин! 🌷✨",
      banner: "🌷 С прекрасным праздником весны — с 8 Марта! Пусть каждый день дарит тепло и радость! ✨"
    };
  }
  if ((m === 12 && d >= 20) || (m === 1 && d <= 15)) {
    const isMainNy = (m === 12 && d >= 30) || (m === 1 && d <= 3);
    return {
      key: "newyear",
      palette: "sky",
      icons: new Array("❄️", "✨", "🌨️", "🎄", "⭐"),
      slide1: isMainNy ? "С Новым годом, Марин! 🎄🥂" : "С наступающими праздниками, Марин! ❄️",
      banner: "🎄 С Новым годом и Рождеством! Пусть новый год принесёт лёгкие смены и большие зарплаты! 🥂"
    };
  }
  if (mmdd === "05-01") {
    return {
      key: "may1",
      palette: "",
      icons: new Array("🌸", "🌿", "☀️", "🎈"),
      slide1: "С 1 Мая, Марин! 🌸☀️",
      banner: "🌸 С Праздником Весны и Труда! Пусть работа всегда приносит достойную награду!"
    };
  }
  if (mmdd === "05-09") {
    return {
      key: "may9",
      palette: "",
      icons: new Array("⭐", "🌷", "🕊️", "✨"),
      slide1: "С Днём Победы, Марин! ⭐🌷",
      banner: "⭐ С Днём Победы! Мирного неба, добра и благополучия!"
    };
  }
  return null;
}
function applyTheme() {
  const hol = typeof getHolidayInfo === "function" ? getHolidayInfo() : null;
  const activePalette = (hol && hol.palette) ? hol.palette : cfg.palette;

  document.body.classList.toggle("dark", cfg.dark);
  document.body.classList.remove("palette-lavender", "palette-sky", "palette-peach");
  if (activePalette && activePalette !== "emerald") {
    document.body.classList.add("palette-" + activePalette);
  }
  $("themeBtn").textContent = cfg.dark ? "☀️" : "🌙";
  $("privacyBtn").textContent = hideMoney ? "🙈" : "👁️";
  $("netToggle").checked = cfg.net;

  const hBanner = $("holidayBanner");
  if (hBanner) {
    if (hol && hol.banner) {
      hBanner.hidden = false;
      hBanner.textContent = hol.banner;
    } else {
      hBanner.hidden = true;
    }
  }

  const garland = $("nyGarland");
  if (garland) {
    if (hol && hol.key === "newyear") {
      garland.hidden = false;
      if (!garland.children.length) {
        const count = Math.max(14, Math.floor(window.innerWidth / 28));
        for (let i = 0; i < count; i += 1) {
          garland.appendChild(el("span", "ny-bulb"));
        }
      }
    } else {
      garland.hidden = true;
    }
  }
}


function checkPin() {
  const overlay = $("pinOverlay");
  if (!overlay) return;
  if (!cfg.pin) {
    overlay.hidden = true;
    playIntro();
    return;
  }
  try {
    if (sessionStorage.getItem("marina_pin_ok") === cfg.pin) {
      overlay.hidden = true;
      playIntro();
      return;
    }
  } catch (e) {}

  overlay.hidden = false;
  $("pinEntryInput").value = "";
  $("pinEntryInput").focus();

  function tryUnlock() {
    if ($("pinEntryInput").value === cfg.pin) {
      try {
        sessionStorage.setItem("marina_pin_ok", cfg.pin);
      } catch (e) {}
      overlay.hidden = true;
      playIntro();
    } else {
      $("pinHint").textContent = "❌ Неверный код, попробуйте ещё раз";
      $("pinEntryInput").value = "";
    }
  }

  $("pinUnlockBtn").onclick = tryUnlock;
  $("pinEntryInput").onkeydown = function (e) {
    if (e.key === "Enter") tryUnlock();
  };
}

function spawnMoney() {
  const box = $("moneyRain");
  if (!box) return;
  const hol = getHolidayInfo();
  const icons = (hol && hol.icons) ? hol.icons : new Array("💵", "💸", "💰", "🤑", "🪙");
  const item = document.createElement("span");
  item.className = "money-item";
  item.textContent = icons.at(Math.floor(Math.random() * icons.length));
  item.style.left = Math.random() * 94 + "%";
  item.style.fontSize = (22 + Math.random() * 20) + "px";
  const dur = 2.4 + Math.random() * 1.8;
  item.style.animationDuration = dur + "s";
  box.appendChild(item);
  setTimeout(function () {
    item.remove();
  }, dur * 1000 + 200);
}

function buildSlides() {
  const hol = getHolidayInfo();
  const h = new Date().getHours();
  let first = "Привет Марин 👋";
  if (hol && hol.slide1) first = hol.slide1;
  else if (h >= 5 && h < 12) first = "Доброе утро, Марин! ☀️";
  else if (h >= 12 && h < 18) first = "Добрый день, Марин! 👋";
  else first = "Добрый вечер, Марин! 🌙";

  return new Array(
    first,
    "Устала наверное так работать...",
    "Но ничего, ЗП будет огромная 😁"
  );
}

function playIntro() {
  const overlay = $("introOverlay");
  if (!overlay) return;

  clearTimeout(introTimer);
  clearInterval(rainTimer);
  overlay.classList.remove("hidden");
  overlay.style.display = "flex";

  for (let b = 0; b < 3; b += 1) {
    const bar = $("bar" + b);
    if (bar) {
      bar.style.transition = "none";
      bar.style.width = "0%";
    }
  }

  const slides = buildSlides();
  const hol = getHolidayInfo();

  function finish() {
    clearTimeout(introTimer);
    clearInterval(rainTimer);
    overlay.classList.add("hidden");
    setTimeout(function () {
      if (overlay.classList.contains("hidden")) overlay.style.display = "none";
    }, 650);
  }

  function startParticles() {
    clearInterval(rainTimer);
    for (let k = 0; k < 10; k += 1) {
      setTimeout(spawnMoney, k * 120);
    }
    rainTimer = setInterval(spawnMoney, 220);
  }

  if (hol) startParticles();
  function showSlide(i) {
    if (i >= slides.length) {
      finish();
      return;
    }
    const textEl = $("introText");
    textEl.style.animation = "none";
    void textEl.offsetWidth;
    textEl.style.animation = "";
    textEl.textContent = slides.at(i);

    const bar = $("bar" + i);
    if (bar) {
      bar.style.transition = "none";
      bar.style.width = "0%";
      void bar.offsetWidth;
      bar.style.transition = "width 5s linear";
      bar.style.width = "100%";
    }

    if (i === 2 && !hol) {
      startParticles();
    }

    introTimer = setTimeout(function () {
      showSlide(i + 1);
    }, 5000);
  }

  $("skipIntroBtn").onclick = finish;
  showSlide(0);
}

function maskTimeInput(inp) {
  const digits = inp.value.replace(/\D/g, "").slice(0, 4);
  if (digits.length > 2) inp.value = digits.slice(0, 2) + ":" + digits.slice(2);
  else inp.value = digits;
}

function normalizeTime(raw) {
  const s = String(raw || "").trim();
  let h = NaN;
  let m = NaN;
  if (s.includes(":")) {
    const p = s.split(":");
    if (p.length !== 2 || !/^\d{1,2}$/.test(p.at(0)) || !/^\d{1,2}$/.test(p.at(1))) return "";
    h = Number(p.at(0));
    m = Number(p.at(1));
  } else {
    const d = s.replace(/\D/g, "");
    if (d.length === 1 || d.length === 2) {
      h = Number(d);
      m = 0;
    } else if (d.length === 3) {
      h = Number(d.slice(0, 1));
      m = Number(d.slice(1));
    } else if (d.length === 4) {
      h = Number(d.slice(0, 2));
      m = Number(d.slice(2));
    } else {
      return "";
    }
  }
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) return "";
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}

function mon(d) {
  return (d.getDay() + 6) % 7;
}

function isRedDay(d) {
  const mmdd = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return mon(d) >= 5 || RU_HOLIDAYS.has(mmdd);
}

function fH(h) {
  return Number(h.toFixed(2)).toString().replace(".", ",");
}

function fDuration(mins) {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return h + " ч " + String(rem).padStart(2, "0") + " мин";
}

function applyTax(n) {
  return cfg.net ? n * 0.87 : n;
}

function fR(n) {
  if (hideMoney) return "•••• ₽";
  return applyTax(n).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
}

function fRawR(n) {
  if (hideMoney) return "•••• ₽";
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
}

function toK(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function fromK(k) {
  const p = k.split("-").map(Number);
  return new Date(p.at(0), p.at(1) - 1, p.at(2));
}

function monthKey(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function lunchOf(sh) {
  if (!sh || sh.lunch === undefined) return cfg.lunch;
  return Math.max(0, Number(sh.lunch) || 0);
}

function statusOf(sh) {
  return sh && sh.status ? sh.status : "work";
}
function spanMins(a, b) {
  const sa = normalizeTime(a);
  const sb = normalizeTime(b);
  if (!sa || !sb) return 0;
  const x = sa.split(":").map(Number);
  const y = sb.split(":").map(Number);
  let diff = (y.at(0) * 60 + y.at(1)) - (x.at(0) * 60 + x.at(1));
  if (diff < 0) diff += 1440;
  return diff;
}

function hrs(a, b, lunch) {
  const diff = spanMins(a, b);
  if (!diff) return 0;
  const l = lunch === undefined ? cfg.lunch : Math.max(0, Number(lunch) || 0);
  return Math.max(0, diff - l) / 60;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(shifts));
  } catch (e) {}
}

function payOf(k, sh) {
  if (!sh) return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };
  const st = statusOf(sh);
  if (st === "piece") return { h: 0, reg: 0, ot: 0, wk: 0, pay: Math.max(0, Number(sh.piecePay) || 0) };
  if (st === "vacation") return { h: 0, reg: 0, ot: 0, wk: 0, pay: cfg.vacPay };
  if (st === "sick") return { h: 0, reg: 0, ot: 0, wk: 0, pay: cfg.sickPay };
  if (st !== "work") return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };

  const h = hrs(sh.start, sh.end, lunchOf(sh));
  if (!h) return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };
  if (isRedDay(fromK(k))) return { h: h, reg: 0, ot: 0, wk: h, pay: h * cfg.rate * 2 };
  const reg = Math.min(h, 8);
  const ot = Math.max(0, h - 8);
  return { h: h, reg: reg, ot: ot, wk: 0, pay: reg * cfg.rate + ot * cfg.rate * 1.5 };
}

function sum(keys, ov) {
  let days = 0, h = 0, reg = 0, ot = 0, wk = 0, pay = 0;
  for (const k of keys) {
    const sh = ov || shifts[k];
    if (!sh) continue;
    const s = payOf(k, sh);
    if (s.h > 0 || statusOf(sh) === "piece") days += 1;
    h += s.h;
    reg += s.reg;
    ot += s.ot;
    wk += s.wk;
    pay += s.pay;
  }
  return { days: days, h: h, reg: reg, ot: ot, wk: wk, pay: pay };
}

function syncSel() {
  $("calendar").querySelectorAll("[data-date]").forEach(function (c) {
    c.classList.toggle("selected", sel.has(c.dataset.date));
  });
  $("selectionBar").hidden = !sel.size || view === "year";
  if ($("selectionBar").hidden) return;
  const t = sum(sel);
  $("selectionCount").textContent = "Выбрано дней: " + sel.size + (t.pay ? " · " + fH(t.h) + " ч · " + fR(t.pay) : "");
}

function setModalStatus(st) {
  currentStatus = st;
  document.querySelectorAll(".status-btn").forEach(function (b) {
    b.classList.toggle("active", b.dataset.status === st);
  });
  $("workFields").hidden = st !== "work";
  $("pieceFields").hidden = st !== "piece";
  preview();
}

function setModalMood(md) {
  currentMood = md || "";
  document.querySelectorAll(".mood-btn").forEach(function (b) {
    b.classList.toggle("active", b.dataset.mood === currentMood);
  });
}

function preview() {
  if (!sel.size) return;
  const list = Array.from(sel).sort();
  const head = list.length === 1 ? "День: " + list.at(0) : "Дней: " + list.length + " (" + list.at(0) + " — " + list.at(-1) + ")";
  if (currentStatus === "piece") {
    const pVal = Math.max(0, Number($("piecePayInput").value) || 0);
    $("selectedInfo").textContent = head + " · Подработка: " + fR(pVal * list.length);
    return;
  }
  if (currentStatus !== "work") {
    const extra = currentStatus === "vacation" && cfg.vacPay ? " · " + fR(cfg.vacPay) + "/день"
      : currentStatus === "sick" && cfg.sickPay ? " · " + fR(cfg.sickPay) + "/день" : "";
    $("selectedInfo").textContent = head + " · " + STATUS_LABELS[currentStatus] + extra;
    return;
  }
  const start = normalizeTime($("startInput").value);
  const end = normalizeTime($("endInput").value);
  const lunch = Math.max(0, Number($("lunchInput").value) || 0);
  const t = start && end && hrs(start, end, lunch) ? sum(list, { status: "work", start: start, end: end, lunch: lunch }) : null;
  $("selectedInfo").textContent = t ? head + " · Будет: " + fH(t.h) + " ч · " + fR(t.pay) : head;
}

function cell(d) {
  const k = toK(d);
  const sh = shifts[k];
  const st = statusOf(sh);
  let cls = "day";
  if (k === toK(new Date())) cls += " today";
  if (isRedDay(d)) cls += " weekend";
  if (sh) cls += st === "work" ? " worked" : " status-" + st;
  if (sel.has(k)) cls += " selected";

  const c = el("div", cls);
  c.dataset.date = k;

  const dh = el("div", "day-head");
  dh.append(el("strong", "", view === "week" ? WD.at(mon(d)) + ", " + d.getDate() : String(d.getDate())));
  if (sh && sh.mood && MOOD_ICONS[sh.mood]) {
    dh.append(el("span", "day-mood", MOOD_ICONS[sh.mood]));
  }
  c.append(dh);

  const m = el("div", "day-meta");
  if (sh && st === "work") {
    m.append(
      el("span", "hours", sh.start + "–" + sh.end + " (" + fH(hrs(sh.start, sh.end, lunchOf(sh))) + " ч)"),
      el("span", "day-pay", fR(payOf(k, sh).pay))
    );
  } else if (sh) {
    const p = payOf(k, sh).pay;
    m.append(el("span", "status-badge", STATUS_LABELS[st] + (p > 0 ? " · " + fR(p) : "")));
  }
  if (sh && sh.note) {
    m.append(el("span", "day-note", sh.note));
  }
  c.append(m);
  return c;
}

function box(x, y) {
  const l = Math.min(drag.x, x);
  const t = Math.min(drag.y, y);
  const r = Math.max(drag.x, x);
  const b = Math.max(drag.y, y);
  const mq = $("marquee");
  mq.hidden = false;
  mq.style.left = l + "px";
  mq.style.top = t + "px";
  mq.style.width = r - l + "px";
  mq.style.height = b - t + "px";
  const next = drag.tog ? new Set(drag.base) : new Set();
  drag.grid.querySelectorAll("[data-date]").forEach(function (c) {
    const q = c.getBoundingClientRect();
    if (!(l < q.right && r > q.left && t < q.bottom && b > q.top)) return;
    if (drag.tog && drag.base.has(c.dataset.date)) next.delete(c.dataset.date);
    else next.add(c.dataset.date);
  });
  sel = next;
  syncSel();
}

function stop() {
  if (!drag) return;
  clearTimeout(drag.tm);
  drag.grid.classList.remove("dragging");
  drag = null;
  $("marquee").hidden = true;
}

function bind(grid) {
  grid.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const touch = e.pointerType !== "mouse";
    drag = {
      grid: grid,
      id: e.pointerId,
      on: !touch,
      x: e.clientX,
      y: e.clientY,
      mv: false,
      sc: false,
      tog: touch || e.ctrlKey || e.metaKey || e.shiftKey,
      base: new Set(sel),
      cell: e.target.closest("[data-date]"),
      tm: null
    };
    if (touch) {
      drag.tm = setTimeout(function () {
        if (!drag || drag.sc) return;
        drag.on = drag.mv = true;
        drag.grid.classList.add("dragging");
        try { drag.grid.setPointerCapture(drag.id); } catch (err) {}
        box(drag.x, drag.y);
      }, 300);
    }
  });
}

window.addEventListener("pointermove", function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
  if (!drag.on) {
    if (d > 8) {
      drag.sc = true;
      clearTimeout(drag.tm);
    }
    return;
  }
  if (!drag.mv && d < 6) return;
  drag.mv = true;
  drag.grid.classList.add("dragging");
  box(e.clientX, e.clientY);
});

window.addEventListener("pointerup", function (e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  stop();
  if (d.mv || d.sc) return;
  const k = d.cell && d.cell.dataset ? d.cell.dataset.date : "";
  if (!k) sel.clear();
  else if (sel.has(k)) sel.delete(k);
  else sel.add(k);
  syncSel();
});

window.addEventListener("pointercancel", stop);

function openM() {
  if (!sel.size) return;
  const first = Array.from(sel).sort().at(0);
  const m = $("hoursModal");
  const sh = shifts[first];
  $("startInput").value = sh && sh.start ? sh.start : "08:00";
  $("endInput").value = sh && sh.end ? sh.end : "19:00";
  $("lunchInput").value = sh ? lunchOf(sh) : cfg.lunch;
  $("piecePayInput").value = sh && sh.piecePay ? sh.piecePay : "";
  $("noteInput").value = sh && sh.note ? sh.note : "";
  setModalMood(sh && sh.mood ? sh.mood : "");
  setModalStatus(statusOf(sh));
  if (m.showModal) m.showModal();
  else m.setAttribute("open", "");
}

function closeM() {
  const m = $("hoursModal");
  if (m.close) m.close();
  else m.removeAttribute("open");
}

function openSettings() {
  $("rateInput").value = String(cfg.rate);
  $("defaultLunchInput").value = String(cfg.lunch);
  $("vacationPayInput").value = String(cfg.vacPay);
  $("sickPayInput").value = String(cfg.sickPay);
  $("paletteSelect").value = cfg.palette || "emerald";
  $("pinSetInput").value = cfg.pin || "";
  $("settingsNetInput").checked = cfg.net;
  const m = $("settingsModal");
  if (m.showModal) m.showModal();
  else m.setAttribute("open", "");
}

function closeSettings() {
  const m = $("settingsModal");
  if (m.close) m.close();
  else m.removeAttribute("open");
}
function findActiveShift(now) {
  const todayKey = toK(now);
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const yKey = toK(yesterday);
  const candidates = new Array(yKey, todayKey);

  for (const k of candidates) {
    const sh = shifts[k];
    if (!sh || statusOf(sh) !== "work") continue;
    const sa = normalizeTime(sh.start);
    const sb = normalizeTime(sh.end);
    if (!sa || !sb) continue;
    const baseDate = fromK(k);
    const a = sa.split(":").map(Number);
    const b = sb.split(":").map(Number);
    const startDt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), a.at(0), a.at(1), 0);
    const endDt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), b.at(0), b.at(1), 0);
    if (endDt <= startDt) endDt.setDate(endDt.getDate() + 1);
    if (now >= startDt && now < endDt) {
      return { key: k, shift: sh, startDt: startDt, endDt: endDt };
    }
  }
  return null;
}

function updateLiveShift() {
  const card = $("liveShiftCard");
  if (!card) return;
  const now = new Date();
  const active = findActiveShift(now);
  if (!active) {
    card.hidden = true;
    return;
  }

  const totalSpanMins = (active.endDt - active.startDt) / 60000;
  const passedSpanMins = (now - active.startDt) / 60000;
  const leftSpanMins = Math.max(0, totalSpanMins - passedSpanMins);
  const ratio = Math.min(1, Math.max(0, passedSpanMins / totalSpanMins));

  const lunch = lunchOf(active.shift);
  const netWorkMins = Math.max(0, totalSpanMins - lunch);
  const passedWorkMins = netWorkMins * ratio;
  const totalPay = payOf(active.key, active.shift).pay;
  const earnedNow = totalPay * ratio;

  card.hidden = false;
  $("liveFill").style.width = (ratio * 100).toFixed(2) + "%";
  $("liveEarned").textContent = "+" + fR(earnedNow) + " из " + fR(totalPay);
  $("livePassed").textContent = "Отработано: " + fDuration(passedWorkMins);
  $("liveLeft").textContent = "До конца: " + fDuration(leftSpanMins);

  const tips = new Array(
    "💧 Не забудь попить воды и размять плечи",
    "🌿 Сделай глубокий вдох — ты отлично справляешься",
    "☕ Нашёл минутку на чай? Обязательно передохни"
  );
  const tipIdx = Math.floor(passedSpanMins / 120) % tips.length;
  $("liveCareTip").textContent = tips.at(tipIdx);
}

function updatePaydayBadge() {
  const badge = $("paydayBadge");
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d = today.getDate();

  let target;
  let label;
  if (d === 10) {
    badge.textContent = "🎉 Сегодня день зарплаты!";
    return;
  }
  if (d === 25) {
    badge.textContent = "🎉 Сегодня день аванса!";
    return;
  }
  if (d < 10) {
    target = new Date(today.getFullYear(), today.getMonth(), 10);
    label = "зарплаты";
  } else if (d < 25) {
    target = new Date(today.getFullYear(), today.getMonth(), 25);
    label = "аванса";
  } else {
    target = new Date(today.getFullYear(), today.getMonth() + 1, 10);
    label = "зарплаты";
  }

  const diff = Math.round((target - today) / 86400000);
  badge.textContent = "До " + label + " осталось " + diff + " дн.";
}

function updateGoal(earnedGross) {
  $("goalTitleInput").value = cfg.goalTitle;
  $("goalTargetInput").value = cfg.goalTarget || "";
  const target = Number(cfg.goalTarget) || 0;
  const currentNet = applyTax(earnedGross);
  if (target <= 0) {
    $("goalFill").style.width = "0%";
    $("goalText").textContent = "Укажите сумму цели, чтобы отслеживать прогресс копилки";
    return;
  }
  const pct = Math.min(100, Math.max(0, Math.round((currentNet / target) * 100)));
  $("goalFill").style.width = pct + "%";
  $("goalText").textContent =
    "Накоплено " + fR(earnedGross) + " из " + fRawR(target) + " (" + pct + "%)";
}

function updateFatigue(keys) {
  const banner = $("fatigueBanner");
  if (view === "year") {
    banner.hidden = true;
    return;
  }
  let streak = 0;
  let maxStreak = 0;
  let hardCount = 0;
  for (const k of keys) {
    const sh = shifts[k];
    if (sh && (statusOf(sh) === "work" || statusOf(sh) === "piece")) {
      streak += 1;
      if (streak > maxStreak) maxStreak = streak;
      if (sh.mood === "hard") hardCount += 1;
    } else {
      streak = 0;
    }
  }
  const t = sum(keys);
  if (maxStreak >= 6) {
    banner.hidden = false;
    banner.textContent = "💛 Марин, в этом периоде " + maxStreak + " смен подряд без выходных! Обязательно выспись и отдохни.";
  } else if (t.ot >= 30 || hardCount >= 4) {
    banner.hidden = false;
    banner.textContent = "💛 Накопилось много переработок и тяжёлых смен — не забывай беречь себя и отдыхать!";
  } else {
    banner.hidden = true;
  }
}
function updateRecordsAndVacation(keys) {
  const recCard = $("recordsCard");
  const vacCard = $("vacationCalcCard");
  if (view === "year") {
    recCard.hidden = true;
    vacCard.hidden = true;
    return;
  }
  let bestKey = "";
  let bestPay = 0;
  let streak = 0;
  let maxStreak = 0;
  let moods = { easy: 0, norm: 0, hard: 0 };

  for (const k of keys) {
    const sh = shifts[k];
    if (sh && (statusOf(sh) === "work" || statusOf(sh) === "piece")) {
      const p = payOf(k, sh).pay;
      if (p > bestPay) {
        bestPay = p;
        bestKey = k;
      }
      streak += 1;
      if (streak > maxStreak) maxStreak = streak;
      if (sh.mood && moods[sh.mood] !== undefined) moods[sh.mood] += 1;
    } else {
      streak = 0;
    }
  }

  const t = sum(keys);
  if (!t.days) {
    recCard.hidden = true;
    vacCard.hidden = true;
    return;
  }

  recCard.hidden = false;
  const avg = t.pay / t.days;
  recCard.innerHTML = "";
  recCard.append(
    el("span", "", "🏆 Лучший день: " + bestKey.split("-").reverse().join(".") + " (" + fR(bestPay) + ")"),
    el("span", "", "🔥 Серия подряд: " + maxStreak + " дн."),
    el("span", "", "📈 В среднем за день: " + fR(avg))
  );
  if (moods.easy || moods.norm || moods.hard) {
    recCard.append(el("span", "", "Настроение: 😊 " + moods.easy + " · 😐 " + moods.norm + " · 😫 " + moods.hard));
  }

  const vac14 = avg * 14;
  vacCard.hidden = false;
  vacCard.textContent = "🏖️ Калькулятор отпускных: при среднем доходе " + fR(avg) + "/день за 14 дней отпуска выйдет примерно " + fR(vac14);
}

function render() {
  const y = cur.getFullYear();
  const m = cur.getMonth();
  const keys = new Array();

  if (view === "month") {
    $("title").textContent = MO.at(m) + " " + y;
    const head = el("div", "weekdays");
    const grid = el("div", "days-grid");
    WD.forEach(function (w) { head.append(el("div", "", w)); });
    for (let i = 0; i < mon(new Date(y, m, 1)); i += 1) grid.append(el("div", "day empty"));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d += 1) {
      const dt = new Date(y, m, d);
      keys.push(toK(dt));
      grid.append(cell(dt));
    }
    bind(grid);
    $("calendar").replaceChildren(head, grid);
  } else if (view === "week") {
    const s = new Date(cur);
    const grid = el("div", "days-grid");
    s.setDate(cur.getDate() - mon(cur));
    for (let i = 0; i < 7; i += 1) {
      const dt = new Date(s);
      dt.setDate(s.getDate() + i);
      keys.push(toK(dt));
      grid.append(cell(dt));
    }
    $("title").textContent = keys.at(0) + " — " + keys.at(-1);
    bind(grid);
    $("calendar").replaceChildren(grid);
  } else {
    $("title").textContent = y + " год";
    const monthTotals = new Array();
    const wrap = el("div", "year-grid");

    for (let i = 0; i < 12; i += 1) {
      const mKeys = new Array();
      const b = el("div", "mini-month");
      const mini = el("div", "mini-days");
      b.append(el("strong", "", MO.at(i)));
      b.addEventListener("click", function () { cur = new Date(y, i, 1); setView("month"); });
      for (let p = 0; p < mon(new Date(y, i, 1)); p += 1) mini.append(el("div"));
      for (let d = 1; d <= new Date(y, i + 1, 0).getDate(); d += 1) {
        const k = toK(new Date(y, i, d));
        keys.push(k);
        mKeys.push(k);
        const sh = shifts[k];
        const st = statusOf(sh);
        const cls = sh ? (st === "work" ? "mini-day worked" : "mini-day status-" + st) : "mini-day";
        mini.append(el("div", cls, String(d)));
      }
      monthTotals.push(sum(mKeys).pay);
      b.append(mini);
      wrap.append(b);
    }

    const chartBox = el("div", "year-chart");
    chartBox.append(el("p", "year-chart-title", "📊 Доход по месяцам за " + y + " год"));
    const barsWrap = el("div", "chart-bars");
    const maxVal = Math.max.apply(null, monthTotals.concat(new Array(1)));
    monthTotals.forEach(function (val, idx) {
      const col = el("div", "chart-col");
      col.title = MO.at(idx) + ": " + fR(val);
      col.addEventListener("click", function () { cur = new Date(y, idx, 1); setView("month"); });
      const bar = el("div", "chart-bar");
      bar.style.height = Math.max(4, Math.round((val / maxVal) * 95)) + "px";
      col.append(bar, el("span", "chart-lbl", MO_SHORT.at(idx)));
      barsWrap.append(col);
    });
    chartBox.append(barsWrap);
    $("calendar").replaceChildren(chartBox, wrap);
  }
  const t = sum(keys);
  $("summary").textContent = "Дней: " + t.days + " · Часов: " + fH(t.h) + " · Итого: " + fR(t.pay);
  $("payBreakdown").textContent =
    "Ставка: " + String(cfg.rate).replace(".", ",") + " ₽/ч · " +
    "Обычные (1x): " + fH(t.reg) + " ч · Будни >8 ч (1.5x): " + fH(t.ot) + " ч · Праздн./Вых. (2x): " + fH(t.wk) + " ч";

  const advRow = $("advanceRow");
  if (view === "month") {
    const mk = monthKey(cur);
    const paidObj = cfg.paid[mk] || {};
    $("advPaidCheck").checked = Boolean(paidObj.adv);
    $("salPaidCheck").checked = Boolean(paidObj.sal);

    const firstHalf = keys.slice(0, 15);
    const secondHalf = keys.slice(15);
    advRow.hidden = false;
    $("advanceBreakdown").textContent =
      "Аванс (1–15): " + fR(sum(firstHalf).pay) + " · Остаток (16–конец): " + fR(sum(secondHalf).pay);
  } else {
    advRow.hidden = true;
  }

  updatePaydayBadge();
  updateGoal(t.pay);
  updateFatigue(keys);
  updateRecordsAndVacation(keys);
  updateLiveShift();
  syncSel();
}

function buildTextReport() {
  const y = cur.getFullYear();
  const m = cur.getMonth();
  const keys = new Array();
  if (view === "month") {
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d += 1) keys.push(toK(new Date(y, m, d)));
  } else if (view === "week") {
    const s = new Date(cur);
    s.setDate(cur.getDate() - mon(cur));
    for (let i = 0; i < 7; i += 1) {
      const dt = new Date(s);
      dt.setDate(s.getDate() + i);
      keys.push(toK(dt));
    }
  } else {
    for (let i = 0; i < 12; i += 1) {
      for (let d = 1; d <= new Date(y, i + 1, 0).getDate(); d += 1) keys.push(toK(new Date(y, i, d)));
    }
  }

  const t = sum(keys);
  const lines = new Array(
    "📅 Отчёт: " + $("title").textContent,
    "Отработано смен: " + t.days,
    "Всего часов: " + fH(t.h) + " ч",
    "• Обычные (1x): " + fH(t.reg) + " ч",
    "• Переработка будни (1.5x): " + fH(t.ot) + " ч",
    "• Выходные и праздники (2x): " + fH(t.wk) + " ч",
    "💰 Итого" + (cfg.net ? " (на руки)" : "") + ": " + fR(t.pay)
  );
  return lines.join("\n");
}

function downloadCsv() {
  const rows = new Array(
    new Array("Дата", "Тип", "Начало", "Конец", "Обед (мин)", "Часы", "Начислено (₽)", "Заметка").join(";")
  );
  Object.keys(shifts).sort().forEach(function (k) {
    const sh = shifts[k];
    const st = statusOf(sh);
    const p = payOf(k, sh);
    const typeName = st === "work" ? "Смена" : (STATUS_LABELS[st] || st);
    const noteRaw = String(sh.note || "").split('"').join('""');
    const safeNote = '"' + noteRaw + '"';
    rows.push(new Array(
      k,
      typeName,
      sh.start || "",
      sh.end || "",
      st === "work" ? lunchOf(sh) : "",
      p.h ? fH(p.h) : "0",
      applyTax(p.pay).toFixed(2).replace(".", ","),
      safeNote
    ).join(";"));
  });
  const blob = new Blob(new Array("\uFEFF" + rows.join("\n")), { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grafik-marina-" + toK(new Date()) + ".csv";
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function setView(v) {
  view = v;
  document.querySelectorAll("[data-view]").forEach(function (b) {
    b.classList.toggle("active", b.dataset.view === view);
  });
  render();
}

function step(n) {
  if (view === "month") cur.setMonth(cur.getMonth() + n);
  else if (view === "week") cur.setDate(cur.getDate() + 7 * n);
  else cur.setFullYear(cur.getFullYear() + n);
  render();
}

document.querySelectorAll("[data-view]").forEach(function (b) {
  b.addEventListener("click", function () { setView(b.dataset.view); });
});
$("prevBtn").addEventListener("click", function () { step(-1); });
$("nextBtn").addEventListener("click", function () { step(1); });
$("todayBtn").addEventListener("click", function () { cur = new Date(); render(); });
$("openModalBtn").addEventListener("click", openM);
$("settingsBtn").addEventListener("click", openSettings);
$("closeSettingsBtn").addEventListener("click", closeSettings);
$("replayIntroBtn").addEventListener("click", function () { playIntro(); });

$("privacyBtn").addEventListener("click", function () {
  hideMoney = !hideMoney;
  applyTheme();
  render();
});

$("themeBtn").addEventListener("click", function () {
  cfg.dark = !cfg.dark;
  saveCfg();
  applyTheme();
});

$("netToggle").addEventListener("change", function () {
  cfg.net = $("netToggle").checked;
  saveCfg();
  render();
});

$("advPaidCheck").addEventListener("change", function () {
  const mk = monthKey(cur);
  cfg.paid[mk] = Object.assign({}, cfg.paid[mk], { adv: $("advPaidCheck").checked });
  saveCfg();
});

$("salPaidCheck").addEventListener("change", function () {
  const mk = monthKey(cur);
  cfg.paid[mk] = Object.assign({}, cfg.paid[mk], { sal: $("salPaidCheck").checked });
  saveCfg();
});

$("goalTitleInput").addEventListener("input", function () {
  cfg.goalTitle = $("goalTitleInput").value;
  saveCfg();
});

$("goalTargetInput").addEventListener("input", function () {
  cfg.goalTarget = Math.max(0, Number($("goalTargetInput").value) || 0);
  saveCfg();
  render();
});

document.querySelectorAll(".status-btn").forEach(function (b) {
  b.addEventListener("click", function () {
    setModalStatus(b.dataset.status);
  });
});

document.querySelectorAll(".mood-btn").forEach(function (b) {
  b.addEventListener("click", function () {
    setModalMood(b.dataset.mood);
  });
});

document.querySelectorAll(".preset-btn").forEach(function (b) {
  b.addEventListener("click", function () {
    $("startInput").value = b.dataset.start;
    $("endInput").value = b.dataset.end;
    preview();
  });
});

new Array("startInput", "endInput").forEach(function (id) {
  $(id).addEventListener("input", function () {
    maskTimeInput($(id));
    preview();
  });
  $(id).addEventListener("blur", function () {
    const fixed = normalizeTime($(id).value);
    if (fixed) $(id).value = fixed;
    preview();
  });
});

$("lunchInput").addEventListener("input", preview);
$("piecePayInput").addEventListener("input", preview);
$("unselectBtn").addEventListener("click", function () { sel.clear(); syncSel(); });
$("cancelBtn").addEventListener("click", closeM);

$("clearBtn").addEventListener("click", function () {
  sel.forEach(function (k) { delete shifts[k]; });
  save();
  sel.clear();
  closeM();
  render();
});

$("hoursForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const note = $("noteInput").value.trim();

  if (currentStatus === "piece") {
    const pPay = Math.max(0, Number($("piecePayInput").value) || 0);
    if (!(pPay > 0)) {
      alert("Укажите сумму за подработку больше 0.");
      return;
    }
    sel.forEach(function (k) {
      shifts[k] = { status: "piece", piecePay: pPay, note: note };
    });
    save();
    sel.clear();
    closeM();
    render();
    return;
  }

  if (currentStatus !== "work") {
    sel.forEach(function (k) {
      shifts[k] = { status: currentStatus, note: note };
    });
    save();
    sel.clear();
    closeM();
    render();
    return;
  }

  const start = normalizeTime($("startInput").value);
  const end = normalizeTime($("endInput").value);
  const lunch = Math.max(0, Number($("lunchInput").value) || 0);
  if (!start || !end) {
    alert("Введите время в формате ЧЧ:ММ, например 08:00 и 19:00.");
    return;
  }
  if (!hrs(start, end, lunch)) {
    alert("После вычета обеда должно остаться больше 0 часов.");
    return;
  }
  $("startInput").value = start;
  $("endInput").value = end;
  sel.forEach(function (k) {
    shifts[k] = { status: "work", start: start, end: end, lunch: lunch, mood: currentMood, note: note };
  });
  save();
  sel.clear();
  closeM();
  render();
});

$("settingsForm").addEventListener("submit", function (e) {
  e.preventDefault();
  const rawRate = Number(String($("rateInput").value).replace(",", "."));
  const rawLunch = Math.max(0, Number($("defaultLunchInput").value) || 0);
  const rawVac = Math.max(0, Number($("vacationPayInput").value) || 0);
  const rawSick = Math.max(0, Number($("sickPayInput").value) || 0);
  const rawPin = $("pinSetInput").value.replace(/\D/g, "").slice(0, 4);

  if (!(rawRate > 0)) {
    alert("Укажите корректную ставку больше 0.");
    return;
  }
  if (rawPin && rawPin.length < 4) {
    alert("PIN-код должен состоять ровно из 4 цифр (или оставьте поле пустым).");
    return;
  }

  cfg.rate = rawRate;
  cfg.lunch = rawLunch;
  cfg.vacPay = rawVac;
  cfg.sickPay = rawSick;
  cfg.palette = $("paletteSelect").value;
  cfg.pin = rawPin;
  cfg.net = $("settingsNetInput").checked;
  saveCfg();
  applyTheme();
  closeSettings();
  render();
});

$("shareSummaryBtn").addEventListener("click", function () {
  $("summaryTextarea").value = buildTextReport();
  const m = $("summaryModal");
  if (m.showModal) m.showModal();
  else m.setAttribute("open", "");
});

$("copySummaryBtn").addEventListener("click", function () {
  const txt = $("summaryTextarea").value;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function () {
      alert("Сводка скопирована! Вставьте её в WhatsApp или Telegram.");
    });
  } else {
    $("summaryTextarea").select();
    document.execCommand("copy");
    alert("Сводка скопирована!");
  }
});

$("closeSummaryBtn").addEventListener("click", function () {
  const m = $("summaryModal");
  if (m.close) m.close();
  else m.removeAttribute("open");
});

$("exportCsvBtn").addEventListener("click", downloadCsv);

$("exportBtn").addEventListener("click", function () {
  const payload = JSON.stringify({ shifts: shifts, settings: cfg }, null, 2);
  const blob = new Blob(new Array(payload), { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "grafik-marina-" + toK(new Date()) + ".json";
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
});

$("importBtn").addEventListener("click", function () {
  $("importFile").click();
});

$("importFile").addEventListener("change", function (e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const data = JSON.parse(String(reader.result || "{}"));
      const nextShifts = data.shifts || data;
      if (!nextShifts || typeof nextShifts !== "object") throw new Error("bad");
      shifts = nextShifts;
      save();
      if (data.settings && typeof data.settings === "object") {
        Object.assign(cfg, data.settings);
        saveCfg();
        applyTheme();
      }
      render();
      alert("Резервная копия успешно загружена.");
    } catch (err) {
      alert("Не удалось прочитать файл копии.");
    }
    $("importFile").value = "";
  };
  reader.readAsText(file);
});

window.addEventListener("keydown", function (e) {
  const anyOpen = new Array("hoursModal", "settingsModal", "summaryModal").some(function (id) {
    return $(id).hasAttribute("open");
  });
  if (anyOpen) return;
  if (e.key === "Enter" && sel.size) openM();
  if (e.key === "Escape" && sel.size) {
    sel.clear();
    syncSel();
  }
});

applyTheme();
checkPin();
render();
setInterval(updateLiveShift, 1000);
