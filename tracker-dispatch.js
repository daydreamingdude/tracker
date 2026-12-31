CONFIG.version = "0.17";
Object.assign(ICONS, {
  week: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M7 15h10"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  sub: '<path d="m4 6 1.5 1.5L8 5M4 13l1.5 1.5L8 12M12 6.5h8M12 13.5h8M12 20h8"/>',
  repeat: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>'
});

const SCHEMES = { ink: "Ink + Steel", plum: "Plum + Gold", green: "Green + Gold", navy: "Quiet Navy", teal: "Ribbon Teal" };
const scheme = () => SCHEMES[document.documentElement.dataset.scheme] ? document.documentElement.dataset.scheme : "ink";
const schemePop = () => `<div class="popwrap"><button class="sicon" data-act="pop" data-pop="scheme" title="Color theme: ${SCHEMES[scheme()]}" aria-label="Color theme: ${SCHEMES[scheme()]}" aria-haspopup="menu" aria-expanded="${ui.pop === "scheme"}"><i class="swatch ${scheme()}"></i></button>${ui.pop === "scheme" ? `<div class="pop pop-scheme" role="menu" aria-label="Color theme">${Object.entries(SCHEMES).map(([k, n]) => `<button role="menuitemradio" data-act="scheme" data-v="${k}" aria-checked="${k === scheme()}"><i class="swatch ${k}"></i>${n}${k === scheme() ? icon("check", 15) : ""}</button>`).join("")}</div>` : ""}</div>`;
try { const v = localStorage.getItem(SK("scheme2")) || (localStorage.getItem(SK("scheme")) === "teal" ? "teal" : ""); if (SCHEMES[v]) document.documentElement.dataset.scheme = v; } catch {}
document.addEventListener("click", e => {
  const next = e.target.closest?.('[data-act="scheme"]')?.dataset.v; if (!SCHEMES[next]) return;
  document.documentElement.dataset.scheme = next;
  try { localStorage.setItem(SK("scheme2"), next); } catch {}
  syncTitlebar(); render(); $(`.pop-scheme [data-v="${next}"]`)?.focus();
});

let sideMini = false; try { sideMini = localStorage.getItem(SK("side-mini")) === "1"; } catch {}
document.addEventListener("click", e => {
  if (!e.target.closest?.('[data-act="side-mini"]')) return;
  sideMini = !sideMini; try { localStorage.setItem(SK("side-mini"), sideMini ? "1" : ""); } catch {}
  render();
});

const coreRender = render, coreInspector = inspector;
render = function () {
  const b = document.body.classList;
  b.toggle("v-files", ui.view === "files"); b.toggle("desk", !PHONE.matches); b.toggle("side-min", !PHONE.matches && sideMini);
  coreRender();
};
const tagLogo = t => `<i class="tlogo" style="--h:${hue(t)}" aria-hidden="true">${esc(t.charAt(0).toUpperCase())}</i>`;

sidebar = function (tasks, ideas) {
  const mini = document.body.classList.contains("side-min"), tog = mini ? "Expand sidebar" : "Collapse sidebar";
  const d = own.data, active = tasks.filter(i => i.status !== "done"), nNew = d.inbox.filter(m => m.status !== "handled").length;
  const go = (v, label, ic, n, hot) => `<button class="go ${hot && n ? "hot" : ""}" data-act="view" data-v="${v}" ${mini ? `title="${label}${n ? ` (${n})` : ""}" aria-label="${label}"` : ""} ${ui.view === v ? `aria-current="page"` : ""}>${icon(ic, 16)}<span class="long">${label}</span>${n ? `<span class="n">${n}</span>` : ""}</button>`;
  const counts = {}; for (const i of active) for (const g of i.tags || []) counts[g] = (counts[g] || 0) + 1;
  for (const g of ui.tags) counts[g] ??= 0;
  const head = (act, v, label, open, extra) => `<button class="sec-h" data-act="${act}" data-v="${v}" aria-expanded="${open}"><h2>${label}</h2>${icon("chevR", 15)}<span class="sp"></span>${extra}</button>`;
  const misc = mini || !ui.collapsed.has("side:misc");
  return `<aside class="side">
    <header class="brand" title="${esc(CONFIG.listName)} · v${esc(CONFIG.version)}"><svg class="mark" viewBox="0 0 26 24" aria-hidden="true"><path d="m2 5 3 3 5-6M14 5h10M2 13h22M2 21h15"/></svg><span class="brand-name">Task Tracker</span><button class="sicon" data-act="side-mini" title="${tog}" aria-label="${tog}" aria-expanded="${!mini}">${icon("panel", 17)}</button></header>
    <div class="side-scroll">
      <nav aria-label="Main pages">${go("today", "This Week", "week", todayLeft(listPick(tasks)))}${go("list", "Tasks", "list", active.length)}${go("projects", "Projects", "folder", ideas.filter(i => i.status !== "done").length)}${go("cal", "Calendar", "calendar", 0)}</nav>
      <section class="${mini ? "bare" : ""}">${head("collapse", "side:misc", "Misc", misc, !misc && nNew ? `<span class="n on">${nNew} New</span>` : "")}
        ${misc ? go("notes", "Notes", "note", d.notes.length) + go("files", "Files", "book", 0) + go("inbox", "For Claude", "msg", nNew, true) + go("done", "Completed", "check", 0) + go("archive", "Archive", "archive", 0) + go("history", "History", "clock", 0) : ""}</section>
      ${Object.keys(counts).length ? `<section>${head("tags-toggle", "", "Tags", ui.tagsOpen, !ui.tagsOpen && ui.tags.size ? `<span class="n on">${ui.tags.size} On</span>` : "")}
        ${ui.tagsOpen || mini ? Object.keys(counts).sort().filter(g => ui.tagsOpen || ui.tags.has(g)).map(g => `<button class="go" data-act="ftag" data-v="${esc(g)}" ${mini ? `title="${esc(g)}" aria-label="${esc(g)}"` : ""} aria-pressed="${ui.tags.has(g)}">${tagLogo(g)}<span class="long">${esc(g)}</span><span class="n">${counts[g]}</span></button>`).join("") : ""}</section>` : ""}
    </div>
    <footer class="side-foot"><span class="dot ${own.error ? "bad" : ""}"></span><span class="long" title="${esc(own.dir?.name || "")}/${esc(CONFIG.ownFile)}">${own.error ? "Not saving" : "Saved"} · ${esc(CONFIG.ownFile)}</span>${APP_MODE ? "" : `<button class="sicon" data-act="pick" title="Change folder" aria-label="Change folder">${icon("folder", 16)}</button>`}${schemePop()}<button class="sicon" data-act="theme" title="Switch light and dark" aria-label="Switch light and dark">${icon(isDark() ? "sun" : "moon", 16)}</button></footer>
  </aside>`;
};

