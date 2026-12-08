/* Shared sample data, formats, icons and charts for the three Accountable mockups.
   The data follows docs/spec.md section 3.10, with today fixed at Dec 8, 2026.
   All names are made up. */
(function () {
  'use strict';

  const TODAY = '2026-12-08';
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  // Stage colors from decision 2. "fill" is the color used behind text, with "onFill" as the text color.
  const STAGES = [
    { key: 'new', name: 'New', color: '#06D6A0', fill: '#06D6A0', onFill: '#073B4C', prob: 10, open: true },
    { key: 'qualified', name: 'Qualified', color: '#FFC145', fill: '#FFC145', onFill: '#073B4C', prob: 25, open: true },
    { key: 'proposal', name: 'Proposal', color: '#F78C6B', fill: '#F78C6B', onFill: '#073B4C', prob: 50, open: true },
    { key: 'negotiation', name: 'Negotiation', color: '#118AB2', fill: '#0F7799', onFill: '#FFFFFF', prob: 75, open: true },
    { key: 'won', name: 'Won', color: '#073B4C', fill: '#073B4C', onFill: '#FFFFFF', prob: 100, open: false },
    { key: 'lost', name: 'Lost', color: '#CDD8DB', fill: '#CDD8DB', onFill: '#073B4C', prob: 0, open: false },
  ];
  const stage = key => STAGES.find(s => s.key === key);

  const D = (st, name, org, contact, value, close, prob) =>
    ({ stage: st, name, org, contact, value, close, prob: prob == null ? stage(st).prob : prob });

  // In column order (position), top first.
  const deals = [
    D('new', 'Pinecrest district licenses', 'Pinecrest Schools', 'Grace Park', 64000, '2027-02-12'),
    D('new', 'Juniper Bank onboarding', 'Juniper Bank', 'Noah Fischer', 55000, '2027-03-03'),
    D('new', 'Marlow supplier portal', 'Marlow Textiles', 'Owen Hughes', 47000, '2027-02-20'),
    D('new', 'Tidewater route planning', 'Tidewater Freight', "Liam O'Connor", 42000, '2027-01-22'),
    D('new', 'Larkspur front desk suite', 'Larkspur Inns', 'Chloe Dubois', 36000, '2027-02-05'),
    D('new', 'Calder Foods ordering portal', 'Calder Foods', 'Ravi Menon', 28000, '2027-01-30'),
    D('new', 'Redfern stock tracking', 'Redfern Pharmacy', 'Fatima Noor', 18000, '2027-01-15'),
    D('new', 'Westbrook case files', 'Westbrook Legal', 'Zoe Adams', 12000, '2027-01-09'),
    D('new', 'Meridian warehouse pilot', 'Meridian Supply', null, 10000, '2027-01-28'),

    D('qualified', 'Saltmarsh Hotels expansion', 'Saltmarsh Hotels', 'Sofia Marchetti', 72000, '2027-01-18'),
    D('qualified', 'Ironbridge site reports', 'Ironbridge Construction', 'Lucas Silva', 51000, '2026-12-04'),
    D('qualified', 'Cobalt Clinics scheduling', 'Cobalt Clinics', 'Aisha Rahman', 58000, '2026-12-30'),
    D('qualified', 'Oakline Retail stores', 'Oakline Retail', 'Ben Carter', 44000, '2027-01-12'),
    D('qualified', 'Hollis & Pike billing', 'Hollis & Pike LLP', 'James Whitaker', 41000, '2027-02-09'),
    D('qualified', 'Fernway member app', 'Fernway Credit Union', 'Mei Tanaka', 39000, '2027-02-02'),
    D('qualified', 'Lumen Academy timetable', 'Lumen Academy', 'Hannah Lindqvist', 26000, '2027-01-20'),
    D('qualified', 'Tidewater fleet add-on', 'Tidewater Freight', 'Daniel Reyes', 25000, '2027-01-26'),

    D('proposal', 'Kestrel line upgrade', 'Kestrel Manufacturing', 'Marcus Bell', 88000, '2026-12-19', 60),
    D('proposal', 'Granite Ridge rollout', 'Granite Ridge Builders', 'Tom Okafor', 64000, '2026-12-02'),
    D('proposal', 'Juniper Bank audit trail', 'Juniper Bank', 'Noah Fischer', 60000, '2027-01-29'),
    D('proposal', 'Cobalt patient reminders', 'Cobalt Clinics', 'David Cho', 52000, '2026-12-22'),
    D('proposal', 'Larkspur group booking', 'Larkspur Inns', 'Isabel Moreau', 47000, '2027-01-08'),
    D('proposal', 'Marlow stock control', 'Marlow Textiles', 'Owen Hughes', 38000, '2026-11-27'),
    D('proposal', 'Pinecrest parent portal', 'Pinecrest Schools', 'Grace Park', 35000, '2027-01-14'),

    D('negotiation', 'Northwind renewal', 'Northwind Logistics', 'Priya Shah', 45000, '2026-12-15', 90),
    D('negotiation', 'Fernway loan desk', 'Fernway Credit Union', 'Mei Tanaka', 48000, '2026-12-01'),
    D('negotiation', 'Hollis & Pike document vault', 'Hollis & Pike LLP', 'James Whitaker', 42000, '2027-01-06'),
    D('negotiation', 'Calder Foods recipe costing', 'Calder Foods', 'Ravi Menon', 35000, '2026-12-28'),
    D('negotiation', 'Saltmarsh spa bookings', 'Saltmarsh Hotels', 'Sofia Marchetti', 33000, '2026-12-21'),
    D('negotiation', 'Oakline loyalty cards', 'Oakline Retail', 'Ben Carter', 29000, '2026-12-18'),

    D('won', 'Bramble Health records', 'Bramble Health', 'Elena Ruiz', 58000, '2026-12-07'),
    D('won', 'Westbrook e-signing', 'Westbrook Legal', 'Zoe Adams', 38000, '2026-12-02'),
    D('won', 'Tidewater dock scheduling', 'Tidewater Freight', "Liam O'Connor", 96000, '2026-11-26'),
    D('won', 'Lumen Academy grading', 'Lumen Academy', 'Hannah Lindqvist', 74000, '2026-11-17'),
    D('won', 'Juniper Bank teller app', 'Juniper Bank', 'Noah Fischer', 75000, '2026-11-05'),
    D('won', 'Redfern prescriptions', 'Redfern Pharmacy', 'Fatima Noor', 92000, '2026-10-28'),
    D('won', 'Ironbridge safety logs', 'Ironbridge Construction', 'Lucas Silva', 80000, '2026-10-09'),
    D('won', 'Meridian route planner', 'Meridian Supply', 'Ana Kovac', 65000, '2026-09-21'),

    D('lost', 'Calder Foods analytics', 'Calder Foods', 'Ravi Menon', 30000, '2026-11-30'),
    D('lost', 'Larkspur spa module', 'Larkspur Inns', 'Chloe Dubois', 22000, '2026-11-12'),
    D('lost', 'Kestrel maintenance app', 'Kestrel Manufacturing', 'Marcus Bell', 41000, '2026-10-20'),
    D('lost', 'Oakline pricing tool', 'Oakline Retail', 'Ben Carter', 15000, '2026-09-30'),
  ];
  // Won and Lost show the last 90 days (decision 3). These are the older ones.
  const hiddenClosed = { won: 14, lost: 5 };

  const months = [
    [38000, 1], [52000, 1], [84000, 2], [45000, 1], [97000, 2], [88000, 2],
    [126000, 2], [141000, 2], [118000, 2], [172000, 2], [245000, 3], [96000, 2],
  ].map(([revenue, count], i) => ({ m: MONTHS[i], y: 2026, revenue, deals: count, current: i === 11 }));

  // Furthest stage reached, deals created in the last 12 months (decision 4).
  const funnelData = [['new', 3450000, 58], ['qualified', 2690000, 44], ['proposal', 2080000, 33],
    ['negotiation', 1560000, 24], ['won', 1108000, 16]];

  const followUps = {
    overdue: [
      { type: 'call', text: 'Call about the pilot results', record: 'Northwind renewal', recordType: 'deal', due: '2026-12-01' },
      { type: 'email', text: 'Send the revised quote with line 3 added', record: 'Kestrel line upgrade', recordType: 'deal', due: '2026-12-03' },
      { type: 'email', text: 'Answer the security questionnaire', record: 'Cobalt patient reminders', recordType: 'deal', due: '2026-12-04' },
      { type: 'call', text: 'Check the budget sign-off', record: 'Granite Ridge rollout', recordType: 'deal', due: '2026-12-07' },
    ],
    today: [
      { type: 'call', text: 'Book a demo for the teaching staff', record: 'Hannah Lindqvist', recordType: 'contact', due: '2026-12-08' },
    ],
    week: [
      { type: 'email', text: 'Send the contract draft', record: 'Saltmarsh spa bookings', recordType: 'deal', due: '2026-12-10' },
      { type: 'call', text: 'Ask for a reference customer', record: 'Fernway loan desk', recordType: 'deal', due: '2026-12-11' },
      { type: 'email', text: 'Confirm the start date for the stores', record: 'Oakline loyalty cards', recordType: 'deal', due: '2026-12-14' },
      { type: 'note', text: 'Share the onboarding plan', record: 'Ana Kovac', recordType: 'contact', due: '2026-12-15' },
    ],
    later: 3,
  };

  const recent = [
    { kind: 'stage', when: '2026-12-08T09:40', record: 'Northwind renewal', from: 'Proposal', to: 'Negotiation' },
    { kind: 'call', when: '2026-12-08T09:12', record: 'Northwind renewal', recordType: 'deal', text: 'Agreed the renewal terms. Legal review next.' },
    { kind: 'customer', when: '2026-12-07T16:55', record: 'Elena Ruiz', deal: 'Bramble Health records' },
    { kind: 'stage', when: '2026-12-07T16:50', record: 'Bramble Health records', from: 'Negotiation', to: 'Won' },
    { kind: 'email', when: '2026-12-07T14:15', record: 'Marcus Bell', recordType: 'contact', text: 'Sent the revised quote for line 3.' },
    { kind: 'note', when: '2026-12-04T11:30', record: 'Cobalt patient reminders', recordType: 'deal', text: 'IT wants the hosting details in writing.' },
    { kind: 'stage', when: '2026-12-04T10:05', record: 'Saltmarsh spa bookings', from: 'Proposal', to: 'Negotiation' },
    { kind: 'call', when: '2026-12-03T15:20', record: 'Hannah Lindqvist', recordType: 'contact', text: 'Teachers want a demo before term ends.' },
    { kind: 'stage', when: '2026-12-02T17:10', record: 'Westbrook e-signing', from: 'Negotiation', to: 'Won' },
    { kind: 'email', when: '2026-12-02T09:00', record: 'Lucas Silva', recordType: 'contact', text: 'Chased the sample site report.' },
  ];

  // Figures
  const sum = (arr, f) => arr.reduce((a, d) => a + f(d), 0);
  const expectedOf = arr => Math.round(sum(arr, d => d.value * d.prob / 100));
  const isLate = d => stage(d.stage).open && d.close < TODAY;
  const open = deals.filter(d => stage(d.stage).open);
  const figures = {
    openValue: sum(open, d => d.value),
    openCount: open.length,
    expected: expectedOf(open),
    wonMonthValue: months[11].revenue,
    wonMonthCount: months[11].deals,
    won12: 22,
    lost12: 9,
    won12Value: sum(months, m => m.revenue),
    lateCount: deals.filter(isLate).length,
    overdueCount: followUps.overdue.length,
  };
  figures.winRate = figures.won12 / (figures.won12 + figures.lost12);

  const columns = STAGES.map(s => {
    const ds = deals.filter(d => d.stage === s.key);
    return Object.assign({}, s, { deals: ds, count: ds.length, value: sum(ds, d => d.value), expected: expectedOf(ds), hidden: hiddenClosed[s.key] || 0 });
  });

  const funnel = funnelData.map(([key, value, count], i, arr) => Object.assign({}, stage(key), {
    value, count, share: value / arr[0][1], conv: i ? value / arr[i - 1][1] : null, prev: i ? stage(arr[i - 1][0]).name : null,
  }));

  // Formats (spec R-FMT-1 and R-FMT-2)
  const money = n => '$' + Math.round(n).toLocaleString('en-US');
  const moneyShort = n => (n === 0 ? '$0' : n >= 1e6 ? '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : '$' + Math.round(n / 1000) + 'k');
  const pct = f => Math.round(f * 100) + '%';
  const parts = s => s.slice(0, 10).split('-').map(Number);
  const fmtDate = s => { const [y, m, d] = parts(s); return `${MONTHS[m - 1]} ${d}, ${y}`; };
  const fmtShort = s => { const [, m, d] = parts(s); return `${MONTHS[m - 1]} ${d}`; };
  const dayNum = s => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; };
  const daysFromToday = s => dayNum(s) - dayNum(TODAY);
  const weekday = s => { const [y, m, d] = parts(s); return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };
  const fmtTime = s => {
    const [h, mi] = s.slice(11, 16).split(':').map(Number);
    return `${h % 12 || 12}:${String(mi).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  };
  const fmtDateTime = s => `${fmtDate(s)}, ${fmtTime(s)}`;
  const dayLabel = s => { const n = daysFromToday(s); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : fmtDate(s); };
  const dueLabel = s => {
    const n = daysFromToday(s);
    if (n < 0) return `${-n} day${n === -1 ? '' : 's'} overdue`;
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    return `In ${n} days`;
  };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Lucide icons, inlined so the mockups work offline apart from the fonts.
  const ICONS = {
    dashboard: '<rect width="7" height="9" x="3" y="3" rx="1"/><rect width="7" height="5" x="14" y="3" rx="1"/><rect width="7" height="9" x="14" y="12" rx="1"/><rect width="7" height="5" x="3" y="16" rx="1"/>',
    building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/><path d="M10 18h4"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    deals: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    pipeline: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7"/><path d="M12 7v4"/><path d="M16 7v9"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
    stage: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    customer: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    up: '<path d="m18 15-6-6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    top: '<path d="M5 3h14"/><path d="m18 13-6-6-6 6"/><path d="M12 7v14"/>',
    open: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    chevron: '<path d="m9 18 6-6-6-6"/>',
  };
  const icon = (name, cls) => `<svg class="icon${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name]}</svg>`;

  // Shared wording for activity entries
  const kindName = { call: 'Call', email: 'Email', note: 'Note' };
  function recentTitle(a) {
    const link = t => `<a href="#">${esc(t)}</a>`;
    if (a.kind === 'stage') return `${link(a.record)} moved from ${a.from} to ${a.to}`;
    if (a.kind === 'customer') return `${link(a.record)} became a customer when ${link(a.deal)} was won`;
    const prep = a.recordType === 'contact' && a.kind !== 'note' ? 'with' : 'on';
    return `${kindName[a.kind]} ${prep} ${link(a.record)}`;
  }

  // Charts
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }

  function tooltip(host) {
    const t = document.createElement('div');
    t.className = 'chart-tip';
    host.appendChild(t);
    return {
      show(lines, ax, ay, mode) {
        t.replaceChildren(...lines.map(([cls, txt]) => { const d = document.createElement('div'); d.className = cls; d.textContent = txt; return d; }));
        t.classList.add('show');
        const W = host.clientWidth, w = t.offsetWidth, h = t.offsetHeight;
        let left, top;
        if (mode === 'side') {
          left = ax + 16 + w > W ? ax - 16 - w : ax + 16;
          top = ay - h / 2;
        } else {
          left = Math.max(0, Math.min(W - w, ax - w / 2));
          top = ay - h - 10;
        }
        t.style.left = left + 'px';
        t.style.top = top + 'px';
      },
      hide() { t.classList.remove('show'); },
    };
  }

  // Narrow charts label every other month so the names don't run together.
  function monthAxis(svg, x, yy, band) {
    const every = band < 36 ? 2 : 1;
    months.forEach((d, i) => {
      if (i % every) return;
      svg.appendChild(el('text', { x: x(i), y: yy, 'text-anchor': 'middle', class: 'axis-m' }, d.m));
      const sub = i === 0 || d.m === 'Jan' ? String(d.y) : d.current ? 'so far' : '';
      if (sub) svg.appendChild(el('text', { x: x(i), y: yy + 16, 'text-anchor': 'middle', class: 'axis-sub' }, sub));
    });
  }

  function yGrid(svg, ticks, y, m, W, label) {
    for (const t of ticks) {
      const yy = Math.round(y(t)) + 0.5;
      svg.appendChild(el('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: t === 0 ? 'grid base' : 'grid' }));
      svg.appendChild(el('text', { x: m.l - 10, y: yy + 4, 'text-anchor': 'end', class: 'axis' }, label(t)));
    }
  }

  // Revenue won per month: Sea Green line, 3 px, with points. The current month is a hollow point.
  function lineChart(host, opt) {
    const o = Object.assign({ height: 260, color: '#06D6A0', stroke: 3, area: false, pin: null, xLabels: true, peak: true, left: 60, right: 16, top: 30 }, opt);
    const W = host.clientWidth, H = o.height;
    if (!W) return;
    const m = { l: o.left, r: o.right, t: o.top, b: o.xLabels ? 48 : 12 };
    const max = 250000;
    const pw = W - m.l - m.r, ph = H - m.t - m.b, band = pw / months.length;
    const x = i => m.l + band * (i + 0.5);
    const y = v => m.t + ph * (1 - v / max);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    yGrid(svg, [0, 50000, 100000, 150000, 200000, 250000], y, m, W, moneyShort);
    if (o.xLabels) monthAxis(svg, x, H - m.b + 22, band);
    const cross = el('line', { y1: m.t - 10, y2: y(0), class: 'cross', visibility: 'hidden' });
    svg.appendChild(cross);
    const pts = months.map((d, i) => [x(i), y(d.revenue)]);
    const line = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' L');
    if (o.area) {
      svg.appendChild(el('path', { d: `${line} L${pts[11][0].toFixed(1)},${y(0)} L${pts[0][0].toFixed(1)},${y(0)} Z`, fill: o.color, 'fill-opacity': 0.1 }));
    }
    svg.appendChild(el('path', { d: line, fill: 'none', stroke: o.color, 'stroke-width': o.stroke, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    const dots = pts.map(([px, py], i) => svg.appendChild(el('circle', months[i].current
      ? { cx: px, cy: py, r: 4.5, fill: '#fff', stroke: o.color, 'stroke-width': 2.5 }
      : { cx: px, cy: py, r: 4.5, fill: o.color, stroke: '#fff', 'stroke-width': 2 })));
    if (o.peak) {
      const pi = months.reduce((b, d, i) => (d.revenue > months[b].revenue ? i : b), 0);
      svg.appendChild(el('text', { x: pts[pi][0], y: pts[pi][1] - 14, 'text-anchor': 'middle', class: 'peak' }, money(months[pi].revenue)));
    }
    const hit = el('rect', { x: m.l, y: 0, width: pw, height: H, fill: 'transparent' });
    svg.appendChild(hit);
    host.replaceChildren(svg);
    const tip = tooltip(host);
    const show = i => {
      const d = months[i];
      cross.setAttribute('x1', pts[i][0]);
      cross.setAttribute('x2', pts[i][0]);
      cross.setAttribute('visibility', 'visible');
      dots.forEach((c, j) => c.setAttribute('r', j === i ? 6 : 4.5));
      tip.show([['tip-when', `${d.m} ${d.y}${d.current ? ', so far' : ''}`], ['tip-val', money(d.revenue)],
        ['tip-sub', `from ${d.deals} deal${d.deals === 1 ? '' : 's'}`]], pts[i][0], pts[i][1], 'side');
    };
    const hide = () => { cross.setAttribute('visibility', 'hidden'); dots.forEach(c => c.setAttribute('r', 4.5)); tip.hide(); };
    hit.addEventListener('pointermove', e => {
      const r = svg.getBoundingClientRect();
      show(Math.max(0, Math.min(11, Math.floor((e.clientX - r.left - m.l) / band))));
    });
    hit.addEventListener('pointerleave', () => (o.pin != null ? show(o.pin) : hide()));
    if (o.pin != null) show(o.pin);
  }

  // Deals won per month: Sea Green columns, 24 px at most, rounded tops. The current month is hollow.
  function barChart(host, opt) {
    const o = Object.assign({ height: 200, color: '#06D6A0', xLabels: true, pin: null, left: 60, right: 16, top: 16 }, opt);
    const W = host.clientWidth, H = o.height;
    if (!W) return;
    const m = { l: o.left, r: o.right, t: o.top, b: o.xLabels ? 48 : 8 };
    const pw = W - m.l - m.r, ph = H - m.t - m.b, band = pw / months.length;
    const bw = Math.min(24, band * 0.56);
    const x = i => m.l + band * (i + 0.5);
    const y = v => m.t + ph * (1 - v / 3);
    const svg = el('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
    yGrid(svg, [0, 1, 2, 3], y, m, W, String);
    if (o.xLabels) monthAxis(svg, x, H - m.b + 22, band);
    const bars = [], hits = [];
    months.forEach((d, i) => {
      const x0 = x(i) - bw / 2, top = y(d.deals), base = Math.round(y(0)), r = Math.min(4, base - top);
      const inset = d.current ? 1.25 : 0;
      const a = x0 + inset, b = x0 + bw - inset, t = top + inset;
      const p = `M${a},${base} V${t + r} Q${a},${t} ${a + r},${t} H${b - r} Q${b},${t} ${b},${t + r} V${base} Z`;
      bars.push(svg.appendChild(el('path', d.current
        ? { d: p, fill: '#fff', stroke: o.color, 'stroke-width': 2.5, class: 'bar' }
        : { d: p, fill: o.color, class: 'bar' })));
      hits.push(svg.appendChild(el('rect', { x: m.l + band * i, y: m.t - 10, width: band, height: ph + 10, fill: 'transparent' })));
    });
    host.replaceChildren(svg);
    const tip = tooltip(host);
    const show = i => {
      const d = months[i];
      bars.forEach((bar, j) => bar.classList.toggle('on', j === i));
      tip.show([['tip-when', `${d.m} ${d.y}${d.current ? ', so far' : ''}`], ['tip-val', `${d.deals} deal${d.deals === 1 ? '' : 's'} won`],
        ['tip-sub', money(d.revenue)]], x(i), y(d.deals), 'above');
    };
    const hide = () => { bars.forEach(bar => bar.classList.remove('on')); tip.hide(); };
    hits.forEach((h, i) => {
      h.addEventListener('pointerenter', () => show(i));
      h.addEventListener('pointerleave', () => (o.pin != null ? show(o.pin) : hide()));
    });
    if (o.pin != null) show(o.pin);
  }

  // Open value by stage as one bar split into parts, with a 2 px gap between them.
  function segBar(host, opt) {
    const o = Object.assign({ height: 28, radius: 4, gap: 2 }, opt);
    const cols = columns.filter(c => c.open);
    host.classList.add('segbar');
    host.style.height = o.height + 'px';
    host.style.gap = o.gap + 'px';
    host.replaceChildren();
    const tip = tooltip(host);
    cols.forEach(c => {
      const d = document.createElement('div');
      d.className = 'seg';
      d.style.flex = `${c.value} 1 0px`;
      d.style.background = c.color;
      d.style.borderRadius = o.radius + 'px';
      d.tabIndex = 0;
      d.setAttribute('role', 'img');
      d.setAttribute('aria-label', `${c.name}: ${money(c.value)} in ${c.count} deals, ${money(c.expected)} expected`);
      const on = () => tip.show([['tip-when', c.name], ['tip-val', money(c.value)], ['tip-sub', `${c.count} deals, ${money(c.expected)} expected`]],
        d.offsetLeft + d.offsetWidth / 2, 0, 'above');
      d.addEventListener('pointerenter', on);
      d.addEventListener('focus', on);
      d.addEventListener('pointerleave', tip.hide);
      d.addEventListener('blur', tip.hide);
      host.appendChild(d);
    });
  }

  // Views: the sidebar switches between the dashboard and the pipeline.
  const handlers = { dashboard: [], pipeline: [] };
  const current = () => (location.hash === '#pipeline' ? 'pipeline' : 'dashboard');
  function route() {
    const v = current();
    document.querySelectorAll('[data-view]').forEach(s => { s.hidden = s.dataset.view !== v; });
    document.querySelectorAll('[data-nav]').forEach(a => {
      if (a.dataset.nav === v) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    handlers[v].forEach(fn => fn());
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(e => { e.innerHTML = icon(e.dataset.icon); });
  }
  window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => handlers[current()].forEach(fn => fn()), 120);
  });
  document.addEventListener('DOMContentLoaded', () => {
    hydrateIcons();
    route();
    if (document.fonts) document.fonts.ready.then(() => handlers[current()].forEach(fn => fn()));
  });

  window.MOCK = {
    TODAY, STAGES, stage, deals, months, columns, figures, funnel, followUps, recent, isLate,
    money, moneyShort, pct, fmtDate, fmtShort, fmtTime, fmtDateTime, dayLabel, dueLabel, daysFromToday, weekday, esc,
    icon, recentTitle, lineChart, barChart, segBar, hydrateIcons,
    onShow: (view, fn) => handlers[view].push(fn),
  };
})();
