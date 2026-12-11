const KEY = "mom_work_shifts_v2", RATE = 174.58, DEFAULT_LUNCH = 60, WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MO = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
let shifts = {}; try { shifts = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
let view = "month", cur = new Date(), sel = new Set(), drag = null;
const $ = (id) => document.getElementById(id), mon = (d) => (d.getDay() + 6) % 7, wknd = (d) => mon(d) >= 5;
const fH = (h) => Number(h.toFixed(2)).toString().replace(".", ","), fR = (n) => n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
const toK = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const fromK = (k) => { const p = k.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const el = (t, c, s) => { const n = document.createElement(t); if (c) n.className = c; if (s !== undefined) n.textContent = s; return n; };
const lunchOf = (sh) => sh && sh.lunch !== undefined ? Math.max(0, Number(sh.lunch) || 0) : DEFAULT_LUNCH;
const hrs = (a, b, lunch = DEFAULT_LUNCH) => { const x = a.split(":").map(Number), y = b.split(":").map(Number); return Math.max(0, y[0] * 60 + y[1] - x[0] * 60 - x[1] - Math.max(0, Number(lunch) || 0)) / 60; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(shifts)); } catch {} };

function payOf(k, sh) {
  const h = hrs(sh.start, sh.end, lunchOf(sh));
  if (!h) return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };
  const reg = Math.min(h, 8), ot = Math.max(0, h - 8);
  if (wknd(fromK(k))) return { h, reg, ot: 0, wk: ot, pay: reg * RATE + ot * RATE * 2 };
  return { h, reg, ot, wk: 0, pay: reg * RATE + ot * RATE * 1.5 };
}

function sum(keys, ov) {
  let days = 0, h = 0, reg = 0, ot = 0, wk = 0, pay = 0;
  for (const k of keys) {
    const sh = ov || shifts[k]; if (!sh) continue;
    const s = payOf(k, sh); if (!s.h) continue;
    days++; h += s.h; reg += s.reg; ot += s.ot; wk += s.wk; pay += s.pay;
  }
  return { days, h, reg, ot, wk, pay };
}

function syncSel() {
  $("calendar").querySelectorAll("[data-date]").forEach((c) => c.classList.toggle("selected", sel.has(c.dataset.date)));
  $("selectionBar").hidden = !sel.size || view === "year";
  if ($("selectionBar").hidden) return;
  const t = sum(sel);
  $("selectionCount").textContent = "Выбрано дней: " + sel.size + (t.h ? " · Записано: " + fH(t.h) + " ч · " + fR(t.pay) : "");
}

function preview() {
  if (!sel.size) return;
  const list = [...sel].sort(), head = list.length === 1 ? "День: " + list[0] : "Дней: " + list.length + " (" + list[0] + " — " + list[list.length - 1] + ")";
  const start = $("startInput").value, end = $("endInput").value, lunch = Math.max(0, Number($("lunchInput").value) || 0);
  const t = hrs(start, end, lunch) ? sum(list, { start, end, lunch }) : null;
  $("selectedInfo").textContent = t ? head + " · Будет: " + fH(t.h) + " ч · " + fR(t.pay) : head;
}

function cell(d) {
  const k = toK(d), sh = shifts[k], c = el("div", "day" + (wknd(d) ? " weekend" : "") + (sh ? " worked" : "") + (sel.has(k) ? " selected" : ""));
  c.dataset.date = k;
  c.append(el("strong", "", view === "week" ? WD[mon(d)] + ", " + d.getDate() : String(d.getDate())));
  const m = el("div", "day-meta");
  m.append(el("span", "hours", sh ? sh.start + "–" + sh.end + " (" + fH(hrs(sh.start, sh.end, lunchOf(sh))) + " ч)" : ""), el("span", "day-pay", sh ? fR(payOf(k, sh).pay) : ""));
  c.append(m);
  return c;
}

function box(x, y) {
  const l = Math.min(drag.x, x), t = Math.min(drag.y, y), r = Math.max(drag.x, x), b = Math.max(drag.y, y), mq = $("marquee");
  mq.hidden = false; mq.style.left = l + "px"; mq.style.top = t + "px"; mq.style.width = r - l + "px"; mq.style.height = b - t + "px";
  const next = drag.tog ? new Set(drag.base) : new Set();
  drag.grid.querySelectorAll("[data-date]").forEach((c) => {
    const q = c.getBoundingClientRect();
    if (!(l < q.right && r > q.left && t < q.bottom && b > q.top)) return;
    if (drag.tog && drag.base.has(c.dataset.date)) next.delete(c.dataset.date); else next.add(c.dataset.date);
  });
  sel = next; syncSel();
}

const stop = () => { if (!drag) return; clearTimeout(drag.tm); drag.grid.classList.remove("dragging"); drag = null; $("marquee").hidden = true; };

function bind(grid) {
  grid.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const touch = e.pointerType !== "mouse";
    drag = { grid, id: e.pointerId, on: !touch, x: e.clientX, y: e.clientY, mv: false, sc: false, tog: touch || e.ctrlKey || e.metaKey || e.shiftKey, base: new Set(sel), cell: e.target.closest("[data-date]"), tm: null };
    if (touch) drag.tm = setTimeout(() => {
      if (!drag || drag.sc) return;
      drag.on = drag.mv = true; drag.grid.classList.add("dragging");
      try { drag.grid.setPointerCapture(drag.id); } catch {}
      box(drag.x, drag.y);
    }, 300);
  });
}

