// Sample data, figures and drawing helpers for the three mockups.
// Every figure on screen is worked out from DEALS, using the definitions in docs/spec.md.
// Nothing is saved: a refresh puts everything back.

const TODAY = "2026-12-18";
const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const OPEN = STAGES.slice(0, 4);
const USUAL = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };

// name, organization, main contact, stage, value, probability, close date, furthest open stage (lost deals only)
let DEALS = [
  ["Recipe database", "Bluebird Bakery", "Sofia Marino", "New", 7600, 10, "2026-12-11"],
  ["Store wifi rollout", "Juniper Outdoors", "Isla McRae", "New", 31000, 20, "2027-03-19"],
  ["Box office upgrade", "Lantern Theatre", "Nina Petrov", "New", 22000, 10, "2027-03-05"],
  ["Stock control system", "Willow Creek Farms", "Peter Novak", "New", 18000, 10, "2027-02-26"],
  ["Online ordering", "Quayside Cafes", "Kofi Mensah", "New", 15400, 10, "2027-02-19"],
  ["Booking website", "Granite Peak Gyms", "Carlos Mendes", "New", 12500, 10, "2027-02-12"],
  ["Phone system", "Meridian Surveyors", "Amy Lindqvist", "New", 9800, 10, "2027-01-29"],
  ["Delivery route planner", "Kestrel Freight", "Omar Farouk", "Qualified", 41500, 25, "2026-12-09"],
  ["Claims portal", "Copperfield Insurance", "Grace Okafor", "Qualified", 58000, 25, "2027-03-12"],
  ["Classroom tablets", "Fernhill School", "Daniel Kim", "Qualified", 34000, 30, "2027-01-29"],
  ["Loyalty app", "Maple Row Stores", "Lucy Tran", "Qualified", 28000, 25, "2027-02-26"],
  ["Patient reminders", "Pinecrest Clinic", "Ravi Nair", "Qualified", 26000, 25, "2027-01-22"],
  ["Print job tracking", "Riverside Printing", "Chloe Dubois", "Qualified", 19500, 25, "2027-02-05"],
  ["Showroom tour", "Oakline Furniture", "Hannah Weiss", "Proposal", 16800, 50, "2026-12-15"],
  ["Room booking system", "Larkspur Hotels", "Elena Ruiz", "Proposal", 64000, 50, "2027-01-29"],
  ["Warehouse scanners", "Harbor Foods", "Priya Shah", "Proposal", 46000, 50, "2027-01-15"],
  ["Site safety app", "Cedar & Stone Builders", "Marcus Hale", "Proposal", 38500, 50, "2026-12-30"],
  ["Parts catalog", "Tidewater Marine", "James Adeyemi", "Proposal", 33200, 50, "2027-02-12"],
  ["Case file archive", "Summit Legal", "Ben Whitlock", "Proposal", 27000, 60, "2027-01-08"],
  ["Till replacement", "Maple Row Stores", "Lucy Tran", "Negotiation", 39000, 75, "2026-12-16"],
  ["Fleet tracking", "Kestrel Freight", "Omar Farouk", "Negotiation", 74000, 75, "2027-01-12"],
  ["Clinic network upgrade", "Brightwell Dental", "Tom Becker", "Negotiation", 52000, 75, "2026-12-22"],
  ["Annual support plan", "Larkspur Hotels", "Elena Ruiz", "Negotiation", 24000, 90, "2026-12-31"],
  ["Payroll setup", "Cedar & Stone Builders", "Marcus Hale", "Negotiation", 21500, 80, "2026-12-23"],
  ["Support renewal", "Summit Legal", "Ben Whitlock", "Won", 14000, 100, "2026-12-18"],
  ["Workshop tablets", "Tidewater Marine", "James Adeyemi", "Won", 32750, 100, "2026-12-10"],
  ["Menu screens", "Quayside Cafes", "Kofi Mensah", "Won", 24500, 100, "2026-12-03"],
  ["Cold store sensors", "Larkspur Hotels", "Elena Ruiz", "Won", 38000, 100, "2026-11-25"],
  ["Design file storage", "Riverside Printing", "Chloe Dubois", "Won", 27400, 100, "2026-11-19"],
  ["Member check-in", "Granite Peak Gyms", "Carlos Mendes", "Won", 18000, 100, "2026-11-11"],
  ["Email move", "Meridian Surveyors", "Amy Lindqvist", "Won", 13000, 100, "2026-11-04"],
  ["Stockroom scanners", "Maple Row Stores", "Lucy Tran", "Won", 36000, 100, "2026-10-28"],
  ["Quote builder", "Oakline Furniture", "Hannah Weiss", "Won", 24500, 100, "2026-10-15"],
  ["Staff rota app", "Brightwell Dental", "Tom Becker", "Won", 19000, 100, "2026-10-06"],
  ["Driver phones", "Kestrel Freight", "Omar Farouk", "Won", 31000, 100, "2026-09-29"],
  ["School intranet", "Fernhill School", "Daniel Kim", "Won", 25800, 100, "2026-09-22"],
  ["Site cameras", "Cedar & Stone Builders", "Marcus Hale", "Won", 18500, 100, "2026-09-14"],
  ["Laptop refresh", "Summit Legal", "Ben Whitlock", "Won", 13000, 100, "2026-09-03"],
  ["Appointment system", "Brightwell Dental", "Tom Becker", "Won", 33900, 100, "2026-08-26"],
  ["Trade counter tills", "Oakline Furniture", "Hannah Weiss", "Won", 21000, 100, "2026-08-12"],
  ["Network rebuild", "Tidewater Marine", "James Adeyemi", "Won", 38600, 100, "2026-07-16"],
  ["Guest wifi", "Larkspur Hotels", "Elena Ruiz", "Won", 27300, 100, "2026-06-25"],
  ["Data backup", "Summit Legal", "Ben Whitlock", "Won", 20500, 100, "2026-06-17"],
  ["Drawing software", "Meridian Surveyors", "Amy Lindqvist", "Won", 16000, 100, "2026-06-04"],
  ["Depot network", "Kestrel Freight", "Omar Farouk", "Won", 34000, 100, "2026-05-28"],
  ["Library system", "Fernhill School", "Daniel Kim", "Won", 22400, 100, "2026-05-19"],
  ["Card payments", "Quayside Cafes", "Kofi Mensah", "Won", 16000, 100, "2026-05-07"],
  ["Online shop", "Juniper Outdoors", "Isla McRae", "Won", 30000, 100, "2026-04-23"],
  ["Print server", "Riverside Printing", "Chloe Dubois", "Won", 16000, 100, "2026-04-09"],
  ["Door access", "Granite Peak Gyms", "Carlos Mendes", "Won", 21000, 100, "2026-03-26"],
  ["Planning software", "Cedar & Stone Builders", "Marcus Hale", "Won", 19700, 100, "2026-03-17"],
  ["Support plan", "Maple Row Stores", "Lucy Tran", "Won", 16500, 100, "2026-03-05"],
  ["Catalog photos", "Oakline Furniture", "Hannah Weiss", "Won", 28500, 100, "2026-02-18"],
  ["Boat tracking", "Tidewater Marine", "James Adeyemi", "Won", 23500, 100, "2026-01-27"],
  ["Till support", "Quayside Cafes", "Kofi Mensah", "Won", 17500, 100, "2026-01-13"],
  ["Digital signs", "Juniper Outdoors", "Isla McRae", "Lost", 19500, 0, "2026-12-15", "Negotiation"],
  ["Records system", "Pinecrest Clinic", "Ravi Nair", "Lost", 48000, 0, "2026-10-21", "Negotiation"],
  ["Ticket printers", "Lantern Theatre", "Nina Petrov", "Lost", 26500, 0, "2026-08-19", "Proposal"],
  ["Branch phones", "Copperfield Insurance", "Grace Okafor", "Lost", 42000, 0, "2026-07-08", "Proposal"],
  ["Milk yield reports", "Willow Creek Farms", "Peter Novak", "Lost", 31000, 0, "2026-05-13", "Qualified"],
  ["Bakery tills", "Bluebird Bakery", "Sofia Marino", "Lost", 24000, 0, "2026-04-15", "Qualified"],
  ["Seat booking", "Lantern Theatre", "Nina Petrov", "Lost", 12000, 0, "2026-02-11", "New"],
].map(([name, org, contact, stage, value, prob, close, reached], id) => ({
  id, name, org, contact, stage, value, prob, close,
  reached: OPEN.indexOf(reached ?? (stage === "Won" ? "Negotiation" : stage)),
}));

