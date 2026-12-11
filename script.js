const KEY = "mom_work_shifts_v2";
const WD = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const MO = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
const PAY = { hourly: 5786, limit: 8, ot: 1.25, wknd: 2 };

let shifts = {};
try { shifts = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
let view = "month", cursor = new Date(), selected = new Set(), drag = null;

const $ = (id) => document.getElementById(id);
const toKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const mon = (d) => (d.getDay() + 6) % 7;
const isWknd = (d) => mon(d) >= 5;
const fmtH = (h) => Number(h.toFixed(2)).toString().replace(".", ",");
const fmtR = (n) => `${n.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} ₽`;
const el = (tag, cls, html = "") => { const n = document.createElement(tag); if (cls) n.className = cls; if (html) n.innerHTML = html; return n; };

function hoursOf(s, e) {
  const [sh, sm] = s.split(":").map(Number), [eh, em] = e.split(":").map(Number);
  return Math.max(0, (eh * 60 + em) - (sh * 60 + sm)) / 60;
}

function payOf(k, sh) {
  const h = hoursOf(sh.start, sh.end);
  if (!h) return { h: 0, reg: 0, ot: 0, wk: 0, pay: 0 };
  if (isWknd(parseKey(k))) return { h, reg: 0, ot: 0, wk: h, pay: h * PAY.hourly * PAY.wknd };
  const reg = Math.min(h, PAY.limit), ot = Math.max(0, h - PAY.limit);
  return { h, reg, ot, wk: 0, pay: reg * PAY.hourly + ot * PAY.hourly * PAY.ot };
}

function totalsFor(keys, override) {
  let days = 0, h = 0, reg = 0, ot = 0, wk = 0, pay = 0;
  for (const k of keys) {
    const sh = override || shifts[k];
    if (!sh) continue;
    const s = payOf(k, sh);
    if (!s.h) continue;
    days++; h += s.h; reg += s.reg; ot += s.ot; wk += s.wk; pay += s.pay;
  }
  return { days, h, reg, ot, wk, pay };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(shifts)); } catch {}
}

function updateSummary(keys) {
  const t = totalsFor(keys);
  $("summary").textContent = `Отработано дней: ${t.days} · Часов: ${fmtH(t.h)} · Итого: ${fmtR(t.pay)}`;
  if ($("payBreakdown")) $("payBreakdown").textContent = `Обычные (1x): ${fmtH(t.reg)} ч · Переработка (${PAY.ot}x): ${fmtH(t.ot)} ч · Выходные (${PAY.wknd}x): ${fmtH(t.wk)} ч`;
}

function syncSel() {
  $("calendar").querySelectorAll("[data-date]").forEach((c) => c.classList.toggle("selected", selected.has(c.dataset.date)));
  $("selectionBar").hidden = !selected.size || view === "year";
  if ($("selectionBar").hidden) return;
  const t = totalsFor(selected);
  $("selectionCount").textContent = t.h
    ? `Выбрано дней: ${selected.size} · Записано: ${fmtH(t.h)} ч · ${fmtR(t.pay)}`
    : `Выбрано дней: ${selected.size}`;
}

function updateModalPreview() {
  if (!selected.size) return;
  const list = [...selected].sort();
  const range = list.length === 1 ? `Выбран день: ${list[0]}` : `Выбрано дней: ${list.length} (${list[0]} — ${list.at(-1)})`;
  const h = hoursOf($("startInput").value, $("endInput").value);
  if (!h) { $("selectedInfo").textContent = range; return; }
  const t = totalsFor(list, { start: $("startInput").value, end: $("endInput").value });
  $("selectedInfo").textContent = `${range} · Будет: ${fmtH(t.h)} ч · ${fmtR(t.pay)}`;
}

function dayCell(d) {
  const k = toKey(d), sh = shifts[k];
  const c = el("div", `day${isWknd(d) ? " weekend" : ""}${sh ? " worked" : ""}${selected.has(k) ? " selected" : ""}`);
  c.dataset.date = k;
  const label = view === "week" ? `${WD[mon(d)]}, ${d.getDate()}` : d.getDate();
  c.innerHTML = `<strong>${label}</strong><div class="day-meta"><span class="hours">${sh ? `${sh.start}–${sh.end}` : ""}</span><span class="day-pay">${sh ? fmtR(payOf(k, sh).pay) : ""}</span></div>`;
  return c;
}

function bindDrag(grid) {
  grid.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    drag = { grid, x: e.clientX, y: e.clientY, moved: false, toggle: e.ctrlKey || e.metaKey || e.shiftKey, base: new Set(selected), cell: e.target.closest("[data-date]") };
  });
}

