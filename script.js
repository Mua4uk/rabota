const KEY = "mom_work_shifts_v2";
const RATE = 174.58;
const DEFAULT_LUNCH = 60;
const WD = new Array("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс");
const MO = new Array("Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь");

let shifts = {};
try {
  shifts = JSON.parse(localStorage.getItem(KEY) || "{}");
} catch {}

let view = "month";
let cur = new Date();
let sel = new Set();
let drag = null;

function $(id) {
  return document.getElementById(id);
}

function startIntro() {
  const overlay = $("introOverlay");
  if (!overlay) return;
  try {
    if (sessionStorage.getItem("marina_intro_seen")) {
      overlay.remove();
      return;
    }
    sessionStorage.setItem("marina_intro_seen", "1");
  } catch {}

  const slides = new Array(
    "Привет Марин 👋",
    "Устала наверное так работать...",
    "Но ничего, ЗП будет огромная 😁"
  );
  let idx = 0;
  let timer = null;

  function finish() {
    clearTimeout(timer);
    overlay.classList.add("hidden");
    setTimeout(function () {
      overlay.remove();
    }, 650);
  }

  function showSlide(i) {
    if (i >= slides.length) {
      finish();
      return;
    }
    idx = i;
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

    timer = setTimeout(function () {
      showSlide(i + 1);
    }, 5000);
  }

  $("skipIntroBtn").addEventListener("click", finish);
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

function wknd(d) {
  return mon(d) >= 5;
}

function fH(h) {
  return Number(h.toFixed(2)).toString().replace(".", ",");
}

function fR(n) {
  return n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
}

function toK(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function fromK(k) {
  const p = k.split("-").map(Number);
  return new Date(p.at(0), p.at(1) - 1, p.at(2));
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function lunchOf(sh) {
  if (!sh || sh.lunch === undefined) return DEFAULT_LUNCH;
  return Math.max(0, Number(sh.lunch) || 0);
}

function hrs(a, b, lunch) {
  const sa = normalizeTime(a);
  const sb = normalizeTime(b);
  if (!sa || !sb) return 0;
  const x = sa.split(":").map(Number);
  const y = sb.split(":").map(Number);
  const l = lunch === undefined ? DEFAULT_LUNCH : Math.max(0, Number(lunch) || 0);
  return Math.max(0, y.at(0) * 60 + y.at(1) - x.at(0) * 60 - x.at(1) - l) / 60;
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(shifts));
  } catch {}
}

function payOf(k, sh) {
  const h = hrs(sh.start, sh.end, lunchOf(sh));
  if (!h) return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };
  if (wknd(fromK(k))) return { h: h, reg: 0, ot: 0, wk: h, pay: h * RATE * 2 };
  const reg = Math.min(h, 8);
  const ot = Math.max(0, h - 8);
  return { h: h, reg: reg, ot: ot, wk: 0, pay: reg * RATE + ot * RATE * 1.5 };
}

function sum(keys, ov) {
  let days = 0, h = 0, reg = 0, ot = 0, wk = 0, pay = 0;
  for (const k of keys) {
    const sh = ov || shifts[k];
    if (!sh) continue;
    const s = payOf(k, sh);
    if (!s.h) continue;
    days += 1;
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
  $("selectionCount").textContent = "Выбрано дней: " + sel.size + (t.h ? " · Записано: " + fH(t.h) + " ч · " + fR(t.pay) : "");
}

function preview() {
  if (!sel.size) return;
  const list = Array.from(sel).sort();
  const head = list.length === 1 ? "День: " + list.at(0) : "Дней: " + list.length + " (" + list.at(0) + " — " + list.at(-1) + ")";
  const start = normalizeTime($("startInput").value);
  const end = normalizeTime($("endInput").value);
  const lunch = Math.max(0, Number($("lunchInput").value) || 0);
  const t = start && end && hrs(start, end, lunch) ? sum(list, { start: start, end: end, lunch: lunch }) : null;
  $("selectedInfo").textContent = t ? head + " · Будет: " + fH(t.h) + " ч · " + fR(t.pay) : head;
}

function cell(d) {
  const k = toK(d);
  const sh = shifts[k];
  const c = el("div", "day" + (wknd(d) ? " weekend" : "") + (sh ? " worked" : "") + (sel.has(k) ? " selected" : ""));
  c.dataset.date = k;
  c.append(el("strong", "", view === "week" ? WD.at(mon(d)) + ", " + d.getDate() : String(d.getDate())));
  const m = el("div", "day-meta");
  m.append(
    el("span", "hours", sh ? sh.start + "–" + sh.end + " (" + fH(hrs(sh.start, sh.end, lunchOf(sh))) + " ч)" : ""),
    el("span", "day-pay", sh ? fR(payOf(k, sh).pay) : "")
  );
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
        try { drag.grid.setPointerCapture(drag.id); } catch {}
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
  $("startInput").value = sh ? sh.start : "08:00";
  $("endInput").value = sh ? sh.end : "19:00";
  $("lunchInput").value = sh ? lunchOf(sh) : DEFAULT_LUNCH;
  preview();
  if (m.showModal) m.showModal();
  else m.setAttribute("open", "");
}

function closeM() {
  const m = $("hoursModal");
  if (m.close) m.close();
  else m.removeAttribute("open");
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
    const wrap = el("div", "year-grid");
    for (let i = 0; i < 12; i += 1) {
      const b = el("div", "mini-month");
      const mini = el("div", "mini-days");
      b.append(el("strong", "", MO.at(i)));
      b.addEventListener("click", function () { cur = new Date(y, i, 1); setView("month"); });
      for (let p = 0; p < mon(new Date(y, i, 1)); p += 1) mini.append(el("div"));
      for (let d = 1; d <= new Date(y, i + 1, 0).getDate(); d += 1) {
        const k = toK(new Date(y, i, d));
        keys.push(k);
        mini.append(el("div", shifts[k] ? "mini-day worked" : "mini-day", String(d)));
      }
      b.append(mini);
      wrap.append(b);
    }
    $("calendar").replaceChildren(wrap);
  }

  const t = sum(keys);
  $("summary").textContent = "Отработано дней: " + t.days + " · Часов: " + fH(t.h) + " · Итого: " + fR(t.pay);
  $("payBreakdown").textContent = "Обычные (1x): " + fH(t.reg) + " ч · Переработка будни (1.5x): " + fH(t.ot) + " ч · Выходные (2x): " + fH(t.wk) + " ч";
  syncSel();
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
$("openModalBtn").addEventListener("click", openM);

["startInput", "endInput"].forEach(function (id) {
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
  sel.forEach(function (k) { shifts[k] = { start: start, end: end, lunch: lunch }; });
  save();
  sel.clear();
  closeM();
  render();
});

window.addEventListener("keydown", function (e) {
  if ($("hoursModal").hasAttribute("open")) return;
  if (e.key === "Enter" && sel.size) openM();
  if (e.key === "Escape" && sel.size) { sel.clear(); syncSel(); }
});

startIntro();
render();