const FOLLOW_UPS = [
  ["Send the revised quote", "Till replacement", "2026-12-14"],
  ["Call back about delivery routes", "Omar Farouk", "2026-12-15"],
  ["Send two customer references", "Showroom tour", "2026-12-17"],
  ["Confirm the install date", "Clinic network upgrade", "2026-12-18"],
  ["Ask who signs off the budget", "Grace Okafor", "2026-12-18"],
  ["Check the contract is signed", "Payroll setup", "2026-12-21"],
  ["See how the trial went", "Warehouse scanners", "2026-12-22"],
  ["Send the holiday support hours", "Elena Ruiz", "2026-12-23"],
  ["Book a site visit", "Site safety app", "2026-12-29"],
  ["Share the pricing options", "Room booking system", "2027-01-05"],
  ["Ask about the start of term", "Classroom tablets", "2027-01-11"],
].map(([what, who, due]) => ({ what, who, due, done: false }));

let ACTIVITY = [
  ["stage", "Moved from Negotiation to Won", "Support renewal", "11:20 AM", "Won"],
  ["call", "Agreed the install dates", "Clinic network upgrade", "10:05 AM"],
  ["email", "Sent the contract for signing", "Payroll setup", "9:12 AM"],
  ["stage", "Moved from Proposal to Negotiation", "Fleet tracking", "Yesterday", "Negotiation"],
  ["note", "Wants training included in the price", "Warehouse scanners", "Yesterday"],
  ["call", "Asked for more time to compare prices", "Till replacement", "Yesterday"],
  ["stage", "Moved from New to Qualified", "Loyalty app", "Dec 16", "Qualified"],
  ["email", "Sent a summary of the demo", "Grace Okafor", "Dec 16"],
  ["call", "Left a voicemail", "Omar Farouk", "Dec 15"],
  ["stage", "Moved from Negotiation to Lost", "Digital signs", "Dec 15", "Lost"],
].map(([type, what, who, at, to]) => ({ type, what, who, at, to }));

