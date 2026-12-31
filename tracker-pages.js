(() => {
"use strict";
Object.assign(ICONS, {
  cols: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.2 4.5v15M14.8 4.5v15"/>',
  expand: '<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>',
  flag: '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>', start: '<path d="M5 4v16M9 12h11M16 8l4 4-4 4"/>', kind: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', label: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="8" cy="8" r="1.3"/>',
  shrink: '<path d="M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6"/>'
});
const PAGES = new Set(["today", "list", "projects", "cal"]);
const active = () => !PHONE.matches && !!own.data && PAGES.has(ui.view);
const pg = {
  wk: "steps", day: "", wsort: "due", wdir: 1,
  grp: "due", sort: "due", dir: 1, shut: new Set(), pick: new Set(),
  pv: "ws", psort: "due", auto: {},
  cv: "month", cday: "", cfrom: "", cmon: "", side: false, fin: true, moved: false, jump: true,
  kind: "", noTag: false, ex: new Set(), sd: new Set(), all: new Set(), shutT: new Set(), allT: new Set(), subN: {}, draft: {}, pop: null, popWas: null, preDue: "", drag: null, mode: "",
  barH: 0, wkOff: 0, sideW: 0, wsW: 0, subW: 0, colW: null, nxSel: null, nxKey: "", sideAt: {}, hide: new Set(), thide: new Set()
};
const COLS = [["next", "Next Step"], ["prog", "Progress"], ["high", "Priority"], ["start", "Start"], ["due", "Due"], ["tag", "Tag"]];
const TCOLS = [["status", "Status"], ["high", "Priority"], ["due", "Due"], ["subs", "Subtasks"], ["tag", "Tags"]];
const kept = k => { try { return JSON.parse(localStorage.getItem(SK(k)) || "null"); } catch { return null; } }, keep = (k, v) => { try { localStorage.setItem(SK(k), JSON.stringify(v)); } catch {} };
const keptHide = (k, cols) => new Set([].concat(kept(k) || []).filter(x => cols.some(c => c[0] === x)));
const keptSort = (k, cols, hide) => { const [v, dir] = [].concat(kept(k) || []); return v === "title" || cols.some(c => c[0] === v && !hide.has(v)) ? [v, dir === -1 ? -1 : 1] : ["due", 1]; };
pg.hide = keptHide("week-hide", COLS); [pg.wsort, pg.wdir] = keptSort("week-sort", COLS, pg.hide);
pg.thide = keptHide("tasks-hide", TCOLS); [pg.sort, pg.dir] = keptSort("tasks-sort", TCOLS, pg.thide); if (["status", "tag"].includes(kept("tasks-grp"))) pg.grp = kept("tasks-grp");
const saveTable = () => { keep("week-hide", [...pg.hide]); keep("week-sort", [pg.wsort, pg.wdir]); keep("tasks-hide", [...pg.thide]); keep("tasks-sort", [pg.sort, pg.dir]); keep("tasks-grp", pg.grp); };

const CW = { title: 250, next: 290, prog: 130, high: 110, start: 150, due: 150, tag: 140 }, CMIN = { title: 110, next: 80 }, colW = k => pg.colW[k] || CW[k];
pg.sideW = +kept("week-side") || 0; pg.wsW = +kept("ws-list") || 0; pg.subW = +kept("ws-sub") || 0; { const w = kept("week-cols"); if (w && typeof w === "object") { pg.colW = {}; for (const k in CW) if (w[k] > 0) pg.colW[k] = +w[k]; } }
const grip = (k, tip = "Drag to resize. Double-click to reset.") => `<div class="x-sz" data-xsz="${k}" title="${tip}"></div>`;
const steps = () => ui.view === "today" && pg.wk === "steps";
const roomy = () => steps() || ui.view === "cal" || (ui.view === "projects" && pg.pv !== "ws");

let T = today(), ROLL = [], WK = [];
const MD = { month: "short", day: "numeric" };
const f = (d, o) => parseYmd(d).toLocaleDateString("en-US", o);
const diff = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / 864e5);
const sun = d => addDays(d, -parseYmd(d).getDay());
const month1 = d => d.slice(0, 7) + "-01";
const addMonth = (d, n) => { const x = parseYmd(d); return ymd(new Date(x.getFullYear(), x.getMonth() + n, 1)); };
const seven = a => [...Array(7)].map((_, k) => addDays(a, k));
const sync = () => { T = today(); ROLL = seven(T); WK = pg.wkOff && ui.view === "today" ? seven(addDays(T, 7)) : ROLL; pg.cday ||= T; pg.cfrom ||= T; pg.cmon ||= month1(T); };
const dname = d => d === T ? "Today" : f(d, { weekday: "long", ...MD });
const longDay = d => f(d, { weekday: "long", month: "long", day: "numeric" });
const isDone = i => i.status === "done", high = i => prioOf(i) === "high", late = i => !isDone(i) && !!i.due && i.due < T;
const subs = i => i.checklist || [], openSubs = i => subs(i).map((s, k) => [s, k]).filter(x => !x[0].done), dn = i => subs(i).length - openSubs(i).length;
const prog = i => subs(i).length ? `${dn(i)} of ${subs(i).length}` : "", pct = i => subs(i).length ? Math.round(100 * dn(i) / subs(i).length) : 0;
const line = s => String(s.text || "").split("\n").map(x => x.replace(/^[-\s]+/, "").trim()).filter(Boolean).join(" · ").replace(": ·", ":");
const plain = t => String(t || "").replace(/\*\*|`/g, "");
const when = i => !i.due ? "" : late(i) ? `${diff(i.due, T)} ${diff(i.due, T) === 1 ? "day" : "days"} late` : i.due === T ? "Due today" : "Due " + f(i.due, i.due > T && diff(T, i.due) < 7 ? { weekday: "short" } : MD);
const pr = i => high(i) ? 0 : 1;
const byDue = (a, b) => (a.due || "9").localeCompare(b.due || "9") || pr(a) - pr(b) || a.title.localeCompare(b.title);
const byHigh = (a, b) => pr(a) - pr(b) || (a.due || "9").localeCompare(b.due || "9") || a.title.localeCompare(b.title);
const ST = [["in progress", "In Progress", "p"], ["open", "Open", "o"], ["on hold", "On Hold", "h"]];
const stx = i => ST.find(s => s[0] === i.status) || ST[1];

const hitsQ = i => matchesQ(i) || subs(i).some(s => String(s.text).toLowerCase().includes(ui.q.trim().toLowerCase()));
const tagPass = i => pg.noTag ? !(i.tags || []).length : tagOk(i);
const pass = i => statusOk(i) && prioOk(i) && tagPass(i) && (ui.view === "projects" || !pg.kind || (pg.kind === "p") === isProject(i)) && hitsQ(i);
const live = () => allItems().filter(i => !isDone(i) && pass(i));
const daysOn = () => ["today", "list", "projects"].includes(ui.view) && ui.dueDays.size > 0;
const dayOk = i => !daysOn() || ui.dueDays.has(i.due);
const week = () => live().filter(i => i.due && i.due <= WK[6] && (WK === ROLL || i.due >= WK[0]) && dayOk(i));
const noneDue = () => filtersOn() || daysOn() || ui.q.trim() ? "Nothing matches the filters." : WK === ROLL ? "Nothing is due in the next seven days." : "Nothing is due next week.";
const dueOn = d => live().filter(i => i.due === d).sort(byDue);
const everyTag = () => [...new Set(allItems().filter(i => !isDone(i)).flatMap(i => i.tags || []).concat([...ui.tags]))].sort();
const FILTERS = {
  status: ["Status", () => [["", "Any status"], ...ST.map(s => [s[0], s[1]])], () => ui.statuses.size === 1 ? [...ui.statuses][0] : ""],
  tag: ["Tag", () => [["", "Any tag"], ...(ui.tags.size > 1 ? [["*", ui.tags.size + " tags"]] : []), ...everyTag().map(t => ["#" + t, t]), ["-", "No tag"]], () => pg.noTag ? "-" : ui.tags.size > 1 ? "*" : ui.tags.size ? "#" + [...ui.tags][0] : ""]
};
function setFilter(k, v) {
  if (v === "*") return;
  if (k === "tag") { ui.tags.clear(); pg.noTag = v === "-"; if (v.startsWith("#")) ui.tags.add(v.slice(1)); }
  else { ui.statuses.clear(); if (v) ui.statuses.add(v); }
}
const filterSel = k => { const [label, opts, cur] = FILTERS[k], c = cur(); return `<select data-flt="${k}" class="${c ? "set" : ""}" aria-label="${label}" autocomplete="off">${opts().map(([v, t]) => `<option value="${esc(v)}" ${v === c ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`; };
const filtersOn = () => ui.statuses.size + ui.prios.size + ui.tags.size + (pg.noTag ? 1 : 0) + (pg.kind && ui.view !== "projects" ? 1 : 0);
function chips() {
  const c = (t, attrs) => `<span>${esc(t)}<button ${attrs} aria-label="Remove filter ${esc(t)}">${icon("x", 12)}</button></span>`;
  const days = daysOn();
  if (!filtersOn() && !days && !ui.q.trim()) return "";
  return `<div class="x-chips">${[...ui.statuses].map(s => c(tc(s), `data-act="fstatus" data-v="${esc(s)}"`)).join("")}${[...ui.prios].map(p => c(cap(p) + " priority", `data-act="fprio" data-v="${p}"`)).join("")}${[...ui.tags].map(t => c(t, `data-act="ftag" data-v="${esc(t)}"`)).join("")}${pg.noTag ? c("No tag", `data-p="unf" data-v="noTag"`) : ""}${pg.kind && ui.view !== "projects" ? c(pg.kind === "p" ? "Projects only" : "Tasks only", `data-p="unf" data-v="kind"`) : ""}${days ? c("Due " + [...ui.dueDays].sort().map(d => f(d, { weekday: "short" })).join(", "), `data-act="due-day-clear" data-v=""`) : ""}${ui.q.trim() ? c(`“${ui.q.trim()}”`, `data-act="clear-q" data-v=""`) : ""}<button class="x-clr" data-p="clr">Clear All</button></div>`;
}

const ck = i => `<button class="x-ck ${isDone(i) ? "ok" : ""}" data-act="toggle" data-id="${esc(i.id)}" aria-label="${isDone(i) ? "Reopen" : "Mark done"}: ${esc(i.title)}" title="${isDone(i) ? "Reopen" : "Mark done"}">${icon("check", 12)}</button>`;
const sq = s => `<span class="x-ck sq ${s.done ? "ok" : ""}">${icon("check", 11)}</span>`;
const hiDotX = i => high(i) && !isDone(i) ? `<span class="x-hi" title="High priority"></span>` : "";
const ttl = i => isDone(i) ? `<span class="x-gone">${esc(i.title)}</span>` : hiDotX(i) + esc(i.title);
const open = (i, h, c = "") => `<button class="x-open ${c}" data-p="open" data-id="${esc(i.id)}">${h}</button>`;
const drag = i => isDone(i) ? "" : `draggable="true" data-pdrag="${esc(i.id)}"`;
const markOf = i => (i.tags || [])[0] ? tagLogo(i.tags[0]) : "";
const tagDotsX = i => (i.tags || []).map(t => `<span class="x-tag" style="--h:${hue(t)}">${esc(t)}</span>`).join("");
const cls = i => late(i) ? "x-red" : "x-mut";
const seg = (p, opts, cur, label) => `<div class="x-seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button data-p="${p}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join("")}</div>`;
const ib = (p, ic, label, extra = "") => `<button class="x-ib" data-p="${p}" title="${label}" aria-label="${label}" ${extra}>${icon(ic, 17)}</button>`;
const bar = i => subs(i).length ? `<span class="x-bar" role="img" aria-label="${prog(i)} subtasks done"><i style="width:${pct(i)}%"></i></span>` : "";
const count = i => subs(i).length ? `<span class="x-wh x-cnt">${prog(i)}${bar(i)}</span>` : "";
const stepRow = (i, [s, k], max = 0) => { const t = line(s); return `<button class="x-st" data-act="cl-toggle" data-id="${esc(i.id)}" data-k="${k}" aria-pressed="${!!s.done}">${sq(s)}<span class="${s.done ? "x-gone" : ""}">${esc(max && t.length > max ? t.slice(0, max) + "…" : t)}</span></button>`; };
function allSubs(i) {
  const d = subs(i).map((s, k) => [s, k]).filter(x => x[0].done), o = pg.sd.has(i.id);
  return `<div class="x-all">${openSubs(i).map(x => stepRow(i, x)).join("")}${d.length ? `<button class="x-more" data-p="sd" data-id="${esc(i.id)}" aria-expanded="${o}">${o ? "Hide" : "Show"} ${d.length} done</button>${o ? d.map(x => stepRow(i, x)).join("") : ""}` : ""}</div>`;
}
const lateBox = (head, rows) => `<div class="x-odb">${head}${rows}</div>`;
const exBtn = (i, label = prog(i)) => `<button class="x-ex" data-p="ex" data-id="${esc(i.id)}" aria-expanded="${pg.ex.has(i.id)}" aria-label="Subtasks of ${esc(i.title)}">${label}${icon(pg.ex.has(i.id) ? "up" : "chevD", 15)}</button>`;
const dayTask = i => `<section class="x-dt" ${drag(i)}><div class="x-hd">${ck(i)}${open(i, ttl(i) + (late(i) ? `<small class="x-red">${when(i)}</small>` : ""))}${subs(i).length && !isDone(i) ? exBtn(i, count(i)) : ""}</div>${pg.ex.has(i.id) && !isDone(i) ? allSubs(i) : ""}</section>`;
const statusSel = i => `<select class="x-stp s-${stx(i)[2]}" data-pf="status" data-id="${esc(i.id)}" aria-label="Status of ${esc(i.title)}" autocomplete="off">${ST.map(s => `<option value="${s[0]}" ${stx(i)[0] === s[0] ? "selected" : ""}>${s[1]}</option>`).join("")}</select>`;
const dueChip = (i, word = "") => `<label class="x-due ${late(i) ? "x-red" : ""} ${i.due ? "" : "add"}">${i.due ? word + (i.due === T ? (word ? "today" : "Today") : f(i.due, { weekday: "short", ...MD })) : word ? "Add due date" : "Add date"}<input type="date" data-pf="due" data-id="${esc(i.id)}" value="${esc(i.due || "")}" aria-label="Due date of ${esc(i.title)}" autocomplete="off"></label>`;
const addBox = i => `<label class="x-add">${icon("plus", 15)}<input id="x-add-${esc(i.id)}" data-padd="${esc(i.id)}" value="${esc(pg.draft[i.id] || "")}" placeholder="Add a subtask" aria-label="Add a subtask to ${esc(i.title)}" autocomplete="off"></label>`;
const files = i => mdLinks(i).map(p => `<button class="x-file" data-act="doc" data-path="${esc(p)}" title="${esc(p)}">${icon("book", 15)}<span>${esc(p.split("/").pop())}</span></button>`).join("")
  + fileLinks(i).map(p => `<button class="x-file" data-act="open-linked" data-path="${esc(p)}" title="${esc(p)}">${icon("file", 15)}<span>${esc(p.split("/").pop())}</span></button>`).join("");
const nil = t => `<p class="x-nil">${t}</p>`;
const scr = (key, c = "") => `class="x-scr ${c}" data-scr="${ui.view}:${key}"`;
function head(title, sub, nav = "", keepSub = false) {
  const n = filtersOn() + (daysOn() ? 1 : 0), o = ui.pop === "filter";
  return `<header class="td-banner pg-banner x-head">${backBtn()}<div class="tb-title"><div class="td-date ${keepSub ? "x-range" : ""}">${esc(sub)}</div><h1 class="page-title">${title}</h1></div><div class="tb-actions">${nav ? `<div class="x-nav">${nav}</div>` : ""}${searchCtl()}<div class="popwrap"><button class="btn ghost ${o ? "active" : ""}" data-act="pop" data-pop="filter" title="View and filters" aria-label="View and filters${n ? `, ${n} on` : ""}" aria-haspopup="dialog" aria-expanded="${o}">${icon("filter", 15)}${n ? `<span class="btn-n">${n}</span>` : ""}</button>${o ? filterBox() : ""}</div><div class="popwrap"><button class="btn primary ${ui.pop === "new" ? "active" : ""}" data-act="pop" data-pop="new" title="New" aria-haspopup="dialog">${icon("plus", 15)}<span class="bn-lbl">New</span></button>${ui.pop === "new" ? newPop() : ""}</div></div></header>`;
}
function filterBox() {
  const v = ui.view, wk = v === "today", row = (t, h, c = "") => `<div class="pf-row ${c}"><span>${t}</span>${h}</div>`, one = (t, p, opts, cur) => row(t, seg(p, opts, cur, t));
  const many = (t, l) => `<div class="x-seg" role="group" aria-label="${t}, pick any number">${l.join("")}</div>`, all = allItems().filter(i => !isDone(i) && (v !== "projects" || isProject(i)));
  const cols = v === "list" ? [TCOLS, pg.thide] : wk && pg.wk === "table" ? [COLS, pg.hide] : null;
  return `<div class="pop pop-filter x-fp" role="dialog" aria-label="View and filters">
    ${wk ? one("View", "wk", [["steps", "Next Steps"], ["table", "Table"]], pg.wk) + one("Week", "wko", [["0", "This Week"], ["1", "Next Week"]], String(pg.wkOff)) : ""}
    ${v === "projects" ? one("View", "pv", [["ws", "Workspace"], ["pr", "Progress"], ["sh", "Shelves"]], pg.pv) + (pg.pv === "pr" ? one("Sort By", "psort", [["due", "Due"], ["prog", "Progress"], ["name", "Name"]], pg.psort) : "") : ""}
    ${v === "cal" ? one("View", "cv", [["month", "Month"], ["endless", "Endless"], ["5", "5 Days"], ["3", "3 Days"]], pg.cv) + one("Finished", "fin", [["1", "Show"], ["", "Hide"]], pg.fin ? "1" : "") : ""}
    ${v === "list" ? one("Group By", "grp", [["due", "Due"], ["status", "Status"], ["tag", "Tag"]], pg.grp) : ""}
    ${row("Priority", many("Priority", PRIOS.map(p => `<button data-act="fprio" data-v="${p}" aria-pressed="${ui.prios.has(p)}">${cap(p)}</button>`)).replace(", pick any number", ""))}
    ${v === "projects" ? "" : one("Type", "kind", [["", "All"], ["t", "Tasks"], ["p", "Projects"]], pg.kind)}
    ${v === "cal" ? "" : row(wk ? "Days" : "Due", many("Due on", (wk ? WK : ROLL).map(d => { const c = all.filter(i => i.due === d).length, o = ui.dueDays.has(d), tip = `${longDay(d)}: ${c} due`; return `<button data-act="fday" data-v="${d}" aria-pressed="${o}" ${c || o ? "" : "disabled"} title="${tip}" aria-label="${tip}">${f(d, { weekday: "short" }).slice(0, 2)}</button>`; })), "x-fdays")}
    ${cols ? row("Columns", many("Columns", cols[0].map(([k, t]) => `<button data-p="col" data-v="${k}" aria-pressed="${!cols[1].has(k)}">${t}</button>`)), "x-fcols") : ""}
    <div class="pf-sel"><label>Status${filterSel("status")}</label><label>Tag${filterSel("tag")}</label></div>
    <div class="pop-foot"><button class="btn ghost" data-p="clr">Clear Filters</button><button class="btn" data-act="pop-close">Done</button></div></div>`;
}

const spans = (items, a, b) => items.map(i => [i, i.day && i.day < i.due && !isDone(i) ? i.day : i.due, i.due]).filter(x => x[1] <= b && x[2] >= a)
  .sort((x, y) => isDone(x[0]) - isDone(y[0]) || pr(x[0]) - pr(y[0]) || x[1].localeCompare(y[1]) || x[0].title.localeCompare(y[0].title));
function weekBars(items, a, o) {
  const lanes = [], hid = Array(7).fill(""), ds = seven(a);
  const bars = spans(items, a, ds[6]).map(([i, s, e]) => {
    const x = Math.max(0, diff(a, s)), y = Math.min(6, diff(a, e));
    let l = lanes.findIndex(z => z.every(q => q[1] < x || q[0] > y)); if (l < 0) { l = lanes.length; lanes.push([]); } lanes[l].push([x, y]);
    if (l >= o.fit) { for (let n = x; n <= y; n++) hid[n] += " " + i.id; return ""; }
    return `<button class="x-mb ${late(i) ? "r" : ""} ${isDone(i) ? "dn" : ""} ${ui.sel === i.id ? "on" : ""}" style="grid-area:${l + 2}/${x + 1}/${l + 3}/${y + 2}" ${drag(i)} data-p="open" data-id="${esc(i.id)}" title="${esc(i.title)}">${hiDotX(i)}${esc(i.title)}</button>`;
  }).join("");
  const more = hid.map((h, k) => { if (!h || h === hid[k - 1]) return ""; let e = k; while (hid[e + 1] === h) e++;
    return `<button class="x-mo" style="grid-area:${o.fit + 2}/${k + 1}/auto/${e + 2}" data-p="more" data-d="${ds[k]}" data-v="${ds[e]}">+${h.split(" ").length - 1} more</button>`; }).join("");
  const at = o.days && !ui.sel && (o.mon || pg.side) ? ds.indexOf(pg.cday) : -1, mark = at < 0 ? "" : `<div class="x-pk" style="grid-column:${at + 1} / ${at + 2}"></div>`;
  return `<div class="x-mw" style="--r:${lanes.length + 3}${o.solid ? `;grid-template-rows:24px ${"22px ".repeat(lanes.length)}minmax(9px,1fr)` : ""}">${ds.map((d, k) => `<div class="x-bg ${d < T ? "past" : ""} ${o.solid && +d.slice(5, 7) % 2 ? "alt" : ""}" style="grid-column:${k + 1}" data-pdrop="${d}" ${o.days ? `data-p="cday" data-d="${d}"` : ""}></div><span class="x-n ${d === T ? "now" : ""} ${o.mon && d.slice(0, 7) !== o.mon.slice(0, 7) ? "o" : ""}" style="grid-column:${k + 1}"><b>${d.endsWith("-01") || (o.lead && !k) ? f(d, MD) : +d.slice(8)}</b></span>`).join("")}${more}${bars}${mark}</div>`;
}
const wkNames = () => seven("2026-01-04").map(d => `<span>${f(d, { weekday: "short" })}</span>`).join("");
const fitBars = top => Math.max(1, Math.floor(((innerHeight - top) / 6 - 24 - 20) / 22));

function smallMonth() {
  const m = T.slice(0, 7), s = sun(month1(T)), n = Math.max(42, Math.ceil((diff(s, WK[6]) + 1) / 7) * 7), due = new Set(live().filter(i => i.due).map(i => i.due));
  return `<div class="x-mon">${["S", "M", "T", "W", "T", "F", "S"].map(x => `<small>${x}</small>`).join("")}${[...Array(n)].map((_, k) => { const d = addDays(s, k), w = WK.indexOf(d);
    return `<button data-p="day" data-d="${d}" data-pdrop="${d}" aria-pressed="${pg.day === d}" aria-label="${longDay(d)}${due.has(d) ? ", something is due" : ""}" class="${w >= 0 ? "in7" : ""} ${w === 0 || (w > 0 && k % 7 === 0) ? "a" : ""} ${w === 6 || (w >= 0 && k % 7 === 6) ? "z" : ""} ${d === T ? "now" : ""} ${d.startsWith(m) ? "" : "o"} ${pg.day === d ? "sel" : ""}">${+d.slice(8)}${due.has(d) ? "<i></i>" : ""}</button>`; }).join("")}</div>`;
}
function nothingOn(d, p) {
  const n = live().filter(i => i.due > d && i.due >= T).sort(byDue)[0];
  return `<p class="x-mut x-pad">Nothing is due ${d === T ? "today" : "this day"}.</p>${n ? `<button class="x-next" data-p="${p}" data-d="${n.due}">Next due: ${dname(n.due)}</button>` : ""}`;
}
const WEEK = {
  steps() {
    const o = live().filter(late).sort(byDue), a = week().filter(i => !late(i)).sort(byDue), d = pg.day;
    const row = i => { const os = openSubs(i), id = esc(i.id), shut = pg.shutT.has(i.id), every = pg.allT.has(i.id), n = os.length - 3;
      return `<section class="x-bl" ${drag(i)}><div class="x-bh">${ck(i)}${os.length ? `<button class="x-xa" data-p="nshut" data-id="${id}" aria-expanded="${!shut}" title="${shut ? "Show" : "Hide"} next steps" aria-label="Next steps of ${esc(i.title)}">${icon(shut ? "chevR" : "chevD", 16)}</button>` : `<span class="x-xa"></span>`}${markOf(i)}${open(i, ttl(i))}<span class="sp"></span>${count(i)}<span class="x-bd">${i.due === T ? "Today" : f(i.due, { weekday: "short", ...MD })}</span></div>${shut ? "" : os.slice(0, every ? os.length : 3).map(x => stepRow(i, x)).join("") + (n > 0 ? `<button class="x-more" data-p="nall" data-id="${id}" aria-expanded="${every}">${every ? "Show fewer" : n + " more"}</button>` : "")}</section>`; };
    return `<div class="x-nx ${ui.sel ? "solo" : ""}" ${pg.sideW ? `style="--xs:${pg.sideW}px"` : ""}><div ${scr("steps", "x-nxm")}>${a.map(row).join("") || nil(noneDue())}</div>
      ${ui.sel ? "" : `${grip("side")}<aside ${scr("side", "x-side")}><h2 class="x-mh">${f(T, { month: "long" })}</h2>${smallMonth()}
      ${d ? `<div class="x-dayh"><h2>${dname(d)} <span class="x-mut">${dueOn(d).length || ""}</span></h2><span class="sp"></span>${ib("day-x", "x", "Close day")}</div>${dueOn(d).map(dayTask).join("") || nothingOn(d, "goday")}` : ""}
      ${o.length ? "" : `<h2>Overdue <span class="x-mut">0</span></h2><p class="x-mut x-pad">Nothing is overdue.</p>`}${o.length ? lateBox(`<h2 class="x-odh">Overdue <span>${o.length}</span></h2>`, o.map(i => `<div class="x-li" ${drag(i)}>${ck(i)}${open(i, `${ttl(i)}<small class="${cls(i)}">${when(i)}</small>`)}</div>`).join("")) : ""}</aside>`}</div>`;
  },
  table() {
    const nx = i => openSubs(i)[0] ? line(openSubs(i)[0][0]) : "";
    const K = { title: i => i.title.toLowerCase(), next: i => nx(i).toLowerCase() || "~", prog: i => subs(i).length ? dn(i) / subs(i).length : -1, high: pr, start: i => i.day || "9", due: i => i.due, tag: i => (i.tags || [])[0] || "~" }[pg.wsort];
    const a = week().sort((x, y) => { const p = K(x), q = K(y); return (p < q ? -1 : p > q ? 1 : 0) * pg.wdir || byHigh(x, y); }), tags = [...new Set(allItems().flatMap(i => i.tags || []))].sort();
    const date = (i, k, c, l) => `<label class="x-due x-flat ${i[k] ? c : "x-empty"}">${i[k] ? i[k] === T ? "Today" : f(i[k], { weekday: "short", ...MD }) : "Add date"}<input type="date" data-pf="${k}" data-id="${esc(i.id)}" value="${esc(i[k] || "")}" aria-label="${l} for ${esc(i.title)}" autocomplete="off"></label>`;
    const menu = s => `<span class="x-sl">${s}${icon("chevD", 13)}</span>`;
    const tagCell = i => (i.tags || []).length > 1 ? `<span class="x-tags">${tagDotsX(i)}</span>` : menu(`<select data-pf="tag" data-id="${esc(i.id)}" class="${(i.tags || []).length ? "" : "x-empty"}" aria-label="Tag for ${esc(i.title)}" autocomplete="off"><option value="">No tag</option>${tags.map(t => `<option value="${esc(t)}" ${(i.tags || [])[0] === t ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`);
    const shown = COLS.filter(c => !pg.hide.has(c[0])), cell = {
      next: i => `<td class="nx x-cut">${esc(nx(i))}</td>`,
      prog: i => `<td>${subs(i).length ? `<span class="x-pb">${bar(i)}${prog(i)}</span>` : ""}</td>`,
      high: i => `<td>${menu(`<select data-pf="priority" data-id="${esc(i.id)}" class="${high(i) ? "x-red" : "x-mut"}" aria-label="Priority for ${esc(i.title)}" autocomplete="off">${PRIOS.map(p => `<option value="${p}" ${prioOf(i) === p ? "selected" : ""}>${cap(p)}</option>`).join("")}</select>`)}</td>`,
      start: i => `<td>${date(i, "day", "x-mut", "Start date")}</td>`,
      due: i => `<td>${date(i, "due", late(i) ? "x-red" : "", "Due date")}</td>`,
      tag: i => `<td>${tagCell(i)}</td>`
    };
    const all = [["title", "Task"], ...shown], fix = pg.colW, has = a.filter(i => subs(i).length), every = has.length > 0 && has.every(i => pg.ex.has(i.id));
    const exAll = has.length ? `<button class="x-xa" data-p="exall" data-v="${every ? "" : "1"}" aria-expanded="${every}" title="${every ? "Hide" : "Show"} all subtasks" aria-label="${every ? "Hide" : "Show"} all subtasks">${icon(every ? "chevD" : "chevR", 16)}</button>` : "";
    const exOne = i => { const o = pg.ex.has(i.id); return subs(i).length ? `<button class="x-xa" data-p="ex" data-id="${esc(i.id)}" aria-expanded="${o}" title="${o ? "Hide" : "Show"} subtasks" aria-label="Subtasks of ${esc(i.title)}">${icon(o ? "chevD" : "chevR", 16)}</button>` : ""; };
    return `<div ${scr("table", "x-tw")}><table class="x-table ${pg.hide.has("next") ? "x-wide" : ""} ${fix ? "x-fix" : ""}" ${fix ? `style="min-width:${tableW(all.map(c => c[0]))}px"` : ""}>${fix ? `<colgroup><col style="width:36px"><col style="width:30px">${all.map(([v]) => `<col data-c="${v}" style="width:${colW(v)}px">`).join("")}<col></colgroup>` : ""}<thead><tr><th style="width:36px"></th><th class="x-xc">${exAll}</th>${all.map(([v, t]) => `<th data-c="${v}" ${pg.wsort === v ? `aria-sort="${pg.wdir > 0 ? "ascending" : "descending"}"` : ""}><button data-p="wsort" data-v="${v}">${t}${pg.wsort === v ? icon(pg.wdir > 0 ? "up" : "chevD", 12) : ""}</button>${grip("col:" + v, "Drag to resize. Double-click to reset all columns.")}</th>`).join("")}${fix ? "<th></th>" : ""}</tr></thead><tbody>${a.map(i => `<tr class="${ui.sel === i.id ? "on" : ""}"><td>${ck(i)}</td><td class="x-xc">${exOne(i)}</td><td class="t">${open(i, esc(i.title), "x-cut")}</td>${shown.map(c => cell[c[0]](i)).join("")}${fix ? "<td></td>" : ""}</tr>${subs(i).length && pg.ex.has(i.id) ? `<tr class="x-xt"><td colspan="2"></td><td colspan="${all.length + (fix ? 1 : 0)}">${allSubs(i)}</td></tr>` : ""}`).join("")}</tbody></table>${a.length ? "" : nil(noneDue())}</div>`;
  }
};
const tableW = ks => 66 + ks.reduce((n, k) => n + colW(k), 0);
const weekHead = () => head(WK === ROLL ? "This Week" : "Next Week", WK === ROLL ? longDay(T) : f(WK[0], MD) + " to " + f(WK[6], MD), "", WK !== ROLL);

const DUE = [["over", "Overdue", i => late(i)], ["today", "Due Today", i => i.due === T], ["tom", "Due Tomorrow", i => i.due === ROLL[1]], ["week", "Later This Week", i => i.due > ROLL[1] && i.due <= ROLL[6]],
  ["next", "Next Week", i => i.due > ROLL[6] && i.due <= addDays(ROLL[6], 7)], ["later", "Later", i => i.due > addDays(ROLL[6], 7)], ["none", "No Due Date", i => !i.due]];
function tasksPage() {
  const K = { title: i => i.title.toLowerCase(), status: i => ST.indexOf(stx(i)), high: pr, due: i => i.due || "9", subs: i => subs(i).length ? dn(i) / subs(i).length : 2, tag: i => (i.tags || [])[0] || "~" }[pg.sort];
  const a = live().filter(dayOk).sort((x, y) => { const p = K(x), q = K(y); return (p < q ? -1 : p > q ? 1 : 0) * pg.dir || byHigh(x, y); });
  const first = i => (i.tags || [])[0] || "", gs = (pg.grp === "due" ? DUE.map(([k, t, fn]) => [k, t, a.filter(fn)]) : pg.grp === "status" ? ST.map(s => [s[0], s[1], a.filter(i => stx(i) === s)])
    : [...[...new Set(a.map(first))].filter(Boolean).sort(), ""].map(t => [t || "-", t ? cap(t) : "No Tag", a.filter(i => first(i) === t)])).filter(g => g[2].length);
  const n = pg.pick.size;
  const th = (v, t, c = "") => `<span role="columnheader" class="${c}" ${pg.sort === v ? `aria-sort="${pg.dir > 0 ? "ascending" : "descending"}"` : ""}><button data-p="sort" data-v="${v}">${t}${pg.sort === v ? icon(pg.dir > 0 ? "up" : "chevD", 12) : ""}</button></span>`;
  const row = i => { const id = esc(i.id), e = esc(i.title), p = pg.pick.has(i.id), x = subs(i).length && pg.ex.has(i.id);
    return `<div role="row" class="x-tr ${p || ui.sel === i.id ? "on" : ""} ${x ? "xo" : ""}" id="item-${id}"><span role="cell"><button class="x-ck pick ${p ? "ok" : ""}" data-p="pick" data-id="${id}" role="checkbox" aria-checked="${p}" aria-label="Select ${e}" title="Select">${icon("check", 11)}</button></span><span role="cell">${ck(i)}</span><span role="cell" class="c-t">${open(i, e, "x-cut")}${isProject(i) ? `<b class="x-pj">Project</b>` : ""}</span><span role="cell" class="c-s">${statusSel(i)}</span>
      <span role="cell" class="c-p"><button class="x-pb3 ${high(i) ? "h" : ""}" data-p="hi" data-id="${id}" aria-label="Priority of ${e}: ${prioOf(i)}. Change" title="${cap(prioOf(i))} priority"><i></i><i></i><i></i></button></span><span role="cell" class="c-d">${dueChip(i)}${i.due ? `<button class="x-ux" data-p="due" data-id="${id}" data-d="" aria-label="Remove due date of ${e}" title="Remove date">${icon("x", 12)}</button>` : ""}</span>
      <span role="cell" class="c-n">${subs(i).length ? `<button class="x-sb" data-p="ex" data-id="${id}" aria-expanded="${!!x}" aria-label="Subtasks of ${e}, ${prog(i)} done">${count(i)}${icon(x ? "up" : "chevD", 15)}</button>` : ""}</span><span role="cell" class="c-g"><span class="x-tags">${tagDotsX(i)}</span></span></div>${x ? `<div class="x-xr">${allSubs(i)}</div>` : ""}`; };
  return `<div class="x-tk"><div ${scr("tasks", "x-lt" + (n ? " any" : "") + [...pg.thide].map(k => " no-" + k).join(""))} role="table" aria-label="Tasks"><div role="row" class="x-tr x-th"><span></span><span></span>${th("title", "Task", "c-t")}${th("status", "Status", "c-s")}${th("high", "Priority", "c-p")}${th("due", "Due", "c-d")}${th("subs", "Subtasks", "c-n")}${th("tag", "Tags", "c-g")}</div>
    ${gs.map(([k, t, l]) => { const key = pg.grp + ":" + k, shut = pg.shut.has(key); const od = k === "over", h = `<button class="x-gr ${od ? "x-odh" : ""}" data-p="shut" data-v="${esc(key)}" aria-expanded="${!shut}">${icon(shut ? "chevR" : "chevD", 15)}${esc(t)} <span class="${od ? "" : "x-mut"}">${l.length}</span></button>`, rows = shut ? "" : l.map(row).join(""); return od ? lateBox(h, rows) : h + rows; }).join("") || nil("No tasks match.")}</div>
    ${n ? `<div class="x-act" role="toolbar" aria-label="Selected tasks"><b>${n} selected</b><button data-p="bulk-done">Mark Done</button><label>Set Due<input type="date" data-bulk="due" aria-label="Due date for selected tasks" autocomplete="off"></label><select data-bulk="status" aria-label="Status for selected tasks" autocomplete="off"><option value="">Set Status</option>${ST.map(s => `<option value="${s[0]}">${s[1]}</option>`).join("")}</select><select data-bulk="priority" aria-label="Priority for selected tasks" autocomplete="off"><option value="">Set Priority</option>${PRIOS.map(p => `<option value="${p}">${cap(p)}</option>`).join("")}</select><button data-p="bulk-x" aria-label="Clear selection" title="Clear selection">${icon("x", 15)}</button></div>` : ""}</div>`;
}

const projs = () => live().filter(i => isProject(i) && dayOk(i)).sort(byHigh);
const wsGroups = () => { const a = projs(); return ST.map(s => [s[1], a.filter(i => stx(i) === s)]).filter(g => g[1].length); };
const PROJ = {
  ws: () => `<div ${scr("ws", "x-wsl")}>${wsGroups().map(([t, l]) => `<h2>${t}</h2>${l.map(i => `<button class="x-wr ${ui.sel === i.id ? "on" : ""}" id="item-${esc(i.id)}" data-act="sel" data-id="${esc(i.id)}" aria-pressed="${ui.sel === i.id}"><span class="x-l2"><b>${ttl(i)}</b>${count(i)}</span>${i.due ? `<small class="${cls(i)}">${when(i)}</small>` : ""}</button>`).join("")}`).join("") || nil("No projects match.")}</div>`,
  pr() {
    const K = { prog: i => -pct(i), name: i => i.title.toLowerCase() }[pg.psort], a = projs(); if (K) a.sort((x, y) => K(x) < K(y) ? -1 : K(x) > K(y) ? 1 : 0);
    const gs = [["Under Way", i => dn(i) > 0], ["Not Started", i => subs(i).length && !dn(i)], ["No Subtasks Yet", i => !subs(i).length]].map(([t, fn]) => [t, a.filter(fn)]).filter(g => g[1].length);
    return `<div ${scr("pr", "x-pr")}>${gs.map(([t, l]) => `<h2>${t} <span class="x-mut">${l.length}</span></h2>${l.map(i => { const o = pg.ex.has(i.id), n = openSubs(i)[0], note = (i.notes || [])[0];
      return `<article class="x-pj4 ${dn(i) ? "" : "x-idle"}" id="item-${esc(i.id)}"><div class="ln">${dn(i) ? `<span class="pc">${pct(i)}<small>%</small></span>` : ""}<div class="tx">${open(i, ttl(i), "x-cut")}<span class="nx x-cut">${n ? "Next: " + esc(line(n[0])) : note ? esc(plain(note.text).split("\n")[0]) : ""}</span></div>${dueChip(i, "Due ")}${exBtn(i, prog(i) || "Add")}${dn(i) ? bar(i) : ""}</div>${o ? `<div class="in">${allSubs(i)}${addBox(i)}</div>` : ""}</article>`; }).join("")}`).join("") || nil("No projects match.")}</div>`;
  },
  sh: () => `<div ${scr("sh", "x-sh")}>${projs().map(i => { const n = (i.notes || []).at(-1), os = openSubs(i), fl = files(i);
    return `<article class="x-pn" id="item-${esc(i.id)}"><header>${open(i, ttl(i))}<span class="x-tags">${tagDotsX(i)}</span><span>${statusSel(i)}</span><span>${dueChip(i, "Due ")}</span><span class="cnt">${prog(i)}</span></header>${dn(i) ? bar(i) : ""}<div class="bd"><section>${os.slice(0, 3).map(x => stepRow(i, x)).join("")}<div class="x-ft">${os.length > 3 ? `<button class="x-more" data-p="open" data-id="${esc(i.id)}">${os.length - 3} more</button>` : ""}${addBox(i)}</div></section><section><h3>${n ? "Latest note" + (n.date ? ", " + noteDay(n.date) : "") : fl ? "Files" : "Notes and files"}</h3>${n ? `<div class="nt">${esc(plain(n.text))}</div>` : ""}${fl}${n || fl ? "" : `<span class="x-mut">None yet.</span>`}</section></div></article>`; }).join("") || nil("No projects match.")}</div>`
};

const calItems = () => allItems().filter(i => i.due && pass(i) && (!isDone(i) || pg.fin));
const calDay = d => calItems().filter(i => i.due === d).sort((a, b) => isDone(a) - isDone(b) || byHigh(a, b));
const overList = () => calItems().filter(late).sort(byDue);
const overBlock = d => { const o = d === T ? overList() : []; return o.length ? lateBox(`<h3 class="x-odh">Overdue <span>${o.length}</span></h3>`, o.map(dayTask).join("")) : ""; };
const dayPanel = x => { const l = calDay(pg.cday); return `<aside ${scr("day", "x-side x-dp")}><div class="x-dayh"><h2>${dname(pg.cday)}</h2>${x ? `<span class="sp"></span>${ib("side", "x", "Close this day")}` : ""}</div>${l.map(dayTask).join("") || nothingOn(pg.cday, "cday")}${overBlock(pg.cday)}</aside>`; };
const calRange = () => { if (pg.cv === "month") return f(pg.cmon, { month: "long", year: "numeric" }); if (pg.cv === "endless") return "All Weeks"; const a = pg.cfrom, e = addDays(a, +pg.cv - 1); return `${f(a, MD)} to ${f(e, a.slice(0, 7) === e.slice(0, 7) ? { day: "numeric" } : MD)}`; };
const calNav = () => { const end = pg.cv === "endless"; return (end ? "" : ib("mv", "chevL", "Earlier", `data-v="-1"`)) + `<button class="x-btn" data-p="mv" data-v="0">Today</button>` + (end ? "" : ib("mv", "chevR", "Later", `data-v="1"`)); };
const CAL = {
  month() {
    const s = sun(pg.cmon), items = calItems(), fit = fitBars(56 + pg.barH + 32);
    return `<div class="x-c1 ${ui.sel ? "solo" : ""}"><div class="x-cal"><div class="x-mg"><div class="x-wd">${wkNames()}</div>${[...Array(6)].map((_, w) => weekBars(items, addDays(s, w * 7), { fit, mon: pg.cmon, days: true })).join("")}</div></div>${ui.sel ? "" : dayPanel()}</div>`;
  },
  endless() {
    const s = addDays(sun(T), -56), items = calItems(), last = items.reduce((m, i) => i.due > m ? i.due : m, T), n = Math.min(112, Math.max(26, Math.ceil(diff(s, last) / 7) + 2));
    const months = []; for (let w = 0; w < n; w++) { const a = addDays(s, w * 7); if (!w || seven(a).some(d => d.endsWith("-01"))) months.push([addDays(a, 6), []]); months.at(-1)[1].push(a); }
    return `<div class="x-c1 ${pg.side && !ui.sel ? "" : "solo"}"><div class="x-cal"><div ${scr("endless", "x-c2")} id="x-end"><div class="x-wd"><span></span>${wkNames()}</div>${months.map(([e, l]) => `<section class="x-mth"><div class="mn">${f(e, { month: "short" })}<small>${e.slice(0, 4)}</small></div><div>${l.map(a => `<div class="x-wk ${a === sun(T) ? "now" : ""}" data-w="${a}">${weekBars(items, a, { fit: 99, solid: true, days: true })}</div>`).join("")}</div></section>`).join("")}</div></div>${pg.side && !ui.sel ? dayPanel(true) : ""}</div>`;
  },
  days() {
    const n = +pg.cv, ds = seven(pg.cfrom).slice(0, n);
    return `<div class="x-cal"><div class="x-nd" style="--n:${n}">${ds.map(d => { const l = calDay(d), k = l.filter(i => !isDone(i)).length, o = d === T ? overList().length : 0;
      return `<section ${scr("d" + d, `x-d ${d === T ? "td" : ""} ${d < T ? "pst" : ""}`)} data-pdrop="${d}" aria-label="${longDay(d)}"><header><b>${+d.slice(8)}</b><span>${d === T ? "Today" : f(d, { weekday: "long" })}<small class="${k || o ? "has" : ""}">${[k ? k + " due" : "", o ? `<span class="x-red">${o} overdue</span>` : ""].filter(Boolean).join(", ") || "Nothing due"}</small></span></header>${l.map(dayTask).join("")}${overBlock(d)}</section>`; }).join("")}</div></div>`;
  }
};
const calBody = () => (CAL[pg.cv] || CAL.days)();

const was = { closesPanel, render, topbar, todayBanner, content, activeFilters, inspector, todayLeft };
todayLeft = tasks => PHONE.matches ? was.todayLeft(tasks) : tasks.filter(i => !isDone(i) && i.due && i.due <= addDays(today(), 6)).length;
todayBanner = tasks => active() ? weekHead() : phNew() ? mHead() : was.todayBanner(tasks);
topbar = (tasks, ideas) => {
  if (phNew()) return ui.view === "projects" ? pHead() : ui.view === "cal" ? cHead() : tHead();
  if (!active()) return was.topbar(tasks, ideas);
  if (ui.view === "list") return head("Tasks", String(tasks.filter(i => !isDone(i)).length));
  if (ui.view === "projects") return head("Projects", String(ideas.filter(i => !isDone(i)).length));
  return head("Calendar", calRange(), calNav(), true);
};
activeFilters = () => phNew() ? "" : !active() ? was.activeFilters() : chips();
content = (tasks, ideas) => phNew() ? (ui.view === "list" ? tBody() : ui.view === "projects" ? pBody() : ui.view === "cal" ? cBody() : mBody()) : !active() ? was.content(tasks, ideas) : ui.view === "today" ? WEEK[pg.wk]() : ui.view === "list" ? tasksPage() : ui.view === "projects" ? PROJ[pg.pv]() : calBody();
const noteDay = d => f(d, d.slice(0, 4) === T.slice(0, 4) ? MD : { ...MD, year: "numeric" });
const SUBS = 5;
function facts(i) {
  const id = esc(i.id), ro = i._ro, who = esc(i.title);
  const fact = (k, l, v, c = "") => `<div class="fact f-${k} ${c}"><dt>${l}</dt><dd>${v}</dd></div>`;
  const pick = (l, shown, attr, opts, cur) => ro ? shown : `<label class="x-ed">${shown}${icon("chevD", 12)}<select ${attr} data-id="${id}" aria-label="${l} of ${who}" autocomplete="off">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const none = `<span class="faint">None</span>`;
  const date = (k, l) => { const v = i[k] ? esc(f(i[k], { weekday: "short", ...(i[k].slice(0, 4) === T.slice(0, 4) || Math.abs(diff(T, i[k])) < 180 ? MD : { ...MD, year: "numeric" }) })) : none; return ro ? v : `<button class="x-ed" data-p="dp" data-v="${k}" data-id="${id}" aria-haspopup="dialog" aria-expanded="${pg.pop?.dp === k}" aria-label="${l}: ${i[k] ? esc(f(i[k], { weekday: "long", ...MD })) : "none"}">${v}</button>`; };
  const tags = (i.tags || []).map(t => `<span class="tag" style="--h:${hue(t)}">${esc(t)}${ro ? "" : `<button class="x" data-act="tag-del" data-id="${id}" data-tag="${esc(t)}" title="Remove tag" aria-label="Remove tag ${esc(t)}">×</button>`}</span>`).join("")
    + (ro ? "" : ui.tagAdd === i.id ? `<input class="tag-input" data-tagadd="${id}" list="alltags" placeholder="Tag, then Enter" aria-label="New tag" autocomplete="off">` : `<button class="x-ed x-tagadd" data-act="tag-add" data-id="${id}" title="Add a tag" aria-label="Add a tag">${(i.tags || []).length ? icon("plus", 13) : none}</button>`);
  const p = prioOf(i);
  return `<section class="isec idet" aria-label="Details"><dl class="facts">
    ${fact("type", "Type", pick("Type", kindWord(i), `data-pf="kind"`, [["", "Task"], ["project", "Project"]], isProject(i) ? "project" : ""))}
    ${fact("status", "Status", pick("Status", `<span class="cdot" style="--sc:${sc(i.status)}"></span>${esc(tc(i.status || "open"))}`, `data-field="status"`, STATUSES.map(x => [x, tc(x)]), i.status || "open"))}
    ${fact("priority", "Priority", pick("Priority", esc(cap(p)), `data-pf="priority"`, PRIOS.map(x => [x, cap(x)]), p), p === "high" ? "hot" : "")}
    ${fact("start", "Start", date("day", "Start"))}
    ${fact("due", "Due", date("due", "Due"), late(i) ? "hot" : "")}
    ${fact("tags", "Tags", tags || none)}</dl></section>`;
}
function tidy(h, i) {
  const dates = s => s.replace(/\b\d{4}-\d\d-\d\d\b/g, noteDay);
  h = h.replace(/<section class="isec idet">[\s\S]*?<\/section>/, "").replace(/<div class="nw"><b>[^<]*<\/b><span>[^<]*<\/span>/g, dates).replace(/<div class="istamp">[^<]*/, dates);
  let name = ""; h = h.replace(/<div class="ihead">([\s\S]*?)<\/div>/, (_, t) => { name = t; return ""; });
  h = h.replace(/<div class="itop">([\s\S]*?)<div class="ichips">[\s\S]*?<\/div><span class="sp"><\/span>([\s\S]*?)<\/div>/, (_, act, end) => `<div class="itop">${i._ro ? "" : ck(i)}<div class="ihead">${name}</div>${end.replace(/(data-act="handoff"[^>]*)>([\s\S]*?) Handoff<\/button>/, '$1 aria-label="Handoff">$2</button>')}</div>${facts(i)}`);
  if (!i._ro && !mdLinks(i).length && !fileLinks(i).length) {
    const two = [...h.matchAll(/<section class="isec ilinks">[\s\S]*?<\/section>/g)].map(m => m[0]);
    if (two.length === 2) h = h.replace(two[1], "").replace(two[0], () => `<div class="isec ilinks x-two">${two.map(s => s.replace("isec ilinks", "x-lk")).join("")}</div>`);
  }
  const n = subs(i).length, d = dn(i), left = openSubs(i).slice(SUBS).map(x => x[1]);
  if (pg.subN.id === i.id && n > pg.subN.n) pg.all.add(i.id); pg.subN = { id: i.id, n };
  const cut = left.length > 1, every = pg.all.has(i.id), o = pg.sd.has(i.id);
  if (cut && !every) for (const k of left) if (!(ui.clEdit?.id === i.id && ui.clEdit.k === k)) h = h.replace(`<div class="cl-row " data-clrow="${k}"`, `<div class="cl-row x-late" data-clrow="${k}"`);
  const more = (cut ? `<button class="x-more x-sa" data-p="sa" data-id="${esc(i.id)}" aria-expanded="${every}">${every ? "Show Fewer" : `Show ${left.length} More`}</button>` : "") + (d ? `<button class="x-more x-sd" data-p="sd" data-id="${esc(i.id)}" aria-expanded="${o}">${o ? "Hide" : "Show"} ${d} Done</button>` : "");
  return h.replace('<div class="cl">', () => `<div class="cl ${d && !o ? "x-fold" : ""}">${more}`);
}
inspector = () => {
  const i = ui.sel && allItems().find(x => x.id === ui.sel);
  if (PHONE.matches && i && !i._ro) return oPage(i);
  if (PHONE.matches || (!i && !active())) return was.inspector();
  if (!i) return "";
  const edge = !active() ? "" : pg.mode ? grip("ws") : ui.view === "today" ? `<div class="pane-h" data-paneh title="Drag to resize. Double-click to reset."></div>` : "";
  return edge + tidy(was.inspector(), i).replace('<section class="isec isteps">', s => (pg.mode === "ws" ? grip("sub") : "") + s);
};

const wasNew = newPop; newPop = () => PHONE.matches ? wasNew() : wasNew().replace("<label>Do On<", "<label>Start<").replace(/<div class="pop-row two">(<label>Status(?:(?!<\/label>)[\s\S])*<\/label>)<label>Repeats(?:(?!<\/label>)[\s\S])*<\/label>/, '<div class="pop-row two">$1');

const beside = () => ui.view === "projects" && pg.pv === "ws" && "ws";
function pickBeside() {
  const b = active() && beside();
  if (pg.mode && pg.mode !== b && ui.sel === pg.auto[pg.mode]) ui.sel = null;
  pg.mode = b || "";
  if (!b) return;
  const ids = wsGroups().flatMap(g => g[1]).map(i => i.id);
  const keep = [ui.sel, pg.auto[b]].find(x => x && ids.includes(x)); ui.sel = pg.auto[b] = keep || ids[0] || null;
}
const focusKey = el => el.id ? "#" + CSS.escape(el.id) : ["p", "act", "pf", "flt", "id", "k", "d", "v"].filter(k => el.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join("");
render = function () {
  sync();
  const go = active(), b = document.body.classList;
  if (ui.pop === "new" && pg.popWas !== "new" && go) {
    if (ui.nf.due === pg.preDue) ui.nf.due = "";
    pg.preDue = ""; const d = ui.view === "today" ? pg.day || WK[0] : ui.view === "cal" ? pg.cday : "";
    if (d && !ui.nf.due) ui.nf.due = pg.preDue = d < T ? T : d;
  }
  pg.popWas = ui.pop;
  if (ui.view !== "today") { pg.day = ""; pg.wkOff = 0; }
  if (ui.view !== "cal") { pg.side = false; pg.jump = true; }
  if (ui.view !== "list") pg.pick.clear(); else if (pg.pick.size) { const ok = new Set(allItems().filter(i => !isDone(i)).map(i => i.id)); for (const x of [...pg.pick]) if (!ok.has(x)) pg.pick.delete(x); }
  if (go) ui.hideProj = false;
  pickBeside();
  b.toggle("pgs", go); b.toggle("x-beside", go && !!pg.mode); b.toggle("x-split", go && (ui.view === "list" || roomy())); b.toggle("x-list", go && ui.view === "list"); b.toggle("x-ws", go && pg.mode === "ws");
  const pos = {}; for (const e of document.querySelectorAll("[data-scr]")) pos[e.dataset.scr] = [e.scrollTop, e.scrollLeft];
  for (const k of ["today:side", "cal:day"]) if (pos[k]) pg.sideAt[k] = pos[k]; else if (pg.sideAt[k]) pos[k] = pg.sideAt[k];
  const a = document.activeElement, key = a && a !== document.body && a.closest?.(".x-head, .main, .idet") ? focusKey(a) : "", caret = key && a.matches("input:not([type=date])") ? a.selectionStart : null;
  const typed = /^m-(new|q|sub|osub|note|e[a-z]+)$/.test(document.activeElement?.id || "") ? [document.activeElement.selectionStart, document.activeElement.id] : null;
  if (phNew() && op.id !== (ui.sel || "")) Object.assign(op, { done: false, menu: false, ask: false, del: false, sub: "", note: "" });
  const deep = PHONE.matches ? [["pane", op.id], ["m-fb", ed?.key]].map(([c, k]) => [c, k, document.querySelector(".app.phone ." + c)?.scrollTop || 0, was.at?.[c]]) : [];
  was.render(); document.body.classList.toggle("m-today", phNew());
  if (phNew()) { op.id = ui.sel || ""; if (ed) document.querySelector(".app.phone")?.insertAdjacentHTML("beforeend", ePage()); if (!ui.sel && !ed && !mob.add) document.querySelector(".app.phone")?.style.setProperty("--kb", "0px"); }
  was.at = { pane: op.id, "m-fb": ed?.key };
  for (const [c, , y, k] of deep) { const e = document.querySelector(".app.phone ." + c); if (e && k && was.at[c] === k) e.scrollTop = y; }
  if (phNew() && ui.view === "cal") { if (was.view !== "cal") goDay(T); } was.view = phNew() ? ui.view : "";
  if (typed) mFocus(...typed);
  if (!go) { if (!pg.pop?.dp) pg.pop = null; return drawPop(); }
  const bh = $(".x-chips")?.offsetHeight || 0; if (bh !== pg.barH) { pg.barH = bh; if ($(".x-mg")) return render(); }
  if (ui.view === "today" && ui.inspW) $(".win")?.style.setProperty("--insp-w", ui.inspW + "px");
  for (const e of document.querySelectorAll("[data-scr]")) if (pos[e.dataset.scr]) [e.scrollTop, e.scrollLeft] = pos[e.dataset.scr];
  if (pg.wsW) $(".win")?.style.setProperty("--xw", pg.wsW + "px"); if (pg.subW) $(".win")?.style.setProperty("--xq", pg.subW + "%");
  const nk = roomy() && ui.view !== "cal" ? ui.view + pg.pv : ""; if (nk !== pg.nxKey) { pg.nxKey = nk; pg.nxSel = null; }
  if (nk) { const id = ui.sel || pg.nxSel; if (id && ui.sel !== pg.nxSel) document.querySelector(steps() ? `.x-nxm [data-pdrag="${CSS.escape(id)}"]` : "#item-" + CSS.escape(id))?.scrollIntoView({ block: "nearest" }); pg.nxSel = ui.sel; }
  const end = $("#x-end"); if (end && (pg.jump || !pos["cal:endless"])) { const w = end.querySelector(`[data-w="${sun(pg.cday)}"]`) || end.querySelector(".now"); if (w) end.scrollTop = w.offsetTop - end.querySelector(".x-wd").offsetHeight; pg.jump = false; }
  if (key && document.activeElement === document.body) { const e = document.querySelector(key); e?.focus({ preventScroll: true }); if (e && caret !== null) try { e.setSelectionRange(caret, caret); } catch {} }
  drawPop();
};
function drawDates() {
  const { dp, id, m, x, y } = pg.pop, i = allItems().find(q => q.id === id); if (!i || ui.sel !== id || PHONE.matches) { pg.pop = null; return; }
  const cur = i[dp] || "", e = document.createElement("div"), day = (d, t, c = "") => `<button data-p="dset" data-v="${dp}" data-id="${esc(id)}" data-d="${d}" class="${c} ${d && d === cur ? "on" : ""}" ${d ? `aria-label="${longDay(d)}" aria-pressed="${d === cur}"` : ""}>${t}</button>`;
  e.id = "x-pop"; e.className = "x-dp2"; e.setAttribute("role", "dialog"); e.setAttribute("aria-label", dp === "due" ? "Due date" : "Start date");
  e.innerHTML = `<div class="q">${Array.from({ length: 7 }, (_, k) => addDays(T, k)).map((d, k) => day(d, k ? f(d, { weekday: "short" }) + " " + +d.slice(8) : "Today")).join("")}${cur ? day("", "No Date") : ""}</div>
    <div class="h"><b>${f(m, { month: "long", year: "numeric" })}</b><button data-p="dmon" data-v="-1" title="Previous month" aria-label="Previous month">${icon("chevL", 15)}</button><button data-p="dmon" data-v="1" title="Next month" aria-label="Next month">${icon("chevR", 15)}</button></div>
    <div class="g">${[..."SMTWTFS"].map(w => `<span>${w}</span>`).join("")}${Array.from({ length: 42 }, (_, k) => addDays(sun(m), k)).map(d => d.slice(0, 7) === m.slice(0, 7) ? day(d, +d.slice(8), d === T ? "now" : "") : "<i></i>").join("")}</div>`;
  document.body.append(e); e.style.left = Math.max(8, Math.min(x, innerWidth - 8 - e.offsetWidth)) + "px"; e.style.top = Math.max(8, Math.min(y, innerHeight - 12 - e.offsetHeight)) + "px";
  if (pg.pop.fresh) { pg.pop.fresh = false; (e.querySelector(".g .on") || e.querySelector(".q button")).focus({ preventScroll: true }); }
}
function closePop() { $("#x-pop")?.remove(); }
function drawPop() {
  closePop(); if (!pg.pop) return;
  if (pg.pop.dp) return drawDates();
  const { d, v, x, y } = pg.pop, e = document.createElement("div"); e.id = "x-pop";
  e.innerHTML = `<h3>${v > d ? f(d, MD) + " to " + f(v, MD) : dname(d)}</h3>${spans(ui.view === "cal" ? calItems() : live().filter(i => i.due), d, v).map(([i]) => `<button class="x-cut" data-p="open" data-id="${esc(i.id)}">${ttl(i)}</button>`).join("")}`;
  document.body.append(e); e.style.left = Math.max(8, Math.min(x, innerWidth - 262)) + "px"; e.style.top = Math.max(8, Math.min(y, innerHeight - 12 - e.offsetHeight)) + "px";
}

const copy = x => JSON.parse(JSON.stringify(x));
function change(ids, fn, msg) {
  const old = {}, now = {};
  return mutate(d => { for (const id of ids) { const i = findItem(d, id); if (!i) continue; old[id] = copy(i); fn(i); touch(i); now[id] = copy(i); } }, "").then(() => {
    const k = Object.keys(now), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    if (!msg || !k.length || !k.every(id => same(findItem(own.data, id), now[id]))) return;
    showUndo({ fn: d => { for (const id of k) { const i = findItem(d, id); if (!i) continue; for (const p of new Set([...Object.keys(old[id]), ...Object.keys(now[id])])) if (!same(old[id][p], now[id][p])) { if (p in old[id]) i[p] = old[id][p]; else delete i[p]; } } } }, msg);
  });
}
const dayWord = d => d === T ? "today" : f(d, { weekday: "long", ...MD });
function setDue(id, d) {
  const i = allItems().find(x => x.id === id); if (!i || (i.due || "") === d) return;
  return change([id], x => { x.due = d; }, d ? `Now due ${dayWord(d)}${late(i) && d >= T ? ". No longer overdue." : ""}` : "Due date removed");
}
const names = ids => ids.length === 1 ? allItems().find(i => i.id === ids[0])?.title || "1 task" : ids.length + " tasks";
function bulkDone() {
  const ids = [...pg.pick], prev = {}, msg = names(ids) + " done"; pg.pick.clear();
  return mutate(d => { for (const id of ids) { const i = findItem(d, id); if (i && !isDone(i)) { prev[id] = i.status; completeItem(d, i); } } }, "").then(() => {
    const k = Object.keys(prev); if (!k.length || !k.every(id => findItem(own.data, id)?.status === "done")) return;
    showUndo({ fn: d => { for (const id of k) { const i = findItem(d, id); if (i && isDone(i)) reopenItem(d, i, prev[id]); } } }, msg);
  });
}
const flip = (s, v) => s.has(v) ? s.delete(v) : s.add(v);
const shutTask = () => { ui.sel = null; ui.confirm = null; ui.tagAdd = null; };

const mine = e => active() || (!PHONE.matches && !!e.target.closest?.(".pane .sheet, #x-pop, .win, .side"));
document.addEventListener("click", e => {
  if (!mine(e)) return;
  if (e.target.matches?.(".x-due input, .x-act input[type=date]")) { try { e.target.showPicker(); } catch {} return; }
  const el = e.target.closest?.("[data-p]");
  let redraw = false; const had = pg.pop;
  if (pg.pop && !e.target.closest("#x-pop")) { pg.pop = null; redraw = true; }
  if (!el || el.disabled) { if (redraw) render(); return; }
  const { p, id, d, v } = el.dataset;
  switch (p) {
    case "open": { const same = ui.sel === id && !pg.mode; pg.pop = null; shutTask(); if (!same) ui.sel = id; break; }
    case "ex": flip(pg.ex, id); break;
    case "sd": flip(pg.sd, id); break;
    case "sa": flip(pg.all, id); break;
    case "dp": { if (had?.dp === v) { pg.pop = null; break; } const q = el.getBoundingClientRect(), i = allItems().find(q => q.id === id); pg.pop = { dp: v, id, m: month1(i?.[v] || T), x: q.left - 8, y: q.bottom + 5, fresh: true }; break; }
    case "dmon": { pg.pop.m = addMonth(pg.pop.m, +v); render(); return void document.querySelector(`#x-pop [data-p=dmon][data-v="${v}"]`)?.focus(); }
    case "dset": { pg.pop = null; render(); document.querySelector(`.pane [data-p=dp][data-v="${v}"]`)?.focus({ preventScroll: true }); if (v === "due") return void setDue(id, d); if ((allItems().find(q => q.id === id)?.day || "") === d) return; return void change([id], q => { q.day = d; }, d ? "Starts " + dayWord(d) : "Start date removed"); }
    case "due": return void setDue(id, d);
    case "hi": { const i = allItems().find(x => x.id === id), to = high(i) ? "normal" : "high"; return void change([id], x => { x.priority = to; }, cap(to) + " priority"); }
    case "clr": ui.statuses.clear(); ui.prios.clear(); ui.tags.clear(); ui.dueDays.clear(); ui.q = ""; pg.kind = ""; pg.noTag = false; break;
    case "unf": pg[v] = v === "noTag" ? false : ""; break;
    case "wk": pg.wk = v; pg.day = ""; shutTask(); break;
    case "nshut": flip(pg.shutT, id); pg.allT.delete(id); break;
    case "nall": flip(pg.allT, id); break;
    case "exall": for (const i of week()) if (subs(i).length) v ? pg.ex.add(i.id) : pg.ex.delete(i.id); break;
    case "wko": pg.wkOff = +v; pg.day = ""; ui.dueDays.clear(); shutTask(); break;
    case "day": pg.day = pg.day === d ? "" : d; shutTask(); break;
    case "goday": pg.day = d; break;
    case "day-x": pg.day = ""; break;
    case "wsort": pg.wdir = pg.wsort === v ? -pg.wdir : 1; pg.wsort = v; saveTable(); break;
    case "kind": pg.kind = v; break;
    case "col": if (ui.view === "list") { flip(pg.thide, v); if (pg.thide.has(pg.sort)) { pg.sort = "due"; pg.dir = 1; } } else { flip(pg.hide, v); if (pg.hide.has(pg.wsort)) { pg.wsort = "due"; pg.wdir = 1; } } saveTable(); break;
    case "grp": pg.grp = v; saveTable(); break;
    case "sort": pg.dir = pg.sort === v ? -pg.dir : 1; pg.sort = v; saveTable(); break;
    case "shut": flip(pg.shut, v); break;
    case "pick": flip(pg.pick, id); break;
    case "bulk-x": pg.pick.clear(); break;
    case "bulk-done": return void bulkDone();
    case "pv": pg.pv = v; if (v !== "ws") shutTask(); break;
    case "psort": pg.psort = v; break;
    case "fin": pg.fin = !!v; break;
    case "side": pg.side = false; break;
    case "cday": pg.cday = d; pg.moved = false; pg.side = true; shutTask(); if (pg.cv === "month" && d.slice(0, 7) !== pg.cmon.slice(0, 7) && el.classList.contains("x-next")) pg.cmon = month1(d); break;
    case "cv": { const at = pg.cv === "month" && pg.moved && pg.cday.slice(0, 7) !== pg.cmon.slice(0, 7) ? pg.cmon : pg.cday; pg.moved = false; pg.cday = pg.cfrom = at; pg.cmon = month1(at); pg.cv = v; pg.side = false; pg.jump = true; shutTask(); break; }
    case "mv": if (!+v) { pg.cday = pg.cfrom = T; pg.cmon = month1(T); pg.jump = true; pg.moved = false; } else if (pg.cv === "month") { pg.cmon = addMonth(pg.cmon, +v); pg.moved = true; } else pg.cday = pg.cfrom = addDays(pg.cfrom, +pg.cv * +v); break;
    case "more": { const r = el.getBoundingClientRect(); pg.pop = { d, v, x: r.left, y: r.top - 20 }; break; }
    default: return;
  }
  render();
});
document.addEventListener("change", e => {
  if (!mine(e)) return;
  const el = e.target, { pf, id, flt, bulk } = el.dataset || {}, v = el.value;
  if (flt) { setFilter(flt, v); return render(); }
  const badDate = el.type === "date" && v && v < "2000";
  if (bulk) {
    if (!v || badDate) return; const ids = [...pg.pick]; pg.pick.clear();
    return void change(ids, i => { i[bulk] = v; }, `${names(ids)}: ${bulk === "due" ? "now due " + dayWord(v) : bulk === "status" ? stx({ status: v })[1].toLowerCase() : v + " priority"}`);
  }
  if (!pf || badDate) return;
  if (pf === "due") return void setDue(id, v);
  if (pf === "day") return void change([id], i => { i.day = v; }, v ? "Starts " + dayWord(v) : "Start date removed");
  if (pf === "kind") return void change([id], i => { if (v) i.kind = v; else delete i.kind; }, v ? "Now a project" : "Now a task");
  if (pf === "tag") return void change([id], i => { i.tags = v ? [v] : []; }, v ? "Tag: " + v : "Tag removed");
  if (pf === "status") return void change([id], i => { i.status = v; }, "Moved to " + stx({ status: v })[1]);
  if (pf === "priority") return void change([id], i => { i.priority = v; }, cap(v) + " priority");
});
document.addEventListener("input", e => { const id = e.target.dataset?.padd; if (id) pg.draft[id] = e.target.value; });
let escBusy = false;
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !pg.pop?.dp) return;
  const k = pg.pop.dp; e.stopPropagation(); e.preventDefault(); pg.pop = null; render(); document.querySelector(`.pane [data-p=dp][data-v="${k}"]`)?.focus({ preventScroll: true });
}, true);
document.addEventListener("keydown", e => { escBusy = !!(ui.pop || ui.md || (ui.sel && !pg.mode)); }, true);
document.addEventListener("keydown", e => {
  if (!active()) return;
  const id = e.target.dataset?.padd;
  if (id && e.key === "Enter") {
    e.preventDefault(); const text = e.target.value.trim(); if (!text) return; delete pg.draft[id]; e.target.value = "";
    return void mutateItem(id, d => { const i = findItem(d, id); if (i) { (i.checklist ??= []).push({ text, done: false }); touch(i); } }, "Subtask added");
  }
  if (id && e.key === "Escape") { delete pg.draft[id]; e.target.value = ""; return e.target.blur(); }
  if (e.key !== "Escape" || escBusy) return;
  if (pg.pop) { pg.pop = null; return render(); }
  if (e.target.matches?.("input, select, textarea")) return;
  if (pg.pick.size) pg.pick.clear(); else if (pg.day) pg.day = ""; else if (pg.side && pg.cv === "endless") pg.side = false; else return;
  render();
});

let downAt = null;
document.addEventListener("mousedown", e => { downAt = e.target; }, true);
closesPanel = t => {
  if (PHONE.matches) return false;
  if (!active() || !roomy()) return was.closesPanel(t);
  if (!t?.closest?.(".win, .side") || t.closest(".pane, .pop, .popwrap, a, button, input, select, textarea, label") || downAt?.closest?.(".pane")) return false;
  if ([...document.querySelectorAll(".pane .icomp textarea, .pane .cl-add")].some(x => x.value.trim())) return false;
  const s = window.getSelection?.(); return !(s && !s.isCollapsed && String(s).trim());
};

let sz = null, ate = false;
const keepW = () => { keep("week-side", pg.sideW || null); keep("ws-list", pg.wsW || null); keep("ws-sub", pg.subW || null); keep("week-cols", pg.colW); };
document.addEventListener("pointerdown", e => {
  ate = false; const h = e.target.closest?.("[data-xsz]"); if (!h || e.button !== 0 || !active()) return;
  e.preventDefault(); const [k, c] = h.dataset.xsz.split(":");
  sz = { k, c, x: e.clientX, w: c ? h.closest("th").offsetWidth : 0, on: false }; document.body.classList.add("pane-sizing");
});
document.addEventListener("pointermove", e => {
  if (!sz || (!sz.on && Math.abs(e.clientX - sz.x) < 3)) return;
  if (!sz.on) { sz.on = true; if (sz.c) { pg.colW = { ...pg.colW }; for (const h of document.querySelectorAll(".x-table th[data-c]")) pg.colW[h.dataset.c] = h.offsetWidth; render(); } }
  const lim = (v, lo, hi) => Math.round(Math.max(lo, Math.min(hi, v)));
  if (sz.k === "side") { const n = $(".x-nx"); if (!n) return; const r = n.getBoundingClientRect(); pg.sideW = lim(r.right - e.clientX, r.width <= 900 ? 280 : 312, r.width - 380); n.style.setProperty("--xs", pg.sideW + "px"); }
  else if (sz.k === "ws") { const n = $(".win"); if (!n) return; const r = n.getBoundingClientRect(); pg.wsW = lim(e.clientX - r.left, 230, r.width - 480); n.style.setProperty("--xw", pg.wsW + "px"); }
  else if (sz.k === "sub") { const n = $(".pane > .sheet"); if (!n) return; const c = getComputedStyle(n), l = parseFloat(c.paddingLeft), w = n.clientWidth - l - parseFloat(c.paddingRight); pg.subW = Math.max(30, Math.min(72, Math.round(1000 * (e.clientX - n.getBoundingClientRect().left - l) / w) / 10)); $(".win").style.setProperty("--xq", pg.subW + "%"); }
  else { const n = $(".x-table"); if (!n) return; pg.colW[sz.c] = lim(sz.w + e.clientX - sz.x, CMIN[sz.c] || 64, 1200); const q = n.querySelector(`col[data-c="${sz.c}"]`); if (q) q.style.width = pg.colW[sz.c] + "px"; n.style.minWidth = tableW([...n.querySelectorAll("col[data-c]")].map(x => x.dataset.c)) + "px"; }
});
const endSize = () => { if (!sz) return; ate = sz.on; setTimeout(() => { ate = false; }, 50); if (sz.on) keepW(); sz = null; document.body.classList.remove("pane-sizing"); };
document.addEventListener("pointerup", endSize); document.addEventListener("pointercancel", endSize);
window.addEventListener("click", e => { if (ate) { ate = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener("dblclick", e => { const k = e.target.closest?.("[data-xsz]")?.dataset.xsz; if (!k) return; if (k === "side") pg.sideW = 0; else if (k === "ws") pg.wsW = 0; else if (k === "sub") pg.subW = 0; else pg.colW = null; keepW(); render(); });

const zone = e => e.target.closest?.("[data-pdrop]") || document.elementsFromPoint(e.clientX, e.clientY).find(x => x.matches("[data-pdrop]"));
const unmark = z => document.querySelectorAll(".x-over").forEach(x => x !== z && x.classList.remove("x-over"));
document.addEventListener("dragstart", e => {
  const x = e.target.closest?.("[data-pdrag]"); if (!x) return;
  pg.drag = x.dataset.pdrag; ui.dragging = true; e.dataTransfer.setData("text/x-task", pg.drag); e.dataTransfer.effectAllowed = "move";
  requestAnimationFrame(() => x.classList.add("dragging"));
});
document.addEventListener("dragover", e => { if (!pg.drag) return; const z = zone(e); unmark(z); if (z) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; z.classList.add("x-over"); } });
document.addEventListener("drop", e => {
  if (!pg.drag) return; const z = zone(e), id = pg.drag; if (!z) return;
  e.preventDefault(); pg.drag = null; ui.dragging = false; unmark();
  if (z.dataset.pdrop < T) return toast("That day has passed");
  setDue(id, z.dataset.pdrop);
});
document.addEventListener("dragend", () => { if (!pg.drag && !document.querySelector("[data-pdrag].dragging")) return; pg.drag = null; ui.dragging = false; unmark(); document.querySelectorAll("[data-pdrag].dragging").forEach(x => x.classList.remove("dragging")); if (ui.pendingRender) { ui.pendingRender = false; render(); } });

const mob = { strip: false, wk: 0, day: "", open: new Set(), all: new Set(), add: false, text: "", due: "" };
const phNew = () => PHONE.matches && !!own.data && ["today", "list", "projects", "cal"].includes(ui.view);
const mDays = w => seven(addDays(sun(T), w * 7)), pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const mName = d => d === T ? "Today" : d === addDays(T, 1) ? "Tomorrow" : longDay(d);
const mOpen = () => allItems().filter(i => !isDone(i) && i.due), mOn = d => mOpen().filter(i => i.due === d).sort(byHigh);
const mRange = w => { const [a, , , , , , b] = mDays(w); return `${f(a, MD)} – ${a.slice(0, 7) === b.slice(0, 7) ? +b.slice(8) : f(b, MD)}`; };
const mTitle = () => mob.wk === 0 ? "This Week" : mob.wk === 1 ? "Next Week" : mob.wk === -1 ? "Last Week" : mRange(mob.wk);
function mTask(i, dated = false) {
  const id = esc(i.id), all = openSubs(i), o = mob.open.has(i.id), cut = mob.all.has(i.id) || all.length < 8 ? all : all.slice(0, 6), more = all.length - cut.length;
  const tap = subs(i).length ? `data-m="tog" aria-expanded="${o}"` : `data-m="task"`;
  return `<div class="m-t ${o ? "op" : ""}"><div class="m-r"><button class="m-ck" data-act="toggle" data-id="${id}" aria-label="Mark done: ${esc(i.title)}"><i></i></button>
    <button class="m-n" ${tap} data-id="${id}"><span>${hiDotX(i)}${esc(i.title)}</span>${late(i) ? `<small>${when(i)}</small>` : dated && i.due ? `<small class="d">${i.due === T || i.due === ROLL[1] ? mName(i.due) : f(i.due, { weekday: "short", ...MD })}</small>` : ""}</button>
    ${subs(i).length ? `<button class="m-p" ${tap} data-id="${id}" aria-label="Subtasks of ${esc(i.title)}, ${dn(i)} of ${subs(i).length} done"><span>${dn(i)}/${subs(i).length}<u><s style="width:${pct(i)}%"></s></u></span>${icon("chevD", 18)}</button>` : ""}</div>
    ${o ? `<div class="m-s">${cut.map(([s, k]) => `<button class="m-st" data-m="sub" data-id="${id}" data-k="${k}"><i></i><span>${esc(line(s))}</span></button>`).join("") || `<p>All subtasks are done.</p>`}${more ? `<button class="m-more" data-m="all" data-id="${id}">${more} more</button>` : ""}<button class="m-more" data-m="task" data-id="${id}">Open Task</button></div>` : ""}</div>`;
}
const mSec = (t, l, red) => l.length ? `<section class="m-sec ${red ? "od" : ""}"><h2>${t}<em>${pl(l.length, "task")}</em></h2>${l.map(i => mTask(i)).join("")}</section>` : "";
function mBody() {
  const none = t => `<p class="m-none">${t}</p>`, day = d => mSec(mName(d), mOn(d), d < T);
  if (mob.day) return day(mob.day) || `<section class="m-sec"><h2>${mName(mob.day)}</h2>${none("Nothing due.")}</section>`;
  if (mob.wk) return mDays(mob.wk).map(day).join("") || none(`Nothing due ${mob.wk === 1 ? "next week" : "that week"}.`);
  return mSec("Overdue", mOpen().filter(late).sort(byDue), true) + ROLL.map(day).join("") || none("Nothing due. All caught up.");
}
function mStrip() {
  return `<div class="m-wk"><div class="m-wa"><button data-m="wk" data-v="-1" aria-label="Previous week">${icon("chevL", 22)}</button><b>${mRange(mob.wk)}</b><button data-m="wk" data-v="1" aria-label="Next week">${icon("chevR", 22)}</button></div><nav class="m-ds" aria-label="Days">${mDays(mob.wk).map(d => { const n = mOn(d).length;
    return `<button data-m="day" data-d="${d}" class="${d === T ? "now" : ""}" aria-pressed="${mob.day === d}" aria-label="${longDay(d)}, ${pl(n, "task")}"><small>${f(d, { weekday: "short" })}</small><b>${+d.slice(8)}</b><span class="${d < T ? "l" : ""}">${n ? `${n} ${d < T ? "late" : "due"}` : ""}</span></button>`; }).join("")}</nav></div>`;
}
const mKind = () => ui.view === "projects" ? "project" : "task";
function mAdd() {
  const q = [[T, "Today"], [addDays(T, 1), "Tomorrow"], [addDays(sun(T), 7), "Sunday"], ["", "No Date"]].filter((x, k, a) => a.findIndex(y => y[0] === x[0]) === k), own1 = !q.some(x => x[0] === mob.due);
  return `<div class="m-sc" data-m="shut"></div><form class="m-add" role="dialog" aria-label="New ${mKind()}"><div class="m-ch">${q.map(([d, l]) => `<button type="button" data-m="due" data-d="${d}" aria-pressed="${mob.due === d}">${l}</button>`).join("")}<label class="${own1 ? "on" : ""}">${own1 ? f(mob.due, MD) : icon("calendar", 18)}<input type="date" id="m-date" value="${mob.due}" aria-label="Another date"></label></div>
    <div class="m-in"><input id="m-new" autocomplete="off" enterkeyhint="done" placeholder="${mKind() === "project" ? "Project name" : "What needs doing?"}" aria-label="New ${mKind()}" value="${esc(mob.text)}"><button aria-label="Add">${icon("plus", 22)}</button></div><button type="button" class="m-fullb" data-m="full">Add More Details</button></form>`;
}
const mHead = () => `<header class="td-banner m-head"><div class="m-ti ${mob.strip ? "up" : ""}" role="button" tabindex="0" data-m="strip" aria-expanded="${mob.strip}"><h1 class="page-title">${mTitle()}</h1>${icon("chevD", 22)}</div><button class="m-plus" data-m="add" aria-label="New task">${icon("plus", 24)}</button></header>${mob.strip ? mStrip() : ""}${mob.add ? mAdd() : ""}`;
const mFocus = (at = 999, id = "m-new") => { const e = document.getElementById(id); if (e) { e.focus(); e.setSelectionRange(at, at); } };
const mScr = () => document.querySelector(".app.phone .main"), mTop = () => { const e = mScr(); if (e) e.scrollTop = 0; };
function mKeys() { const v = window.visualViewport, a = document.querySelector(".app.phone"); if (v && a) a.style.setProperty("--kb", Math.max(0, Math.round(a.getBoundingClientRect().bottom - v.offsetTop - v.height)) + "px"); }
for (const n of ["resize", "scroll"]) window.visualViewport?.addEventListener(n, () => (mob.add || ed || op.id) && mKeys());
let mDown = 0; document.addEventListener("pointerdown", () => { mDown = Date.now(); }, true);
document.addEventListener("click", e => {
  const el = phNew() && e.target.closest?.("[data-m]"); if (!el || eTap(el) || oTap(el) || cTap(el)) return;
  const { m, id, d, v, k } = el.dataset, g = fset();
  switch (m) {
    case "strip": if (Date.now() - mDown > 450) return; mob.strip = !mob.strip; mob.wk = 0; mob.day = ""; render(); return mTop();
    case "wk": mob.wk += +v; mob.day = ""; render(); return mTop();
    case "day": mob.day = mob.day === d ? "" : d; render(); return mTop();
    case "tog": flip(mob.open, id); mob.all.delete(id); break;
    case "all": mob.all.add(id); break;
    case "task": ui.sel = id; mob.all.delete(id); break;
    case "full": { const t = mob.text, due = mob.due; mob.add = false; mob.text = ""; eOpen(null, { title: t, due, kind: mKind() === "project" ? "project" : "" }); render(); return mFocus(999, "m-etitle"); }
    case "sub": { const text = allItems().find(i => i.id === id)?.checklist?.[k]?.text, to1 = !allItems().find(i => i.id === id)?.checklist?.[k]?.done, set = to => q => { const i = findItem(q, id), c = i?.checklist?.[k]; if (c && c.text === text) { c.done = to; touch(i); } };
      return void mutateItem(id, set(to1), "").then(() => { if (!!allItems().find(i => i.id === id)?.checklist?.[k]?.done === to1) showUndo({ fn: set(!to1) }, to1 ? "Subtask done" : "Subtask not done"); }); }
    case "add": mob.add = true; mob.due = ui.view === "cal" ? (d || (cal9.day >= T ? cal9.day : T)) : ui.view !== "today" ? "" : mob.day && mob.day >= T ? mob.day : T; render(); mKeys(); return mFocus();
    case "due": mob.due = d; render(); mKeys(); return mFocus();
    case "shut": mob.add = tk.flt = pj.flt = false; mob.text = ""; break;
    case "down": if (Date.now() - mDown > 450) return; tk.down = !tk.down; break;
    case "by": tk.by = v; keep("phone-grp", v); tk.shut = tShut(v); render(); return mTop();
    case "fold": flip(g.shut, v); break;
    case "find": g.find = !(g.find || g.q); g.q = ""; render(); if (g.find) mFocus(999, "m-q"); return;
    case "noq": g.q = ""; render(); return mFocus(999, "m-q");
    case "flt": g.flt = true; break;
    case "set": g[k] = v; render(); return mTop();
    case "clear": g.pri = g.kind = g.stat = g.tag = ""; break;
    case "page": pj.at = mScr()?.scrollTop || 0; pj.id = id; pj.done = false; pj.sub = ""; render(); return mTop();
    case "back": pj.id = ""; pj.sub = ""; render(); if (mScr()) mScr().scrollTop = pj.at; return;
    case "dn": pj.done = !pj.done; break;
  }
  render();
});
document.addEventListener("input", e => { if (e.target.id === "m-new") mob.text = e.target.value;
  if (e.target.id === "m-q") { fset().q = e.target.value; const c = document.querySelector(".app.phone .content"); if (c) c.innerHTML = ui.view === "projects" ? pBody() : tBody(); mTop(); }
  if (e.target.id === "m-sub") pj.sub = e.target.value;
  if (e.target.id === "m-osub") op.sub = e.target.value; if (e.target.id === "m-note") op.note = e.target.value; if (ed) eType(e.target); });
document.addEventListener("change", e => { if (e.target.id === "m-date" && e.target.value >= "2000") { mob.due = e.target.value; render(); mKeys(); mFocus(); } });
document.addEventListener("keydown", e => {
  if (!phNew()) return;
  if (e.key === "Enter" && e.target.id === "m-etitle") { e.preventDefault(); return e.target.blur(); }
  if (e.key === "Escape" && (mob.add || tk.flt || pj.flt)) { mob.add = tk.flt = pj.flt = false; mob.text = ""; render(); }
  if (e.key === "Enter" && e.target.matches?.(".m-ti")) { mDown = Date.now(); e.target.click(); }
});
document.addEventListener("submit", e => {
  if (e.target.matches?.(".m-find")) { e.preventDefault(); return document.activeElement?.blur(); }
  if (e.target.matches?.(".m-as")) { e.preventDefault(); return ed ? eAdd(e.target.dataset.t) : ui.sel ? oAdd() : pAdd(); }
  if (!e.target.matches?.(".m-add")) return; e.preventDefault();
  const title = mob.text.trim(), due = mob.due, proj = mKind() === "project"; if (!title) return mFocus();
  const x = { id: uid("i"), title, status: "open", tags: [], priority: "normal", day: "", due, link: "", notes: [], added: T, changed: T, ...(proj ? { kind: "project" } : {}) };
  mob.add = false; mob.text = ""; render();
  mutate(q => { q.items.push(x); }, "").then(() => {
    if (!allItems().some(i => i.id === x.id)) { mob.add = true; mob.text = title; mob.due = due; return render(); }
    showUndo({ fn: q => { q.items = q.items.filter(i => i.id !== x.id); } }, proj ? "Project added" : due ? `Added for ${mName(due)}` : ui.view === "list" ? "Added with no date" : "Added to Tasks with no date");
  });
});

const T_BY = [["date", "Date"], ["pri", "Priority"], ["stat", "Status"], ["tag", "Tag"]], tShut = by => new Set(by === "date" ? ["Later", "No Date"] : []);
const T_SET = { pri: ["Priority", [["", "Any"], ["high", "High"], ["normal", "Normal"]]], kind: ["Type", [["", "All"], ["t", "Tasks"], ["p", "Projects"]]], stat: ["Status", [["", "Any"], ...ST.map(x => [x[0], x[1]]).sort((a, b) => (b[0] === "open") - (a[0] === "open"))]] };
const tk = { by: "date", down: false, find: false, q: "", flt: false, pri: "", kind: "", stat: "", tag: "" };
if (T_BY.some(b => b[0] === kept("phone-grp"))) tk.by = kept("phone-grp"); tk.shut = tShut(tk.by);
const fset = () => ui.view === "projects" ? pj : tk;
const tOn = (g = fset()) => ["pri", "kind", "stat"].filter(k => g[k]).map(k => [k, T_SET[k][1].find(x => x[0] === g[k])[1] + (k === "pri" ? " priority" : "")]).concat(g.tag ? [["tag", g.tag]] : []);
const tTags = () => [...new Set(allItems().filter(i => !isDone(i) && (ui.view !== "projects" || isProject(i))).flatMap(i => i.tags || []).concat(fset().tag || []))].sort();
function tList(g = fset()) {
  const q = g.q.trim().toLowerCase();
  return allItems().filter(i => !isDone(i) && (g !== pj || isProject(i)) && (!g.pri || high(i) === (g.pri === "high")) && (!g.kind || isProject(i) === (g.kind === "p")) && (!g.stat || stx(i)[0] === g.stat) && (!g.tag || (i.tags || []).includes(g.tag))
    && (!q || [i.title, ...(i.tags || []), ...subs(i).map(s => s.text)].join(" ").toLowerCase().includes(q))).sort(byDue);
}
function tGroups() {
  const a = tList(), first = i => (i.tags || [])[0] || "";
  return ({
    date: () => [["Overdue", late], ["Next 7 Days", i => i.due >= T && i.due <= ROLL[6]], ["Later", i => i.due > ROLL[6]], ["No Date", i => !i.due]],
    pri: () => [["High", high, `<span class="x-hi"></span>`], ["Normal", i => !high(i)]],
    stat: () => ST.map(s => [s[1], i => stx(i) === s, `<span class="cdot" style="--sc:${sc(s[0])}"></span>`]),
    tag: () => [...tTags().map(t => [t, i => first(i) === t, tagLogo(t)]), ["No Tag", i => !first(i)]]
  })[tk.by]().map(([t, fn, m]) => [t, a.filter(fn), m || ""]).filter(g => g[1].length);
}
function tBody() {
  return tGroups().map(([t, l, m]) => { const shut = !tk.q.trim() && tk.shut.has(t);
    return `<section class="m-sec ${tk.by === "date" && t === "Overdue" ? "od" : ""} ${shut ? "shut" : ""}"><h2><button data-m="fold" data-v="${esc(t)}" aria-expanded="${!shut}">${icon("chevD", 18)}${m}<span>${esc(t)}</span><em>${pl(l.length, "task")}</em></button></h2>${shut ? "" : l.map(i => mTask(i, true)).join("")}</section>`; }).join("")
    || `<p class="m-none">${tk.q.trim() || tOn().length ? "Nothing matches." : "No tasks."}</p>`;
}
const tSeg = (l, m, opts, cur, k = "") => `<div class="m-seg" role="group" aria-label="${l}">${opts.map(([v, t]) => `<button data-m="${m}" ${k ? `data-k="${k}"` : ""} data-v="${esc(v)}" aria-pressed="${cur === v}">${esc(t)}</button>`).join("")}</div>`;
function tFilter() {
  const n = tList().length, g = fset();
  return `<div class="m-sc" data-m="shut"></div><div class="m-add m-flt" role="dialog" aria-label="Filter"><h2>Filter<button data-m="clear" ${tOn().length ? "" : "disabled"}>Clear</button></h2>${Object.entries(T_SET).filter(([k]) => g !== pj || k !== "kind").map(([k, [l, o]]) => `<h3>${l}</h3>${tSeg(l, "set", o, g[k], k)}`).join("")}
    <h3>Tag</h3>${tSeg("Tag", "set", [["", "Any"], ...tTags().map(t => [t, t])], g.tag, "tag").replace("m-seg", "m-seg wrap")}<button class="m-ok" data-m="shut">Show ${pl(n, mKind())}</button></div>`;
}
const tActs = on => `<div class="m-acts"><button class="m-ib" data-m="find" aria-label="Search">${icon("search", 22)}</button><button class="m-ib ${on.length ? "on" : ""}" data-m="flt" aria-label="Filter${on.length ? `, ${on.length} on` : ""}">${icon("filter", 22)}${on.length ? `<b>${on.length}</b>` : ""}</button><button class="m-plus" data-m="add" aria-label="New ${mKind()}">${icon("plus", 24)}</button></div>`;
const tFind = g => g.find || g.q ? `<form class="m-find" role="search">${icon("search", 19)}<input id="m-q" value="${esc(g.q)}" placeholder="Search ${mKind()}s" aria-label="Search ${mKind()}s" autocomplete="off" enterkeyhint="search"><button type="button" data-m="noq" aria-label="Clear search">${icon("x", 17)}</button></form>` : "";
const tChips = on => on.length ? `<div class="m-on">${on.map(([k, l]) => `<button data-m="set" data-k="${k}" data-v="" aria-label="Remove filter ${esc(l)}">${esc(l)}${icon("x", 14)}</button>`).join("")}</div>` : "";
const tHead = () => { const on = tOn(); return `<header class="td-banner m-head"><div class="m-ti ${tk.down ? "up" : ""}" role="button" tabindex="0" data-m="down" aria-expanded="${tk.down}"><h1 class="page-title">Tasks</h1><small>by ${T_BY.find(b => b[0] === tk.by)[1]}</small>${icon("chevD", 20)}</div>${tActs(on)}</header>
  ${tFind(tk)}${tk.down ? `<div class="m-by"><span>Group by</span>${tSeg("Group by", "by", T_BY, tk.by)}</div>` : ""}${tChips(on)}${mob.add ? mAdd() : ""}${tk.flt ? tFilter() : ""}`; };

const pj = { id: "", at: 0, done: false, sub: "", find: false, q: "", flt: false, pri: "", kind: "", stat: "", tag: "", shut: new Set(["On Hold"]) };
const pCur = () => { const i = pj.id && allItems().find(x => x.id === pj.id && isProject(x) && !isDone(x)); if (!i) pj.id = ""; return i || null; };
const pDue = i => late(i) ? `<span class="l">${when(i)}</span>` : i.due ? `<span>${i.due === T || i.due === ROLL[1] ? mName(i.due) : f(i.due, { weekday: "short", ...MD })}</span>` : "";
const pBar = i => subs(i).length ? `<u class="m-bar"><s style="width:${pct(i)}%"></s></u>` : "", pDot = s => `<span class="cdot" style="--sc:${sc(s[0])}"></span>`;
const pTile = i => `<button class="m-tile" data-m="page" data-id="${esc(i.id)}"><span class="n">${hiDotX(i)}${esc(i.title)}</span><span class="e">${pDue(i) ? `<small>${pDue(i)}</small>` : ""}<b>${subs(i).length ? `${dn(i)}/${subs(i).length}` : "No subtasks"}</b>${pBar(i)}</span></button>`;
const pSub = (i, [s, k]) => `<button class="m-st ${s.done ? "on" : ""}" data-m="sub" data-id="${esc(i.id)}" data-k="${k}" aria-pressed="${!!s.done}"><i>${s.done ? icon("check", 13) : ""}</i><span>${esc(line(s))}</span></button>`;
function pPage(i) {
  const all = subs(i).map((s, k) => [s, k]), left = all.filter(x => !x[0].done), fin = all.filter(x => x[0].done);
  return `<div class="m-pg"><p class="m-fx"><span>${pDot(stx(i))}${stx(i)[1]}</span>${high(i) ? `<span>${hiDotX(i)}High</span>` : ""}${pDue(i)}</p>${all.length ? `<div class="m-pb">${pBar(i)}<b>${dn(i)}/${all.length}</b></div>` : ""}
    <form class="m-as"><input id="m-sub" autocomplete="off" enterkeyhint="done" placeholder="Add a subtask" aria-label="Add a subtask" value="${esc(pj.sub)}"><button aria-label="Add subtask">${icon("plus", 20)}</button></form>
    ${left.map(x => pSub(i, x)).join("") || `<p class="m-none">${all.length ? "All subtasks are done." : "No subtasks yet."}</p>`}
    ${fin.length ? `<button class="m-dn ${pj.done ? "up" : ""}" data-m="dn" aria-expanded="${pj.done}">${icon("chevD", 18)}${fin.length} done</button>${pj.done ? fin.map(x => pSub(i, x)).join("") : ""}` : ""}<button class="m-more" data-m="task" data-id="${esc(i.id)}">Notes and Details</button></div>`;
}
function pBody() {
  const i = pCur(); if (i) return pPage(i);
  const a = tList(pj).sort(byHigh);
  return ST.map(s => { const l = a.filter(x => stx(x) === s), t = s[1], shut = !pj.q.trim() && pj.shut.has(t);
    return l.length ? `<section class="m-sec ${shut ? "shut" : ""}"><h2><button data-m="fold" data-v="${t}" aria-expanded="${!shut}">${icon("chevD", 18)}${pDot(s)}<span>${t}</span><em>${pl(l.length, "project")}</em></button></h2>${shut ? "" : `<div class="m-tiles">${l.map(pTile).join("")}</div>`}</section>` : ""; }).join("")
    || `<p class="m-none">${pj.q.trim() || tOn(pj).length ? "Nothing matches." : "No projects."}</p>`;
}
const pHead = () => { const i = pCur(), on = tOn(pj); return i ? `<header class="td-banner m-head m-one"><button class="m-ib" data-m="back" aria-label="Back to Projects">${icon("chevL", 24)}</button><h1 class="page-title">${esc(i.title)}</h1></header>`
  : `<header class="td-banner m-head"><div class="m-ti"><h1 class="page-title">Projects</h1></div>${tActs(on)}</header>${tFind(pj)}${tChips(on)}${mob.add ? mAdd() : ""}${pj.flt ? tFilter() : ""}`; };
const pAdd = () => addSub(pCur(), pj, "m-sub"), oAdd = () => addSub(allItems().find(x => x.id === ui.sel), op, "m-osub");
function addSub(i, box, at) {
  const text = box.sub.trim(); if (!i || !text) return mFocus(999, at);
  const id = i.id, n = subs(i).length; box.sub = ""; if (box === op) mob.all.add(id); render(); mFocus(999, at);
  mutateItem(id, q => { const x = findItem(q, id); if (x) { (x.checklist ??= []).push({ text, done: false }); touch(x); } }, "").then(() => {
    if (subs(allItems().find(x => x.id === id) || {}).length <= n) { if (!box.sub) box.sub = text; return render(); }
    showUndo({ fn: q => { const c = findItem(q, id)?.checklist, k = c ? c.map(s => s.text === text && !s.done).lastIndexOf(true) : -1; if (k >= 0) { c.splice(k, 1); touch(findItem(q, id)); } } }, "Subtask added");
  });
}
document.addEventListener("click", e => { if (e.target.closest?.('.ph-tabs [data-v="projects"]')) { pj.id = ""; pj.sub = ""; } }, true);

const op = { id: "", done: false, menu: false, del: false, ask: false, sub: "", note: "" };
let ed = null;
const E_F = { kind: ["Type", "kind"], status: ["Status", "clock"], priority: ["Priority", "flag"], day: ["Start", "start"], due: ["Due", "calendar"], tags: ["Tags", "label"] };
const eDate = d => d === T || d === ROLL[1] ? mName(d) : f(d, { weekday: "short", ...(d.slice(0, 4) === T.slice(0, 4) || Math.abs(diff(T, d)) < 180 ? MD : { ...MD, year: "numeric" }) });
const eVal = (i, k) => k === "kind" ? kindWord(i) : k === "status" ? `<span class="cdot" style="--sc:${sc(i.status || "open")}"></span>${esc(tc(i.status || "open"))}` : k === "priority" ? (high(i) ? `<span class="hot">High</span>` : "Normal")
  : k === "tags" ? (i.tags || []).map(t => `<span class="m-tg">${tagLogo(t)}${esc(t)}</span>`).join("") || `<span class="nil">None</span>` : i[k] ? `<span class="${k === "due" && late(i) ? "hot" : ""}">${esc(eDate(i[k]))}</span>` : `<span class="nil">None</span>`;
const oRow = (i, [s, k]) => `<button class="m-st ${s.done ? "on" : ""}" data-m="sub" data-id="${esc(i.id)}" data-k="${k}" aria-pressed="${!!s.done}"><i>${s.done ? icon("check", 13) : ""}</i><span>${esc(line(s))}</span></button>`;
const asBox = (t, id, ph, v) => `<form class="m-as" data-t="${t}"><input id="${id}" autocomplete="off" enterkeyhint="done" placeholder="${ph}" aria-label="${ph}" value="${esc(v || "")}"><button aria-label="${ph}">${icon("plus", 20)}</button></form>`;
function oPage(i) {
  const id = esc(i.id), all = subs(i).map((s, k) => [s, k]), left = all.filter(x => !x[0].done), fin = all.filter(x => x[0].done), cut = mob.all.has(i.id) || left.length < 8 ? left : left.slice(0, 6), word = kindWord(i), links = [...mdLinks(i).map(p => [p, "doc"]), ...fileLinks(i).map(p => [p, "open-linked"])];
  const evs = [...(i.notes || []).map(n => ({ date: n.date || "", by: n.by || "Note", text: n.text })), ...(own.data?.inbox || []).filter(m => m.about === i.id).flatMap(m => [{ date: m.date || "", by: "Barrett to Claude" + (m.status === "handled" ? "" : ", waiting"), text: m.text }, ...(m.reply ? [{ date: m.replied || "", by: "Claude", text: m.reply }] : [])])].sort((a, b) => a.date.localeCompare(b.date));
  return `<div class="m-op"><header class="m-oh"><button class="m-ib" data-act="insp-close" aria-label="Back">${icon("chevL", 24)}</button><span></span><button class="m-eb" data-m="edit" data-id="${id}">Edit</button><button class="m-ib" data-m="omenu" aria-label="More">${icon("dots", 24)}</button></header>
    <div class="m-pg"><div class="m-ot"><button class="m-ck ${isDone(i) ? "on" : ""}" data-act="toggle" data-id="${id}" aria-label="${isDone(i) ? "Reopen" : "Mark done"}: ${esc(i.title)}"><i>${isDone(i) ? icon("check", 16) : ""}</i></button><h1>${esc(i.title)}</h1></div>
    <dl class="m-fg">${Object.entries(E_F).map(([k, [l]]) => `<div><dt>${l}</dt><dd>${eVal(i, k)}</dd></div>`).join("")}</dl>
    <section><h2>Subtasks${all.length ? `<em>${dn(i)}/${all.length}</em>` : ""}</h2>${pBar(i)}${cut.map(x => oRow(i, x)).join("")}${left.length > cut.length ? `<button class="m-more" data-m="all" data-id="${id}">${left.length - cut.length} more</button>` : ""}${asBox("sub", "m-osub", "Add a subtask", op.sub)}${fin.length ? `<button class="m-dn ${op.done ? "up" : ""}" data-m="odn" aria-expanded="${op.done}">${icon("chevD", 18)}${fin.length} done</button>${op.done ? fin.map(x => oRow(i, x)).join("") : ""}` : ""}</section>
    <section><h2>Notes${evs.length ? `<em>${evs.length}</em>` : ""}</h2>${evs.map(n => `<div class="m-nt"><small>${esc(n.by)}${n.date ? ` · ${esc(noteDay(n.date))}` : ""}</small>${noteHtml(n.text)}</div>`).join("")}
      <div class="m-nb"><textarea id="m-note" rows="2" placeholder="${op.ask ? "Ask Claude about this" : "Add a note"}" aria-label="${op.ask ? "Message to Claude" : "Add a note"}">${esc(op.note)}</textarea><div><button class="m-cl" data-m="oask" aria-pressed="${op.ask}"><i>${op.ask ? icon("check", 13) : ""}</i>For Claude</button><button class="m-na" data-m="onote" data-id="${id}">${op.ask ? "Send" : "Add Note"}</button></div></div></section>
    ${links.length ? `<section><h2>Files</h2>${links.map(([p, a]) => `<button class="m-fl" data-act="${a}" data-path="${esc(p)}">${icon(a === "doc" ? "book" : "file", 19)}<span>${esc(p.split("/").pop())}</span></button>`).join("")}</section>` : ""}
    <p class="m-sp">Added ${esc(i.added ? noteDay(i.added) : "?")}, changed ${esc(i.changed ? noteDay(i.changed) : "?")}</p></div></div>
    ${op.menu ? `<div class="m-sc" data-m="oshut"></div><div class="m-add m-flt m-mn" role="dialog" aria-label="More">${op.del ? `<h2>Delete “${esc(i.title)}”?</h2><button class="m-ok bad" data-act="del-yes" data-id="${id}">Delete ${word}</button><button class="m-ok no" data-m="oshut">Cancel</button>` : `<div class="m-ol"><button data-m="ohand" data-id="${id}">Copy Handoff</button><button class="hot" data-m="odel">Delete ${word}</button></div>`}</div>` : ""}`;
}
function oTap(el) {
  const { m, id } = el.dataset;
  switch (m) {
    case "omenu": op.menu = true; op.del = false; break;
    case "oshut": op.menu = op.del = false; break;
    case "odel": op.del = true; break;
    case "ohand": op.menu = false; render(); handoff(id); return true;
    case "odn": op.done = !op.done; break;
    case "oask": op.ask = !op.ask; render(); mFocus(999, "m-note"); return true;
    case "onote": {
      const text = op.note.trim(), ask = op.ask; if (!text) { mFocus(999, "m-note"); return true; }
      const mid = uid("m"), n = (allItems().find(i => i.id === id)?.notes || []).length; op.note = ""; op.ask = false; render();
      (ask ? mutate(q => { q.inbox.push({ id: mid, date: today(), text, about: id, status: "new", reply: "", replied: "" }); }, "")
        : mutateItem(id, q => { const i = findItem(q, id); if (i) { (i.notes ??= []).push({ date: today(), by: "Barrett", text }); touch(i); } }, "")).then(() => {
        if (ask ? !own.data.inbox.some(x => x.id === mid) : (allItems().find(i => i.id === id)?.notes || []).length <= n) { if (!op.note) { op.note = text; op.ask = ask; } return render(); }
        showUndo({ fn: q => { if (ask) q.inbox = q.inbox.filter(x => x.id !== mid); else { const i = findItem(q, id), k = i ? (i.notes || []).map(x => x.text === text).lastIndexOf(true) : -1; if (k >= 0) i.notes.splice(k, 1); } } }, ask ? "Sent to Claude's inbox" : "Note added");
      }); return true; }
    default: return false;
  }
  render(); return true;
}

function eOpen(i, start = {}) {
  const d = i ? clone({ title: i.title, kind: isProject(i) ? "project" : "", status: i.status || "open", priority: prioOf(i), day: i.day || "", due: i.due || "", tags: i.tags || [] }) : { title: "", kind: "", status: "open", priority: "normal", day: "", due: "", tags: [], ...start };
  d.subs = subs(i || {}).map((s, _k) => ({ text: s.text, done: !!s.done, _k })); d.notes = (i?.notes || []).map((n, _k) => ({ text: n.text, by: n.by, date: n.date, _k }));
  ed = { key: uid("e"), id: i?.id || "", d, was: clone(d), pick: "", mo: "", row: -1, sub: "", note: "", tag: "", tags: [], err: false, all: false };
}
const eSame = () => JSON.stringify(ed.d) === JSON.stringify(ed.was) && !ed.sub.trim() && !ed.note.trim();
const eTags = () => [...new Set([...allItems().flatMap(i => i.tags || []), ...ed.d.tags, ...ed.tags])].sort();
function eChoose(k) {
  const d = ed.d, list = (o, cur) => `<div class="m-ol">${o.map(([v, l]) => `<button data-m="epick" data-v="${esc(v)}" aria-pressed="${cur === v}">${l}${cur === v ? icon("check", 20) : ""}</button>`).join("")}</div>`;
  if (k === "kind") return list([["", "Task"], ["project", "Project"]], d.kind);
  if (k === "status") return list([...ST.map(s => [s[0], pDot(s) + s[1]]), ...(d.status === "done" ? [["done", "Done"]] : [])], d.status);
  if (k === "priority") return list([["high", "High"], ["normal", "Normal"]], d.priority);
  if (k === "tags") return `<div class="m-seg wrap">${eTags().map(t => `<button data-m="etag" data-v="${esc(t)}" aria-pressed="${d.tags.includes(t)}">${esc(t)}</button>`).join("")}</div>${asBox("tag", "m-etag", "New tag", ed.tag)}<button class="m-ok" data-m="eshut">Done</button>`;
  const q = [[T, "Today"], [addDays(T, 1), "Tomorrow"], [addDays(sun(T), 7), "Sunday"], ["", "None"]].filter((x, n, a) => a.findIndex(y => y[0] === x[0]) === n), a = sun(ed.mo + "-01");
  return `<div class="m-ch">${q.map(([v, l]) => `<button data-m="epick" data-v="${v}" aria-pressed="${d[k] === v}">${l}</button>`).join("")}</div><div class="m-wa"><button data-m="emo" data-v="-1" aria-label="Previous month">${icon("chevL", 22)}</button><b>${f(ed.mo + "-01", { month: "long", year: "numeric" })}</b><button data-m="emo" data-v="1" aria-label="Next month">${icon("chevR", 22)}</button></div>
    ${C_DOW}<div class="m-md">${[...Array(42)].map((_, n) => addDays(a, n)).map(x => `<button data-m="epick" data-v="${x}" class="${x.slice(0, 7) !== ed.mo ? "o" : ""} ${x === T ? "now" : ""}" aria-pressed="${d[k] === x}" aria-label="${longDay(x)}"><b>${+x.slice(8)}</b></button>`).join("")}</div>`;
}
function ePage() {
  const d = ed.d, add = !ed.id, word = d.kind === "project" ? "Project" : "Task", bin = (m, k, l) => `<button class="m-bin" data-m="${m}" data-k="${k}" aria-label="${l}">${icon("trash", 18)}</button>`;
  const row = ([s, k]) => ed.row === k ? `<form class="m-as m-ed1" data-t="row"><input id="m-erow" value="${esc(s.text)}" aria-label="Edit subtask" autocomplete="off" enterkeyhint="done">${bin("ecut", k, "Delete subtask").replace('class="m-bin"', 'type="button" class="m-bin"')}</form>`
    : `<div class="m-er ${s.done ? "on" : ""}"><button class="m-bx" data-m="etick" data-k="${k}" aria-pressed="${s.done}" aria-label="Done: ${esc(s.text)}"><i>${s.done ? icon("check", 13) : ""}</i></button><button class="m-tx" data-m="erow" data-k="${k}">${esc(line(s))}</button>${bin("ecut", k, "Delete subtask: " + esc(s.text))}</div>`;
  const all = d.subs.map((s, k) => [s, k]), left = all.filter(x => !x[0].done), fin = all.filter(x => x[0].done), cut = ed.all || left.length < 8 ? left : left.slice(0, 6);
  return `<div class="m-full" role="dialog" aria-modal="true" aria-label="${add ? "Add" : "Edit"} ${word}"><header class="m-oh"><button class="m-cn" data-m="ecancel">Cancel</button>${add ? `<div class="m-seg m-ty" role="group" aria-label="Type">${[["", "Task"], ["project", "Project"]].map(([v, l]) => `<button data-m="etype" data-v="${v}" aria-pressed="${d.kind === v}">${l}</button>`).join("")}</div>` : `<b>Edit ${word}</b>`}<button class="m-sv" data-m="esave">${add ? "Add" : "Save"}</button></header>
    <div class="m-fb m-pg"><textarea id="m-etitle" rows="1" placeholder="${d.kind ? "Project name" : "What needs doing?"}" aria-label="Title" enterkeyhint="done">${esc(d.title)}</textarea>${ed.err ? `<p class="m-err">Add a name to save it.</p>` : ""}
    <div class="m-rows">${Object.entries(E_F).filter(([k]) => !add || k !== "kind").map(([k, [l, ic]]) => `<button data-m="efield" data-v="${k}">${icon(ic, 20)}<em>${l}</em><span>${eVal(d, k)}</span>${icon("chevR", 17)}</button>`).join("")}</div>
    <section><h2>Subtasks${all.length ? `<em>${fin.length}/${all.length}</em>` : ""}</h2>${cut.map(row).join("")}${left.length > cut.length ? `<button class="m-more" data-m="eall">${left.length - cut.length} more</button>` : ""}${asBox("sub", "m-esub", "Add a subtask", ed.sub)}${fin.length ? `<button class="m-dn ${ed.fin ? "up" : ""}" data-m="efin" aria-expanded="${!!ed.fin}">${icon("chevD", 18)}${fin.length} done</button>${ed.fin ? fin.map(row).join("") : ""}` : ""}</section>
    <section><h2>Notes${d.notes.length ? `<em>${d.notes.length}</em>` : ""}</h2>${d.notes.map((n, k) => `<div class="m-nt">${bin("enot", k, "Delete note")}<small>${esc(n.by || "Note")}${n.date ? ` · ${esc(noteDay(n.date))}` : ""}</small>${noteHtml(n.text)}</div>`).join("")}${asBox("note", "m-enote", "Add a note", ed.note)}</section></div>
    ${ed.pick ? `<div class="m-sc" data-m="eshut"></div><div class="m-add m-flt m-mn" role="dialog" aria-label="${E_F[ed.pick][0]}"><h2>${E_F[ed.pick][0]}</h2>${eChoose(ed.pick)}</div>` : ""}</div>`;
}
const eType = t => { if (t.id === "m-etitle") ed.d.title = t.value.replace(/\n/g, " "); else if (t.id === "m-erow" && ed.d.subs[ed.row]) ed.d.subs[ed.row].text = t.value; else if (t.id === "m-esub") ed.sub = t.value; else if (t.id === "m-enote") ed.note = t.value; else if (t.id === "m-etag") ed.tag = t.value; };
function eRowDone() { const s = ed?.d.subs[ed.row]; if (s && !s.text.trim()) s.text = ed.old; if (ed) ed.row = -1; }
function eAdd(t) {
  const d = ed.d;
  if (t === "row") { eRowDone(); return render(); }
  const text = ed[t].trim(), at = "m-e" + t; if (!text) return mFocus(999, at);
  ed[t] = "";
  if (t === "sub") { d.subs.push({ text, done: false }); ed.all = true; } else if (t === "note") d.notes.push({ text, by: "Barrett", date: today() }); else { ed.tags.push(text); if (!d.tags.includes(text)) d.tags.push(text); }
  render(); mFocus(999, at); document.getElementById(at)?.scrollIntoView({ block: "nearest" });
}
function eTap(el) {
  const { m, id, k, v } = el.dataset;
  if (m === "edit") { const i = allItems().find(x => x.id === id); if (i) { eOpen(i); render(); } return true; }
  if (!ed) return false;
  const d = ed.d; if (m !== "ecut") eRowDone();
  switch (m) {
    case "ecancel": ed = null; document.activeElement?.blur(); break;
    case "esave": eSave(); return true;
    case "etype": d.kind = v; break;
    case "efield": document.activeElement?.blur(); ed.pick = v; ed.mo = (d[v] && /^\d{4}-\d\d/.test(d[v]) ? d[v] : T).slice(0, 7); break;
    case "eshut": ed.pick = ""; break;
    case "epick": d[ed.pick] = v; ed.pick = ""; break;
    case "emo": { const x = new Date(+ed.mo.slice(0, 4), +ed.mo.slice(5) - 1 + +v, 1); ed.mo = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`; break; }
    case "etag": d.tags = d.tags.includes(v) ? d.tags.filter(t => t !== v) : [...d.tags, v]; break;
    case "etick": d.subs[k].done = !d.subs[k].done; break;
    case "erow": ed.row = +k; ed.old = d.subs[k].text; render(); mFocus(999, "m-erow"); return true;
    case "ecut": ed.row = -1; d.subs.splice(+k, 1); break;
    case "enot": d.notes.splice(+k, 1); break;
    case "eall": ed.all = true; break;
    case "efin": ed.fin = !ed.fin; break;
    default: return false;
  }
  render(); return true;
}
function eMerge(now, before, after, put, fresh) {
  const found = before.map(b => { const k = now[b._k]?.text === b.text ? b._k : now.findIndex(x => x.text === b.text); return now[k]; });
  const gone = new Set(before.filter(b => !after.some(a => a._k === b._k)).map(b => found[b._k]));
  for (const a of after) if (a._k !== undefined && found[a._k]) put(found[a._k], a, before[a._k]);
  return [...now.filter(x => !gone.has(x)), ...after.filter(a => a._k === undefined).map(fresh)];
}
function eSave() {
  const e = ed, d = e.d, o = e.was; d.title = d.title.trim(); if (!d.title) { e.err = true; render(); return mFocus(999, "m-etitle"); }
  if (e.id && eSame()) { ed = null; return render(); }
  if (e.sub.trim()) d.subs.push({ text: e.sub.trim(), done: false }); if (e.note.trim()) d.notes.push({ text: e.note.trim(), by: "Barrett", date: today() });
  e.sub = e.note = ""; ed = null; document.activeElement?.blur(); render();
  const step = s => ({ text: s.text.trim(), done: s.done }), note = n => ({ date: n.date, by: n.by, text: n.text }), proj = d.kind === "project", back = () => { if (!ed) { ed = e; render(); } };
  if (!e.id) {
    const x = { id: uid("i"), title: d.title, status: d.status, tags: d.tags, priority: d.priority, day: d.day, due: d.due, link: "", notes: d.notes.map(note), added: T, changed: T, ...(d.subs.length ? { checklist: d.subs.map(step) } : {}), ...(proj ? { kind: "project" } : {}) };
    return mutate(q => { q.items.push(x); }, "").then(() => allItems().some(i => i.id === x.id) ? showUndo({ fn: q => { q.items = q.items.filter(i => i.id !== x.id); } }, proj ? "Project added" : "Task added") : back());
  }
  let before = null;
  return mutateItem(e.id, q => {
    const i = findItem(q, e.id); if (!i) return; before = clone(i);
    for (const k of ["title", "priority", "day", "due"]) if (d[k] !== o[k]) i[k] = d[k];
    if (d.kind !== o.kind) { if (proj) i.kind = "project"; else delete i.kind; }
    if (d.status !== o.status) i.status = d.status;
    if (JSON.stringify(d.tags) !== JSON.stringify(o.tags)) i.tags = [...(i.tags || []).filter(t => d.tags.includes(t) || !o.tags.includes(t)), ...d.tags.filter(t => !(i.tags || []).includes(t))];
    if (JSON.stringify(d.subs) !== JSON.stringify(o.subs)) i.checklist = eMerge(i.checklist || [], o.subs, d.subs, (s, a, b) => { if (a.text !== b.text) s.text = a.text.trim(); if (a.done !== b.done) s.done = a.done; }, step);
    if (JSON.stringify(d.notes) !== JSON.stringify(o.notes)) i.notes = eMerge(i.notes || [], o.notes, d.notes, () => {}, note);
    touch(i);
  }, "").then(() => before ? showUndo({ fn: q => { const k = q.items.findIndex(i => i.id === before.id); if (k >= 0) q.items[k] = before; } }, "Saved") : back());
}
document.addEventListener("keydown", e => {
  if (e.key !== "Escape" || !phNew() || !(ed || op.menu)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (!ed) op.menu = op.del = false; else if (ed.pick) ed.pick = ""; else if (ed.row >= 0) eRowDone(); else if (eSame()) ed = null; else return;
  render();
}, true);
document.addEventListener("mousedown", e => { if (PHONE.matches && e.target.closest?.(".m-full [data-m], .m-as button")) e.preventDefault(); });

const cal9 = { day: "", mo: "", fold: kept("phone-cal") !== "month" };
const C_DOW = `<div class="m-dw">${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(x => `<span>${x}</span>`).join("")}</div>`;
const cMonth = (m, n) => { const x = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-01`; };
const cRange = () => { const due = mOpen().map(i => i.due).sort(), a = cMonth(T, -3), b = cMonth(T, 13); return [due[0] < a && diff(due[0], a) < 800 ? cMonth(due[0], 0) : a, addDays(due.at(-1) >= b && diff(b, due.at(-1)) < 800 ? cMonth(due.at(-1), 1) : b, -1)]; };
function cTop() {
  const day = cal9.day ||= T; cal9.mo ||= day.slice(0, 7);
  const w = cal9.fold, a = sun(w ? day : cal9.mo + "-01"), n = {}; for (const i of mOpen()) n[i.due] = (n[i.due] || 0) + 1;
  const go = (v, l, c) => `<button class="m-ib" data-m="cgo" data-v="${v}" aria-label="${l} ${w ? "week" : "month"}">${icon(c, 23)}</button>`;
  return `<header class="td-banner m-head"><div class="m-ti"><h1 class="page-title">${f(cal9.mo + "-01", { month: "long" })}</h1>${cal9.mo.slice(0, 4) === T.slice(0, 4) ? "" : `<small>${cal9.mo.slice(0, 4)}</small>`}</div><div class="m-acts">${day === T ? "" : `<button class="m-now" data-m="cnow">Today</button>`}${go(-1, "Previous", "chevL")}${go(1, "Next", "chevR")}<button class="m-plus" data-m="add" aria-label="New task">${icon("plus", 24)}</button></div></header>
    <div class="m-cg">${C_DOW}<div class="m-md">${[...Array(w ? 7 : 42)].map((_, k) => addDays(a, k)).map(d => `<button data-m="cday" data-d="${d}" class="${!w && d.slice(0, 7) !== cal9.mo ? "o" : ""} ${d === T ? "now" : ""} ${d < T ? "l" : ""}" aria-pressed="${d === day}" aria-label="${longDay(d)}, ${pl(n[d] || 0, "task")}"><b>${+d.slice(8)}</b><span>${n[d] || ""}</span></button>`).join("")}</div></div>
    <button class="m-fo" data-m="cfold" aria-expanded="${!w}" aria-label="${w ? "Show the month" : "Show one week"}">${icon("chevD", 20)}${w ? "Month" : "Week"}</button>`;
}
const cHead = () => `<div class="m-ct">${cTop()}</div>${mob.add ? mAdd() : ""}`;
function cBody() {
  const by = {}, [a, b] = cRange(); for (const i of mOpen().sort(byHigh)) (by[i.due] ||= []).push(i);
  let h = "", m = a.slice(0, 7);
  for (let d = a; d <= b; d = addDays(d, 1)) {
    if (d.slice(0, 7) !== m) { m = d.slice(0, 7); h += `<h2>${f(d, m.slice(0, 4) === T.slice(0, 4) ? { month: "long" } : { month: "long", year: "numeric" })}</h2>`; }
    const l = by[d] || [];
    h += `<div class="m-dr ${d === T ? "now" : ""} ${d < T && l.length ? "l" : ""} ${l.length ? "" : "e"}" data-day="${d}"><button data-m="add" data-d="${d}" aria-label="Add a task for ${longDay(d)}"><small>${f(d, { weekday: "short" })}</small><b>${+d.slice(8)}</b></button><div>${l.map(i => mTask(i)).join("") || (d === T ? `<p class="m-none">Nothing due today.</p>` : "")}</div></div>`;
  }
  return `<div class="m-days">${h}</div>`;
}
let cHold = 0, cWait = 0;
const cDays = () => [...document.querySelectorAll(".app.phone .m-days > [data-day]")], cPaint = () => { const e = document.querySelector(".app.phone .m-ct"); if (e) e.innerHTML = cTop(); };
function goDay(d, smooth) {
  const [a, b] = cRange(); d = d < a ? a : d > b ? b : d; cal9.day = d; cal9.mo = d.slice(0, 7); cPaint();
  const m = mScr(), e = document.querySelector(`.app.phone .m-days > [data-day="${d}"]`); if (!m || !e) return;
  cHold = 1; clearTimeout(cWait); cWait = setTimeout(() => { cHold = 0; }, smooth ? 1200 : 120);
  m.scrollTo({ top: m.scrollTop + e.getBoundingClientRect().top - m.getBoundingClientRect().top, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
}
function cSpy() {
  const m = mScr(), l = cDays(); if (cHold || !m || !l.length || ed || ui.sel || mob.add) return;
  const y = m.getBoundingClientRect().top + 14; let a = 0, b = l.length - 1; while (a < b) { const k = (a + b + 1) >> 1; if (l[k].getBoundingClientRect().top <= y) a = k; else b = k - 1; }
  const d = l[a].dataset.day; if (d === cal9.day) return; cal9.day = d; cal9.mo = d.slice(0, 7); cPaint();
}
document.addEventListener("scroll", e => { if (ui.view === "cal" && phNew() && e.target.matches?.(".app.phone .main")) cSpy(); }, true);
document.addEventListener("scrollend", () => { if (cHold) { clearTimeout(cWait); cWait = setTimeout(() => { cHold = 0; }, 60); } }, true);
for (const n of ["wheel", "touchstart"]) document.addEventListener(n, e => { if (e.target.closest?.(".app.phone .main")) cHold = 0; }, { capture: true, passive: true });
const cGo = n => goDay(cal9.fold ? addDays(sun(cal9.day), 7 * n) : cMonth(cal9.mo, n).slice(0, 7) === T.slice(0, 7) ? T : cMonth(cal9.mo, n), true);
function cTap(el) {
  const { m, d, v } = el.dataset; if (Date.now() - cSwiped < 350) return true;
  switch (m) {
    case "cday": goDay(d, true); return true;
    case "cnow": goDay(T, true); return true;
    case "cgo": cGo(+v); return true;
    case "cfold": cal9.fold = !cal9.fold; keep("phone-cal", cal9.fold ? "week" : "month"); goDay(cal9.day); return true;
  }
  return false;
}
let cFrom = null, cSwiped = 0;
document.addEventListener("pointerdown", e => { cFrom = phNew() && e.target.closest?.(".m-cg") ? [e.clientX, e.clientY] : null; }, true);
document.addEventListener("pointerup", e => { if (!cFrom) return; const x = e.clientX - cFrom[0], y = e.clientY - cFrom[1]; cFrom = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) { cSwiped = Date.now(); cGo(x < 0 ? 1 : -1); } }, true);
document.addEventListener("click", e => { if (e.target.closest?.('.ph-tabs [data-v="cal"]')) was.view = ""; }, true);

let sized = 0;
window.addEventListener("resize", () => { clearTimeout(sized); sized = setTimeout(() => { if (active() && ui.view === "cal") softRender(); }, 120); });
})();
