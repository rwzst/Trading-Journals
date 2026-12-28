"use strict";
// Jedes Modul hat seinen eigenen Speicherschlüssel: strikte Trennung.
const MODULES = {
  prop: { name: "Prop Firm Trading", key: "tj_prop", text: "Trades auf echten Prop-Firm-Accounts" },
  demo: { name: "Demo Trading", key: "tj_demo", text: "Simulierte Trades ohne echten Account" }
};
const $ = s => document.querySelector(s);
const view = $("#view"), dlg = $("#dlg"), form = $("#form"), file = $("#file");
const eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", signDisplay: "exceptZero" });
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const de = d => d.split("-").reverse().join(".");
const value = t => t.result === "win" ? t.amount : -t.amount;

let mod = null, month = new Date(), day = null, editId = null;

function load(m) {
  const raw = localStorage.getItem(MODULES[m].key);
  return raw ? JSON.parse(raw) : [];
}
function save(m, list) {
  try { localStorage.setItem(MODULES[m].key, JSON.stringify(list)); return true; }
  catch { alert("Speichern fehlgeschlagen. Ist der Browserspeicher voll oder gesperrt?"); return false; }
}

function render() {
  if (!mod) return home();
  const all = load(mod).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const shown = day ? all.filter(t => t.date === day) : all;
  view.innerHTML = `
  <header>
    <button class="ghost" data-act="home">Zurück</button>
    <h1>${MODULES[mod].name}</h1>
    <button class="primary" data-act="add">Trade hinzufügen</button>
  </header>
  <div class="cols">
    <section>${calendar(all)}</section>
    <section>
      <div class="listhead">
        <h2>${day ? "Trades am " + de(day) : "Trade-Verlauf"}</h2>
        ${day ? '<button class="ghost" data-act="all">Alle anzeigen</button>' : ""}
      </div>
      ${shown.map(card).join("") || `<p class="muted">${day ? "An diesem Tag gibt es keine Trades." : "Noch keine Trades. Trage deinen ersten über „Trade hinzufügen“ ein."}</p>`}
    </section>
  </div>`;
}

function home() {
  view.innerHTML = `<h1>Trading-Journal</h1>
  <div class="modules">${Object.entries(MODULES).map(([id, m]) => {
    const n = load(id).length;
    return `<button class="module" data-act="open" data-id="${id}">
      <strong>${m.name}</strong><span class="muted">${m.text}</span>
      <span>${n} ${n === 1 ? "Trade" : "Trades"}</span></button>`;
  }).join("")}</div>
  <footer>
    <button class="ghost" data-act="export">Sicherung speichern</button>
    <button class="ghost" data-act="import">Sicherung laden</button>
  </footer>`;
}

function calendar(all) {
  const y = month.getFullYear(), m = month.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  let cells = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(d => `<small>${d}</small>`).join("") + "<i></i>".repeat(offset);
  for (let i = 1; i <= days; i++) {
    const d = `${y}-${pad(m + 1)}-${pad(i)}`;
    const list = all.filter(t => t.date === d);
    // Tagesfarbe = Summe aller Trades des Tages, in Cent gerechnet
    const sum = list.reduce((s, t) => s + Math.round(value(t) * 100), 0);
    const cls = !list.length ? "" : sum > 0 ? "win" : sum < 0 ? "loss" : "zero";
    cells += `<button class="${cls} ${d === day ? "sel" : ""}" data-act="day" data-id="${d}" aria-label="${de(d)}, ${list.length} Trades">${i}</button>`;
  }
  return `<div class="month">
    <button data-act="prev" aria-label="Voriger Monat">‹</button>
    <h2>${month.toLocaleDateString("de-DE", { month: "long", year: "numeric" })}</h2>
    <button data-act="next" aria-label="Nächster Monat">›</button>
  </div><div class="cal">${cells}</div>`;
}

function card(t) {
  return `<article class="trade">
    <div><strong>${esc(t.pair)}</strong><span class="badge ${t.result}">${t.result.toUpperCase()}</span>
      <div class="muted">${de(t.date)}, ${t.time} Uhr, ${t.session}</div></div>
    <div class="money ${t.result}">${eur.format(value(t))}</div>
    ${t.note ? `<p class="note">${esc(t.note)}</p>` : ""}
    <div class="tools">
      <button data-act="edit" data-id="${esc(t.id)}">Bearbeiten</button>
      <button data-act="delete" data-id="${esc(t.id)}">Löschen</button>
    </div></article>`;
}

function openForm(t) {
  editId = t ? t.id : null;
  form.reset();
  const now = new Date();
  const data = t || { date: day || iso(now), time: `${pad(now.getHours())}:${pad(now.getMinutes())}` };
  for (const [k, v] of Object.entries(data)) if (form.elements[k]) form.elements[k].value = v;
  $("#dlgTitle").textContent = `${t ? "Trade bearbeiten" : "Trade hinzufügen"} (${MODULES[mod].name})`;
  dlg.showModal();
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const t = Object.fromEntries(new FormData(form));
  t.pair = t.pair.trim().toUpperCase();
  if (!t.pair) return form.elements.pair.focus();
  t.amount = Math.abs(Number(t.amount));
  t.id = editId || Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const list = load(mod).filter(x => x.id !== t.id);
  list.push(t);
  if (!save(mod, list)) return;
  month = new Date(t.date + "T12:00");
  day = null;
  dlg.close();
  render();
});

function exportData() {
  const blob = new Blob([JSON.stringify({ prop: load("prop"), demo: load("demo") }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `trading-journal-${iso(new Date())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const valid = t => t && typeof t.id === "string" && /^\d{4}-\d\d-\d\d$/.test(t.date) && /^\d\d:\d\d$/.test(t.time)
  && typeof t.pair === "string" && ["London", "New York"].includes(t.session)
  && ["win", "loss"].includes(t.result) && Number.isFinite(t.amount) && t.amount >= 0;

file.addEventListener("change", async () => {
  try {
    const data = JSON.parse(await file.files[0].text());
    if (!["prop", "demo"].every(m => Array.isArray(data[m]) && data[m].every(valid))) throw 0;
    // Zusammenführen: vorhandene Trades bleiben, gleiche IDs werden aktualisiert.
    for (const m of ["prop", "demo"]) {
      const map = new Map([...load(m), ...data[m]].map(t => [t.id, t]));
      if (!save(m, [...map.values()])) return;
    }
    render();
    alert("Sicherung geladen.");
  } catch { alert("Diese Datei ist keine gültige Journal-Sicherung."); }
  file.value = "";
});

document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  if (act === "close") return dlg.close();
  if (act === "export") return exportData();
  if (act === "import") return file.click();
  if (act === "add") return openForm();
  if (act === "edit") return openForm(load(mod).find(t => t.id === id));
  if (act === "delete") {
    // Zweiter Klick bestätigt das Löschen
    if (!b.dataset.sure) {
      b.dataset.sure = 1;
      b.textContent = "Wirklich löschen?";
      b.classList.add("loss");
      setTimeout(() => { delete b.dataset.sure; b.textContent = "Löschen"; b.classList.remove("loss"); }, 3000);
      return;
    }
    save(mod, load(mod).filter(t => t.id !== id));
  }
  if (act === "open") { mod = id; month = new Date(); day = null; }
  if (act === "home") mod = null;
  if (act === "day") day = day === id ? null : id;
  if (act === "all") day = null;
  if (act === "prev" || act === "next") { month = new Date(month.getFullYear(), month.getMonth() + (act === "next" ? 1 : -1), 1); day = null; }
  render();
});

window.addEventListener("storage", render);
navigator.storage?.persist?.();
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js");
render();