window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = Math.hypot(e.clientX - drag.x, e.clientY - drag.y);
  if (!drag.on) { if (d > 8) { drag.sc = true; clearTimeout(drag.tm); } return; }
  if (!drag.mv && d < 6) return;
  drag.mv = true; drag.grid.classList.add("dragging"); box(e.clientX, e.clientY);
});

window.addEventListener("pointerup", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag; stop(); if (d.mv || d.sc) return;
  const k = d.cell && d.cell.dataset ? d.cell.dataset.date : "";
  if (!k) sel.clear(); else if (sel.has(k)) sel.delete(k); else sel.add(k);
  syncSel();
});

window.addEventListener("pointercancel", stop);

function openM() {
  if (!sel.size) return;
  const first = [...sel].sort()[0], m = $("hoursModal");
  $("startInput").value = shifts[first] ? shifts[first].start : "08:00";
  $("endInput").value = shifts[first] ? shifts[first].end : "19:00";
  $("lunchInput").value = shifts[first] ? lunchOf(shifts[first]) : DEFAULT_LUNCH;
  preview(); m.showModal ? m.showModal() : m.setAttribute("open", "");
}

const closeM = () => { const m = $("hoursModal"); m.close ? m.close() : m.removeAttribute("open"); };

function render() {
  const y = cur.getFullYear(), m = cur.getMonth(), keys = [];
  if (view === "month") {
    $("title").textContent = MO[m] + " " + y;
    const head = el("div", "weekdays"), grid = el("div", "days-grid");
    WD.forEach((w) => head.append(el("div", "", w)));
    for (let i = 0; i < mon(new Date(y, m, 1)); i++) grid.append(el("div", "day empty"));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) { const dt = new Date(y, m, d); keys.push(toK(dt)); grid.append(cell(dt)); }
    bind(grid); $("calendar").replaceChildren(head, grid);
  } else if (view === "week") {
    const s = new Date(cur), grid = el("div", "days-grid"); s.setDate(cur.getDate() - mon(cur));
    for (let i = 0; i < 7; i++) { const dt = new Date(s); dt.setDate(s.getDate() + i); keys.push(toK(dt)); grid.append(cell(dt)); }
    $("title").textContent = keys[0] + " — " + keys[6]; bind(grid); $("calendar").replaceChildren(grid);
  } else {
    $("title").textContent = y + " год";
    const wrap = el("div", "year-grid");
    for (let i = 0; i < 12; i++) {
      const b = el("div", "mini-month"), mini = el("div", "mini-days");
      b.append(el("strong", "", MO[i])); b.addEventListener("click", () => { cur = new Date(y, i, 1); setView("month"); });
      for (let p = 0; p < mon(new Date(y, i, 1)); p++) mini.append(el("div"));
      for (let d = 1; d <= new Date(y, i + 1, 0).getDate(); d++) { const k = toK(new Date(y, i, d)); keys.push(k); mini.append(el("div", shifts[k] ? "mini-day worked" : "mini-day", String(d))); }
      b.append(mini); wrap.append(b);
    }
    $("calendar").replaceChildren(wrap);
  }
  const t = sum(keys);
  $("summary").textContent = "Отработано дней: " + t.days + " · Часов: " + fH(t.h) + " · Итого: " + fR(t.pay);
  $("payBreakdown").textContent = "Обычные (1x): " + fH(t.reg) + " ч · Переработка будни (1.5x): " + fH(t.ot) + " ч · Переработка выходные (2x): " + fH(t.wk) + " ч";
  syncSel();
}

const setView = (v) => { view = v; document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === view)); render(); };
const step = (n) => { if (view === "month") cur.setMonth(cur.getMonth() + n); else if (view === "week") cur.setDate(cur.getDate() + 7 * n); else cur.setFullYear(cur.getFullYear() + n); render(); };

document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
$("openModalBtn").addEventListener("click", openM);
$("startInput").addEventListener("input", preview);
$("endInput").addEventListener("input", preview);
$("lunchInput").addEventListener("input", preview);
$("unselectBtn").addEventListener("click", () => { sel.clear(); syncSel(); });
$("cancelBtn").addEventListener("click", closeM);
$("clearBtn").addEventListener("click", () => { sel.forEach((k) => delete shifts[k]); save(); sel.clear(); closeM(); render(); });
$("hoursForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const start = $("startInput").value, end = $("endInput").value, lunch = Math.max(0, Number($("lunchInput").value) || 0);
  if (!hrs(start, end, lunch)) return alert("После вычета обеда должно остаться больше 0 часов.");
  sel.forEach((k) => { shifts[k] = { start, end, lunch }; }); save(); sel.clear(); closeM(); render();
});
window.addEventListener("keydown", (e) => {
  if ($("hoursModal").hasAttribute("open")) return;
  if (e.key === "Enter" && sel.size) openM();
  if (e.key === "Escape" && sel.size) { sel.clear(); syncSel(); }
});
render();