window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
  drag.moved = true;
  const l = Math.min(drag.x, e.clientX), t = Math.min(drag.y, e.clientY), r = Math.max(drag.x, e.clientX), b = Math.max(drag.y, e.clientY);
  const mq = $("marquee");
  mq.hidden = false;
  Object.assign(mq.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
  const next = drag.toggle ? new Set(drag.base) : new Set();
  drag.grid.querySelectorAll("[data-date]").forEach((c) => {
    const q = c.getBoundingClientRect();
    if (!(l < q.right && r > q.left && t < q.bottom && b > q.top)) return;
    if (drag.toggle && drag.base.has(c.dataset.date)) next.delete(c.dataset.date);
    else next.add(c.dataset.date);
  });
  selected = next;
  syncSel();
});

window.addEventListener("pointerup", () => {
  if (!drag) return;
  const d = drag;
  drag = null;
  $("marquee").hidden = true;
  if (d.moved) return;
  const k = d.cell?.dataset?.date;
  if (!k) selected.clear();
  else if (selected.has(k)) selected.delete(k);
  else selected.add(k);
  syncSel();
});

function openModal() {
  if (!selected.size) return;
  const list = [...selected].sort();
  $("startInput").value = shifts[list[0]]?.start || "-";
  $("endInput").value = shifts[list[0]]?.end || "-";
  updateModalPreview();
  $("hoursModal").showModal();
}

function render() {
  const y = cursor.getFullYear(), m = cursor.getMonth(), keys = [];
  if (view === "month") {
    $("title").textContent = `${MO[m]} ${y}`;
    const head = el("div", "weekdays", WD.map((w) => `<div>${w}</div>`).join(""));
    const grid = el("div", "days-grid");
    for (let i = 0; i < mon(new Date(y, m, 1)); i++) grid.append(el("div", "day empty"));
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
      const dt = new Date(y, m, d);
      keys.push(toKey(dt));
      grid.append(dayCell(dt));
    }
    bindDrag(grid);
    $("calendar").replaceChildren(head, grid);
  } else if (view === "week") {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - mon(cursor));
    const grid = el("div", "days-grid");
    for (let i = 0; i < 7; i++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + i);
      keys.push(toKey(dt));
      grid.append(dayCell(dt));
    }
    $("title").textContent = `${keys[0]} — ${keys[6]}`;
    bindDrag(grid);
    $("calendar").replaceChildren(grid);
  } else {
    $("title").textContent = `${y} год`;
    const wrap = el("div", "year-grid");
    for (let mi = 0; mi < 12; mi++) {
      const box = el("div", "mini-month", `<strong>${MO[mi]}</strong>`);
      box.addEventListener("click", () => { cursor = new Date(y, mi, 1); setView("month"); });
      const mini = el("div", "mini-days");
      for (let i = 0; i < mon(new Date(y, mi, 1)); i++) mini.append(el("div"));
      for (let d = 1; d <= new Date(y, mi + 1, 0).getDate(); d++) {
        const k = toKey(new Date(y, mi, d));
        keys.push(k);
        mini.append(el("div", `mini-day${shifts[k] ? " worked" : ""}`, String(d)));
      }
      box.append(mini);
      wrap.append(box);
    }
    $("calendar").replaceChildren(wrap);
  }
  updateSummary(keys);
  syncSel();
}

function setView(v) {
  view = v;
  document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
  render();
}

function step(dir) {
  if (view === "month") cursor.setMonth(cursor.getMonth() + dir);
  else if (view === "week") cursor.setDate(cursor.getDate() + 7 * dir);
  else cursor.setFullYear(cursor.getFullYear() + dir);
  render();
}

document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));
$("prevBtn").addEventListener("click", () => step(-1));
$("nextBtn").addEventListener("click", () => step(1));
$("openModalBtn").addEventListener("click", openModal);
$("startInput").addEventListener("input", updateModalPreview);
$("endInput").addEventListener("input", updateModalPreview);
$("unselectBtn").addEventListener("click", () => { selected.clear(); syncSel(); });
$("cancelBtn").addEventListener("click", () => $("hoursModal").close());
$("clearBtn").addEventListener("click", () => { selected.forEach((k) => delete shifts[k]); save(); selected.clear(); $("hoursModal").close(); render(); });
$("hoursForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!hoursOf($("startInput").value, $("endInput").value)) return alert("Время окончания должно быть позже начала.");
  selected.forEach((k) => { shifts[k] = { start: $("startInput").value, end: $("endInput").value }; });
  save();
  selected.clear();
  $("hoursModal").close();
  render();
});

window.addEventListener("keydown", (e) => {
  if ($("hoursModal").open) return;
  if (e.key === "Enter" && selected.size) openModal();
  if (e.key === "Escape" && selected.size) { selected.clear(); syncSel(); }
});

render();