// Lucide icons, the set named in the spec
const ICONS = {
  Dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
  Organizations: '<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
  Contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  Deals: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2"/><path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3"/><path d="M3 4h8"/>',
  Pipeline: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
  call: '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>',
  email: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
  note: '<path d="M21 9a2.4 2.4 0 0 0-.706-1.706l-3.588-3.588A2.4 2.4 0 0 0 15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2z"/><path d="M15 3v5a1 1 0 0 0 1 1h5"/>',
  stage: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  late: '<path d="M12 6v6l4 2"/><path d="M20 12v5"/><path d="M20 21h.01"/><path d="M21.25 8.2A10 10 0 1 0 16 21.16"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

// Words and formats
const $ = (selector) => document.querySelector(selector);
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const short = (n) => (n >= 1000 ? `$${n / 1000}K` : `$${n}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const inWords = (n) => ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n] ?? String(n);
const sentence = (s) => s[0].toUpperCase() + s.slice(1);
const date = (iso) => new Date(iso + "T12:00:00");
const shortDate = (iso) => date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(iso.slice(0, 4) === TODAY.slice(0, 4) ? {} : { year: "numeric" }) });
const longDate = (iso) => date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
const daysLate = (iso) => Math.round((date(TODAY) - date(iso)) / 864e5);

// Figures
const sum = (list, f) => list.reduce((total, x) => total + f(x), 0);
const isOpen = (d) => OPEN.includes(d.stage);
const isLate = (d) => isOpen(d) && d.close < TODAY;
const figures = (list) => ({ count: list.length, value: sum(list, (d) => d.value), expected: Math.round(sum(list, (d) => d.value * d.prob) / 100) });
const stageFigures = (stage) => ({ stage, ...figures(DEALS.filter((d) => d.stage === stage)) });
const openFigures = () => figures(DEALS.filter(isOpen));
const months = () => Array.from({ length: 12 }, (_, i) => {
  const key = `2026-${String(i + 1).padStart(2, "0")}`;
  const won = DEALS.filter((d) => d.stage === "Won" && d.close.startsWith(key));
  const name = date(key + "-01").toLocaleDateString("en-US", { month: "long" });
  return { name, label: name.slice(0, 3), now: TODAY.startsWith(key), revenue: sum(won, (d) => d.value), deals: won.length };
});
const funnel = () => ["New", "Qualified", "Proposal", "Negotiation", "Won"].map((stage, i) => ({
  stage,
  value: sum(DEALS.filter((d) => d.stage === "Won" || (i < 4 && d.reached >= i)), (d) => d.value),
}));

// Charts, drawn at the size of the element they go in
const tipAttrs = (title, value) => `tabindex="0" role="img" data-tip="${esc(title)}" data-value="${esc(value)}" aria-label="${esc(title)}: ${esc(value)}"`;

function ticks(max) {
  const size = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  const step = [0.25, 0.5, 1, 2, 2.5].map((m) => m * size).find((s) => max / s <= 4);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

function smooth(p) {
  const slope = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0]));
  const t = p.map((_, i) => {
    const a = slope[i - 1], b = slope[i];
    if (a === undefined || b === undefined) return a ?? b;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return p.slice(1).map((b, i) => {
    const a = p[i], h = (b[0] - a[0]) / 3;
    return `C${a[0] + h},${a[1] + t[i] * h} ${b[0] - h},${b[1] - t[i + 1] * h} ${b[0]},${b[1]}`;
  });
}

// Revenue won by month. The last stretch is dashed because the month isn't over.
function lineChart(el, { height, wash, left = 46, peak = true, width = 2.5 }) {
  const data = months(), W = el.clientWidth, top = 26, bottom = height - 26;
  const band = (W - left) / 12, scale = ticks(Math.max(...data.map((m) => m.revenue)));
  const y = (v) => bottom - (v / scale.at(-1)) * (bottom - top);
  const pts = data.map((m, i) => [left + band * (i + 0.5), y(m.revenue)]);
  const curve = smooth(pts), start = `M${pts[0]}`, best = data.reduce((b, m, i) => (m.revenue > data[b].revenue ? i : b), 0);
  el.innerHTML = `<svg class="chart" width="${W}" height="${height}" role="group" aria-label="Revenue won in each of the last 12 months">
    ${scale.map((v) => `<line class="grid" x1="${left}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${left - 10}" y="${y(v) + 4}" text-anchor="end">${short(v)}</text>`).join("")}
    <path d="${start}${curve.join("")}L${pts[11][0]},${bottom}L${pts[0][0]},${bottom}Z" fill="${wash}"/>
    <path d="${start}${curve.slice(0, 10).join("")}" fill="none" stroke="#04795B" stroke-width="${width}" stroke-linecap="round"/>
    <path d="M${pts[10]}${curve[10]}" fill="none" stroke="#04795B" stroke-width="${width}" stroke-dasharray="2 6" stroke-linecap="round"/>
    ${data.map((m, i) => `<text class="${m.now ? "now" : ""}" x="${pts[i][0]}" y="${height - 6}" text-anchor="middle">${m.label}</text>
      <g class="point" ${tipAttrs(m.name + (m.now ? " so far" : ""), money(m.revenue))}>
        <rect x="${left + band * i}" y="0" width="${band}" height="${bottom}" fill="transparent"/>
        <line class="cross" x1="${pts[i][0]}" x2="${pts[i][0]}" y1="${pts[i][1]}" y2="${bottom}"/>
        <circle class="dot ${m.now || i === best ? "on" : ""}" cx="${pts[i][0]}" cy="${pts[i][1]}" r="5" fill="${m.now ? "#fff" : "#04795B"}" stroke="${m.now ? "#04795B" : "#fff"}" stroke-width="2"/>
      </g>`).join("")}
    ${peak ? `<text class="label" x="${pts[best][0]}" y="${pts[best][1] - 13}" text-anchor="middle">${money(data[best].revenue)}</text>` : ""}
  </svg>`;
}

// Deals won by month. Every bar has its count on top, so it needs no scale at the side.
function barChart(el, { height, color, hover, left = 0 }) {
  const data = months(), W = el.clientWidth, top = 22, bottom = height - 26, band = (W - left) / 12;
  const w = band - Math.max(5, band * 0.14), max = Math.max(...data.map((m) => m.deals), 1);
  el.innerHTML = `<svg class="chart" width="${W}" height="${height}" role="group" aria-label="Deals won in each of the last 12 months" style="--hover:${hover}">
    ${data.map((m, i) => {
      const x = left + band * i + (band - w) / 2, h = (m.deals / max) * (bottom - top), y = bottom - h, r = Math.min(5, h);
      return `<g class="bar" ${tipAttrs(m.name + (m.now ? " so far" : ""), `${plural(m.deals, "deal")} won`)}>
        <rect x="${left + band * i}" y="0" width="${band}" height="${height}" fill="transparent"/>
        <path d="M${x},${bottom}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${bottom}Z" fill="${color}"/>
        <text class="label" x="${x + w / 2}" y="${y - 7}" text-anchor="middle">${m.deals}</text>
        <text class="${m.now ? "now" : ""}" x="${x + w / 2}" y="${height - 6}" text-anchor="middle">${m.label}</text></g>`;
    }).join("")}
  </svg>`;
}

// Rows shared by the lists; each mockup styles them its own way
function followUp(f) {
  const days = daysLate(f.due);
  const state = days > 0 ? "overdue" : days === 0 ? "today" : "";
  const when = days > 0 ? `${icon("late")}${plural(days, "day")} overdue` : days === 0 ? "Today" : shortDate(f.due);
  return `<li class="task ${state}"><button class="tick" data-done="${FOLLOW_UPS.indexOf(f)}" aria-label="Mark done: ${esc(f.what)}">${icon("check")}</button>
    <div><p class="what">${f.what}</p><a class="who" href="#">${f.who}</a></div><span class="when num">${when}</span></li>`;
}
let showAll = false;
const followUps = () => FOLLOW_UPS.filter((f) => !f.done);
const shownFollowUps = () => followUps().slice(0, showAll ? undefined : 8);
const moreButton = () => followUps().length > 8 ? `<button class="more" data-more>${showAll ? "Show the first 8" : `Show all ${followUps().length}`}</button>` : "";
const activityRow = (a) => `<li class="act"><span class="ico" ${a.to ? `data-stage="${a.to}"` : ""}>${icon(a.type)}</span>
  <div><p class="what">${a.what}</p><a class="who" href="#">${a.who}</a></div><time class="when num">${a.at}</time></li>`;
const closeDate = (d) => `${isLate(d) ? `<span class="late">${icon("late")}Late</span> ` : ""}<span class="num">${shortDate(d.close)}</span>`;
const addButton = (stage) => `<button class="add" data-off="Adding a deal" aria-label="Add a deal at ${stage}" title="Add a deal at ${stage}">${icon("plus")}</button>`;

// Runs a mockup: the two pages, the hover figures, and cards that can be dragged
function start({ navIcons, dashboard, pipeline, column, card }) {
  const board = $("#board");
  $("#nav").innerHTML = ["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"].map((name) =>
    `<a href="#${name.toLowerCase()}">${navIcons ? icon(name) : ""}<span>${name}</span></a>`).join("");

  function draw() {
    const scroll = [...board.querySelectorAll(".cards")].map((c) => c.scrollTop);
    if (document.body.dataset.view === "dashboard") dashboard();
    else {
      pipeline();
      board.innerHTML = STAGES.map((s) => column(stageFigures(s), `<div class="cards" data-column="${s}">${DEALS.filter((d) => d.stage === s).map((d) =>
        `<article class="card" draggable="true" tabindex="0" data-id="${d.id}" aria-label="${esc(d.name)}, ${esc(d.org)}">${card(d)}</article>`).join("")}</div>`)).join("");
      board.querySelectorAll(".cards").forEach((c, i) => (c.scrollTop = scroll[i] ?? 0));
    }
  }
  function open() {
    const view = location.hash === "#pipeline" ? "pipeline" : "dashboard";
    document.body.dataset.view = view;
    document.querySelectorAll("#nav a").forEach((a) => a.hash === "#" + view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
    scrollTo(0, 0);
    draw();
  }

  let toast, timer;
  const hide = () => { toast?.remove(); toast = null; };
  function say(text, undo) {
    hide();
    clearTimeout(timer);
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.innerHTML = `<p>${text}</p>${undo ? "<button>Undo</button>" : ""}`;
    document.body.append(toast);
    const wait = () => { clearTimeout(timer); timer = setTimeout(hide, 10000); };
    toast.onmouseenter = toast.onfocusin = () => clearTimeout(timer);
    toast.onmouseleave = toast.onfocusout = wait;
    if (undo) toast.querySelector("button").onclick = () => { undo(); hide(); draw(); };
    wait();
  }

  document.addEventListener("click", (e) => {
    const link = e.target.closest("a"), done = e.target.closest("[data-done]"), off = e.target.closest("[data-off]");
    if (link && !["#dashboard", "#pipeline"].includes(link.getAttribute("href"))) {
      e.preventDefault();
      say(`${link.textContent.trim()} isn't part of this mockup.`);
    }
    if (off) say(`${off.dataset.off} isn't part of this mockup.`);
    if (done) { FOLLOW_UPS[done.dataset.done].done = true; draw(); }
    if (e.target.closest("[data-more]")) { showAll = !showAll; draw(); }
  });

  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  document.body.append(tip);
  const showTip = (e) => {
    const mark = e.target.closest?.("[data-tip]");
    tip.hidden = !mark;
    if (!mark) return;
    tip.innerHTML = `${esc(mark.dataset.tip)}<b>${mark.dataset.value}</b>`;
    const box = (mark.querySelector(".dot, path") ?? mark).getBoundingClientRect();
    tip.style.left = `${Math.min(Math.max(box.x + box.width / 2, 90), innerWidth - 90)}px`;
    tip.style.top = `${Math.max(box.y, 60)}px`;
  };
  document.addEventListener("mouseover", showTip);
  document.addEventListener("focusin", showTip);
  document.addEventListener("focusout", () => (tip.hidden = true));

  let moving;
  board.addEventListener("dragstart", (e) => {
    moving = e.target.closest(".card");
    e.dataTransfer.effectAllowed = "move";
    setTimeout(() => moving?.classList.add("moving"));
  });
  board.addEventListener("dragover", (e) => {
    const cards = e.target.closest("[data-drop]")?.querySelector(".cards");
    if (!cards || !moving) return;
    e.preventDefault();
    const next = [...cards.children].find((c) => c !== moving && e.clientY < c.getBoundingClientRect().y + c.offsetHeight / 2);
    if (next ? next.previousElementSibling !== moving : cards.lastElementChild !== moving) cards.insertBefore(moving, next ?? null);
  });
  board.addEventListener("drop", (e) => e.preventDefault());
  board.addEventListener("dragend", (e) => {
    const deal = DEALS.find((d) => d.id === Number(moving.dataset.id)), to = moving.parentElement.dataset.column, from = deal.stage;
    moving = null;
    if (e.dataTransfer.dropEffect === "none") return draw();
    const before = JSON.stringify([DEALS, ACTIVITY]);
    const newCustomer = !DEALS.some((d) => d.contact === deal.contact && d.stage === "Won");
    const order = [...board.querySelectorAll(".card")].map((c) => Number(c.dataset.id));
    DEALS.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    if (to !== from) {
      deal.stage = to;
      deal.prob = USUAL[to];
      if (OPEN.includes(to)) deal.reached = Math.max(deal.reached, OPEN.indexOf(to));
      else deal.close = TODAY;
      ACTIVITY = [{ type: "stage", what: `Moved from ${from} to ${to}`, who: deal.name, at: "Just now", to }, ...ACTIVITY].slice(0, 10);
      if (!OPEN.includes(to)) say(to === "Won" ? `Deal won.${newCustomer ? ` ${deal.contact} is now a customer.` : ""}` : `${esc(deal.name)} marked as lost.`,
        () => ([DEALS, ACTIVITY] = JSON.parse(before)));
    }
    draw();
  });

  addEventListener("hashchange", open);
  open();
  let width = document.body.clientWidth;
  new ResizeObserver(() => {
    if (document.body.clientWidth === width) return;
    width = document.body.clientWidth;
    draw();
  }).observe(document.body);
}
