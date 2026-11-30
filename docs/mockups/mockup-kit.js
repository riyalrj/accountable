/* Shared sample data and drawing helpers for the Accountable mockups.
   Every name and figure is made up. "Today" is Sunday, Nov 29, 2026. */
window.KIT = (function () {
  const TODAY = new Date(2026, 10, 29)

  const STAGES = [
    { key: 'new', name: 'New', prob: 10, color: '#06D6A0', tint: '#CDF7EC', ink: '#037C5D' },
    { key: 'qualified', name: 'Qualified', prob: 25, color: '#FFC145', tint: '#FFF3DA', ink: '#8A6825' },
    { key: 'proposal', name: 'Proposal', prob: 50, color: '#F78C6B', tint: '#FDE8E1', ink: '#A15B46' },
    { key: 'negotiation', name: 'Negotiation', prob: 75, color: '#118AB2', tint: '#CFE8F0', ink: '#0F7799' },
    { key: 'won', name: 'Won', prob: 100, color: '#073B4C', tint: '#DAE2E4', ink: '#073B4C' },
    { key: 'lost', name: 'Lost', prob: 0, color: '#9DB0B6', tint: '#E6EBED', ink: '#4C727E' },
  ]
  const OPEN = ['new', 'qualified', 'proposal', 'negotiation']
  const stage = (key) => STAGES.find((s) => s.key === key)
  const day = (s) => {
    const [y, m, d] = s.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const at = (s) => {
    const [date, time] = s.split(' ')
    const d = day(date)
    const [h, min] = time.split(':').map(Number)
    d.setHours(h, min)
    return d
  }
  const sum = (list, f) => list.reduce((t, x) => t + f(x), 0)

  // [name, organization, main contact, stage, value, close date, probability set by hand]
  const DEALS = [
    ['Route planning seats', 'Quayside Freight', 'Owen Pryce', 'new', 18000, '2027-01-15'],
    ['Front desk scheduling', 'Birchmont Dental', 'Leah Okafor', 'new', 9500, '2027-02-02'],
    ['Spring store rollout', 'Arden Outfitters', 'Tomás Rivera', 'new', 24000, '2027-01-28'],
    ['Branch kiosk pilot', 'Kestrel Credit Union', null, 'new', 15000, '2026-12-18'],
    ['Analyst seats', 'Orrin Analytics', 'Priya Natarajan', 'qualified', 36000, '2026-12-20'],
    ['Clinic scheduling', 'Marlow Clinics', 'Daniel Hughes', 'qualified', 28500, '2027-01-10'],
    ['Service plan', 'Fenwick Tooling', 'Grace Lindqvist', 'qualified', 12000, '2026-11-20'],
    ['Renewal 2027', 'Halden Foods', 'Maya Chen', 'proposal', 48000, '2026-12-12', 60],
    ['Store pilot', 'Tessaly Retail', 'Ben Achterberg', 'proposal', 31000, '2026-12-30'],
    ['Patient records', 'Calder Health', 'Sofia Marques', 'proposal', 54000, '2026-11-25'],
    ['Reporting add-on', 'Stillwater Systems', 'Ravi Menon', 'proposal', 8500, '2027-01-06'],
    ['Fleet tracking', 'Brightwater Logistics', 'Hannah Brooks', 'negotiation', 72000, '2026-12-08'],
    ['Advisory retainer', 'Ashby & Rowe', 'Marcus Webb', 'negotiation', 26000, '2026-12-15'],
    ['Line upgrade', 'Northgate Machining', 'Elena Petrova', 'negotiation', 39500, '2026-11-18'],
    ['Team licences', 'Pellwood Software', 'Jonah Reyes', 'won', 41000, '2026-11-24'],
    ['Checkout terminals', 'Halden Foods', 'Maya Chen', 'won', 28500, '2026-11-16'],
    ['Shipment tracking', 'Quayside Freight', 'Owen Pryce', 'won', 22500, '2026-11-05'],
    ['Intake forms', 'Marlow Clinics', 'Daniel Hughes', 'won', 44000, '2026-10-27'],
    ['Analyst training', 'Orrin Analytics', 'Priya Natarajan', 'won', 32500, '2026-10-09'],
    ['Web store', 'Arden Outfitters', 'Tomás Rivera', 'won', 38000, '2026-09-22'],
    ['Lobby kiosks', 'Kestrel Credit Union', 'Nadia Karim', 'lost', 19000, '2026-11-12'],
    ['Loyalty app', 'Tessaly Retail', 'Ben Achterberg', 'lost', 27000, '2026-09-30'],
  ].map(([name, org, contact, stageKey, value, close, prob]) => {
    const p = prob ?? stage(stageKey).prob
    const closeDate = day(close)
    return {
      name,
      org,
      contact,
      stage: stageKey,
      value,
      prob: p,
      close: closeDate,
      expected: Math.round((value * p) / 100),
      late: OPEN.includes(stageKey) && closeDate < TODAY,
    }
  })

  const COLUMNS = STAGES.map((s) => {
    const deals = DEALS.filter((d) => d.stage === s.key)
    return {
      ...s,
      deals,
      count: deals.length,
      value: sum(deals, (d) => d.value),
      expected: sum(deals, (d) => d.expected),
    }
  })

  // Last 12 months: [month, year, revenue won, deals won, deals lost]
  const MONTHS = [
    ['Dec', 2025, 24000, 1, 1],
    ['Jan', 2026, 18500, 1, 1],
    ['Feb', 2026, 52000, 2, 0],
    ['Mar', 2026, 31000, 1, 1],
    ['Apr', 2026, 58500, 2, 1],
    ['May', 2026, 27000, 1, 1],
    ['Jun', 2026, 64000, 2, 0],
    ['Jul', 2026, 49500, 2, 1],
    ['Aug', 2026, 71000, 2, 1],
    ['Sep', 2026, 38000, 1, 1],
    ['Oct', 2026, 76500, 2, 0],
    ['Nov', 2026, 92000, 3, 1],
  ].map(([label, year, revenue, won, lost]) => ({ label, year, revenue, won, lost }))

  // Deals created in the last 12 months: value that reached each stage
  const FUNNEL = [
    ['new', 1486000],
    ['qualified', 1152000],
    ['proposal', 868000],
    ['negotiation', 694000],
    ['won', 548000],
  ].map(([key, value], i, all) => ({
    ...stage(key),
    value,
    share: i ? Math.round((value / all[i - 1][1]) * 100) : null,
  }))

  const open = DEALS.filter((d) => OPEN.includes(d.stage))
  const thisMonth = MONTHS[11]
  const lastMonth = MONTHS[10]
  const wonCount = sum(MONTHS, (m) => m.won)
  const lostCount = sum(MONTHS, (m) => m.lost)
  const SUMMARY = {
    wonThisMonth: thisMonth.revenue,
    dealsWonThisMonth: thisMonth.won,
    wonLastMonth: lastMonth.revenue,
    change: Math.round(((thisMonth.revenue - lastMonth.revenue) / lastMonth.revenue) * 100),
    openValue: sum(open, (d) => d.value),
    openExpected: sum(open, (d) => d.expected),
    openCount: open.length,
    lateCount: open.filter((d) => d.late).length,
    wonCount,
    closedCount: wonCount + lostCount,
    winRate: Math.round((wonCount / (wonCount + lostCount)) * 100),
  }

  const FOLLOW_UPS = [
    ['call', 'Chase the signed order form', 'Line upgrade', '2026-11-24'],
    ['email', 'Send the revised pricing', 'Patient records', '2026-11-26'],
    ['call', 'Check in now the trial has ended', 'Grace Lindqvist', '2026-11-27'],
    ['call', 'Walk through the contract changes', 'Fleet tracking', '2026-11-29'],
    ['email', 'Share the Marlow case study', 'Priya Natarajan', '2026-11-30'],
    ['note', 'Draft the renewal proposal', 'Renewal 2027', '2026-12-02'],
    ['call', 'Intro call with the finance lead', 'Branch kiosk pilot', '2026-12-04'],
    ['email', 'Send the onboarding pack', 'Ravi Menon', '2026-12-06'],
  ].map(([type, text, on, due]) => ({ type, text, on, due: day(due) }))

  const ACTIVITY = [
    ['stage', 'Moved from Qualified to Proposal', 'Renewal 2027', '2026-11-28 16:10', 'proposal'],
    ['call', 'Agreed a 36-month term. Their legal team is reviewing it.', 'Fleet tracking', '2026-11-28 15:25'],
    ['email', 'Sent the updated quote with volume pricing', 'Maya Chen', '2026-11-27 11:02'],
    ['note', 'Budget confirmed for Q1. Decision expected mid-January.', 'Analyst seats', '2026-11-26 17:40'],
    ['stage', 'Moved from Negotiation to Won', 'Team licences', '2026-11-24 09:15', 'won'],
    ['call', 'Demo for the clinic managers went well', 'Daniel Hughes', '2026-11-23 14:30'],
    ['stage', 'Moved from Proposal to Negotiation', 'Advisory retainer', '2026-11-20 10:05', 'negotiation'],
    ['email', 'Asked for the signed order form', 'Line upgrade', '2026-11-19 16:45'],
    ['stage', 'Created at New', 'Spring store rollout', '2026-11-18 13:20', 'new'],
    ['note', 'Met at the logistics expo. Wants pricing in January.', 'Owen Pryce', '2026-11-17 12:00'],
  ].map(([type, text, on, when, to]) => ({ type, text, on, at: at(when), to }))

  // Formatting, as in docs/spec.md
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US')
  const moneyShort = (n) => {
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'
    if (n >= 1e4) return '$' + Math.round(n / 1e3) + 'K'
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'
    return '$' + n
  }
  const fmtDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const fmtTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ')
  const daysFrom = (d) => Math.round((d - TODAY) / 86400000)
  const dueText = (d) => {
    const n = daysFrom(d)
    if (n === 0) return 'Due today'
    if (n === 1) return 'Due tomorrow'
    if (n > 1) return `Due in ${n} days`
    return n === -1 ? '1 day overdue' : `${-n} days overdue`
  }

  // Icons, drawn after Lucide
  const ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    building:
      '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4M10 10h4M10 14h4M10 18h4"/>',
    users:
      '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    dollar: '<circle cx="12" cy="12" r="10"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 18V6"/>',
    kanban: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
    call: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
    email: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    note: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8M16 17H8M10 9H8"/>',
    stage: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    plus: '<path d="M5 12h14M12 5v14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
  }
  const sprite =
    '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' +
    Object.entries(ICONS)
      .map(
        ([k, v]) =>
          `<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`,
      )
      .join('') +
    '</svg>'
  document.body.insertAdjacentHTML('afterbegin', sprite)
  const icon = (name, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`

  const NAV = [
    ['dashboard', 'Dashboard', 'grid'],
    ['organizations', 'Organizations', 'building'],
    ['contacts', 'Contacts', 'users'],
    ['deals', 'Deals', 'dollar'],
    ['pipeline', 'Pipeline', 'kanban'],
  ]
  const sidebar = (active) => `
    <a class="skip" href="#">Skip to content</a>
    <div class="brand"><span class="brand-mark" aria-hidden="true">A</span><span>Accountable</span></div>
    <nav aria-label="Sections">${NAV.map(([key, label, ic]) => {
      const href = key === 'dashboard' || key === 'pipeline' ? `#${key}` : '#'
      const current = key === active
      return `<a href="${href}" class="nav-link${current ? ' active' : ''}"${current ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`
    }).join('')}</nav>`

  const dot = (s) => `<i class="dot" style="background:${s.color}"></i>`
  const stageBadge = (key) => {
    const s = stage(key)
    return `<span class="badge" style="background:${s.tint}">${dot(s)}${s.name}</span>`
  }
  const late = '<span class="badge late"><i class="dot"></i>Late</span>'

  const card = (d, extra = '') => `
    <article class="card${extra}" tabindex="0" aria-label="${d.name}, ${d.org}, ${money(d.value)}${d.late ? ', late' : ''}">
      <div class="card-name">${d.name}</div>
      <div class="card-org">${d.org}</div>
      <div class="card-value"><span class="num">${money(d.value)}</span>${d.late ? late : ''}</div>
      <div class="card-foot">${icon('calendar')}<span>${fmtDate(d.close)}</span></div>
      <div class="card-contact${d.contact ? '' : ' none'}">${icon('user')}<span>${d.contact || 'No main contact'}</span></div>
    </article>`

  const followUp = (f) => {
    const overdue = daysFrom(f.due) < 0
    return `<li class="fu${overdue ? ' overdue' : ''}">
      <span class="check" role="checkbox" aria-checked="false" tabindex="0" aria-label="Mark done: ${f.text}"></span>
      <span class="type-icon">${icon(f.type)}</span>
      <span class="fu-body"><span class="fu-text">${f.text}</span>
        <span class="meta"><a href="#">${f.on}</a><span class="fu-due">${dueText(f.due)}</span></span></span>
    </li>`
  }

  const activity = (a) => {
    const tint = a.type === 'stage' ? `style="background:${stage(a.to).tint}"` : ''
    return `<li class="act">
      <span class="type-icon" ${tint}>${icon(a.type)}</span>
      <span class="act-body"><span class="act-text">${a.text}</span>
        <span class="meta"><a href="#">${a.on}</a><span>${fmtDate(a.at)}, ${fmtTime(a.at)}</span></span></span>
    </li>`
  }

  // Charts as plain SVG. Thin marks, recessive grid, one axis.
  function lineChart(o) {
    const W = o.width,
      H = o.height
    const p = { t: 16, r: 64, b: 46, l: 50, ...o.pad }
    const iw = W - p.l - p.r,
      ih = H - p.t - p.b,
      n = o.values.length
    const x = (i) => p.l + (iw * i) / (n - 1)
    const y = (v) => p.t + ih - (ih * v) / o.max
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${o.label}">`
    o.ticks.forEach((t) => {
      s += `<line x1="${p.l}" x2="${W - p.r + 8}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}"/>`
      s += `<text x="${p.l - 10}" y="${y(t) + 4}" text-anchor="end" class="axis" fill="${o.text}">${moneyShort(t)}</text>`
    })
    o.labels.forEach((l, i) => {
      s += `<text x="${x(i)}" y="${H - p.b + 22}" text-anchor="middle" class="axis-x" fill="${o.text}">${l.label}</text>`
      if (i === 0 || l.label === 'Jan')
        s += `<text x="${x(i)}" y="${H - p.b + 38}" text-anchor="middle" class="axis-x" fill="${o.text}">${l.year}</text>`
    })
    const pts = o.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    if (o.area) s += `<path d="M${pts.join(' L')} L${x(n - 1)},${y(0)} L${x(0)},${y(0)} Z" fill="${o.area}"/>`
    s += `<path d="M${pts.join(' L')}" fill="none" stroke="${o.line}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`
    const lx = x(n - 1),
      ly = y(o.values[n - 1])
    s += `<circle cx="${lx}" cy="${ly}" r="5" fill="${o.mark || o.line}" stroke="${o.surface}" stroke-width="2"/>`
    s += `<text x="${lx + 12}" y="${ly + 4}" class="axis-strong" fill="${o.strong || o.line}">${moneyShort(o.values[n - 1])}</text>`
    o.values.forEach((v, i) => {
      s += `<rect x="${x(i) - iw / (n - 1) / 2}" y="${p.t}" width="${iw / (n - 1)}" height="${ih}" fill="transparent"><title>${o.labels[i].label} ${o.labels[i].year}: ${money(v)} won</title></rect>`
    })
    return s + '</svg>'
  }

  function groupedBars(o) {
    const W = o.width,
      H = o.height
    const p = { t: 12, r: 8, b: 46, l: 28, ...o.pad }
    const iw = W - p.l - p.r,
      ih = H - p.t - p.b,
      n = o.labels.length
    const gw = iw / n,
      bw = o.barWidth || 8,
      gap = 2
    const y = (v) => p.t + ih - (ih * v) / o.max
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${o.label}">`
    o.ticks.forEach((t) => {
      s += `<line x1="${p.l}" x2="${W - p.r}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}"/>`
      s += `<text x="${p.l - 8}" y="${y(t) + 4}" text-anchor="end" class="axis" fill="${o.text}">${t}</text>`
    })
    const total = o.series.length * bw + (o.series.length - 1) * gap
    o.labels.forEach((l, i) => {
      const cx = p.l + gw * i + gw / 2
      o.series.forEach((sr, j) => {
        const v = sr.values[i]
        if (!v) return
        const bx = cx - total / 2 + j * (bw + gap),
          top = y(v),
          base = y(0),
          r = Math.min(4, bw / 2)
        s += `<path d="M${bx},${base} V${top + r} Q${bx},${top} ${bx + r},${top} H${bx + bw - r} Q${bx + bw},${top} ${bx + bw},${top + r} V${base} Z" fill="${sr.color}"><title>${l.label} ${l.year}: ${v} ${sr.name.toLowerCase()}</title></path>`
      })
      if (i % (o.every || 1) === 0)
        s += `<text x="${cx}" y="${H - p.b + 22}" text-anchor="middle" class="axis-x" fill="${o.text}">${l.label}</text>`
      if (o.years !== false && (i === 0 || l.label === 'Jan'))
        s += `<text x="${cx}" y="${H - p.b + 38}" text-anchor="middle" class="axis-x" fill="${o.text}">${l.year}</text>`
    })
    return s + '</svg>'
  }

  return {
    TODAY,
    STAGES,
    OPEN,
    stage,
    DEALS,
    COLUMNS,
    MONTHS,
    FUNNEL,
    SUMMARY,
    FOLLOW_UPS,
    ACTIVITY,
    money,
    moneyShort,
    fmtDate,
    fmtTime,
    daysFrom,
    dueText,
    icon,
    sidebar,
    dot,
    stageBadge,
    card,
    followUp,
    activity,
    lineChart,
    groupedBars,
    overdue: FOLLOW_UPS.filter((f) => daysFrom(f.due) < 0),
    comingUp: FOLLOW_UPS.filter((f) => daysFrom(f.due) >= 0 && daysFrom(f.due) <= 7),
  }
})()