function dRow(i, o = {}) {
  const id = esc(i.id), done = i.status === "done", cl = i.checklist || [], open = ui.tExp.has(i.id), t = today(), hi = i.priority === "high" && !done;
  const nF = mdLinks(i).length + fileLinks(i).length, nN = (i.notes || []).length, tags = i.tags || [];
  const cnt = (ic, n, label) => `<span title="${esc(label)}">${icon(ic, 12)}${n}</span>`;
  const meta = tags.slice(0, 3).map(g => `<span class="mtag">${tagLogo(g)}${esc(g)}</span>`).join("") + (i._ext ? `<span class="src">${esc(i._src)}</span>` : "")
    + (cl.length ? cnt("sub", `${cl.filter(c => c.done).length}/${cl.length}`, "Subtasks done") : "") + (nF ? cnt("clip", nF, "Linked files") : "") + (nN ? cnt("note", nN, "Notes") : "");
  const when = done ? "" : i.due ? dueWhen(i.due) : i.day ? `<span class="when ${i.day < t ? "late" : ""}" title="Start ${esc(fmtDay(i.day))}">${i.day === t ? "Today" : esc(shortDay(i.day))}</span>` : "";
  const grip = o.plan && !i._ro && !done;
  return `<article class="trow ${cl.length ? "has-sub" : ""} ${done ? "done" : ""} ${ui.sel === i.id ? "sel" : ""} ${hi ? "prio-hi" : ""}" id="item-${id}" data-act="rowexp" data-id="${id}" ${i._ro ? "" : `draggable="true" data-drag="${id}"`} ${grip ? `data-tcrow="${id}"` : ""}>
    ${grip ? `<span class="tc-grip" draggable="true" data-tcdrag="${id}" title="Drag to reorder">${icon("grip", 12)}</span>` : ""}
    <button class="check" data-act="toggle" data-id="${id}" ${i._ro ? "disabled" : ""} aria-label="${done ? "Reopen" : "Mark done"}: ${esc(i.title)}">${icon("check", 11)}</button>
    <div class="tr-main"><button class="tr-t" data-act="sel" data-id="${id}" aria-pressed="${ui.sel === i.id}">${hiDot(i)}${esc(i.title)}${ui.view === "projects" ? "" : kindTag(i)}</button>${meta ? `<div class="meta">${meta}</div>` : ""}</div>
    <div class="tr-r">${o.over && !i._ro && i.day !== t ? `<button class="to-today" data-act="do-today" data-id="${id}" title="Set Start to today">${icon("plus", 12)} Today</button>` : ""}${when}</div>
    ${cl.length ? `<button class="t-exp ${open ? "open" : ""}" data-act="texp" data-id="${id}" aria-expanded="${open}" aria-label="${open ? "Hide" : "Show"} subtasks">${icon("chevD", 15)}</button>` : `<span class="t-sp"></span>`}
    ${cl.length && open ? stepsBlock(i, "row-steps") : ""}</article>`;
}
renderItem = i => dRow(i);
todayCard = (i, mode) => dRow(i, { plan: mode === "plan", over: mode === "over" });

inspector = function () {
  if (!ui.sel) return ui.view === "files" && !PHONE.matches ? `<div class="empty pane-none">${icon("book", 28)}<p>Pick a file to read it here.</p></div>` : coreInspector();
  let h = coreInspector(), act = "", det = "";
  h = h.replace(/<div class="iact">([\s\S]*?)<\/div>/, (_, b) => { act = b; return ""; });
  h = h.replace(/<section class="isec idet">[\s\S]*?<\/section>/, s => { det = s; return ""; });
  return h.replace('<div class="itop">', () => `<div class="itop">${act}`).replace('<div class="ihead">', () => det + '<div class="ihead">');
};
