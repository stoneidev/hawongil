/* 하원길 v2 화면 (vanilla JS). 데이터·계산 엔진은 v1과 같다: window.HAWON_DATA, window.Core
 * 화면 모델: "시간 테이프" — 하교부터 귀가까지를 한 줄의 시간으로 보고, 빈 구간(주황 빗금)을 채워 나가는 도구.
 * 새 상호작용: 빠른 이동(⌘K · /), 단축키(←→·1~5 요일, N 일정 추가, G S/E/F 이동, ? 도움말), 요일 스와이프, 시트 끌어내리기.
 * 목업 범위는 v1과 같다: 로그인(000000), 동네 인증(1234), 후기 저장(이 기기), 영수증 첨부(업로드 없음). */
;(function () {
  'use strict'
  const C = window.Core
  const DATA = window.HAWON_DATA
  const ACADEMIES = DATA.academies
  const SCHOOLS = DATA.schools
  const BY_ID = new Map(ACADEMIES.map((a) => [a.id, a]))
  const MOCK_CODE = '1234'
  const KEY = 'hawongil:proto:v1' // v1과 같은 저장소: 두 화면을 같은 데이터로 비교할 수 있다
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches

  // ───────────────────────── icons (stroke 1.75, 24px) ─────────────────────────
  const P = {
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    command: '<path d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    warn: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    check: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="m9 20 3-6 2 2v6M8 12l2-4 4 1 3 3M10 8l-3 3"/>',
    bus: '<rect x="4" y="3" width="16" height="15" rx="2"/><path d="M4 11h16M8 21v-3M16 21v-3M8 15h.01M16 15h.01"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
    school: '<path d="m4 6 8-4 8 4M18 10v11M6 10v11M2 21h20M14 21v-4a2 2 0 0 0-4 0v4M12 7v.01"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    receipt: '<path d="M4 2v20l3-2 3 2 2-2 2 2 3-2 3 2V2l-3 2-3-2-2 2-2-2-3 2Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
    edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    next: '<path d="m9 18 6-6-6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    sparkle: '<path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9Z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    map: '<path d="M14.1 4.6 9.9 2.4a2 2 0 0 0-1.8 0L3.6 4.6A1 1 0 0 0 3 5.5v14.9a1 1 0 0 0 1.4.9l3.7-1.9a2 2 0 0 1 1.8 0l4.2 2.2a2 2 0 0 0 1.8 0l4.5-2.2a1 1 0 0 0 .6-.9V3.6a1 1 0 0 0-1.4-.9l-3.7 1.9a2 2 0 0 1-1.8 0ZM15 5.8v15M9 3.2v15"/>',
    sports: '<circle cx="14" cy="4" r="2"/><path d="m4 22 4-7 3 2 1 5M17 22l-2-6-3-3 2-5 3 3h4M8 9l2-2"/>',
    english: '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    art: '<path d="M9.1 11.1 3 17.3V21h3.7l6.2-6.1M14.5 5.5l4 4M21 3a1.8 1.8 0 0 0-2.6 0L9.1 12.3l2.6 2.6L21 5.6A1.8 1.8 0 0 0 21 3Z"/>',
    dance: '<circle cx="12" cy="4" r="2"/><path d="M12 6v6l-4 4M12 12l4 4M7 9l5 1 5-1M8 22l0-6M16 22v-6"/>',
    math: '<path d="M5 7h5M7.5 4.5v5M14 7h5M5 17l5-5M10 17l-5-5M14 15h5M14 19h5"/>',
    reading: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    tutoring: '<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20M8 7h8M8 11h6"/>',
    coding: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    etc: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    adult: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    study_room: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    baby: '<path d="M9 12h.01M15 12h.01M10 16c.5.3 1.2.5 2 .5s1.5-.2 2-.5"/><path d="M19 6.3a9 9 0 0 1 1.8 3.9 2 2 0 0 1 0 3.6 9 9 0 0 1-17.6 0 2 2 0 0 1 0-3.6A9 9 0 0 1 12 3c2 0 3.5 1.1 3.5 2.5s-.9 2.5-2 2.5c-.8 0-1.5-.4-1.5-1"/>',
  }
  const icon = (name, label) =>
    `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'} focusable="false">${P[name] || P.etc}</svg>`

  /** 분야 색: 지도 핀·블록 띠·칩에 같은 색을 쓴다 (탁한 잉크 계열, 빈 시간 주황과 겹치지 않게) */
  const PIN = { sports: '#B45309', english: '#1E40AF', music: '#6D28D9', art: '#A21C5B', dance: '#9F1239', math: '#0E7490', reading: '#166534', tutoring: '#3730A3', coding: '#86198F', etc: '#57534E', adult: '#57534E', study_room: '#57534E' }
  const catColor = (c) => PIN[c] || '#57534E'

  // ───────────────────────── utils ─────────────────────────
  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
  }
  const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)
  const everyDay = (t) => Object.fromEntries(C.DAYS.map((d) => [d, t]))
  const $ = (sel, root = document) => root.querySelector(sel)
  const todayDay = () => C.DAYS[Math.min(4, Math.max(0, new Date().getDay() - 1))] // 주말엔 월/금으로
  const isWeekday = () => { const g = new Date().getDay(); return g >= 1 && g <= 5 }
  const locOf = (a) => (a && a.lat != null ? { lat: a.lat, lng: a.lng } : null)
  const isKinder = (g) => g[0] === 'k'
  const today = () => C.isoDate(new Date())
  const viewDate = (view) => (view === 'next' ? C.firstOfNextMonth(today()) : today())
  const nowBlocks = () => C.activeBlocks(S.blocks, today())
  const pad2 = (n) => String(n).padStart(2, '0')
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() }
  const eyebrowToday = () => { const d = new Date(); return `${d.getMonth() + 1}.${pad2(d.getDate())} ${'일월화수목금토'[d.getDay()]}` }
  const monogram = (name) => esc([...(name || '?')][0])
  /** 'H:MM' 짧은 시간 표기 (화면 장식용. 문장 속에서는 C.durationLabel을 쓴다) */
  const hm = (min) => `${Math.floor(min / 60)}:${pad2(min % 60)}`

  // ───────────────────────── state (이 기기 localStorage) ─────────────────────────
  const fresh = () => ({
    children: [], returnTime: everyDay('19:00'), caregiverNote: '', blocks: [], customPlaces: [],
    favorites: [], session: null, reviews: [], reported: [],
    account: null, terms: null, district: null, onboarded: false, ob: { step: 'area', draft: null },
    history: [], askReview: null,
  })
  let S = (() => {
    try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return fresh() }
  })()
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { /* 저장 실패해도 메모리 상태로 계속 */ } }
  function save() { persist(); render() }

  function placeLookup(id) {
    const a = BY_ID.get(id)
    if (a) return { name: a.name, loc: locOf(a) }
    const c = S.customPlaces.find((p) => p.id === id)
    return c ? { name: c.name, loc: c.loc } : undefined
  }
  const childName = (id) => (S.children.find((c) => c.id === id) || {}).name || '아이'

  function nearest(from, filter, n = 1) {
    return ACADEMIES.filter((a) => a.lat != null && filter(a))
      .map((a) => ({ a, d: C.distanceM(from, locOf(a)) }))
      .sort((x, y) => x.d - y.d).slice(0, n).map((x) => x.a)
  }

  // ── 후기 (목업: 예시 후기 + 내가 쓴 후기, 모두 이 기기에만) ──
  function seedReviews() {
    const school = SCHOOLS.find((s) => s.name.includes('금양')) || SCHOOLS[0]
    const picks = [
      ...nearest(school, (a) => a.category === 'sports' && a.course === '태권도', 2),
      ...nearest(school, (a) => a.category === 'english' && C.gradeFit(a, 'e1') === 'fit', 2),
      ...nearest(school, (a) => a.category === 'music', 1),
      ...nearest(school, (a) => a.category === 'art', 1),
    ]
    const T = [
      { childGrade: 'e1', period: '3to12m', acceptsFirstGrader: 'yes', shuttle: 'yes', shuttleStops: '금양초 후문, 효창공원앞역 3번 출구', waitingSpace: 'yes', makeupClass: 'yes', teacherTurnover: 'low', homework: 'low', responsiveness: 'high', good: '하교 시간에 맞춰 교문 앞에서 기다려 주세요. 도착하면 문자로 알려줘서 회사에서도 안심돼요.', bad: '방학 특강 기간엔 시간표가 자주 바뀌어요.', sponsored: false },
      { childGrade: 'k7', period: 'lt3m', acceptsFirstGrader: 'yes', shuttle: 'no', shuttleStops: '', waitingSpace: 'no', makeupClass: 'unknown', teacherTurnover: 'mid', homework: 'mid', responsiveness: 'mid', good: '7세 반이 따로 있어서 형들 사이에서 위축되지 않아요.', bad: '수업 끝나고 기다릴 공간이 없어 바로 데리러 가야 해요.', sponsored: false },
      { childGrade: 'e2', period: 'gt1y', acceptsFirstGrader: 'unknown', shuttle: 'yes', shuttleStops: '용문시장 앞', waitingSpace: 'yes', makeupClass: 'no', teacherTurnover: 'high', homework: 'high', responsiveness: 'low', good: '레벨별 반 구성이 촘촘해요.', bad: '1년 사이 담임 선생님이 두 번 바뀌었고 숙제가 많아요. 연락 답장이 늦어요.', sponsored: true },
    ]
    const out = []
    picks.forEach((a, i) => {
      out.push({ ...T[i % 3], id: 'seed-' + a.id, academyId: a.id, nickname: `금양 학부모 ${i + 2}`, schoolName: school.name, receiptStatus: 'approved', createdAt: new Date(Date.now() - (i + 2) * 86400000 * 9).toISOString(), seed: true })
    })
    return out
  }
  const SEED = seedReviews()
  const allReviews = () => [...SEED, ...S.reviews].filter((r) => !S.reported.includes(r.id))
  const hiddenOf = (id) => [...SEED, ...S.reviews].filter((r) => r.academyId === id && S.reported.includes(r.id)).length
  const reviewsOf = (id) => allReviews().filter((r) => r.academyId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  function summaryOf(id) {
    const rs = reviewsOf(id)
    if (!rs.length) return null
    const tally = (k) => rs.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {})
    return { count: rs.length, seed: rs.filter((r) => r.seed).length, pending: rs.filter((r) => r.receiptStatus !== 'approved').length, latest: rs[0].createdAt, acceptsFirstGrader: tally('acceptsFirstGrader'), shuttle: tally('shuttle'), waitingSpace: tally('waitingSpace'), shuttleStops: [...new Set(rs.map((r) => r.shuttleStops).filter(Boolean))] }
  }
  const majority = (t) => {
    if (!t) return 'unknown'
    const y = t.yes || 0, n = t.no || 0
    return y > n ? 'yes' : n > y ? 'no' : 'unknown'
  }

  // ── 예시 가족 (UI/흐름 검증용) ──
  function loadDemo() {
    const school = SCHOOLS.find((s) => s.name.includes('금양')) || SCHOOLS[0]
    const sloc = { lat: school.lat, lng: school.lng }
    const c1 = { id: 'C-demo1', name: '첫째', grade: 'e1', schoolName: school.name, schoolLoc: sloc, dismissal: { mon: '13:00', tue: '13:40', wed: '12:10', thu: '13:40', fri: '13:00' } }
    const c2 = { id: 'C-demo2', name: '둘째', grade: 'k6', schoolName: '금양초 병설유치원', schoolLoc: sloc, dismissal: everyDay('15:00') }
    const tkd = nearest(sloc, (a) => a.course === '태권도')[0]
    const eng = nearest(sloc, (a) => a.category === 'english' && C.gradeFit(a, 'e1') === 'fit')[0]
    const piano = nearest(sloc, (a) => a.category === 'music', 2)[1]
    const art = nearest(sloc, (a) => a.category === 'art')[0]
    const fee = (a, d) => (a && a.fees.length ? Math.min(...a.fees.map((f) => f.amount)) : d)
    const B = (childId, a, day, start, end, arrival, f) => ({ id: uid('B'), childId, day, placeId: a.id, start, end, arrival, monthlyFee: f })
    const blocks = []
    for (const d of C.DAYS) blocks.push(B(c1.id, tkd, d, d === 'wed' ? '12:30' : d === 'tue' || d === 'thu' ? '13:50' : '13:10', d === 'wed' ? '13:30' : d === 'tue' || d === 'thu' ? '14:50' : '14:20', 'walk', 150000))
    for (const d of ['mon', 'wed', 'fri']) blocks.push(B(c1.id, eng, d, '15:00', '16:30', 'shuttle', fee(eng, 250000)))
    for (const d of ['tue', 'thu']) blocks.push(B(c1.id, piano, d, '14:55', '15:55', 'walk', fee(piano, 140000)))
    for (const d of ['tue', 'thu']) blocks.push(B(c2.id, art, d, '15:20', '16:20', 'guardian', fee(art, 160000)))
    S = { ...fresh(), session: S.session, reviews: S.reviews, reported: S.reported, account: S.account, terms: S.terms, district: '용산구', onboarded: true, children: [c1, c2], returnTime: { mon: '19:00', tue: '19:00', wed: '18:00', thu: '19:00', fri: '19:00' }, caregiverNote: '화·목 15시 이후엔 할머니가 둘째를 데리러 가요', blocks, favorites: [tkd.id] }
    save()
    toast('예시 가족을 불러왔어요. 주황 빗금이 아이 혼자 있는 시간이에요.')
  }

  // ───────────────────────── router ─────────────────────────
  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '')
    const [path = '', q = ''] = raw.split('?')
    const parts = path.split('/').filter(Boolean).map(decodeURIComponent)
    return { name: parts[0] || 'schedule', id: parts[1], q: new URLSearchParams(q) }
  }
  const go = (h) => { location.hash = h }
  function qs(obj) {
    const p = new URLSearchParams()
    for (const [k, v] of Object.entries(obj)) if (v != null && v !== '') p.set(k, v)
    const s = p.toString()
    return s ? '?' + s : ''
  }

  // ───────────────────────── components ─────────────────────────
  const header = (title, sub, { back = false, right = '', eyebrow = '' } = {}) => `
    <header class="header"><div class="header-in">
      ${back ? `<button class="icon-btn" data-act="back" aria-label="뒤로">${icon('back')}</button>` : ''}
      <div class="title">${eyebrow ? `<p class="eyebrow num" aria-hidden="true">${eyebrow}</p>` : ''}<h1 class="truncate">${esc(title)}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>
      ${right}
    </div></header>`
  const banner = (tone, title, body = '', action = '') => `
    <div class="banner ${tone}" ${tone === 'error' ? 'role="alert"' : ''}><span class="banner-ic">${icon(tone === 'ok' ? 'check' : tone === 'warn' ? 'warn' : tone === 'error' ? 'alert' : 'info')}</span>
      <div class="grow">${title ? `<p class="t">${title}</p>` : ''}${body ? `<div class="b">${body}</div>` : ''}${action ? `<div class="a">${action}</div>` : ''}</div></div>`
  const mock = (t = '목업') => `<span class="mock-tag">${esc(t)}</span>`
  const empty = (ic, title, body, action = '') => `<div class="empty"><div class="ic">${icon(ic)}</div><p class="t">${title}</p>${body ? `<p class="muted small">${body}</p>` : ''}${action ? `<div class="empty-a">${action}</div>` : ''}</div>`
  const seg = (name, legend, value, options, req = true) => `
    <fieldset class="seg"><legend>${esc(legend)}${req ? ' <span class="req" aria-hidden="true">*</span>' : ''}</legend><div class="opts">
      ${options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${value === v ? 'checked' : ''} ${req ? 'required' : ''}>${esc(l)}</label>`).join('')}
    </div></fieldset>`
  const TRI = [['yes', '예'], ['no', '아니요'], ['unknown', '모르겠어요']]
  const TRI_LABEL = { yes: '예', no: '아니요', unknown: '모름' }
  /** 채움 비율 고리 (40px 이하) */
  const ring = (pct) => `<span class="ring-wrap"><svg class="ring" viewBox="0 0 40 40" role="img" aria-label="돌봄 채움 ${pct}%"><circle cx="20" cy="20" r="16" class="ring-bg"/><circle cx="20" cy="20" r="16" class="ring-fg" pathLength="100" style="--p:${pct}"/></svg><span class="ring-n num" aria-hidden="true">${pct}</span></span>`
  /** 큰 시간 숫자: 화면용(숫자 애니메이션) + 화면 읽기용 문장 */
  const bigDuration = (min) => `<span class="big num" data-count="${min}" aria-hidden="true">${bigDurInner(min)}</span><span class="sr-only">${C.durationLabel(min)}</span>`
  const bigDurInner = (min) => {
    const h = Math.floor(min / 60), m = min % 60
    return h ? `${h}<small>시간</small>${m ? ` ${pad2(m)}<small>분</small>` : ''}` : `${m}<small>분</small>`
  }

  // ───────────────────────── 시간표 ─────────────────────────
  const gapMinOf = (plan) => plan.issues.filter((i) => i.fill).reduce((s, i) => s + C.toMin(i.fill.to) - C.toMin(i.fill.from), 0)
  /** 세그먼트 → [시작, 끝] 분 */
  const segSpan = (s) => s.kind === 'dismissal' || s.kind === 'home' ? [s.at, s.at] : s.kind === 'block' ? [s.start, s.end] : [s.from, s.to]

  function viewSchedule(q) {
    const day = C.DAYS.includes(q.get('day')) ? q.get('day') : todayDay()
    if (!S.children.length) {
      return header('하원 시간표', '하교부터 퇴근까지, 빈 시간 없이', { eyebrow: eyebrowToday() }) + `<div class="wrap stack-lg">
        <section class="empty-hero">
          <div class="eh-tape" aria-hidden="true"><span class="eh-ax num">13:00</span><span class="eh-gap"></span><span class="eh-ax num">19:00</span></div>
          <p class="t">아이를 등록하면 빈 시간을 찾아드려요</p>
          <p class="muted">하교 시각과 엄마 귀가 시각 사이에 아이가 어디에 있는지 한눈에 보여드려요.</p>
          <div class="stack"><a class="btn btn-primary btn-block" href="#/ob/child">${icon('plus')}아이 등록하기</a>
           <button class="btn btn-secondary btn-block" data-act="demo">${icon('sparkle')}예시 가족으로 둘러보기</button></div>
        </section>
        ${banner('info', '용산구 학원·교습소 242곳 + 태권도 등 체육도장 35곳', '교육청·구청에 신고된 공공데이터를 바탕으로 해요.')}
      </div>`
    }
    const view = q.get('view') === 'next' ? 'next' : 'now'
    const on = viewDate(view)
    const B = C.activeBlocks(S.blocks, on)
    const changing = S.blocks.some((b) => (b.endsOn && b.endsOn >= today()) || (b.startsOn && b.startsOn > today()))
    const week = Object.fromEntries(C.DAYS.map((d) => [d, S.children.map((c) => C.analyzeDay(c, d, B, S.returnTime[d], placeLookup))]))
    const sibOf = Object.fromEntries(C.DAYS.map((d) => [d, C.siblingConflicts(d, B, placeLookup, childName)]))
    const plans = week[day]
    const sib = sibOf[day]
    const dayIssue = (d) => week[d].some((p) => p.issues.length) || sibOf[d].length
    const cost = C.monthlyCost(B)
    const ask = S.askReview && BY_ID.get(S.askReview.placeId)

    // 주간 지표: 아이별 '맡아줄 곳 없는 시간' 합
    const perChild = S.children.map((c, ci) => C.DAYS.reduce((s, d) => s + gapMinOf(week[d][ci]), 0))
    const weekTotal = perChild.reduce((a, b) => a + b, 0)
    // 주간 공통 축: 가장 이른 하교 ~ 가장 늦은 귀가/수업 끝 (정시 단위)
    let lo = 24 * 60, hi = 0
    for (const d of C.DAYS) for (const p of week[d]) for (const s of p.segments) { const [a, b] = segSpan(s); lo = Math.min(lo, a); hi = Math.max(hi, b) }
    lo = Math.floor(lo / 60) * 60; hi = Math.max(lo + 120, Math.ceil(hi / 60) * 60)
    const pct = (m) => ((Math.min(hi, Math.max(lo, m)) - lo) / (hi - lo)) * 100
    const tapeSegs = (p, dir) => p.segments.filter((s) => s.kind === 'block' || s.kind === 'gap' || s.kind === 'move').map((s) => {
      const [a, b] = segSpan(s), k = s.kind === 'block' ? 'block' : s.kind
      return `<span class="ts ts-${k}" style="--a:${pct(a).toFixed(2)}%;--b:${Math.max(0.6, pct(b) - pct(a)).toFixed(2)}%${s.kind === 'block' ? `;--c:${catColor((BY_ID.get(s.block.placeId) || {}).category)}` : ''}"></span>`
    }).join('')
    const winOf = (p) => { const f = p.segments[0], h = p.segments[p.segments.length - 1]; return [f.at, h.at] }

    const dayLinks = C.DAYS.map((d) => {
      const g = week[d].reduce((s, p) => s + gapMinOf(p), 0)
      return `<a href="#/${qs({ day: d, view: view === 'next' ? 'next' : '' })}" aria-current="${d === day}" class="dt${dayIssue(d) ? ' has-issue' : ''}">
        <span class="dt-l">${C.DAY_LABEL[d]}<span class="sr-only">요일</span></span>
        <span class="dt-tapes" aria-hidden="true">${week[d].map((p) => { const [a, b] = winOf(p); return `<span class="dt-tape"><span class="dt-win" style="--a:${pct(a).toFixed(2)}%;--b:${(pct(b) - pct(a)).toFixed(2)}%"></span>${tapeSegs(p, 'v')}</span>` }).join('')}</span>
        <span class="dt-v num" aria-hidden="true">${g ? hm(g) : icon('tick')}</span>${dayIssue(d) ? '<span class="sr-only"> (확인 필요)</span>' : ''}</a>`
    }).join('')

    // 선택한 요일: 아이별 가로 동선(같은 축) + 지금 선
    const showNow = view === 'now' && isWeekday() && day === todayDay() && nowMin() > lo && nowMin() < hi
    const ticks = []
    for (let m = lo; m <= hi; m += 60) ticks.push(m)
    const gantt = `<div class="gantt" style="--rows:${plans.length}" role="img" aria-label="${C.DAY_LABEL[day]}요일 아이별 동선: ${plans.map((p) => `${esc(childName(p.childId))} 빈 시간 ${C.durationLabel(gapMinOf(p))}`).join(', ')}">
      <div class="g-axis" aria-hidden="true">${ticks.map((m) => `<span style="--x:${pct(m).toFixed(2)}%" class="num">${Math.floor(m / 60)}</span>`).join('')}</div>
      ${plans.map((p) => { const [a, b] = winOf(p); return `<div class="g-row" aria-hidden="true"><span class="g-n">${esc(childName(p.childId))}</span><span class="g-track"><span class="g-win" style="--a:${pct(a).toFixed(2)}%;--b:${(pct(b) - pct(a)).toFixed(2)}%"></span>${tapeSegs(p, 'h')}</span></div>` }).join('')}
      ${showNow ? `<span class="g-now" style="--x:${pct(nowMin()).toFixed(2)}%" aria-hidden="true"><span class="num">${C.fromMin(nowMin())}</span></span>` : ''}
    </div>`

    const nextLabel = C.dateLabel(C.firstOfNextMonth(today())).replace(/ 1일$/, '')
    return header('하원 시간표', `엄마 귀가 ${C.clockLabel(S.returnTime[day])}${S.caregiverNote ? ' · ' + esc(S.caregiverNote) : ''}`, { eyebrow: eyebrowToday() }) + `
      <div class="wrap sched">
      ${changing ? `<nav class="viewtabs" aria-label="시간표 기간"><a href="#/${qs({ day })}" aria-current="${view === 'now'}">이번 주</a><a href="#/${qs({ day, view: 'next' })}" aria-current="${view === 'next'}">다음 달 (${nextLabel})</a></nav>` : ''}
        <section class="pulse" aria-labelledby="pulse-k">
          <div class="pulse-main">
            <p class="k" id="pulse-k">${view === 'next' ? `${nextLabel}부터 한 주` : '이번 주'}, 맡아줄 곳 없는 시간</p>
            <p class="pulse-n ${weekTotal ? '' : 'zero'}">${bigDuration(weekTotal)}</p>
            <p class="pulse-kids">${S.children.map((c, i) => `<span><b>${esc(c.name)}</b> <span>${perChild[i] ? C.durationLabel(perChild[i]) : '없음'}</span></span>`).join('')}</p>
          </div>
          <nav class="daytabs" aria-label="요일 선택">${dayLinks}</nav>
          ${gantt}
          <p class="pulse-legend" aria-hidden="true"><span class="lg lg-block"></span>수업 <span class="lg lg-move"></span>이동 <span class="lg lg-gap"></span>혼자 있는 시간 <span class="kbd-hint">${'<kbd class="kbd">←</kbd><kbd class="kbd">→</kbd> 요일'}</span></p>
        </section>
        ${view === 'next' ? banner('info', `${C.dateLabel(on)}부터의 시간표예요`, '그만두기로 한 곳은 빠지고, 새로 시작할 곳이 들어가 있어요.') : ''}
        ${ask ? banner('ok', `${esc(ask.name)} 다녀본 경험을 남겨 주세요`, '그만둔 이유와 좋았던 점은 다른 엄마들에게 가장 쓸모 있는 정보예요.',
          `<div class="row"><a class="btn btn-primary btn-sm" href="#/review/${encodeURIComponent(ask.id)}">후기 쓰기</a><button class="btn btn-ghost btn-sm" data-act="dismiss-ask">다음에</button></div>`) : ''}
        ${sib.length ? banner('warn', '형제 동선이 겹쳐요', sib.map((i) => esc(i.message)).join('<br>')) : ''}
        <div class="lanes" data-n="${plans.length}" id="lanes">${plans.map((p) => childPlan(S.children.find((c) => c.id === p.childId), p, day, showNow)).join('')}</div>
        <div class="card ledger"><div class="grow"><p class="k">월 예상 학원비</p><p class="ledger-n num">${cost ? C.wonLabel(cost) : '—'}</p>
          ${cost && S.children.length > 1 ? `<p class="small muted">${S.children.map((c) => `${esc(c.name)} ${C.monthlyCost(B, c.id) ? C.wonLabel(C.monthlyCost(B, c.id)) : '—'}`).join(' · ')}</p>` : ''}</div>
          <a class="btn btn-ghost btn-sm" href="#/explore">${icon('search')}학원 찾기</a></div>
      </div>`
  }

  function childPlan(child, plan, day, showNow) {
    const pct = plan.windowMin ? Math.round((plan.coveredMin / plan.windowMin) * 100) : 100
    const errs = plan.issues.filter((i) => i.severity === 'error'), warns = plan.issues.filter((i) => i.severity === 'warning')
    const blockErr = new Set(errs.map((i) => i.blockId))
    const tightMsg = new Map(plan.issues.filter((i) => i.kind === 'tight_move').map((i) => [i.blockId, i.message]))
    const nextBlockId = (idx) => { for (let k = idx + 1; k < plan.segments.length; k++) if (plan.segments[k].kind === 'block') return plan.segments[k].block.id }
    const now = showNow ? nowMin() : -1
    const nowMark = (a, b) => (now >= a && now < b ? `<span class="now-mark" style="--y:${(((now - a) / Math.max(1, b - a)) * 100).toFixed(1)}%" aria-hidden="true"><span class="num">지금 ${C.fromMin(now)}</span></span>` : '')
    const items = plan.segments.map((s, idx) => {
      if (s.kind === 'dismissal') return `<li class="sg sg-node"><span class="tm num">${C.fromMin(s.at)}</span><span class="rail"><span class="node node-school"></span></span><div class="body"><b>${esc(s.place.name)}</b> <span class="muted small">${isKinder(child.grade) ? '하원' : '하교'}</span></div></li>`
      if (s.kind === 'home') return `<li class="sg sg-node sg-home"><span class="tm num">${C.fromMin(s.at)}</span><span class="rail"><span class="node node-home"></span></span><div class="body"><b>보호자 귀가</b> <span class="muted small">아이를 맡아요</span></div></li>`
      if (s.kind === 'move') {
        const nb = nextBlockId(idx), tight = tightMsg.get(nb)
        const ic = s.arrival === 'shuttle' ? 'bus' : s.arrival === 'guardian' ? 'hand' : 'walk'
        const txt = s.arrival === 'shuttle' ? '셔틀 이동' : s.arrival === 'guardian' ? '보호자와 이동' : s.travel != null ? `걸어서 약 ${s.travel}분` : '도보 이동'
        return `<li class="sg sg-move${tight ? ' tight' : ''}"><span class="tm"></span><span class="rail">${nowMark(s.from, s.to)}</span><div class="body"><div class="move ${tight ? 'warn' : ''}">${icon(tight ? 'warn' : ic)}<span>${tight ? esc(tight) : txt}</span></div></div></li>`
      }
      if (s.kind === 'gap') {
        const fill = plan.issues.find((i) => i.fill && i.fill.from === C.fromMin(s.from))
        const near = fill && fill.fill.near
        const len = s.to - s.from
        const href = '#/explore' + qs({ child: child.id, day, from: C.fromMin(s.from), to: C.fromMin(s.to), lat: near && near.lat.toFixed(5), lng: near && near.lng.toFixed(5) })
        return `<li class="sg sg-gap" style="--h:${Math.round(Math.min(240, Math.max(128, len * 0.6)))}px"><span class="tm num">${C.fromMin(s.from)}</span><span class="rail">${nowMark(s.from, s.to)}</span><div class="body"><div class="gap">
          <p class="gap-n"><span class="num">${hm(len)}</span> <span class="gap-t">${C.durationLabel(len)} 비어요</span></p><p class="small">${C.fromMin(s.from)}~${C.fromMin(s.to)} · ${esc(s.after.name)} 근처</p>
          <a class="btn btn-signal btn-sm" href="${href}">${icon('search')}이 시간 채우기</a></div></div></li>`
      }
      const b = s.block, a = BY_ID.get(b.placeId)
      const ic = a ? a.category : 'etc'
      const err = blockErr.has(b.id)
      return `<li class="sg sg-block" style="--h:${Math.round(Math.min(168, Math.max(76, (s.end - s.start) * 0.9)))}px;--c:${a ? catColor(a.category) : '#57534E'}"><span class="tm num">${C.fromMin(s.start)}</span><span class="rail${err ? ' err' : ''}">${nowMark(s.start, s.end)}</span><div class="body">
        <button class="blk press ${err ? 'err' : ''}" data-act="edit-block" data-id="${b.id}" aria-label="${esc(s.place.name)} ${b.start}부터 ${b.end}까지, 고치기">
          <span class="blk-top"><span class="n">${esc(s.place.name)}</span><span class="blk-ic">${icon(ic)}</span></span>
          <span class="blk-meta num">${b.start}~${b.end} · ${C.ARRIVAL_LABEL[b.arrival]}${b.monthlyFee ? ' · 월 ' + C.wonLabel(b.monthlyFee) : ''}</span>
          ${b.endsOn || (b.startsOn && b.startsOn > today()) ? `<span class="blk-badges">${b.endsOn ? `<span class="badge warn">${C.dateLabel(b.endsOn)}까지</span>` : ''}${b.startsOn && b.startsOn > today() ? `<span class="badge blue">${C.dateLabel(b.startsOn)}부터</span>` : ''}</span>` : ''}
          <span class="blk-dur num" aria-hidden="true">${s.end - s.start}′</span>
        </button></div></li>`
    }).join('')
    return `<section class="lane" aria-labelledby="k-${child.id}">
      <div class="kid-head"><span class="mono-av" aria-hidden="true">${monogram(child.name)}</span>
        <div class="grow"><h2 id="k-${child.id}">${esc(child.name)} <span class="grade">${C.GRADE_LABEL[child.grade]}</span></h2>
        <p class="small muted">${C.DAY_LABEL[day]}요일 <span class="num">${child.dismissal[day]}~${S.returnTime[day]}</span> 중 ${C.durationLabel(plan.coveredMin)} 채움</p></div>${ring(pct)}</div>
      ${errs.length || warns.length ? `<ul class="issues">${[...errs, ...warns].map((i) => `<li class="${i.severity === 'error' ? 'e' : 'w'}">${icon(i.severity === 'error' ? 'alert' : 'warn')}<span>${esc(i.message)}</span></li>`).join('')}</ul>`
        : `<p class="all-ok">${icon('check')}빈 시간 없이 연결돼요</p>`}
      <ol class="tl">${items}</ol>
      <button class="btn btn-ghost btn-block add-line" data-act="add-block" data-child="${child.id}" data-day="${day}">${icon('plus')}${esc(child.name)} 일정 추가</button>
    </section>`
  }

  // ───────────────────────── 학원 찾기 ─────────────────────────
  function exploreState(q) {
    const child = S.children.find((c) => c.id === q.get('child')) || S.children[0] || null
    const lat = parseFloat(q.get('lat')), lng = parseFloat(q.get('lng'))
    const base = !isNaN(lat) && !isNaN(lng) ? { lat, lng } : child && child.schoolLoc ? child.schoolLoc : null
    return { child, base, from: q.get('from'), to: q.get('to'), day: q.get('day'), cat: q.get('cat') || '', fit: q.get('fit') !== '0', text: q.get('q') || '', replace: q.get('replace') || '' }
  }
  function exploreResults(st) {
    const t = st.text.trim().toLowerCase()
    let list = ACADEMIES.filter((a) => {
      if (st.cat && a.category !== st.cat) return false
      if (!st.cat && !C.KID_CATEGORIES.includes(a.category)) return false
      if (st.fit && st.child && C.gradeFit(a, st.child.grade) === 'no') return false
      if (t && !(a.name.toLowerCase().includes(t) || a.dong.includes(t) || a.course.includes(t) || a.courseList.toLowerCase().includes(t))) return false
      return true
    }).map((a) => ({ a, d: st.base && a.lat != null ? C.distanceM(st.base, locOf(a)) : null }))
    list.sort((x, y) => (x.d ?? 1e9) - (y.d ?? 1e9) || x.a.name.localeCompare(y.a.name, 'ko'))
    return list
  }
  const detailHref = (a, st) => '#/academy/' + encodeURIComponent(a.id) + qs({ child: st.from ? st.child && st.child.id : '', day: st.day, from: st.from, to: st.to, replace: st.replace })
  function academyCard({ a, d }, st) {
    const fr = C.feeRange(a), sum = summaryOf(a.id), fit = st.child ? C.gradeFit(a, st.child.grade) : 'unknown'
    const walk = d != null ? C.walkMinutes(st.base, locOf(a)) : null
    return `<li><a class="acad press${a.id === selId ? ' hl' : ''}" href="${detailHref(a, st)}" data-aid="${esc(a.id)}" style="--c:${catColor(a.category)}">
      <span class="ic">${icon(a.category)}</span>
      <span class="grow"><span class="nm">${esc(a.name)}</span>
        <span class="meta">${esc(C.CATEGORY_LABEL[a.category])} · ${esc(a.dong || a.type)}${d != null ? ` · <span class="num">${C.distanceLabel(d)} (걸어서 약 ${walk}분)</span>` : ''}</span>
        <span class="badges">
          ${fr ? `<span class="badge num">월 ${fr[0] === fr[1] ? C.wonLabel(fr[0]) : C.wonLabel(fr[0]) + '~' + C.wonLabel(fr[1])}</span>` : '<span class="badge">수강료 문의</span>'}
          ${fit === 'fit' ? `<span class="badge blue">${st.child && isKinder(st.child.grade) ? '유아' : '초등'} 과정</span>` : ''}
          ${sum ? `<span class="badge ok">${icon('shield')}후기 ${sum.count}${sum.seed ? ' · 예시 포함' : ''}</span>` : ''}
          ${sum && majority(sum.shuttle) === 'yes' ? `<span class="badge ok">${icon('bus')}셔틀</span>` : ''}
          ${S.favorites.includes(a.id) ? `<span class="badge warn">${icon('heart')}찜</span>` : ''}
        </span></span>
      ${walk != null ? `<span class="walk-n" aria-hidden="true"><b class="num">${walk}</b><small>분</small></span>` : ''}</a></li>`
  }
  let exploreLimit = 40
  // ── 지도 (Leaflet + OSM). 없으면(오프라인) 목록만 동작 ──
  let MAP = null, mapBig = true, inView = true, selId = null, mapView = null, layer = null
  const INK = '#16150F', PAPER = '#FBFAF6', SIGNAL = '#E4572E'
  const exploreKey = () => { const p = new URLSearchParams(parseRoute().q); p.delete('q'); return p.toString() }
  function mountExploreMap(restore) {
    if (MAP) { MAP.remove(); MAP = null }
    const el = $('#emap')
    if (!el) return
    if (!window.L) { el.innerHTML = '<p class="small muted" style="padding:16px">지도를 불러오지 못했어요(인터넷 연결 확인). 목록은 그대로 쓸 수 있어요.</p>'; refreshExplore(); return }
    MAP = L.map(el, { zoomControl: true, attributionControl: true, zoomSnap: 0.5 })
    MAP.attributionControl.setPrefix(false)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap 기여자</a>' }).addTo(MAP)
    layer = L.layerGroup().addTo(MAP)
    const st = exploreState(parseRoute().q), list = exploreResults(st)
    const pts = list.filter((x) => x.a.lat != null && x.a.address.includes(DATA.district)).map((x) => [x.a.lat, x.a.lng])
    if (st.base) pts.push([st.base.lat, st.base.lng])
    if (restore && mapView && mapView.key === exploreKey()) MAP.setView(mapView.center, mapView.zoom, { animate: false })
    else if (st.base) {
      const r = ((15 - 2) * 60) / 1.3, dLat = r / 111320, dLng = r / (111320 * Math.cos((st.base.lat * Math.PI) / 180))
      MAP.fitBounds([[st.base.lat - dLat, st.base.lng - dLng], [st.base.lat + dLat, st.base.lng + dLng]], { animate: false })
    }
    else if (pts.length) MAP.fitBounds(L.latLngBounds(pts).pad(0.05), { animate: false })
    else MAP.setView([37.5326, 126.9905], 14)
    MAP.on('moveend', () => { mapView = { center: MAP.getCenter(), zoom: MAP.getZoom(), key: exploreKey() }; refreshExplore() })
    mapView = { center: MAP.getCenter(), zoom: MAP.getZoom(), key: exploreKey() }
    refreshExplore()
  }
  function refreshExplore() {
    const st = exploreState(parseRoute().q), list = exploreResults(st)
    const bounds = MAP && inView ? MAP.getBounds().pad(0.02) : null
    const shown = bounds ? list.filter((x) => x.a.lat != null && bounds.contains([x.a.lat, x.a.lng])) : list
    const res = $('#results'); if (!res) return
    res.innerHTML = shown.slice(0, exploreLimit).map((x) => academyCard(x, st)).join('') || (bounds && list.length ? '<li class="small muted res-none">지도 안에는 없어요. 지도를 넓혀 보세요.</li>' : '')
    $('#rescount').textContent = shown.length + '곳'
    $('#restotal').textContent = bounds && shown.length !== list.length ? `(지도 밖 포함 전체 ${list.length}곳)` : ''
    $('#more-wrap').innerHTML = shown.length > exploreLimit ? `<button class="btn btn-ghost btn-block" data-act="more">더 보기 (${shown.length - exploreLimit}곳 남음)</button>` : ''
    if (!MAP) return
    layer.clearLayers()
    if (st.base) {
      ;[5, 10, 15].forEach((m) => {
        L.circle([st.base.lat, st.base.lng], { radius: ((m - 2) * 60) / 1.3, color: INK, weight: 1.25, opacity: 0.55, dashArray: '2 6', fill: m === 5, fillColor: INK, fillOpacity: 0.05, interactive: false }).addTo(layer)
      })
      L.circleMarker([st.base.lat, st.base.lng], { radius: 10, color: PAPER, weight: 3, fillColor: INK, fillOpacity: 1, className: 'base-pin', interactive: false }).addTo(layer)
    }
    const sel = selId && list.find((x) => x.a.id === selId)
    if (sel && st.base && sel.a.lat != null) L.polyline([[st.base.lat, st.base.lng], [sel.a.lat, sel.a.lng]], { color: SIGNAL, weight: 3.5, dashArray: '1 8', lineCap: 'round', className: 'route-line', interactive: false }).addTo(layer)
    for (const x of list) {
      if (x.a.lat == null) continue
      const on = x.a.id === selId
      const m = L.circleMarker([x.a.lat, x.a.lng], { radius: on ? 13 : 8, color: on ? INK : PAPER, weight: on ? 3 : 2, fillColor: catColor(x.a.category), fillOpacity: 0.95, className: 'pin' + (on ? ' pin-on' : '') })
        .on('click', () => selectPin(x.a.id)).addTo(layer)
      if (on && st.base) m.bindTooltip(`걸어서 약 ${C.walkMinutes(st.base, locOf(x.a))}분`, { permanent: true, direction: 'top', offset: [0, -12], className: 'walk-tip' })
    }
  }
  function selectPin(id) {
    selId = id
    const st = exploreState(parseRoute().q), a = BY_ID.get(id)
    const walk = st.base && a.lat != null ? C.walkMinutes(st.base, locOf(a)) : null
    $('#pinsel').innerHTML = `<div class="pin-card" style="--c:${catColor(a.category)}"><span class="ic">${icon(a.category)}</span>
      <span class="grow"><b>${esc(a.name)}</b><br><span class="small muted">${esc(C.CATEGORY_LABEL[a.category])} · ${esc(a.dong)}${walk != null ? ` · <b class="num walk-em">걸어서 약 ${walk}분</b>` : ''}</span></span>
      <a class="btn btn-primary btn-sm" href="${detailHref(a, st)}">상세 보기</a></div>`
    refreshExplore()
    const card = document.querySelector(`#results [data-aid="${CSS.escape(id)}"]`)
    if (card) card.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' })
  }
  function viewExplore(q) {
    const st = exploreState(q)
    const list = exploreResults(st)
    const counts = {}
    ACADEMIES.forEach((a) => (counts[a.category] = (counts[a.category] || 0) + 1))
    const baseLabel = q.get('lat') ? '빈 시간 직전 장소' : st.child && st.child.schoolName ? st.child.schoolName : null
    const cats = [['', '전체'], ...C.KID_CATEGORIES.map((c) => [c, C.CATEGORY_LABEL[c]])]
    return header('학원 찾기', `용산구 ${ACADEMIES.length}곳${baseLabel ? ' · ' + esc(baseLabel) + ' 가까운 순' : ''}`, { eyebrow: '공공데이터 · 지도' }) + `<div class="wrap explore">
      ${q.get('replace') ? replaceBanner(q.get('replace')) : ''}
      ${st.from ? banner('warn', `${C.DAY_LABEL[st.day] || ''}요일 ${st.from}~${st.to} 빈 시간 채우기`, `${esc(st.child ? st.child.name : '')}에게 맞는 곳을 ${esc(baseLabel || '')} 가까운 순으로 보여드려요.`, `<a class="btn btn-ghost btn-sm" href="#/explore">조건 지우기</a>`) : ''}
      <div class="ex-grid">
        <div class="ex-map">
          <div class="mapwrap ${mapBig ? '' : 'small'}" id="mapwrap"><div id="emap" role="region" aria-label="학원 지도: 기준점과 도보 5·10·15분 원, 분야별 핀"></div>
            <p class="map-legend">${baseLabel ? '<span class="lg-base"></span>' + esc(baseLabel) + ' · ' : ''}점선 원 = 걸어서 5·10·15분</p></div>
          <div id="pinsel" aria-live="polite"></div>
        </div>
        <div class="ex-panel">
          <div class="search"><label for="q" class="sr-only">학원 이름, 동네, 과목 검색</label>${icon('search')}<input id="q" class="input" type="search" inputmode="search" placeholder="이름·동네·과목 (예: 이촌동, 피아노)" value="${esc(st.text)}" autocomplete="off"><kbd class="kbd search-kbd" aria-hidden="true">/</kbd></div>
          <div class="chips" role="group" aria-label="분야">${cats.map(([c, l]) => `<button class="chip press" data-act="cat" data-cat="${c}" aria-pressed="${st.cat === c}" style="--c:${c ? catColor(c) : INK}">${c ? icon(c) : ''}${esc(l)}${c ? `<span class="count num">${counts[c] || 0}</span>` : ''}</button>`).join('')}</div>
          ${st.child ? `<label class="check"><input type="checkbox" id="fit" ${st.fit ? 'checked' : ''}><span>${esc(st.child.name)}(${C.GRADE_LABEL[st.child.grade]})에게 안 맞는 곳 숨기기<br><span class="hint">중·고등 전용 과정, 성인·독서실을 숨겨요</span></span></label>` : ''}
          <div class="ex-tools">
            <label class="check check-inline"><input type="checkbox" id="inview" ${inView ? 'checked' : ''}><span>지도에 보이는 곳만</span></label>
            <button class="btn btn-ghost btn-sm" data-act="map-size">${mapBig ? '목록 크게' : '지도 크게'}</button></div>
          <p class="res-head"><span id="rescount" class="num" aria-live="polite">${list.length}곳</span> <span id="restotal" class="muted small"></span></p>
          <ul class="list results" id="results">${list.slice(0, exploreLimit).map((x) => academyCard(x, st)).join('')}</ul>
          <div id="more-wrap">${list.length > exploreLimit ? `<button class="btn btn-ghost btn-block" data-act="more">더 보기 (${list.length - exploreLimit}곳 남음)</button>` : ''}</div>
          ${!list.length ? empty('search', '조건에 맞는 곳이 없어요', '분야나 검색어를 바꿔 보세요. 목록에 없는 곳은 시간표에서 직접 추가할 수 있어요.') : ''}
        </div>
      </div>
    </div>`
  }

  // ───────────────────────── 학원 상세 ─────────────────────────
  function viewAcademy(id, q) {
    const a = BY_ID.get(id)
    if (!a) return header('찾을 수 없어요', '', { back: true }) + `<div class="wrap">${empty('search', '학원 정보를 찾을 수 없어요', '목록에서 다시 골라 주세요.', '<a class="btn btn-primary" href="#/explore">학원 찾기</a>')}</div>`
    const sum = summaryOf(a.id), rs = reviewsOf(a.id), fav = S.favorites.includes(a.id)
    const child = S.children[0]
    const dist = child && child.schoolLoc && a.lat != null ? C.distanceM(child.schoolLoc, locOf(a)) : null
    const walk = dist != null ? C.walkMinutes(child.schoolLoc, locOf(a)) : null
    const fr = C.feeRange(a)
    const fact = (k, t) => { const v = majority(t); return `<div class="fact fact-${sum ? v : 'none'}"><p class="k">${k}</p><p class="v">${sum ? TRI_LABEL[v] : '—'}</p></div>` }
    const mapUrl = 'https://map.kakao.com/link/search/' + encodeURIComponent(a.address)
    const opened = a.openedAt.replace(/(\d{4})(\d{2})(\d{2})/, '$1.$2.$3')
    const years = Math.max(0, new Date().getFullYear() - Number(a.openedAt.slice(0, 4)))
    return header(a.name, `${esc(C.CATEGORY_LABEL[a.category])} · ${esc(a.type)} · ${esc(a.dong)}`, {
      back: true, right: `<button class="icon-btn fav-btn" data-act="fav" data-id="${esc(a.id)}" aria-pressed="${fav}" aria-label="${fav ? '찜 해제' : '찜하기'}">${icon('heart')}</button>`,
    }) + `<div class="wrap stack dossier" style="--c:${catColor(a.category)}">
      ${q.get('replace') ? replaceBanner(q.get('replace')) : ''}
      ${q.get('from') ? banner('warn', `${C.DAY_LABEL[q.get('day')] || ''}요일 ${q.get('from')}~${q.get('to')} 빈 시간에 넣을 수 있어요`, '아래 \'시간표에 추가\'를 누르면 시간이 미리 채워져요.') : ''}

      <section class="dossier-top" aria-label="한눈에 보기">
        <span class="d-cat">${icon(a.category)}</span>
        <dl class="d-stats">
          <div><dt>걸어서</dt><dd class="num">${walk != null ? `약 ${walk}<small>분</small>` : '—'}</dd></div>
          <div><dt>월 수강료</dt><dd class="num">${fr ? (fr[0] === fr[1] ? C.wonLabel(fr[0]) : C.wonLabel(fr[0]) + '~') : '문의'}</dd></div>
          <div><dt>운영</dt><dd class="num">${years ? years + '<small>년째</small>' : '1년 미만'}</dd></div>
        </dl>
        ${walk != null ? `<div class="walkline" aria-hidden="true"><span class="wl-a">${icon('school')}${esc(child.schoolName)}</span><span class="wl-track"><span class="wl-walker">${icon('walk')}</span></span><span class="wl-b">${icon('pin')}여기</span></div>` : ''}
      </section>

      <section class="card stack sec-parent" aria-labelledby="h-parent">
        <div class="sec-h"><span class="sec-no num" aria-hidden="true">A</span><h2 id="h-parent" class="grow">학부모 확인 정보</h2>${sum ? `<span class="badge ok">${icon('shield')}후기 ${sum.count}개</span>${sum.seed ? mock('예시 ' + sum.seed + '개 포함') : ''}` : ''}</div>
        <div class="facts">${fact('초1·유아 수업', sum && sum.acceptsFirstGrader)}${fact('셔틀 운행', sum && sum.shuttle)}${fact('대기 공간', sum && sum.waitingSpace)}</div>
        ${sum && sum.shuttleStops.length ? `<p class="small stops">${icon('bus')} <b>셔틀 정류장</b> ${esc(sum.shuttleStops.join(' / '))}</p>` : ''}
        ${!sum ? `<p class="small muted">아직 인증 후기가 없어요. 다니고 있다면 첫 후기를 남겨 주세요.</p>` : `<p class="source">${icon('info')}출처: 이 학원 학부모 후기 ${sum.count}개의 다수결${sum.pending ? ` (수강 인증 검토 중 ${sum.pending}개 포함)` : ''} · ${new Date(sum.latest).toLocaleDateString('ko-KR')} 후기까지</p>`}
      </section>

      <section class="card stack sec-pub" aria-labelledby="h-pub">
        <div class="sec-h"><span class="sec-no num" aria-hidden="true">B</span><h2 id="h-pub" class="grow">공공데이터 정보</h2></div>
        <dl class="kv">
          <dt>과정</dt><dd>${esc([a.course, a.courseList].filter(Boolean).join(' · ') || a.realm)}</dd>
          <dt>주소</dt><dd>${esc(a.address)} ${esc(a.addressDetail)}</dd>
          ${dist != null ? `<dt>거리</dt><dd class="num">${esc(child.schoolName)}에서 ${C.distanceLabel(dist)} · 걸어서 약 ${walk}분</dd>` : ''}
          <dt>전화</dt><dd>${a.phone ? `<a href="tel:${esc(a.phone)}">${esc(a.phone)}</a>` : '<span class="muted">공개된 번호 없음</span>'}</dd>
          ${a.capacity ? `<dt>정원</dt><dd class="num">${a.capacity}명</dd>` : ''}
          <dt>개설</dt><dd class="num">${esc(opened)}</dd>
        </dl>
        ${a.fees.length ? `<div><p class="lbl">신고된 월 수강료</p><ul class="fees">${a.fees.map((f) => `<li><span>${esc(f.name)}</span><span class="num bold">${C.wonLabel(f.amount)}</span></li>`).join('')}</ul></div>`
          : `<p class="small muted">교육청에 공개된 수강료가 없어요. 상담 때 꼭 확인하세요.</p>`}
        <p class="source">${icon('info')}출처: ${esc(a.source)} · ${esc(a.sourceUpdatedAt.replace(/(\d{4})(\d{2})(\d{2})/, '$1.$2.$3'))} 기준</p>
        <div class="btn-row">
          ${a.phone ? `<a class="btn btn-secondary btn-sm" href="tel:${esc(a.phone)}">${icon('phone')}전화</a>` : ''}
          <a class="btn btn-secondary btn-sm" href="${mapUrl}" target="_blank" rel="noopener">${icon('map')}지도</a>
        </div>
      </section>

      <section class="card sec-rv" aria-labelledby="h-rv">
        <div class="sec-h"><span class="sec-no num" aria-hidden="true">C</span><h2 id="h-rv" class="grow">동네 후기</h2><a class="btn btn-ghost btn-sm" href="#/review/${encodeURIComponent(a.id)}">${icon('edit')}후기 쓰기</a></div>
        ${rs.length ? rs.map(reviewItem).join('') : `<p class="small muted" style="margin-top:8px">아직 후기가 없어요.</p>`}
        ${hiddenOf(a.id) ? `<p class="small muted row hidden-note">${icon('flag')}신고해서 가린 후기 ${hiddenOf(a.id)}개 · 운영자 확인 전까지 보이지 않아요 ${mock('이 기기에서만')}</p>` : ''}
      </section>
    </div>
    <div class="sticky-cta"><div class="in">
      ${q.get('replace') && findEnroll(q.get('replace')) && findEnroll(q.get('replace')).placeId !== a.id ? `<button class="btn btn-primary btn-block" data-act="switch" data-key="${esc(q.get('replace'))}" data-place="${esc(a.id)}">${icon('arrow')}이 학원으로 바꾸기</button>` : `
      <button class="btn btn-primary btn-block" data-act="add-block" data-place="${esc(a.id)}" data-child="${esc(q.get('child') || '')}" data-day="${esc(q.get('day') || '')}" data-from="${esc(q.get('from') || '')}" data-to="${esc(q.get('to') || '')}">${icon('plus')}시간표에 추가</button>`}
    </div></div>`
  }
  const LV = { teacherTurnover: ['선생님 교체', { low: '드묾', mid: '가끔', high: '잦음' }], homework: ['숙제', { low: '적음', mid: '적당', high: '많음' }], responsiveness: ['연락 응답', { low: '느림', mid: '보통', high: '빠름' }] }
  const PERIOD = { lt3m: '3개월 미만', '3to12m': '3개월~1년', gt1y: '1년 이상' }
  function reviewItem(r) {
    const tag = (ok, t) => `<span class="badge ${ok === true ? 'ok' : ok === false ? 'warn' : ''}">${esc(t)}</span>`
    return `<article class="review">
      <div class="rv-h"><span class="mono-av sm" aria-hidden="true">${monogram(r.nickname)}</span><span class="grow"><b>${esc(r.nickname)}</b><br><span class="small muted">${C.GRADE_LABEL[r.childGrade]} · ${PERIOD[r.period]}</span></span>
        ${r.seed ? mock('예시 후기') : mock('이 기기에만 저장')}</div>
      <div class="tags">
        <span class="badge ${r.receiptStatus === 'approved' ? 'ok' : 'blue'}">${icon('receipt')}${r.receiptStatus === 'approved' ? '수강 인증' : '수강 인증 검토 중'}</span>
        ${r.sponsored ? '<span class="badge warn">원비 할인 등 혜택을 받고 쓴 후기</span>' : ''}
        ${tag(r.shuttle === 'yes' ? true : r.shuttle === 'no' ? false : null, '셔틀 ' + TRI_LABEL[r.shuttle])}
        ${Object.entries(LV).map(([k, [l, m]]) => tag(k === 'responsiveness' ? (r[k] === 'high' ? true : r[k] === 'low' ? false : null) : (r[k] === 'low' ? true : r[k] === 'high' ? false : null), `${l} ${m[r[k]]}`)).join('')}
      </div>
      ${r.good ? `<p class="rv-q good"><b>좋은 점</b> ${esc(r.good)}</p>` : ''}
      ${r.bad ? `<p class="rv-q bad"><b>아쉬운 점</b> ${esc(r.bad)}</p>` : ''}
      <div class="rv-f"><span class="xs muted num">${new Date(r.createdAt).toLocaleDateString('ko-KR')}</span>
        <button class="btn btn-ghost btn-sm" data-act="report" data-id="${esc(r.id)}">${icon('flag')}신고</button></div>
    </article>`
  }

  // ───────────────────────── 동네 인증 (목업) ─────────────────────────
  function viewVerify(q) {
    const next = q.get('next') || '/'
    return header('동네 인증', '같은 학교 학부모만 후기를 쓸 수 있어요', { back: true }) + `<div class="wrap stack-lg narrow">
      ${banner('info', `${mock()} 프로토타입 인증`, `실제 서비스에서는 학교 알림장 앱 연동이나 학부모 대표가 나눠준 코드로 인증해요. 지금은 코드 <b>${MOCK_CODE}</b>를 넣으면 통과해요.`)}
      <form id="verify-form" class="card stack-lg" novalidate>
        <div class="field"><label class="lbl" for="v-school">아이 학교 <span class="req" aria-hidden="true">*</span></label>
          <select id="v-school" class="input" required><option value="">골라 주세요</option>${SCHOOLS.map((s) => `<option ${S.children.some((c) => c.schoolName === s.name) ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>
        <div class="field"><label class="lbl" for="v-code">인증 코드 <span class="req" aria-hidden="true">*</span></label>
          <input id="v-code" class="input num code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="8" aria-describedby="v-code-hint" required>
          <p class="hint" id="v-code-hint">학교·단지 학부모 대표에게 받은 코드예요.</p><p class="err" id="v-err" role="alert"></p></div>
        <input type="hidden" id="v-next" value="${esc(next)}">
        <button class="btn btn-primary btn-block" type="submit">${icon('shield')}인증하기</button>
      </form></div>`
  }

  // ───────────────────────── 후기 쓰기 ─────────────────────────
  function viewReview(id) {
    const a = BY_ID.get(id)
    if (!a) return header('후기 쓰기', '', { back: true }) + `<div class="wrap">${empty('search', '학원을 찾을 수 없어요', '목록에서 다시 골라 주세요.', '<a class="btn btn-primary" href="#/explore">학원 찾기</a>')}</div>`
    if (!S.session) {
      return header('후기 쓰기', esc(a.name), { back: true }) + `<div class="wrap narrow"><div class="card">${empty('shield', '먼저 동네 인증이 필요해요', '광고·바이럴 없는 후기를 위해 같은 학교 학부모만 쓸 수 있어요.',
        `<a class="btn btn-primary" href="#/verify${qs({ next: '/review/' + encodeURIComponent(id) })}">동네 인증하기</a>`)}</div></div>`
    }
    if (reviewsOf(id).some((r) => r.mine)) {
      return header('후기 쓰기', esc(a.name), { back: true }) + `<div class="wrap narrow">${banner('info', '이미 이 학원에 후기를 남기셨어요', '학원당 한 번만 쓸 수 있어요.', `<a class="btn btn-secondary btn-sm" href="#/academy/${encodeURIComponent(id)}">후기 보러 가기</a>`)}</div>`
    }
    const child = S.children[0]
    const L3 = (k) => Object.entries(LV[k][1]).map(([v, l]) => [v, l])
    const sec = (no, title, body) => `<section class="card stack-lg form-sec"><h2><span class="sec-no num" aria-hidden="true">${no}</span>${title}</h2>${body}</section>`
    return header('후기 쓰기', esc(a.name), { back: true }) + `<div class="wrap narrow">
      <form id="review-form" class="stack-lg" novalidate data-id="${esc(id)}">
        <p class="small muted">${esc(S.session.nickname)}(으)로 올라가요. 별점 대신 다른 엄마가 바로 판단할 수 있는 사실을 골라 주세요.</p>
        <div id="rv-errsum" tabindex="-1"></div>
        ${sec('01', '우리 아이', `${seg('childGrade', '다니는 아이 학년', child ? child.grade : null, ['k5', 'k6', 'k7', 'e1', 'e2', 'e3'].map((g) => [g, C.GRADE_LABEL[g]]))}
          ${seg('period', '다닌 기간', null, Object.entries(PERIOD))}`)}
        ${sec('02', '하원 돌봄 정보', `${seg('acceptsFirstGrader', '초1·유아도 받아주나요?', null, TRI)}
          ${seg('shuttle', '셔틀이 있나요?', null, TRI)}
          <div class="field"><label class="lbl" for="rv-stops">셔틀 정류장 (선택)</label><input id="rv-stops" name="shuttleStops" class="input" maxlength="80" placeholder="예: 금양초 후문, 효창공원앞역 3번 출구"></div>
          ${seg('waitingSpace', '수업 전후 기다릴 공간이 있나요?', null, TRI)}
          ${seg('makeupClass', '결석하면 보강해 주나요?', null, TRI)}`)}
        ${sec('03', '운영', `${seg('teacherTurnover', '선생님 교체', null, L3('teacherTurnover'))}
          ${seg('homework', '숙제량', null, L3('homework'))}
          ${seg('responsiveness', '연락 응답', null, L3('responsiveness'))}`)}
        ${sec('04', '한마디', `<div class="field"><label class="lbl" for="rv-good">좋은 점</label><textarea id="rv-good" name="good" class="input" maxlength="500"></textarea></div>
          <div class="field"><label class="lbl" for="rv-bad">아쉬운 점</label><textarea id="rv-bad" name="bad" class="input" maxlength="500" aria-describedby="rv-bad-hint"></textarea>
            <p class="hint" id="rv-bad-hint">사실 위주로 써 주세요. 특정인을 비방하는 내용은 신고되면 바로 가려져요.</p></div>`)}
        ${sec('05', `수강 인증 ${mock()}`, `<div class="field"><label class="lbl" for="rv-receipt">영수증·수강증 사진 <span class="req" aria-hidden="true">*</span></label>
            <input id="rv-receipt" name="receipt" type="file" accept="image/*" capture="environment" class="input file-input" required aria-describedby="rv-receipt-hint">
            <p class="hint" id="rv-receipt-hint">운영자만 확인하고 공개되지 않아요. 프로토타입에서는 사진을 어디에도 올리지 않아요.</p></div>
          <label class="check"><input type="checkbox" name="sponsored"><span>원비 할인·선물 등 학원에서 혜택을 받고 쓰는 후기예요<br><span class="hint">체크하면 후기에 표시돼요 (표시·광고법)</span></span></label>`)}
        <button class="btn btn-primary btn-block" type="submit">후기 올리기</button>
      </form></div>`
  }

  // ───────────────────────── 다니는 곳 ─────────────────────────
  const QUIT_REASONS = ['아이가 힘들어해요', '비용이 부담돼요', '시간이 안 맞아요', '수준이 안 맞아요', '다른 곳으로 옮겨요', '이사해요', '기타']
  const findEnroll = (key) => C.enrollments(S.blocks).find((e) => e.key === key)
  const slotText = (e) => {
    const byTime = {}
    for (const b of e.blocks) (byTime[`${b.start}~${b.end}`] ||= []).push(C.DAY_LABEL[b.day])
    return Object.entries(byTime).map(([t, ds]) => `${ds.join('·')} ${t}`).join(', ')
  }
  const STATUS_BADGE = { active: ['ok', '다니는 중'], ending: ['warn', '종료 예정'], upcoming: ['blue', '시작 예정'], ended: ['', '끝남'] }
  function statusBadge(e) {
    const st = C.enrollStatus(e, today()), [cls, label] = STATUS_BADGE[st]
    const when = st === 'ending' ? ` · ${C.dateLabel(e.endsOn)}까지` : st === 'upcoming' ? ` · ${C.dateLabel(e.startsOn)}부터` : ''
    return `<span class="badge ${cls}">${label}${when}</span>`
  }
  const weekDots = (e) => `<span class="wkdots" aria-hidden="true">${C.DAYS.map((d) => `<span class="${e.blocks.some((b) => b.day === d) ? 'on' : ''}">${C.DAY_LABEL[d]}</span>`).join('')}</span>`
  function replaceBanner(key) {
    const e = findEnroll(key)
    if (!e) return ''
    return banner('info', `${esc((placeLookup(e.placeId) || {}).name)} 대신 다닐 곳 찾기`, `${esc(childName(e.childId))} · ${esc(slotText(e))} 자리에 들어갈 곳이에요. 고른 뒤 '이 학원으로 바꾸기'를 누르세요.`,
      `<a class="btn btn-ghost btn-sm" href="#/enroll/${encodeURIComponent(key)}">취소</a>`)
  }

  function viewEnroll(key) {
    const e = findEnroll(key)
    if (!e) return header('다니는 곳', '', { back: true }) + `<div class="wrap">${empty('calendar', '이미 바뀌었거나 끝난 일정이에요', '시간표에서 다시 골라 주세요.', '<a class="btn btn-primary" href="#/">시간표로</a>')}</div>`
    const a = BY_ID.get(e.placeId), place = placeLookup(e.placeId) || { name: '' }
    const st = C.enrollStatus(e, today())
    const fee = Math.max(0, ...e.blocks.map((b) => b.monthlyFee || 0))
    return header(place.name, `${esc(childName(e.childId))} · ${a ? esc(C.CATEGORY_LABEL[a.category]) : '직접 추가한 곳'}`, { back: true }) + `<div class="wrap stack narrow" style="--c:${a ? catColor(a.category) : '#57534E'}">
      <section class="card stack enroll-card">
        <div class="row"><h2 class="grow">다니는 일정</h2>${statusBadge(e)}</div>
        ${weekDots(e)}
        <ul class="fees">${e.blocks.map((b) => `<li><span>${C.DAY_LABEL[b.day]}요일</span><span class="num">${b.start}~${b.end} · ${C.ARRIVAL_LABEL[b.arrival]}</span></li>`).join('')}</ul>
        <dl class="kv">${fee ? `<dt>월 수강료</dt><dd class="num">${C.wonLabel(fee)}</dd>` : ''}
          ${e.startsOn ? `<dt>시작</dt><dd>${C.dateLabel(e.startsOn)}</dd>` : ''}${e.endsOn ? `<dt>마지막 날</dt><dd>${C.dateLabel(e.endsOn)}</dd>` : ''}</dl>
        ${a ? `<a class="btn btn-ghost btn-sm self-start" href="#/academy/${encodeURIComponent(a.id)}">${icon('info')}학원 정보·후기 보기</a>` : ''}
      </section>
      ${st === 'ended' ? '' : `<section class="card stack"><h2>바꾸거나 그만두기</h2>
        <button class="btn btn-secondary btn-block" data-act="enroll-edit" data-key="${esc(key)}">${icon('clock')}요일·시간 바꾸기</button>
        ${a ? `<a class="btn btn-secondary btn-block" href="#/explore${qs({ replace: key, child: e.childId, cat: a.category })}">${icon('arrow')}다른 학원으로 바꾸기</a>` : ''}
        ${st === 'ending' ? `<button class="btn btn-ghost btn-block" data-act="unquit" data-key="${esc(key)}">${icon('back')}그만두기 취소 (계속 다니기)</button>`
          : `<button class="btn btn-danger btn-block" data-act="quit" data-key="${esc(key)}">${icon('flag')}그만두기</button>`}
      </section>`}
    </div>`
  }

  function enrollEditSheet(key) {
    const e = findEnroll(key), b0 = e.blocks[0]
    const sameTime = e.blocks.every((b) => b.start === b0.start && b.end === b0.end)
    openSheet('요일·시간 바꾸기', `<form id="enroll-form" class="stack-lg" novalidate data-key="${esc(key)}">
      <p class="small muted">${esc((placeLookup(e.placeId) || {}).name)} · 지금: ${esc(slotText(e))}</p>
      ${sameTime ? '' : banner('warn', '요일마다 시간이 달라요', '저장하면 고른 요일 모두 아래 시간으로 맞춰져요.')}
      <fieldset class="seg"><legend>요일 <span class="req" aria-hidden="true">*</span></legend><div class="opts days">${C.DAYS.map((d) => `<label><input type="checkbox" name="ee-day" value="${d}" ${e.blocks.some((b) => b.day === d) ? 'checked' : ''}>${C.DAY_LABEL[d]}</label>`).join('')}</div></fieldset>
      <div><p class="lbl">수업 시간 <span class="req" aria-hidden="true">*</span></p><div class="time-row">
        <label class="sr-only" for="ee-start">시작</label><input id="ee-start" type="time" class="input num" step="300" value="${b0.start}">
        <span aria-hidden="true" class="tr-sep"></span>
        <label class="sr-only" for="ee-end">끝</label><input id="ee-end" type="time" class="input num" step="300" value="${b0.end}"></div>
        <p class="err" id="ee-err"></p></div>
      ${seg('ee-arrival', '여기까지 어떻게 가나요?', b0.arrival, [['walk', '걸어서'], ['shuttle', '학원 셔틀'], ['guardian', '보호자 동행']])}
    </form>`, `<button class="btn btn-primary btn-block" type="submit" form="enroll-form">바꾸기</button>`)
  }

  function quitSheet(key) {
    const e = findEnroll(key), eom = C.endOfMonth(today())
    openSheet('그만두기', `<form id="quit-form" class="stack-lg" novalidate data-key="${esc(key)}">
      <p class="small muted">${esc((placeLookup(e.placeId) || {}).name)} · ${esc(childName(e.childId))} · ${esc(slotText(e))}</p>
      ${seg('q-when', '언제까지 다니나요?', 'month', [['today', '오늘부터 빼기'], ['month', `이번 달 말 (${C.dateLabel(eom)})`], ['date', '날짜 고르기']])}
      <div class="field" id="q-date-wrap" hidden><label class="lbl" for="q-date">마지막 수업일</label><input id="q-date" type="date" class="input num" min="${today()}" value="${eom}"></div>
      <fieldset class="seg"><legend>그만두는 이유 (선택, 여러 개)</legend><div class="opts">${QUIT_REASONS.map((r) => `<label><input type="checkbox" name="q-reason" value="${r}">${r}</label>`).join('')}</div></fieldset>
      <div class="field"><label class="lbl" for="q-note">메모 (선택)</label><input id="q-note" class="input" maxlength="80" placeholder="예: 원장님께 12월 20일에 말씀드림"></div>
      ${banner('warn', '학원에 미리 알려 주세요', '보통 다음 달 수강료를 내기 전에 알려야 해요. 이미 낸 교습비는 학원법의 교습비 반환 기준에 따라 남은 기간만큼 돌려받을 수 있으니 영수증을 챙겨 두세요.')}
    </form>`, `<button class="btn btn-danger btn-block" type="submit" form="quit-form">그만두기로 하기</button>`)
  }

  function switchSheet(key, newId) {
    const e = findEnroll(key), a = BY_ID.get(newId)
    const nm = C.nextMonday(today()), nmo = C.firstOfNextMonth(today())
    const fee = a.fees.length ? Math.min(...a.fees.map((f) => f.amount)) : ''
    openSheet('학원 바꾸기', `<form id="switch-form" class="stack-lg" novalidate data-key="${esc(key)}" data-place="${esc(newId)}">
      <div class="swap"><div class="swap-from"><p class="k">지금</p><p class="bold">${esc((placeLookup(e.placeId) || {}).name)}</p></div>
        <span class="swap-arrow" aria-hidden="true">${icon('arrow')}</span>
        <div class="swap-to"><p class="k">바꿀 곳</p><p class="bold">${esc(a.name)}</p></div></div>
      <p class="small">${esc(childName(e.childId))} · ${esc(slotText(e))} 자리를 그대로 이어받아요.</p>
      ${seg('sw-when', '언제부터 바꿀까요?', 'month', [['week', `다음 주 월요일 (${C.dateLabel(nm)})`], ['month', `다음 달 1일 (${C.dateLabel(nmo)})`], ['date', '날짜 고르기']])}
      <div class="field" id="sw-date-wrap" hidden><label class="lbl" for="sw-date">새 학원 첫 수업일</label><input id="sw-date" type="date" class="input num" min="${C.addDays(today(), 1)}" value="${nmo}"></div>
      <div class="field"><label class="lbl" for="sw-fee">새 학원 월 수강료 (선택)</label><input id="sw-fee" class="input num" inputmode="numeric" value="${fee}" placeholder="예: 150000"></div>
      <p class="small muted">시간이 다르면 바꾼 뒤 '요일·시간 바꾸기'로 고칠 수 있어요.</p>
    </form>`, `<button class="btn btn-primary btn-block" type="submit" form="switch-form">이 학원으로 바꾸기</button>`)
  }

  // ───────────────────────── 시작 흐름 ─────────────────────────
  const OB_STEPS = ['area', 'child', 'school', 'dismissal', 'care', 'places']
  const OB_TITLE = { area: '우리 동네', child: '아이 정보', school: '학교·유치원', dismissal: '하교·하원 시각', care: '아이를 맡을 수 있는 시각', places: '지금 다니는 곳' }
  const OB_Q = { area: '어느 동네 학원을 찾을까요?', child: '아이를 소개해 주세요', school: '어디서 출발하나요?', dismissal: '언제 끝나나요?', care: '언제 맡을 수 있나요?', places: '이미 다니는 곳이 있나요?' }
  const DISTRICTS = ['용산구', '강남구', '마포구', '송파구', '서초구', '노원구']
  const DIS_PRESETS = { elem: [['12:50', '4교시', '12:50'], ['13:40', '5교시', '13:40'], ['15:00', '늘봄 후', '15:00']], kinder: [['15:00', '15:00', ''], ['16:00', '16:00', ''], ['17:00', '17:00', '']] }
  const CARE_PRESETS = [['18:00', '18:00', ''], ['18:30', '18:30', ''], ['19:00', '19:00', ''], ['19:30', '19:30', '']]

  function obHeader(step, sub) {
    const i = OB_STEPS.indexOf(step) + 1
    return `<header class="header ob-h"><div class="header-in">
        <button class="icon-btn" data-act="ob-back" data-step="${step}" aria-label="이전 단계">${icon('back')}</button>
        <div class="title"><p class="sub">${i}/${OB_STEPS.length} 단계${sub ? ' · ' + sub : ''}</p><h1 class="truncate">${esc(OB_TITLE[step])}</h1></div>
      </div>
      <div class="ob-progress" role="progressbar" aria-label="시작 단계 진행" aria-valuemin="1" aria-valuemax="${OB_STEPS.length}" aria-valuenow="${i}">${OB_STEPS.map((_, k) => `<span class="${k < i - 1 ? 'done' : k === i - 1 ? 'cur' : ''}"></span>`).join('')}</div>
    </header>`
  }
  const obFooter = (primary, secondary = '') => `<div class="ob-footer"><div class="in">${secondary}${primary}</div></div>`
  const obQ = (step, lead) => `<div class="ob-q"><p class="ob-no num" aria-hidden="true">${pad2(OB_STEPS.indexOf(step) + 1)}</p><p class="ob-qt" aria-hidden="true">${OB_Q[step]}</p>${lead ? `<p class="muted">${lead}</p>` : ''}</div>`

  function viewStart() {
    const sports = ACADEMIES.filter((a) => a.category === 'sports').length
    const v = (n, t, d) => `<li><span class="p-no num" aria-hidden="true">${n}</span><span><b>${t}</b><br><span class="small muted">${d}</span></span></li>`
    return `<div class="wrap start">
      <div class="start-mast"><span class="wordmark"><span class="rail-mark" aria-hidden="true"></span>하원길</span>${mock('프로토타입')}</div>
      <h1 class="display">하교부터 퇴근까지,<br>빈 시간 없이</h1>
      <p class="lead muted">엄마들 단톡방에 없어도 괜찮아요. 우리 아이 하원 동선을 같이 짜 드릴게요.</p>
      <figure class="tape-fig"><canvas id="tape" aria-hidden="true"></canvas>
        <figcaption class="xs muted">하교 13:00부터 귀가 19:00까지 — 주황 빗금이 아이 혼자 있는 시간이에요</figcaption></figure>
      <ol class="props">
        ${v('01', '빈 시간을 먼저 찾아드려요', '하교 시각과 퇴근 시각만 알려주시면 아이 혼자 있는 시간이 보여요.')}
        ${v('02', `${esc(DATA.district)} 학원 ${ACADEMIES.length - sports}곳 + 태권도 ${sports}곳`, '교육청·구청 공공데이터라서 광고 순서가 아니에요.')}
        ${v('03', '같은 학교 엄마들의 인증 후기', '수강을 인증한 학부모만 쓸 수 있어요.')}
      </ol>
    </div>
    ${obFooter(`<a class="btn btn-primary btn-block btn-lg" href="#/login">시작하기 ${icon('arrow')}</a>`,
      `<div class="row split"><button class="btn btn-ghost btn-sm" data-act="demo">${icon('sparkle')}예시로 둘러보기</button><a class="btn btn-ghost btn-sm" href="#/terms">로그인 없이 시작</a></div>`)}`
  }

  function viewLogin(q) {
    const phoneStep = q.get('phone') === 'code' && !(q.get('num') || '').replace(/\D/g, '') ? 'num' : q.get('phone')
    return header('로그인', '후기를 쓸 때 작성자를 확인해요', { back: true }) + `<div class="wrap stack-lg narrow">
      ${banner('info', `${mock()} 프로토타입 로그인`, '버튼을 누르면 바로 로그인돼요. 휴대폰 인증번호는 <b>000000</b>이에요.')}
      ${phoneStep ? `<form id="phone-form" class="card stack-lg" novalidate>
          <div class="field"><label class="lbl" for="ph-num">휴대폰 번호</label>
            <input id="ph-num" class="input num" type="tel" inputmode="tel" autocomplete="tel" placeholder="010-0000-0000" value="${esc(q.get('num') || '')}" ${phoneStep === 'code' ? 'readonly' : ''}></div>
          ${phoneStep === 'code' ? `<div class="field"><label class="lbl" for="ph-code">인증번호 6자리</label>
            <input id="ph-code" class="input num code-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-describedby="ph-hint">
            <p class="hint" id="ph-hint">문자로 받은 번호를 붙여넣어도 돼요.</p></div>` : ''}
          <p class="err" id="ph-err" role="alert"></p>
          <button class="btn btn-primary btn-block" type="submit">${phoneStep === 'code' ? '확인' : '인증번호 받기'}</button>
        </form>`
      : `<div class="stack">
          <button class="btn btn-block btn-kakao" data-act="login" data-provider="kakao"><span class="brand-dot" aria-hidden="true">K</span>카카오로 계속하기</button>
          <button class="btn btn-block btn-naver" data-act="login" data-provider="naver"><span class="brand-dot" aria-hidden="true">N</span>네이버로 계속하기</button>
          <a class="btn btn-secondary btn-block" href="#/login?phone=num">${icon('phone')}휴대폰 번호로 계속하기</a>
        </div>
        <p class="small muted">비밀번호는 만들지 않아요. 로그인 정보는 후기 작성자 확인과 기기 변경 시 복원에만 써요.</p>`}
    </div>`
  }

  function viewTerms() {
    const t = S.terms || {}
    const item = (k, label, req) => `<label class="check"><input type="checkbox" name="${k}" ${t[k] ? 'checked' : ''}><span class="grow">${req ? '<b>[필수]</b> ' : '[선택] '}${label}</span></label>`
    return header('약관 동의', S.account ? esc(S.account.name) + '로 로그인했어요' : '로그인 없이 시작해요', { back: true }) + `<form id="terms-form" class="wrap stack-lg narrow ob-body" novalidate>
      <div class="card stack terms-card">
        <label class="check check-all"><input type="checkbox" id="terms-all" ${t.service && t.privacy && t.notice ? 'checked' : ''}><span>모두 동의해요</span></label>
        ${item('service', '서비스 이용약관', true)}
        ${item('privacy', '개인정보 수집·이용 (보호자 연락처·학교 이름)', true)}
        ${item('notice', '새 후기·학원 소식 알림', false)}
        <p class="err" id="terms-err" role="alert"></p>
      </div>
      ${banner('ok', '아이 정보는 서버에 저장하지 않아요', '아이 별명·학교·시간표는 이 휴대폰에만 남아요. 만 14세 미만 아이의 개인정보를 받지 않도록 설계했어요.')}
      ${obFooter('<button class="btn btn-primary btn-block" type="submit">동의하고 시작</button>')}
    </form>`
  }

  function viewOb(step) {
    if (!OB_STEPS.includes(step) && step !== 'done') step = 'area'
    if (step === 'done') return viewObDone()
    if ((step === 'school' || step === 'dismissal') && !S.ob.draft) step = 'child'
    const d = S.ob.draft || {}
    const nth = S.children.filter((c) => c.id !== d.id).length + 1
    if (step === 'area') {
      return obHeader('area') + `<form id="ob-form" data-step="area" class="wrap stack-lg narrow ob-body" novalidate>
        ${obQ('area', '지금은 용산구만 준비돼 있어요.')}
        ${seg('district', '동네', S.district || '용산구', DISTRICTS.map((x) => [x, x]))}
        <p class="small muted" id="area-note">다른 구는 공공데이터를 정리하는 중이에요.</p>
        <p class="err" id="ob-err" role="alert"></p>
        ${obFooter('<button class="btn btn-primary btn-block" type="submit">다음</button>')}
      </form>`
    }
    if (step === 'child') {
      return obHeader('child', nth > 1 ? `${nth}번째 아이` : '') + `<form id="ob-form" data-step="child" class="wrap stack-lg narrow ob-body" novalidate>
        ${obQ('child', '학년에 맞는 곳만 골라 보여드려요.')}
        <div class="field"><label class="lbl" for="ob-name">아이를 뭐라고 부를까요? <span class="req" aria-hidden="true">*</span></label>
          <input id="ob-name" class="input input-lg" maxlength="20" value="${esc(d.name || '')}" placeholder="예: 첫째, 지우" autocomplete="off" aria-describedby="ob-name-hint">
          <p class="hint" id="ob-name-hint">별명도 괜찮아요. 이 휴대폰에만 저장돼요.</p></div>
        ${seg('grade', '학년', d.grade || (nth > 1 ? 'k6' : 'e1'), ['k5', 'k6', 'k7', 'e1', 'e2', 'e3'].map((g) => [g, C.GRADE_LABEL[g]]))}
        <p class="err" id="ob-err" role="alert"></p>
        ${obFooter('<button class="btn btn-primary btn-block" type="submit">다음</button>', S.children.length ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-act="ob-later">나중에 할게요</button>')}
      </form>`
    }
    if (step === 'school') {
      const kinder = d.grade && isKinder(d.grade)
      const known = SCHOOLS.some((x) => x.name === d.schoolName)
      return obHeader('school', esc(d.name || '')) + `<form id="ob-form" data-step="school" class="wrap stack-lg narrow ob-body" novalidate>
        ${obQ('school', `${kinder ? '다니는 유치원·어린이집을 알려주세요.' : '다니는 학교를 골라 주세요.'} 이곳을 기준으로 가까운 학원과 걸어가는 시간을 계산해요.`)}
        ${kinder ? `<div class="card stack">
            <div class="field"><label class="lbl" for="ob-kname">유치원·어린이집 이름</label><input id="ob-kname" class="input" maxlength="30" value="${esc(!known ? d.schoolName || '' : '')}" placeholder="예: 금양초 병설유치원"></div>
            <div class="field"><label class="lbl" for="ob-knear">가장 가까운 초등학교</label><select id="ob-knear" class="input"><option value="">모르겠어요 (거리 계산 안 함)</option>${SCHOOLS.map((x) => `<option ${d.nearSchool === x.name ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
              <p class="hint">위치를 대신 쓰기 위해서예요.</p></div></div>` : ''}
        ${!kinder ? `<div class="search"><label for="ob-sq" class="sr-only">학교 이름 검색</label>${icon('search')}<input id="ob-sq" class="input" type="search" placeholder="학교 이름 (예: 금양)" autocomplete="off"></div>
        <fieldset class="seg"><legend class="sr-only">학교</legend><ul class="list picks" id="ob-schools">${SCHOOLS.map((x) => `<li data-name="${esc(x.name)}"><label class="pick press"><input type="radio" name="school" value="${esc(x.name)}" ${d.schoolName === x.name ? 'checked' : ''} class="sr-only"><span class="pick-ic">${icon('school')}</span><span class="grow"><b>${esc(x.name)}</b><br><span class="small muted">${esc((x.address || '').replace('서울특별시 ', ''))}</span></span><span class="pick-check" aria-hidden="true">${icon('tick')}</span></label></li>`).join('')}</ul></fieldset>` : ''}
        <p class="err" id="ob-err" role="alert"></p>
        ${obFooter('<button class="btn btn-primary btn-block" type="submit">다음</button>', `<button type="button" class="btn btn-ghost btn-sm" data-act="ob-skip-school">${kinder ? '건너뛰기' : '목록에 없어요'}</button>`)}
      </form>`
    }
    if (step === 'dismissal') {
      const kinder = isKinder(d.grade || 'e1')
      const presets = kinder ? DIS_PRESETS.kinder : DIS_PRESETS.elem
      const val = d.dismissal || everyDay(kinder ? '15:00' : '12:50')
      return obHeader('dismissal', esc(d.name || '')) + `<form id="ob-form" data-step="dismissal" class="wrap stack-lg narrow ob-body" novalidate>
        ${obQ('dismissal', `${kinder ? '하원하는 시각을' : '수업이 끝나는 시각을'} 요일마다 골라 주세요. ${kinder ? '' : '방과후·늘봄 수업이 있으면 끝나는 시각으로 골라 주세요.'}`)}
        <div class="ob-preview" id="ob-preview" data-mode="dismissal" aria-live="polite"></div>
        ${presetRows('dis', val, presets)}
        <p class="err" id="ob-err" role="alert"></p>
        ${obFooter('<button class="btn btn-primary btn-block" type="submit" name="go" value="next">다음</button>', '<button class="btn btn-secondary btn-block" type="submit" name="go" value="more">' + icon('plus') + '아이 한 명 더 등록</button>')}
      </form>`
    }
    if (step === 'care') {
      return obHeader('care') + `<form id="ob-form" data-step="care" class="wrap stack-lg narrow ob-body" novalidate>
        ${obQ('care', '엄마가 퇴근해서, 또는 할머니처럼 도와주는 분이 아이를 맡을 수 있게 되는 시각이에요. 이 시각까지 비는 시간을 찾아드려요.')}
        <div class="ob-preview" id="ob-preview" data-mode="care" aria-live="polite"></div>
        ${presetRows('care', S.returnTime, CARE_PRESETS)}
        <div class="field"><label class="lbl" for="ob-note">도와주는 분이 있나요? (선택)</label><input id="ob-note" class="input" maxlength="60" value="${esc(S.caregiverNote)}" placeholder="예: 화·목은 할머니가 17시에 데리러 가요"></div>
        <p class="err" id="ob-err" role="alert"></p>
        ${obFooter('<button class="btn btn-primary btn-block" type="submit">다음</button>')}
      </form>`
    }
    const mine = S.blocks
    const placeName = (id) => (placeLookup(id) || {}).name || ''
    const grouped = {}
    for (const b of mine) { const k = b.childId + '|' + b.placeId + '|' + b.start + '|' + b.end; (grouped[k] ||= { b, days: [] }).days.push(b.day) }
    return obHeader('places') + `<div class="wrap stack-lg narrow ob-body">
      ${obQ('places', '이미 다니는 학원이나 태권도가 있으면 넣어 주세요. 남은 빈 시간을 더 정확하게 계산해요.')}
      ${S.children.map((c) => `<button class="btn btn-secondary btn-block" data-act="add-block" data-child="${c.id}" data-day="mon">${icon('plus')}${esc(c.name)}가 다니는 곳 추가</button>`).join('')}
      ${Object.values(grouped).length ? `<ul class="list placed">${Object.values(grouped).map(({ b, days }) => { const a = BY_ID.get(b.placeId); return `<li class="placed-row" style="--c:${a ? catColor(a.category) : '#57534E'}"><span class="grow"><b>${esc(placeName(b.placeId))}</b><br><span class="small muted num">${esc(childName(b.childId))} · ${days.map((x) => C.DAY_LABEL[x]).join('·')} ${b.start}~${b.end}</span></span></li>` }).join('')}</ul>`
        : `<p class="small muted">아직 없어요. 다니는 곳이 없으면 건너뛰어도 돼요.</p>`}
    </div>
    ${obFooter('<button class="btn btn-primary btn-block" data-act="ob-finish">' + (mine.length ? '다 넣었어요' : '다니는 곳 없어요') + '</button>')}`
  }

  /** 요일별 프리셋 시각 버튼(+직접 입력). name: `${prefix}-${day}` */
  function presetRows(prefix, value, presets) {
    return `<div class="stack preset-stack">${C.DAYS.map((d, di) => {
      const v = value[d]
      const isPreset = presets.some(([t]) => t === v)
      return `<fieldset class="seg preset-row"><legend class="bold">${C.DAY_LABEL[d]}요일</legend><div class="opts" style="grid-template-columns:repeat(${presets.length + 1},minmax(0,1fr))">
        ${presets.map(([t, l, sub]) => `<label><input type="radio" name="${prefix}-${d}" value="${t}" ${v === t ? 'checked' : ''}><span class="pl">${esc(l)}</span>${sub && sub !== l ? `<span class="ps num">${sub}</span>` : ''}</label>`).join('')}
        <label><input type="radio" name="${prefix}-${d}" value="custom" ${isPreset ? '' : 'checked'}><span class="pl">직접</span>${isPreset ? '' : `<span class="ps num">${v}</span>`}</label>
      </div>
      <div class="custom-time" ${isPreset ? 'hidden' : ''}><label class="sr-only" for="${prefix}-${d}-t">${C.DAY_LABEL[d]}요일 시각 직접 입력</label><input id="${prefix}-${d}-t" type="time" class="input num" step="300" value="${v}"></div>
      </fieldset>${di === 0 ? `<button type="button" class="btn btn-ghost btn-sm copy-mon" data-act="copy-mon" data-prefix="${prefix}">${icon('arrow')}화~금도 월요일과 같게</button>` : ''}`
    }).join('')}</div>`
  }
  function readPresetRows(root, prefix) {
    const out = {}
    for (const d of C.DAYS) {
      const r = root.querySelector(`[name="${prefix}-${d}"]:checked`)
      out[d] = !r ? '' : r.value === 'custom' ? root.querySelector(`#${prefix}-${d}-t`).value : r.value
    }
    return out
  }
  /** 시작 흐름 4·5단계: 고르는 즉시 요일별 '비는 창'(하교 → 귀가)을 미리 보여준다 */
  function updateObPreview() {
    const box = $('#ob-preview'), f = $('#ob-form')
    if (!box || !f) return
    const mode = box.dataset.mode
    const rows = C.DAYS.map((d) => {
      let a = null, b = null
      if (mode === 'dismissal') { a = readPresetRows(f, 'dis')[d]; b = S.returnTime[d] }
      else {
        b = readPresetRows(f, 'care')[d]
        const ds = S.children.map((c) => c.dismissal[d]).filter(Boolean).sort()
        a = ds[0] || null
      }
      return { d, a, b }
    })
    const LO = 12 * 60, HI = 20 * 60, x = (t) => ((Math.min(HI, Math.max(LO, C.toMin(t))) - LO) / (HI - LO)) * 100
    let total = 0
    const html = rows.map(({ d, a, b }) => {
      if (!a || !b) return `<div class="op-row"><span class="op-d">${C.DAY_LABEL[d]}</span><span class="op-track"></span><span class="op-v num">—</span></div>`
      const len = Math.max(0, C.toMin(b) - C.toMin(a)); total += len
      return `<div class="op-row"><span class="op-d">${C.DAY_LABEL[d]}</span><span class="op-track"><span class="op-bar" style="--a:${x(a).toFixed(2)}%;--b:${Math.max(0, x(b) - x(a)).toFixed(2)}%"></span></span><span class="op-v num">${hm(len)}</span></div>`
    }).join('')
    box.innerHTML = `<p class="op-k">${mode === 'dismissal' ? `하교 → 귀가(${C.clockLabel(S.returnTime.mon)} 기준)` : '가장 이른 하교 → 맡을 수 있는 시각'} · 이번 주 <b>${C.durationLabel(total)}</b></p>
      <div class="op-axis" aria-hidden="true"><span class="num">12</span><span class="num">14</span><span class="num">16</span><span class="num">18</span><span class="num">20</span></div>${html}`
  }

  function weekGaps(child) {
    let total = 0, biggest = null
    const perDay = {}
    for (const d of C.DAYS) {
      const p = C.analyzeDay(child, d, nowBlocks(), S.returnTime[d], placeLookup)
      perDay[d] = 0
      for (const i of p.issues) {
        if (!i.fill) continue
        const len = C.toMin(i.fill.to) - C.toMin(i.fill.from)
        total += len; perDay[d] += len
        if (!biggest || len > biggest.len) biggest = { len, day: d, ...i.fill }
      }
    }
    return { total, biggest, perDay }
  }
  const fillHref = (c, g) => '#/explore' + qs({ child: c.id, day: g.day, from: g.from, to: g.to, lat: g.near && g.near.lat.toFixed(5), lng: g.near && g.near.lng.toFixed(5) })
  function viewObDone() {
    if (!S.children.length) {
      return header('아직 등록한 아이가 없어요', '하원 동선을 계산하려면 아이 정보가 필요해요') + `<div class="wrap narrow"><div class="card">${empty('users', '아이를 먼저 등록해 주세요', '학년과 하교 시각을 알려주시면 이번 주 빈 시간을 계산해 드려요.',
        `<a class="btn btn-primary btn-block" href="${S.terms ? '#/ob/child' : '#/start'}">${icon('plus')}아이 등록하기</a>`)}</div></div>`
    }
    const cards = S.children.map((c) => {
      const { total, biggest, perDay } = weekGaps(c)
      const max = Math.max(60, ...Object.values(perDay))
      return `<section class="card stack done-card"><div class="kid-head"><span class="mono-av" aria-hidden="true">${monogram(c.name)}</span>
          <div class="grow"><h2>${esc(c.name)} <span class="grade">${C.GRADE_LABEL[c.grade]}</span></h2><p class="small muted">${esc(c.schoolName || '학교 미선택')}</p></div></div>
        ${total ? `<p class="done-n">${bigDuration(total)}</p>
          <div class="done-bars" aria-hidden="true">${C.DAYS.map((d) => `<span class="db${biggest && biggest.day === d ? ' max' : ''}"><span class="db-bar" style="--v:${((perDay[d] / max) * 100).toFixed(1)}%"></span><span class="db-d">${C.DAY_LABEL[d]}</span></span>`).join('')}</div>
          <p>이번 주 아이를 맡아줄 곳이 없는 시간이 <b class="num signal-ink">${C.durationLabel(total)}</b>이에요.</p>
          <p class="small">가장 긴 빈 시간: <b>${C.DAY_LABEL[biggest.day]}요일 ${biggest.from}~${biggest.to}</b></p>
          <a class="btn btn-primary btn-block" href="${fillHref(c, biggest)}">${icon('search')}이 시간 채울 곳 찾기</a>`
          : `<p class="all-ok">${icon('check')}빈 시간 없이 연결돼요</p>`}
      </section>`
    }).join('')
    return header('준비가 끝났어요', '이번 주 하원 동선을 계산했어요') + `<div class="wrap stack narrow">
      <div class="done-grid">${cards}</div>
      <a class="btn btn-secondary btn-block" href="#/${qs({ day: 'mon' })}">${icon('calendar')}전체 시간표 보기</a>
      <p class="small muted">후기는 학원 상세에서 쓸 수 있어요. 처음 쓸 때 같은 학교 학부모 인증을 한 번 해요.</p>
    </div>`
  }

  // ───────────────────────── 우리 가족 ─────────────────────────
  function viewFamily() {
    const same = (v) => C.DAYS.every((d) => v[d] === v.mon)
    const es = C.enrollments(S.blocks).filter((e) => C.enrollStatus(e, today()) !== 'ended')
    return header('우리 가족', '시간표 계산에 쓰는 정보예요', { eyebrow: '이 휴대폰에만 저장' }) + `<div class="wrap stack fam">
      ${banner('ok', '아이 정보는 이 휴대폰에만 저장돼요', '이름·학교·시간표는 서버로 보내지 않아요.')}
      <div class="section-h"><h2>아이 <span class="count num">${S.children.length || ''}</span></h2>${S.children.length ? `<button class="btn btn-ghost btn-sm" data-act="child">${icon('plus')}아이 추가</button>` : ''}</div>
      ${S.children.length ? `<ul class="list kids">${S.children.map((c) => `<li class="card kid-row"><span class="mono-av" aria-hidden="true">${monogram(c.name)}</span>
          <div class="grow"><p class="bold">${esc(c.name)} <span class="grade">${C.GRADE_LABEL[c.grade]}</span></p>
          <p class="small muted truncate">${esc(c.schoolName || '학교 미선택')} · ${isKinder(c.grade) ? '하원' : '하교'} ${same(c.dismissal) ? C.clockLabel(c.dismissal.mon) : '요일별'}</p></div>
          <button class="icon-btn" data-act="child" data-id="${c.id}" aria-label="${esc(c.name)} 정보 고치기">${icon('edit')}</button></li>`).join('')}</ul>`
        : `<div class="card">${empty('users', '아이를 등록해 주세요', '학년과 하교 시각을 알려주시면 빈 시간을 계산해 드려요.', `<div class="stack"><button class="btn btn-primary btn-block" data-act="child">${icon('plus')}아이 추가</button><button class="btn btn-secondary btn-block" data-act="demo">${icon('sparkle')}예시 가족으로 둘러보기</button></div>`)}</div>`}

      ${S.children.length ? `<div class="section-h"><h2>다니는 곳 <span class="count num">${es.length || ''}</span></h2></div>
      ${es.length ? `<ul class="list enrolls">${es.map((e) => { const a = BY_ID.get(e.placeId); return `<li><a class="acad press" href="#/enroll/${encodeURIComponent(e.key)}" style="--c:${a ? catColor(a.category) : '#57534E'}"><span class="ic">${icon((a || {}).category || 'pin')}</span>
            <span class="grow"><span class="nm">${esc((placeLookup(e.placeId) || {}).name)}</span><span class="meta num">${esc(childName(e.childId))} · ${esc(slotText(e))}</span><span class="badges">${statusBadge(e)}</span></span>${icon('next')}</a></li>` }).join('')}</ul>`
          : `<p class="small muted">아직 없어요. 시간표에서 일정을 넣으면 여기에 모여요.</p>`}
      ${S.history.length ? `<details class="card hist"><summary class="bold">그만둔 곳 ${S.history.length}</summary><ul class="list">${S.history.slice().reverse().map((h) => `<li class="hist-row">
          <span class="grow"><b>${esc(h.name)}</b><br><span class="small muted">${esc(childName(h.childId))} · ${C.dateLabel(h.endsOn)}까지${h.switchedTo ? ' → ' + esc(h.switchedTo) : ''}${h.reasons.length ? ' · ' + esc(h.reasons.join(', ')) : ''}</span></span>
          ${BY_ID.get(h.placeId) ? `<a class="btn btn-ghost btn-sm" href="#/review/${encodeURIComponent(h.placeId)}">후기</a>` : ''}</li>`).join('')}</ul></details>` : ''}` : ''}

      <form class="card stack-lg" id="return-form">
        <h2>아이를 맡을 수 있는 시각</h2>
        ${dayTimes('rt', '보호자 귀가 시각', S.returnTime, '엄마 퇴근, 할머니 댁 도착처럼 아이를 직접 맡을 수 있는 시각이에요.')}
        <p class="err" id="rt-err" role="alert"></p>
        <div class="field"><label class="lbl" for="rt-note">메모 (선택)</label><input id="rt-note" class="input" maxlength="60" value="${esc(S.caregiverNote)}" placeholder="예: 화·목은 할머니가 17시에 데리러 가요"></div>
        <button class="btn btn-secondary btn-block" type="submit">저장</button>
      </form>

      <div class="fam-grid">
      <section class="card stack"><h2 class="row">${icon('users')}계정 ${mock()}</h2>
        ${S.account ? `<div class="row"><p class="grow small"><b>${esc(S.account.name)}</b>(으)로 로그인했어요.</p><button class="btn btn-ghost btn-sm" data-act="signout">로그아웃</button></div><p class="xs muted">로그아웃해도 이 휴대폰의 아이 정보와 시간표는 남아요.</p>`
          : `<p class="small muted">로그인은 후기를 쓸 때 작성자를 확인하는 데만 써요. 시간표는 로그인해도 이 휴대폰에만 있어요.</p><a class="btn btn-secondary btn-block" href="#/login">로그인</a>`}
      </section>
      <section class="card stack"><h2 class="row">${icon('shield')}동네 인증 ${mock()}</h2>
        ${S.session ? `<div class="row"><p class="grow small"><b>${esc(S.session.nickname)}</b>(으)로 후기를 쓸 수 있어요.</p><button class="btn btn-ghost btn-sm" data-act="logout">해제</button></div>`
          : `<p class="small muted">같은 학교 학부모로 인증하면 후기를 쓸 수 있어요.</p><a class="btn btn-secondary btn-block" href="#/verify">동네 인증하기</a>`}
      </section>
      </div>

      <section class="card stack tools-card"><h2>프로토타입 도구</h2>
        <button class="btn btn-secondary btn-block" data-act="demo">${icon('sparkle')}예시 가족 다시 불러오기</button>
        <button class="btn btn-danger btn-block" data-act="reset">${icon('trash')}모든 정보 지우고 처음부터 시작</button>
        <p class="xs muted">데이터: ${DATA.builtFrom.map(esc).join(', ')} · ${esc(DATA.district)} ${ACADEMIES.length}곳, 초등학교 ${SCHOOLS.length}곳 · <a href="index.html" class="inline">v1 화면 보기</a></p>
      </section>
    </div>`
  }
  function dayTimes(prefix, label, value, hint) {
    const same = C.DAYS.every((d) => value[d] === value.mon)
    return `<fieldset class="seg" data-daytimes="${prefix}"><legend>${esc(label)} <span class="req" aria-hidden="true">*</span></legend>
      <div ${same ? '' : 'hidden'} data-mode="same"><label class="sr-only" for="${prefix}-all">${esc(label)} (매일)</label><input type="time" id="${prefix}-all" class="input num" value="${value.mon}" step="300"></div>
      <div ${same ? 'hidden' : ''} data-mode="per" class="stack per-day">${C.DAYS.map((d) => `<label class="row"><span class="pd-l bold">${C.DAY_LABEL[d]}</span><input type="time" class="input num" data-day="${d}" value="${value[d]}" step="300" aria-label="${C.DAY_LABEL[d]}요일 ${esc(label)}"></label>`).join('')}</div>
      ${hint ? `<p class="hint">${esc(hint)}</p>` : ''}
      <button type="button" class="btn btn-ghost btn-sm link-btn" data-act="toggle-perday">${same ? '요일마다 달라요' : '매일 같은 시각으로'}</button>
    </fieldset>`
  }
  function readDayTimes(root, prefix) {
    const fs = root.querySelector(`[data-daytimes="${prefix}"]`)
    if (!fs.querySelector('[data-mode="per"]').hidden) {
      const out = {}
      fs.querySelectorAll('[data-day]').forEach((i) => (out[i.dataset.day] = i.value))
      return out
    }
    return everyDay(fs.querySelector(`#${prefix}-all`).value)
  }

  // ───────────────────────── sheets ─────────────────────────
  const sheet = $('#sheet')
  function openSheet(title, body, footer) {
    sheet.innerHTML = `<div class="sheet-h"><span class="grab" aria-hidden="true"></span><h2 id="sheet-title">${esc(title)}</h2><button class="icon-btn" data-act="close-sheet" aria-label="닫기">${icon('x')}</button></div>
      <div class="sheet-b">${body}</div>${footer ? `<div class="sheet-f">${footer}</div>` : ''}`
    if (!sheet.open) { sheet.style.transform = ''; sheet.showModal() }
  }
  const closeSheet = () => sheet.open && sheet.close()
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet() })
  // 시트 제목줄을 끌어내려 닫기 (휴대폰 바텀시트)
  sheet.addEventListener('pointerdown', (e) => {
    const h = e.target.closest('.sheet-h')
    if (!h || e.target.closest('button') || e.pointerType === 'mouse' || matchMedia('(min-width: 640px)').matches) return
    const y0 = e.clientY
    let dy = 0
    sheet.classList.add('dragging')
    const mv = (ev) => { dy = Math.max(0, ev.clientY - y0); sheet.style.transform = `translateY(${dy}px)` }
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      sheet.classList.remove('dragging')
      if (dy > 110) { sheet.style.transform = 'translateY(110%)'; setTimeout(() => { closeSheet(); sheet.style.transform = '' }, 180) }
      else sheet.style.transform = ''
    }
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  })

  function childSheet(id) {
    const c = S.children.find((x) => x.id === id) || { id: '', name: '', grade: 'e1', schoolName: '', schoolLoc: null, dismissal: everyDay('13:00') }
    const known = SCHOOLS.some((s) => s.name === c.schoolName)
    openSheet(c.id ? '아이 정보 고치기' : '아이 추가', `<form id="child-form" class="stack-lg" novalidate data-id="${c.id}">
      <div class="field"><label class="lbl" for="c-name">이름 또는 별명 <span class="req" aria-hidden="true">*</span></label>
        <input id="c-name" class="input" maxlength="20" value="${esc(c.name)}" placeholder="예: 첫째" autocomplete="off" aria-describedby="c-name-hint" required>
        <p class="hint" id="c-name-hint">이 휴대폰에만 저장돼요.</p><p class="err" id="c-name-err"></p></div>
      ${seg('grade', '학년', c.grade, ['k5', 'k6', 'k7', 'e1', 'e2', 'e3'].map((g) => [g, C.GRADE_LABEL[g]]))}
      <div class="field"><label class="lbl" for="c-school">학교·유치원</label>
        <select id="c-school" class="input"><option value="">선택 안 함</option>${SCHOOLS.map((s) => `<option ${s.name === c.schoolName ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}<option value="__other" ${c.schoolName && !known ? 'selected' : ''}>직접 입력 (유치원 등)</option></select>
        <p class="hint">학교 위치를 기준으로 가까운 학원과 걸어가는 시간을 계산해요.</p></div>
      <div class="field" id="c-other-wrap" ${c.schoolName && !known ? '' : 'hidden'}><label class="lbl" for="c-other">이름 직접 입력</label>
        <input id="c-other" class="input" maxlength="30" value="${known ? '' : esc(c.schoolName)}" placeholder="예: 금양초 병설유치원">
        <label class="check" style="margin-top:8px"><input type="checkbox" id="c-other-loc" ${!known && c.schoolLoc ? 'checked' : ''}><span>가까운 초등학교 위치로 계산하기<br><span class="hint">위치를 모르면 걸어가는 시간은 계산하지 않아요</span></span></label>
        <select id="c-other-near" class="input" aria-label="기준 초등학교">${SCHOOLS.map((s) => `<option>${esc(s.name)}</option>`).join('')}</select></div>
      ${dayTimes('c-dis', isKinder(c.grade) ? '하원 시각' : '하교 시각', c.dismissal, '방과후·늘봄이 끝나는 시각이 있으면 그 시각으로 넣어 주세요.')}
    </form>`, `<div class="btn-row">${c.id ? `<button class="btn btn-danger" data-act="del-child" data-id="${c.id}" style="flex:0 0 auto">${icon('trash')}삭제</button>` : ''}<button class="btn btn-primary" type="submit" form="child-form">저장</button></div>`)
  }

  // 일정 추가/수정 (장소 고르기 → 시간·이동 정하기)
  let BS = null
  function blockSheet(opts) {
    const b = opts.editId ? S.blocks.find((x) => x.id === opts.editId) : null
    const childId = (b && b.childId) || opts.child || (S.children[0] && S.children[0].id)
    if (!childId) { toast('아이를 먼저 등록해 주세요.'); go('#/ob/child'); return }
    const day = (b && b.day) || opts.day || todayDay()
    const a = BY_ID.get((b && b.placeId) || opts.place)
    const defFee = a && a.fees.length ? Math.min(...a.fees.map((f) => f.amount)) : null
    BS = {
      editId: b ? b.id : null, step: b || opts.place ? 'detail' : 'place', placeId: (b && b.placeId) || opts.place || null, childId,
      days: new Set([day]), start: (b && b.start) || opts.from || suggestStart(childId, day), end: (b && b.end) || (opts.from && opts.to ? endFor(opts.from, opts.to) : ''),
      arrival: (b && b.arrival) || (a && a.category === 'sports' ? 'shuttle' : 'walk'), fee: b ? b.monthlyFee : defFee, query: '',
    }
    if (BS.start && !BS.end) BS.end = endFor(BS.start, S.returnTime[day] > BS.start ? S.returnTime[day] : '23:55')
    renderBlockSheet()
  }
  const endFor = (from, to) => C.fromMin(Math.min(C.toMin(to), C.toMin(from) + 60))
  function suggestStart(childId, day) {
    const child = S.children.find((c) => c.id === childId)
    if (!child) return ''
    const ends = nowBlocks().filter((b) => b.childId === childId && b.day === day).map((b) => C.toMin(b.end))
    return C.fromMin(Math.max(C.toMin(child.dismissal[day]), ...ends))
  }
  function renderBlockSheet(focusSearch) {
    const st = BS
    if (st.step === 'place') {
      const child = S.children.find((c) => c.id === st.childId)
      const base = child && child.schoolLoc
      const t = st.query.trim()
      const fav = S.favorites.map((id) => BY_ID.get(id)).filter(Boolean)
      let list = ACADEMIES.filter((a) => C.KID_CATEGORIES.includes(a.category) && (!t || a.name.includes(t) || a.dong.includes(t) || a.course.includes(t)))
      if (base) list.sort((x, y) => (x.lat != null ? C.distanceM(base, locOf(x)) : 1e9) - (y.lat != null ? C.distanceM(base, locOf(y)) : 1e9))
      const row = (id, name, sub, ic, c) => `<li><button class="pick press" data-act="pick-place" data-id="${esc(id)}" style="--c:${c}"><span class="pick-ic">${icon(ic)}</span><span class="grow"><b>${esc(name)}</b><br><span class="small muted">${sub}</span></span>${icon('next')}</button></li>`
      openSheet('어디에 가나요?', `<div class="stack">
        <div class="search"><label class="sr-only" for="bs-q">학원 이름 검색</label>${icon('search')}<input id="bs-q" class="input" type="search" placeholder="학원 이름·동네·과목" value="${esc(st.query)}" autocomplete="off"></div>
        ${!t && (fav.length || S.customPlaces.length) ? `<p class="lbl">찜·직접 추가한 곳</p><ul class="list picks">${fav.map((a) => row(a.id, a.name, esc(C.CATEGORY_LABEL[a.category]) + ' · ' + esc(a.dong), a.category, catColor(a.category))).join('')}${S.customPlaces.map((p) => row(p.id, p.name, '직접 추가' + (p.note ? ' · ' + esc(p.note) : ''), 'pin', '#57534E')).join('')}</ul>` : ''}
        <p class="lbl">${base ? esc(child.schoolName) + ' 가까운 순' : '전체'}</p>
        <ul class="list picks">${list.slice(0, 30).map((a) => row(a.id, a.name, `${esc(C.CATEGORY_LABEL[a.category])} · ${esc(a.dong)}${base && a.lat != null ? ' · ' + C.distanceLabel(C.distanceM(base, locOf(a))) : ''}`, a.category, catColor(a.category))).join('')}</ul>
        ${!list.length ? `<p class="small muted">검색 결과가 없어요.</p>` : ''}
        <div class="custom-box"><p class="bold">목록에 없나요?</p><p class="small muted">공공데이터에 없는 곳(할머니 댁, 지역아동센터, 학교 방과후 등)도 넣을 수 있어요.</p>
          <form id="custom-form" class="row" style="margin-top:8px" novalidate><label class="sr-only" for="cp-name">장소 이름</label><input id="cp-name" class="input grow" maxlength="30" placeholder="예: 할머니 댁"><button class="btn btn-secondary btn-sm" type="submit">추가</button></form></div>
      </div>`)
      if (focusSearch) { const i = $('#bs-q'); i.focus(); i.setSelectionRange(i.value.length, i.value.length) }
      return
    }
    const place = placeLookup(st.placeId)
    const a = BY_ID.get(st.placeId)
    openSheet(st.editId ? '일정 고치기' : '일정 추가', `<form id="block-form" class="stack-lg" novalidate>
      <div class="pick pick-static" style="--c:${a ? catColor(a.category) : '#57534E'}"><span class="pick-ic">${icon(a ? a.category : 'pin')}</span><span class="grow"><b>${esc(place ? place.name : '')}</b><br><span class="small muted">${a ? esc(C.CATEGORY_LABEL[a.category]) : '직접 추가한 곳'}</span></span>
        ${st.editId ? '' : `<button type="button" class="btn btn-ghost btn-sm" data-act="change-place">바꾸기</button>`}</div>
      ${S.children.length > 1 ? seg('bs-child', '누구 일정인가요?', st.childId, S.children.map((c) => [c.id, c.name])) : ''}
      ${st.editId ? '' : `<fieldset class="seg"><legend>요일 (여러 개 고를 수 있어요) <span class="req" aria-hidden="true">*</span></legend><div class="opts days">${C.DAYS.map((d) => `<label><input type="checkbox" name="bs-day" value="${d}" ${st.days.has(d) ? 'checked' : ''}>${C.DAY_LABEL[d]}</label>`).join('')}</div></fieldset>`}
      <div><p class="lbl">수업 시간 <span class="req" aria-hidden="true">*</span></p><div class="time-row">
        <label class="sr-only" for="bs-start">시작</label><input id="bs-start" type="time" class="input num" step="300" value="${st.start}" required>
        <span aria-hidden="true" class="tr-sep"></span>
        <label class="sr-only" for="bs-end">끝</label><input id="bs-end" type="time" class="input num" step="300" value="${st.end}" required></div>
        <p class="tr-dur small muted num" id="bs-dur" aria-live="polite"></p>
        <p class="err" id="bs-time-err"></p></div>
      ${seg('bs-arrival', '여기까지 어떻게 가나요?', st.arrival, [['walk', '걸어서'], ['shuttle', '학원 셔틀'], ['guardian', '보호자 동행']])}
      <div class="field"><label class="lbl" for="bs-fee">월 수강료 (선택)</label><input id="bs-fee" class="input num" inputmode="numeric" value="${st.fee ?? ''}" placeholder="예: 150000" aria-describedby="bs-fee-hint">
        <p class="hint" id="bs-fee-hint">${a && a.fees.length ? '교육청 신고 금액 중 가장 낮은 금액을 미리 넣었어요.' : '모르면 비워 두세요.'}</p></div>
      ${st.editId ? `<a class="btn btn-secondary btn-block" href="#/enroll/${encodeURIComponent(C.enrollKey(S.blocks.find((x) => x.id === st.editId)))}">${icon('edit')}다니는 곳 관리 · 학원 바꾸기 · 그만두기</a>` : ''}
    </form>`, `<div class="btn-row">${st.editId ? `<button class="btn btn-danger" data-act="del-block" data-id="${st.editId}" style="flex:0 0 auto" aria-label="이 요일 일정만 삭제">${icon('trash')}이 요일 빼기</button>` : ''}<button class="btn btn-primary" type="submit" form="block-form">${st.editId ? '저장' : '시간표에 넣기'}</button></div>`)
    updateDur()
  }
  /** 일정 시트: 시작·끝을 고치는 즉시 수업 길이를 보여준다 */
  function updateDur() {
    const s = $('#bs-start'), e = $('#bs-end'), o = $('#bs-dur')
    if (!s || !e || !o) return
    if (!s.value || !e.value) { o.textContent = ''; return }
    const len = C.toMin(e.value) - C.toMin(s.value)
    o.textContent = len > 0 ? `수업 ${C.durationLabel(len)}` : ''
  }

  function shortcutsSheet() {
    const k = (keys, t) => `<li><span class="sc-k">${keys.map((x) => `<kbd class="kbd">${x}</kbd>`).join('')}</span><span>${t}</span></li>`
    openSheet('단축키', `<ul class="list shortcuts">
      ${k(['⌘', 'K'], '빠른 이동 열기 (Ctrl+K)')}
      ${k(['/'], '빠른 이동 · 학원 찾기에서는 검색')}
      ${k(['←', '→'], '시간표: 어제·다음 요일')}
      ${k(['1', '~', '5'], '시간표: 월~금 바로 가기')}
      ${k(['N'], '시간표: 첫째 아이 일정 추가')}
      ${k(['G', 'S'], '시간표로')}
      ${k(['G', 'E'], '학원 찾기로')}
      ${k(['G', 'F'], '우리 가족으로')}
      ${k(['Esc'], '창 닫기')}
    </ul><p class="small muted" style="margin-top:12px">휴대폰에서는 시간표를 좌우로 밀어 요일을 바꿀 수 있어요.</p>`)
  }

  // ───────────────────────── 빠른 이동 (command palette) ─────────────────────────
  const cmdk = $('#cmdk')
  let CK = { items: [], sel: 0 }
  function cmdItems(q) {
    const r = parseRoute(), t = q.trim().toLowerCase()
    const day = C.DAYS.includes(r.q.get('day')) ? r.q.get('day') : todayDay()
    const A = []
    const act = (group, label, hint, ic, run, keys = '') => A.push({ group, label, hint, ic, run, keys })
    act('이동', '시간표', '하교부터 귀가까지 하루 동선', 'calendar', () => go('#/'), 'G S')
    act('이동', '학원 찾기', `${DATA.district} ${ACADEMIES.length}곳 · 지도`, 'search', () => go('#/explore'), 'G E')
    act('이동', '우리 가족', '아이 · 귀가 시각 · 계정', 'users', () => go('#/family'), 'G F')
    if (S.children.length) {
      S.children.forEach((c, i) => act('할 일', `${c.name} 일정 추가`, `${C.DAY_LABEL[day]}요일부터`, 'plus', () => blockSheet({ child: c.id, day }), i === 0 ? 'N' : ''))
      S.children.forEach((c) => { const { biggest } = weekGaps(c); if (biggest) act('할 일', `${c.name}의 가장 긴 빈 시간 채우기`, `${C.DAY_LABEL[biggest.day]}요일 ${biggest.from}~${biggest.to}`, 'clock', () => go(fillHref(c, biggest))) })
      C.DAYS.forEach((d, i) => act('요일', `${C.DAY_LABEL[d]}요일 시간표`, '', 'calendar', () => go('#/' + qs({ day: d })), String(i + 1)))
    }
    act('할 일', '아이 추가', '이름 · 학년 · 하교 시각', 'plus', () => childSheet())
    act('할 일', '예시 가족 불러오기', '금양초 1학년 + 유치원 6세', 'sparkle', () => { loadDemo(); go('#/' + qs({ day: 'mon' })) })
    C.KID_CATEGORIES.forEach((c) => act('분야', `${C.CATEGORY_LABEL[c]} 학원 찾기`, '', c, () => go('#/explore' + qs({ cat: c }))))
    act('도움말', '단축키 보기', '', 'keyboard', () => shortcutsSheet(), '?')
    let list = t ? A.filter((x) => (x.label + ' ' + x.hint).toLowerCase().includes(t)) : A.filter((x) => x.group !== '분야' && x.group !== '요일')
    if (t) {
      const base = S.children[0] && S.children[0].schoolLoc
      const hits = ACADEMIES.filter((a) => C.KID_CATEGORIES.includes(a.category) && (a.name.toLowerCase().includes(t) || a.dong.includes(t) || a.course.includes(t) || a.courseList.toLowerCase().includes(t)))
        .map((a) => ({ a, d: base && a.lat != null ? C.distanceM(base, locOf(a)) : 1e9 })).sort((x, y) => x.d - y.d).slice(0, 8)
      list = list.concat(hits.map(({ a, d }) => ({ group: '학원', label: a.name, hint: `${C.CATEGORY_LABEL[a.category]} · ${a.dong}${d < 1e9 ? ' · 걸어서 약 ' + C.walkMinutes(base, locOf(a)) + '분' : ''}`, ic: a.category, c: catColor(a.category), run: () => go('#/academy/' + encodeURIComponent(a.id)) })))
    }
    return list
  }
  const markQ = (s, q) => { const t = q.trim(); if (!t) return esc(s); const i = s.toLowerCase().indexOf(t.toLowerCase()); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + t.length)) + '</mark>' + esc(s.slice(i + t.length)) }
  function openCmdk() {
    if (sheet.open) closeSheet()
    cmdk.innerHTML = `<div class="ck-in"><div class="ck-search">${icon('search')}<label class="sr-only" for="cmdk-q">무엇을 할까요?</label><input id="cmdk-q" class="ck-input" type="text" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-autocomplete="list" placeholder="할 일, 요일, 학원 이름…"><button type="button" class="ck-esc" data-act="cmdk-close" aria-label="빠른 이동 닫기"><kbd class="kbd">esc</kbd></button></div>
      <ul id="cmdk-list" class="ck-list" role="listbox" aria-label="결과"></ul>
      <p class="ck-foot" aria-hidden="true"><span><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> 고르기</span><span><kbd class="kbd">↵</kbd> 실행</span><span><kbd class="kbd">?</kbd> 단축키</span></p></div>`
    cmdk.showModal()
    renderCmdk('')
    $('#cmdk-q').focus()
  }
  function renderCmdk(q) {
    CK.items = cmdItems(q); CK.sel = 0; CK.q = q
    paintCmdk()
  }
  function paintCmdk() {
    const ul = $('#cmdk-list'); if (!ul) return
    let g = '', html = ''
    CK.items.forEach((it, i) => {
      if (it.group !== g) { g = it.group; html += `<li role="presentation" class="ck-g">${esc(g)}</li>` }
      html += `<li role="option" id="ck-${i}" data-i="${i}" aria-selected="${i === CK.sel}" class="ck-o"${it.c ? ` style="--c:${it.c}"` : ''}><span class="ck-ic">${icon(it.ic)}</span><span class="grow"><span class="ck-l">${markQ(it.label, CK.q)}</span>${it.hint ? `<span class="ck-h">${esc(it.hint)}</span>` : ''}</span>${it.keys ? `<span class="ck-keys" aria-hidden="true">${it.keys.split(' ').map((k) => `<kbd class="kbd">${k}</kbd>`).join('')}</span>` : ''}</li>`
    })
    ul.innerHTML = html || `<li class="ck-none" role="presentation">‘${esc(CK.q)}’에 맞는 게 없어요</li>`
    const inp = $('#cmdk-q'); if (inp) inp.setAttribute('aria-activedescendant', CK.items.length ? 'ck-' + CK.sel : '')
    const on = $('#ck-' + CK.sel); if (on) on.scrollIntoView({ block: 'nearest' })
  }
  function runCmdk(i) {
    const it = CK.items[i]; if (!it) return
    cmdk.close()
    setTimeout(() => it.run(), 0)
  }
  cmdk.addEventListener('input', (e) => { if (e.target.id === 'cmdk-q') renderCmdk(e.target.value) })
  cmdk.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!CK.items.length) return
      CK.sel = (CK.sel + (e.key === 'ArrowDown' ? 1 : -1) + CK.items.length) % CK.items.length
      paintCmdk()
    } else if (e.key === 'Enter') { e.preventDefault(); runCmdk(CK.sel) }
  })
  cmdk.addEventListener('click', (e) => {
    if (e.target === cmdk) { cmdk.close(); return }
    const o = e.target.closest('.ck-o'); if (o) runCmdk(Number(o.dataset.i))
  })
  cmdk.addEventListener('pointermove', (e) => {
    const o = e.target.closest('.ck-o'); if (!o) return
    const i = Number(o.dataset.i); if (i === CK.sel) return
    CK.sel = i
    cmdk.querySelectorAll('.ck-o').forEach((x) => x.setAttribute('aria-selected', String(Number(x.dataset.i) === i)))
    $('#cmdk-q').setAttribute('aria-activedescendant', 'ck-' + i)
  })

  // ───────────────────────── toast ─────────────────────────
  let toastTimer
  function toast(text, action) {
    const w = $('#toast')
    w.innerHTML = `<div class="toast${action ? ' has-action' : ''}">${icon('check')}<span class="grow">${esc(text)}</span>${action ? `<button data-act="toast-action">${esc(action.label)}</button><span class="toast-clock" aria-hidden="true"></span>` : ''}</div>`
    w._action = action
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (w.innerHTML = ''), action ? 6000 : 4000)
  }

  // ───────────────────────── 시작 화면 테이프 (canvas) ─────────────────────────
  function runTape() {
    const cv = $('#tape'); if (!cv) return
    const ctx = cv.getContext('2d'); if (!ctx) return
    const css = getComputedStyle(document.body)
    const col = (n, d) => (css.getPropertyValue(n).trim() || d)
    const INKc = col('--ink', '#16150F'), MUTED = col('--ink-3', '#8A857A'), SIG = col('--signal', '#E4572E'), LINE = col('--hair', '#D9D3C4'), PAPERc = col('--surface', '#FBFAF6')
    const T0 = 13 * 60, T1 = 19 * 60
    const BL = [
      { a: 13 * 60 + 10, b: 14 * 60 + 20, t: '태권도', c: PIN.sports, at: 0.9 },
      { a: 15 * 60, b: 16 * 60 + 30, t: '영어', c: PIN.english, at: 1.9 },
      { a: 16 * 60 + 40, b: 17 * 60 + 40, t: '피아노', c: PIN.music, at: 2.9 },
      { a: 17 * 60 + 40, b: 19 * 60, t: '할머니 댁', c: '#57534E', at: 3.9 },
    ]
    const LOOP = 8.5
    const t0 = performance.now()
    const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)
    function frame(now) {
      if (!cv.isConnected) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const W = cv.clientWidth, H = cv.clientHeight
      if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr) }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const t = reduced() ? 5 : ((now - t0) / 1000) % LOOP
      const fadeOut = t > LOOP - 0.8 ? 1 - (t - (LOOP - 0.8)) / 0.8 : 1
      const x = (m) => 8 + ((m - T0) / (T1 - T0)) * (W - 16)
      const ty = 44, th = 40
      // 축
      ctx.font = '500 11px "JetBrains Mono", ui-monospace, monospace'
      ctx.textBaseline = 'alphabetic'
      for (let m = T0; m <= T1; m += 60) {
        ctx.fillStyle = MUTED; ctx.textAlign = m === T0 ? 'left' : m === T1 ? 'right' : 'center'
        ctx.fillText(m === T0 || m === T1 ? String(m / 60) + ':00' : String(m / 60), x(m), ty - 10)
        ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(Math.round(x(m)) + 0.5, ty - 4); ctx.lineTo(Math.round(x(m)) + 0.5, ty + th + 4); ctx.stroke()
      }
      // 빈 시간(빗금) — 블록이 덮지 않은 곳
      ctx.save()
      ctx.beginPath(); ctx.rect(x(T0), ty, x(T1) - x(T0), th); ctx.clip()
      ctx.fillStyle = SIG; ctx.globalAlpha = 0.1; ctx.fillRect(x(T0), ty, x(T1) - x(T0), th); ctx.globalAlpha = 0.85
      ctx.strokeStyle = SIG; ctx.lineWidth = 1.5
      const off = reduced() ? 0 : (now / 60) % 10
      for (let s = -th; s < W + th; s += 10) { ctx.beginPath(); ctx.moveTo(s + off, ty + th); ctx.lineTo(s + off + th, ty); ctx.stroke() }
      ctx.restore()
      // 블록
      let covered = 0
      for (const b of BL) {
        const p = ease((t - b.at) / 0.7) * fadeOut
        if (p <= 0) continue
        const bx = x(b.a), bw = (x(b.b) - x(b.a)) * p
        ctx.fillStyle = PAPERc; ctx.fillRect(bx, ty, bw, th)
        ctx.fillStyle = INKc; ctx.globalAlpha = 0.92; ctx.fillRect(bx, ty, bw, th); ctx.globalAlpha = 1
        ctx.fillStyle = b.c; ctx.fillRect(bx, ty, Math.min(bw, 4), th)
        if (p > 0.6 && bw > 34) { ctx.fillStyle = PAPERc; ctx.globalAlpha = (p - 0.6) / 0.4; ctx.font = '600 12px "Pretendard Variable", Pretendard, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(b.t, bx + 10, ty + th / 2 + 4, bw - 14); ctx.globalAlpha = 1 }
        covered += (b.b - b.a) * Math.min(1, p)
      }
      // 이동 점선 (블록 사이)
      // 남은 빈 시간 카운터
      const left = Math.max(0, Math.round((T1 - T0) - covered - 30 * ease((t - 3.9) / 0.7) * fadeOut))
      ctx.textAlign = 'left'; ctx.fillStyle = left > 0 ? SIG : INKc
      ctx.font = '700 13px "JetBrains Mono", ui-monospace, monospace'
      const lbl = left > 0 ? `혼자 있는 시간 ${Math.floor(left / 60)}:${pad2(left % 60)}` : '빈 시간 0:00 · 연결됐어요'
      ctx.fillText(lbl, x(T0), ty + th + 26)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  /** 큰 숫자: 0에서 목표까지 굴러 올라가는 효과 */
  function countUp(root) {
    if (reduced()) return
    root.querySelectorAll('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count); if (!to) return
      const t0 = performance.now(), dur = 700
      const step = (now) => {
        if (!el.isConnected) return
        const p = Math.min(1, (now - t0) / dur), v = Math.round(to * (1 - Math.pow(1 - p, 3)))
        el.innerHTML = bigDurInner(v)
        if (p < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    })
  }

  // ───────────────────────── render ─────────────────────────
  let lastKey = '', prevRoute = '', prevDay = ''
  const FLOW_ROUTES = ['start', 'login', 'terms', 'ob']
  function firstRunTarget(r) {
    if (S.onboarded || S.children.length || r.name !== 'schedule') return null
    if (!S.terms) return '#/start'
    return '#/ob/' + (S.ob.step || 'area')
  }
  function render() {
    const fr = firstRunTarget(parseRoute())
    if (fr) { history.replaceState(null, '', fr) }
    const r = parseRoute()
    const inFlow = FLOW_ROUTES.includes(r.name) && !(r.name === 'ob' && r.id === 'done')
    $('.tabbar').hidden = inFlow
    document.body.classList.toggle('in-flow', inFlow)
    document.body.dataset.route = r.name
    const tab = ['academy', 'review', 'verify', 'explore'].includes(r.name) ? 'explore' : r.name === 'family' ? 'family' : 'schedule'
    document.querySelectorAll('[data-tab]').forEach((a) => (a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')))
    const main = $('#main')
    const html = r.name === 'start' ? viewStart()
      : r.name === 'login' ? viewLogin(r.q)
      : r.name === 'terms' ? viewTerms()
      : r.name === 'ob' ? viewOb(r.id || S.ob.step)
      : r.name === 'explore' ? viewExplore(r.q)
      : r.name === 'academy' ? viewAcademy(r.id, r.q)
      : r.name === 'review' ? viewReview(r.id)
      : r.name === 'verify' ? viewVerify(r.q)
      : r.name === 'enroll' ? viewEnroll(r.id)
      : r.name === 'family' ? viewFamily()
      : viewSchedule(r.q)
    const key = r.name + (r.id || '') + (r.name === 'login' ? r.q.get('phone') || '' : '')
    const y = window.scrollY
    main.innerHTML = html
    const fromDetail = prevRoute === 'academy'
    const day = r.name === 'schedule' ? (C.DAYS.includes(r.q.get('day')) ? r.q.get('day') : todayDay()) : ''
    if (key !== lastKey) {
      window.scrollTo(0, 0); main.focus({ preventScroll: true }); lastKey = key; exploreLimit = 40
      main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter')
      countUp(main)
    } else {
      window.scrollTo(0, y)
      main.classList.remove('enter')
      // 같은 화면에서 요일만 바뀌면: 바뀐 방향으로 미끄러져 들어온다
      if (day && prevDay && day !== prevDay) {
        const lanes = $('#lanes')
        if (lanes) lanes.classList.add(C.DAYS.indexOf(day) > C.DAYS.indexOf(prevDay) ? 'slide-l' : 'slide-r')
        countUp(main)
      }
    }
    prevDay = day
    if (r.name === 'explore') { if (!fromDetail) selId = null; mountExploreMap(fromDetail); if (selId && BY_ID.get(selId)) selectPin(selId) }
    else if (MAP) { MAP.remove(); MAP = null }
    if (r.name === 'start') runTape()
    updateObPreview()
    prevRoute = r.name
    document.title = (main.querySelector('h1') || {}).textContent + ' · 하원길'
    if (r.name === 'family' && r.q.get('add') === '1' && !sheet.open) { history.replaceState(null, '', '#/family'); childSheet() }
  }
  document.querySelectorAll('[data-icon]').forEach((s) => (s.outerHTML = icon(s.dataset.icon)))

  function obGo(step) {
    S.ob.step = step
    persist()
    go('#/ob/' + step)
  }
  function finishOnboarding() {
    S.onboarded = true; S.ob = { step: 'done', draft: null }
    persist()
    go('#/ob/done')
  }

  // ───────────────────────── events ─────────────────────────
  function setQuery(patch) {
    const r = parseRoute()
    const p = new URLSearchParams(r.q)
    for (const [k, v] of Object.entries(patch)) (v == null || v === '' ? p.delete(k) : p.set(k, v))
    const s = p.toString()
    history.replaceState(null, '', `#/${r.name}${r.id ? '/' + encodeURIComponent(r.id) : ''}${s ? '?' + s : ''}`)
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]')
    if (!el) return
    const act = el.dataset.act, d = el.dataset
    switch (act) {
      case 'back': history.length > 1 ? history.back() : go('#/'); break
      case 'cmdk': openCmdk(); break
      case 'cmdk-close': cmdk.close(); break
      case 'demo': loadDemo(); go('#/' + qs({ day: 'mon' })); break
      case 'login': {
        S.account = { provider: d.provider, name: d.provider === 'kakao' ? '카카오 사용자' : '네이버 사용자' }
        persist()
        toast(`${S.account.name}로 로그인했어요.`)
        go(S.terms ? (S.onboarded ? '#/' : '#/ob/' + S.ob.step) : '#/terms')
        break
      }
      case 'signout': S.account = null; save(); toast('로그아웃했어요. 이 휴대폰의 정보는 그대로예요.'); break
      case 'ob-back': {
        const i = OB_STEPS.indexOf(d.step)
        if (i <= 0) go('#/terms')
        else obGo(OB_STEPS[i - 1] === 'dismissal' && d.step === 'care' ? 'dismissal' : OB_STEPS[i - 1])
        break
      }
      case 'ob-later': S.onboarded = true; S.ob.draft = null; save(); go('#/'); toast('시간표에서 언제든 아이를 등록할 수 있어요.'); break
      case 'ob-skip-school': if (!S.ob.draft) { obGo('child'); break }
        S.ob.draft = { ...S.ob.draft, schoolName: S.ob.draft.schoolName && !SCHOOLS.some((x) => x.name === S.ob.draft.schoolName) ? S.ob.draft.schoolName : '', schoolLoc: null }; obGo('dismissal'); break
      case 'ob-finish': finishOnboarding(); break
      case 'copy-mon': {
        const f = el.closest('form')
        const pfx = d.prefix
        const mon = f.querySelector(`[name="${pfx}-mon"]:checked`)
        const monT = f.querySelector(`#${pfx}-mon-t`).value
        for (const day of C.DAYS.slice(1)) {
          const r = f.querySelector(`[name="${pfx}-${day}"][value="${mon.value}"]`)
          r.checked = true
          f.querySelector(`#${pfx}-${day}-t`).value = monT
          r.dispatchEvent(new Event('change', { bubbles: true }))
        }
        updateObPreview()
        toast('화~금을 월요일과 같게 맞췄어요.')
        break
      }
      case 'reset':
        if (confirm('아이 정보, 시간표, 내가 쓴 후기가 모두 지워져요. 되돌릴 수 없어요.')) { S = fresh(); save(); go('#/start'); toast('모든 정보를 지웠어요. 처음부터 시작해요.') }
        break
      case 'logout': S.session = null; save(); toast('인증을 해제했어요.'); break
      case 'child': childSheet(d.id); break
      case 'del-child':
        if (confirm(`${childName(d.id)}의 정보와 시간표를 지울까요?`)) { S.children = S.children.filter((c) => c.id !== d.id); S.blocks = S.blocks.filter((b) => b.childId !== d.id); closeSheet(); save() }
        break
      case 'close-sheet': closeSheet(); break
      case 'toggle-perday': {
        const fs = el.closest('[data-daytimes]')
        const same = fs.querySelector('[data-mode="same"]'), per = fs.querySelector('[data-mode="per"]')
        const toPer = !same.hidden
        if (toPer) per.querySelectorAll('input').forEach((i) => (i.value = same.querySelector('input').value))
        else same.querySelector('input').value = per.querySelector('input').value
        same.hidden = toPer; per.hidden = !toPer
        el.textContent = toPer ? '매일 같은 시각으로' : '요일마다 달라요'
        break
      }
      case 'add-block': blockSheet({ child: d.child, day: d.day, place: d.place, from: d.from, to: d.to }); break
      case 'edit-block': blockSheet({ editId: d.id }); break
      case 'enroll-edit': enrollEditSheet(d.key); break
      case 'quit': quitSheet(d.key); break
      case 'switch': switchSheet(d.key, d.place); break
      case 'dismiss-ask': S.askReview = null; save(); break
      case 'unquit': {
        const e = findEnroll(d.key)
        const end = e.endsOn
        e.blocks.forEach((b) => delete b.endsOn)
        S.history = S.history.filter((h) => !(h.childId === e.childId && h.placeId === e.placeId && h.endsOn === end))
        if (S.askReview && S.askReview.placeId === e.placeId) S.askReview = null
        save(); go('#/enroll/' + encodeURIComponent(C.enrollKey(e.blocks[0]))); toast('계속 다니는 걸로 되돌렸어요.')
        break
      }
      case 'pick-place': {
        BS.placeId = d.id
        const a = BY_ID.get(d.id)
        BS.fee = a && a.fees.length ? Math.min(...a.fees.map((f) => f.amount)) : null
        if (a && a.category === 'sports') BS.arrival = 'shuttle'
        BS.step = 'detail'; renderBlockSheet(); break
      }
      case 'change-place': BS.step = 'place'; renderBlockSheet(); break
      case 'del-block': {
        const b = S.blocks.find((x) => x.id === d.id)
        S.blocks = S.blocks.filter((x) => x.id !== d.id); closeSheet(); save()
        toast('일정을 지웠어요.', { label: '되돌리기', run: () => { S.blocks.push(b); save() } })
        break
      }
      case 'toast-action': { const w = $('#toast'); w._action && w._action.run(); w.innerHTML = ''; break }
      case 'cat': setQuery({ cat: d.cat }); render(); break
      case 'more': exploreLimit += 40; refreshExplore(); break
      case 'map-size': {
        mapBig = !mapBig
        $('#mapwrap').classList.toggle('small', !mapBig)
        el.textContent = mapBig ? '목록 크게' : '지도 크게'
        if (MAP) setTimeout(() => { MAP.invalidateSize(); refreshExplore() }, 300)
        break
      }
      case 'fav': {
        S.favorites = S.favorites.includes(d.id) ? S.favorites.filter((x) => x !== d.id) : [...S.favorites, d.id]
        save(); toast(S.favorites.includes(d.id) ? '찜했어요. 일정 추가할 때 맨 위에 보여요.' : '찜을 해제했어요.')
        break
      }
      case 'report': {
        const reason = prompt('신고 사유를 적어 주세요 (예: 허위 사실, 광고, 비방)')
        if (reason && reason.trim()) { S.reported.push(d.id); save(); toast('신고했어요. 운영자 확인 전까지 가려져요. (프로토타입: 이 기기에서만 가려져요)') }
        break
      }
    }
  })

  document.addEventListener('input', (e) => {
    if (e.target.id === 'q') {
      setQuery({ q: e.target.value })
      refreshExplore()
    }
    if (e.target.id === 'bs-q') { BS.query = e.target.value; renderBlockSheet(true) }
    if (e.target.id === 'bs-start' || e.target.id === 'bs-end') updateDur()
    if (e.target.id === 'ob-sq') {
      const q = e.target.value.trim()
      document.querySelectorAll('#ob-schools li').forEach((li) => (li.hidden = q && !li.dataset.name.includes(q)))
    }
    if (e.target.closest && e.target.closest('.preset-row')) updateObPreview()
  })

  document.addEventListener('change', (e) => {
    const t = e.target
    if (t.id === 'fit') { setQuery({ fit: t.checked ? '' : '0' }); render() }
    if (t.id === 'inview') { inView = t.checked; refreshExplore() }
    if (t.id === 'c-school') $('#c-other-wrap').hidden = t.value !== '__other'
    if (t.name === 'q-when') $('#q-date-wrap').hidden = t.value !== 'date'
    if (t.name === 'sw-when') $('#sw-date-wrap').hidden = t.value !== 'date'
    if (t.type === 'radio' && t.closest('.preset-row')) {
      const box = t.closest('.preset-row').querySelector('.custom-time')
      box.hidden = t.value !== 'custom'
      if (t.value !== 'custom') box.querySelector('input').value = t.value
      updateObPreview()
    }
    if (t.id === 'terms-all') t.form.querySelectorAll('[name]').forEach((c) => (c.checked = t.checked))
    if (t.form && t.form.id === 'terms-form' && t.name) $('#terms-all').checked = [...t.form.querySelectorAll('[name]')].every((c) => c.checked)
    if (t.name === 'grade') {
      const g = t.value, all = $('#c-dis-all')
      if (all && !$('#child-form').dataset.id) all.value = isKinder(g) ? '15:00' : g === 'e1' || g === 'e2' ? '13:00' : '14:00'
    }
  })

  document.addEventListener('submit', (e) => {
    const f = e.target
    e.preventDefault()
    if (f.id === 'enroll-form') {
      const e = findEnroll(f.dataset.key), b0 = e.blocks[0]
      const days = [...f.querySelectorAll('[name=ee-day]:checked')].map((i) => i.value)
      const start = $('#ee-start').value, end = $('#ee-end').value, err = $('#ee-err')
      if (!days.length) { err.textContent = '요일을 하나 이상 골라 주세요. 아예 그만두려면 \'그만두기\'를 눌러 주세요.'; return }
      if (!start || !end || C.toMin(end) <= C.toMin(start)) { err.textContent = '끝나는 시각이 시작 시각보다 늦어야 해요.'; $('#ee-end').focus(); return }
      const arrival = f.querySelector('[name=ee-arrival]:checked').value
      const ids = new Set(e.blocks.map((b) => b.id))
      S.blocks = S.blocks.filter((b) => !ids.has(b.id))
      for (const day of days) S.blocks.push({ id: uid('B'), childId: e.childId, placeId: e.placeId, day, start, end, arrival, monthlyFee: b0.monthlyFee, ...(e.startsOn ? { startsOn: e.startsOn } : {}), ...(e.endsOn ? { endsOn: e.endsOn } : {}) })
      closeSheet()
      const nb = S.blocks[S.blocks.length - 1]
      save(); go('#/enroll/' + encodeURIComponent(C.enrollKey(nb))); toast(`${days.map((x) => C.DAY_LABEL[x]).join('·')} ${start}~${end}로 바꿨어요.`)
    }
    if (f.id === 'quit-form') {
      const e = findEnroll(f.dataset.key)
      const when = f.querySelector('[name=q-when]:checked').value
      const last = when === 'today' ? C.addDays(today(), -1) : when === 'month' ? C.endOfMonth(today()) : $('#q-date').value
      if (!last) { $('#q-date').focus(); return }
      e.blocks.forEach((b) => (b.endsOn = b.endsOn && b.endsOn < last ? b.endsOn : last))
      const reasons = [...f.querySelectorAll('[name=q-reason]:checked')].map((i) => i.value)
      S.history.push({ id: uid('H'), childId: e.childId, placeId: e.placeId, name: (placeLookup(e.placeId) || {}).name, slots: slotText(e), startsOn: e.startsOn, endsOn: last, reasons, note: $('#q-note').value.trim(), at: new Date().toISOString() })
      if (BY_ID.get(e.placeId)) S.askReview = { placeId: e.placeId, childId: e.childId }
      closeSheet()
      const future = last >= today()
      save(); go('#/' + qs({ day: e.blocks[0].day, view: future ? 'next' : '' }))
      toast(future ? `${C.dateLabel(last)}까지 다니고 그만둬요. 그 뒤 비는 시간을 보여드려요.` : '시간표에서 뺐어요. 비는 시간을 확인해 보세요.')
    }
    if (f.id === 'switch-form') {
      const e = findEnroll(f.dataset.key), a = BY_ID.get(f.dataset.place)
      const when = f.querySelector('[name=sw-when]:checked').value
      const startOn = when === 'week' ? C.nextMonday(today()) : when === 'month' ? C.firstOfNextMonth(today()) : $('#sw-date').value
      if (!startOn) { $('#sw-date').focus(); return }
      const feeRaw = $('#sw-fee').value.replace(/[^\d]/g, '')
      const oldName = (placeLookup(e.placeId) || {}).name
      const lastOld = C.addDays(startOn, -1)
      for (const b of e.blocks) {
        S.blocks.push({ ...b, id: uid('B'), placeId: a.id, startsOn: startOn, monthlyFee: feeRaw ? Number(feeRaw) : b.monthlyFee, ...(b.endsOn ? { endsOn: b.endsOn } : {}) })
        b.endsOn = b.endsOn && b.endsOn < lastOld ? b.endsOn : lastOld
      }
      S.history.push({ id: uid('H'), childId: e.childId, placeId: e.placeId, name: oldName, slots: slotText(e), startsOn: e.startsOn, endsOn: lastOld, reasons: ['다른 곳으로 옮겨요'], switchedTo: a.name, note: '', at: new Date().toISOString() })
      if (BY_ID.get(e.placeId)) S.askReview = { placeId: e.placeId, childId: e.childId }
      closeSheet()
      save(); go('#/' + qs({ day: e.blocks[0].day, view: 'next' }))
      toast(`${C.dateLabel(startOn)}부터 ${a.name}(으)로 바꿔요.`)
    }
    if (f.id === 'phone-form') {
      const err = $('#ph-err'), num = $('#ph-num').value.replace(/\D/g, '')
      if (!/^01\d{8,9}$/.test(num)) { err.textContent = '휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)'; $('#ph-num').setAttribute('aria-invalid', 'true'); $('#ph-num').focus(); return }
      const code = $('#ph-code')
      if (!code) { go('#/login' + qs({ phone: 'code', num: $('#ph-num').value })); toast('인증번호를 보냈어요. (프로토타입: 000000)'); return }
      if (code.value.trim() !== '000000') { err.textContent = '인증번호가 맞지 않아요. 다시 확인해 주세요.'; code.setAttribute('aria-invalid', 'true'); code.focus(); return }
      S.account = { provider: 'phone', name: num.replace(/^(\d{3})\d+(\d{4})$/, '$1-****-$2') }
      persist()
      toast('로그인했어요.')
      go(S.terms ? (S.onboarded ? '#/' : '#/ob/' + S.ob.step) : '#/terms')
    }
    if (f.id === 'terms-form') {
      const v = (n) => f.querySelector(`[name="${n}"]`).checked
      if (!v('service') || !v('privacy')) { $('#terms-err').textContent = '필수 항목에 동의해야 시작할 수 있어요.'; f.querySelector(`[name="${!v('service') ? 'service' : 'privacy'}"]`).focus(); return }
      S.terms = { service: true, privacy: true, notice: v('notice'), at: new Date().toISOString() }
      obGo(S.ob.step && S.ob.step !== 'done' ? S.ob.step : 'area')
    }
    if (f.id === 'ob-form') {
      const step = f.dataset.step, err = $('#ob-err')
      if (step === 'area') {
        const v = (f.querySelector('[name=district]:checked') || {}).value
        if (v !== '용산구') { err.textContent = `${v || '이 동네'}는 아직 준비 중이에요. 지금은 용산구만 쓸 수 있어요.`; return }
        S.district = v; obGo('child')
      }
      if (step === 'child') {
        const name = $('#ob-name').value.trim()
        if (!name) { err.textContent = '아이를 부를 이름이나 별명을 써 주세요.'; $('#ob-name').setAttribute('aria-invalid', 'true'); $('#ob-name').focus(); return }
        const grade = f.querySelector('[name=grade]:checked').value
        const prev = S.ob.draft || {}
        const gradeChanged = prev.grade && isKinder(prev.grade) !== isKinder(grade)
        S.ob.draft = { ...prev, id: prev.id || uid('C'), name, grade, ...(gradeChanged ? { schoolName: '', schoolLoc: null, dismissal: null } : {}) }
        obGo('school')
      }
      if (step === 'school') {
        const dr = S.ob.draft
        if (isKinder(dr.grade)) {
          const near = SCHOOLS.find((x) => x.name === $('#ob-knear').value)
          dr.schoolName = $('#ob-kname').value.trim() || '유치원'
          dr.nearSchool = near ? near.name : ''
          dr.schoolLoc = near ? { lat: near.lat, lng: near.lng } : null
        } else {
          const r = f.querySelector('[name=school]:checked')
          if (!r) { err.textContent = '학교를 골라 주세요. 목록에 없으면 아래 \'목록에 없어요\'를 눌러 주세요.'; return }
          const sc = SCHOOLS.find((x) => x.name === r.value)
          dr.schoolName = sc.name; dr.schoolLoc = { lat: sc.lat, lng: sc.lng }
        }
        obGo('dismissal')
      }
      if (step === 'dismissal') {
        const dis = readPresetRows(f, 'dis')
        if (C.DAYS.some((x) => !dis[x])) { err.textContent = '모든 요일의 시각을 골라 주세요.'; return }
        const dr = S.ob.draft
        const child = { id: dr.id, name: dr.name, grade: dr.grade, schoolName: dr.schoolName || '', schoolLoc: dr.schoolLoc || null, dismissal: dis }
        const i = S.children.findIndex((c) => c.id === child.id)
        if (i >= 0) S.children[i] = child; else S.children.push(child)
        const more = e.submitter && e.submitter.value === 'more'
        S.ob.draft = more ? null : { ...dr, dismissal: dis }
        toast(more ? `${child.name}을(를) 등록했어요. 다음 아이를 알려주세요.` : `${child.name}을(를) 등록했어요.`)
        obGo(more ? 'child' : 'care')
      }
      if (step === 'care') {
        const rt = readPresetRows(f, 'care')
        if (C.DAYS.some((x) => !rt[x])) { err.textContent = '모든 요일의 시각을 골라 주세요.'; return }
        S.returnTime = rt; S.caregiverNote = $('#ob-note').value.trim(); S.ob.draft = null
        obGo('places')
      }
    }
    if (f.id === 'child-form') {
      const name = $('#c-name').value.trim()
      if (!name) { $('#c-name').setAttribute('aria-invalid', 'true'); $('#c-name-err').textContent = '아이 이름이나 별명을 입력해 주세요.'; $('#c-name').focus(); return }
      const sel = $('#c-school').value
      let schoolName = '', schoolLoc = null
      if (sel === '__other') {
        schoolName = $('#c-other').value.trim()
        if ($('#c-other-loc').checked) { const s = SCHOOLS.find((x) => x.name === $('#c-other-near').value); schoolLoc = s ? { lat: s.lat, lng: s.lng } : null }
      } else if (sel) { const s = SCHOOLS.find((x) => x.name === sel); schoolName = s.name; schoolLoc = { lat: s.lat, lng: s.lng } }
      const child = { id: f.dataset.id || uid('C'), name, grade: f.querySelector('[name=grade]:checked').value, schoolName, schoolLoc, dismissal: readDayTimes(f, 'c-dis') }
      const i = S.children.findIndex((c) => c.id === child.id)
      if (i >= 0) S.children[i] = child; else S.children.push(child)
      closeSheet(); save(); toast(i >= 0 ? '저장했어요.' : `${name}을(를) 추가했어요. 시간표에서 일정을 넣어 보세요.`)
    }
    if (f.id === 'return-form') {
      const rt = readDayTimes(f, 'rt'), missing = C.DAYS.filter((d) => !rt[d])
      const inputs = f.querySelectorAll('[data-daytimes="rt"] input[type=time]')
      inputs.forEach((i) => i.removeAttribute('aria-invalid'))
      if (missing.length) {
        $('#rt-err').textContent = `${missing.map((d) => C.DAY_LABEL[d]).join('·')}요일 귀가 시각을 넣어 주세요.`
        const bad = [...inputs].find((i) => !i.value && !i.closest('[hidden]')); if (bad) { bad.setAttribute('aria-invalid', 'true'); bad.focus() }
        return
      }
      $('#rt-err').textContent = ''
      S.returnTime = rt; S.caregiverNote = $('#rt-note').value.trim(); save(); toast('저장했어요. 빈 시간을 다시 계산했어요.')
    }
    if (f.id === 'custom-form') {
      const name = $('#cp-name').value.trim()
      if (!name) { $('#cp-name').focus(); return }
      const child = S.children.find((c) => c.id === BS.childId)
      const p = { id: uid('P'), name, note: '', loc: null }
      S.customPlaces.push(p)
      persist()
      BS.placeId = p.id; BS.fee = null; BS.step = 'detail'; renderBlockSheet()
      toast(child && child.schoolLoc ? '위치가 없는 곳이라 걸어가는 시간은 계산하지 않아요.' : '추가했어요.')
    }
    if (f.id === 'block-form') {
      const start = $('#bs-start').value, end = $('#bs-end').value
      const days = BS.editId ? [S.blocks.find((b) => b.id === BS.editId).day] : [...f.querySelectorAll('[name=bs-day]:checked')].map((i) => i.value)
      const err = $('#bs-time-err')
      if (!start || !end) { err.textContent = '시작과 끝 시각을 넣어 주세요.'; $(start ? '#bs-end' : '#bs-start').focus(); return }
      if (C.toMin(end) <= C.toMin(start)) { err.textContent = '끝나는 시각이 시작 시각보다 늦어야 해요.'; $('#bs-end').focus(); return }
      if (!days.length) { err.textContent = '요일을 하나 이상 골라 주세요.'; f.querySelector('[name=bs-day]').focus(); return }
      const childEl = f.querySelector('[name=bs-child]:checked')
      const feeRaw = $('#bs-fee').value.replace(/[^\d]/g, '')
      const base = { childId: childEl ? childEl.value : BS.childId, placeId: BS.placeId, start, end, arrival: f.querySelector('[name=bs-arrival]:checked').value, monthlyFee: feeRaw ? Number(feeRaw) : null }
      if (BS.editId) { const i = S.blocks.findIndex((b) => b.id === BS.editId); S.blocks[i] = { ...S.blocks[i], ...base } }
      else days.forEach((day) => S.blocks.push({ ...base, id: uid('B'), day }))
      closeSheet()
      const r = parseRoute()
      if (r.name === 'academy') go('#/' + qs({ day: days[0] }))
      save(); toast(BS.editId ? '일정을 고쳤어요.' : `${days.map((x) => C.DAY_LABEL[x]).join('·')}요일에 넣었어요.`)
    }
    if (f.id === 'verify-form') {
      const school = $('#v-school').value, code = $('#v-code').value.trim(), errEl = $('#v-err')
      if (!school) { errEl.textContent = '아이 학교를 골라 주세요.'; $('#v-school').focus(); return }
      if (code !== MOCK_CODE) { errEl.textContent = '인증 코드가 맞지 않아요. (프로토타입 코드: 1234)'; $('#v-code').setAttribute('aria-invalid', 'true'); $('#v-code').focus(); return }
      const n = 1 + [...SEED, ...S.reviews].filter((r) => r.schoolName === school).length
      S.session = { nickname: `${school.replace(/^서울|초등학교$/g, '')} 학부모 ${n}`, schoolName: school }
      save(); toast('인증했어요. 이제 후기를 쓸 수 있어요.'); go('#' + $('#v-next').value)
    }
    if (f.id === 'review-form') {
      const need = ['childGrade', 'period', 'acceptsFirstGrader', 'shuttle', 'waitingSpace', 'makeupClass', 'teacherTurnover', 'homework', 'responsiveness']
      const val = (n) => (f.querySelector(`[name="${n}"]:checked`) || {}).value
      const missing = need.filter((n) => !val(n))
      const errs = missing.map((n) => [f.querySelector(`[name="${n}"]`), f.querySelector(`[name="${n}"]`).closest('fieldset').querySelector('legend').textContent.replace('*', '').trim()])
      const good = $('#rv-good').value.trim(), bad = $('#rv-bad').value.trim()
      if (!good && !bad) errs.push([$('#rv-good'), '좋은 점이나 아쉬운 점 중 하나'])
      if (!$('#rv-receipt').files.length) errs.push([$('#rv-receipt'), '영수증·수강증 사진'])
      const sum = $('#rv-errsum')
      if (errs.length) {
        sum.innerHTML = banner('error', `${errs.length}개 항목을 채워 주세요`, `<ul class="errlist">${errs.map(([el, l], i) => `<li><a href="#" data-errfocus="${i}">${esc(l)}</a></li>`).join('')}</ul>`)
        sum._targets = errs.map(([el]) => el)
        sum.focus()
        return
      }
      const r = Object.fromEntries(need.map((n) => [n, val(n)]))
      S.reviews.push({ ...r, id: uid('R'), academyId: f.dataset.id, shuttleStops: $('#rv-stops').value.trim(), good, bad, sponsored: f.querySelector('[name=sponsored]').checked, nickname: S.session.nickname, schoolName: S.session.schoolName, receiptStatus: 'pending', createdAt: new Date().toISOString(), mine: true })
      if (S.askReview && S.askReview.placeId === f.dataset.id) S.askReview = null
      save(); toast('후기를 올렸어요. 고맙습니다!'); go('#/academy/' + encodeURIComponent(f.dataset.id))
    }
  })
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-errfocus]')
    if (!a) return
    e.preventDefault()
    const el = $('#rv-errsum')._targets[Number(a.dataset.errfocus)]
    el.scrollIntoView({ block: 'center' }); el.focus()
  })
  $('#skip').addEventListener('click', (e) => { e.preventDefault(); $('#main').focus() })

  // ───────────────────────── 키보드 · 스와이프 ─────────────────────────
  let gPending = 0
  const scheduleDay = (r) => (C.DAYS.includes(r.q.get('day')) ? r.q.get('day') : todayDay())
  const goDay = (r, d) => go('#/' + qs({ day: d, view: r.q.get('view') === 'next' ? 'next' : '' }))
  document.addEventListener('keydown', (e) => {
    const k = e.key
    if ((e.metaKey || e.ctrlKey) && k.toLowerCase() === 'k') { e.preventDefault(); cmdk.open ? cmdk.close() : openCmdk(); return }
    if (cmdk.open || sheet.open) return
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return
    const r = parseRoute()
    if (gPending && Date.now() - gPending < 900) {
      gPending = 0
      const to = { s: '#/', e: '#/explore', f: '#/family' }[k.toLowerCase()]
      if (to) { e.preventDefault(); go(to) }
      return
    }
    if (k === 'g' || k === 'G') { gPending = Date.now(); return }
    if (k === '/') { e.preventDefault(); if (r.name === 'explore' && $('#q')) $('#q').focus(); else openCmdk(); return }
    if (k === '?') { e.preventDefault(); shortcutsSheet(); return }
    if (r.name === 'schedule' && S.children.length && !document.body.classList.contains('in-flow')) {
      const cur = scheduleDay(r), i = C.DAYS.indexOf(cur)
      let ni = -1
      if (k === 'ArrowRight') ni = Math.min(4, i + 1)
      if (k === 'ArrowLeft') ni = Math.max(0, i - 1)
      if (/^[1-5]$/.test(k)) ni = Number(k) - 1
      if (ni >= 0 && ni !== i) { e.preventDefault(); goDay(r, C.DAYS[ni]) }
      if (k === 'n' || k === 'N') { e.preventDefault(); blockSheet({ child: S.children[0].id, day: cur }) }
    }
  })
  // 시간표를 좌우로 밀면 요일이 바뀐다 (세로 스크롤과 구분: 가로 이동이 세로의 1.6배 이상일 때만)
  let sw = null
  document.addEventListener('touchstart', (e) => {
    if (parseRoute().name !== 'schedule' || !e.target.closest('#lanes, .pulse') || e.touches.length !== 1) { sw = null; return }
    sw = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() }
  }, { passive: true })
  document.addEventListener('touchend', (e) => {
    if (!sw) return
    const t = e.changedTouches[0], dx = t.clientX - sw.x, dy = t.clientY - sw.y, dt = Date.now() - sw.t
    sw = null
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.6 || dt > 700) return
    const r = parseRoute(), i = C.DAYS.indexOf(scheduleDay(r)), ni = Math.min(4, Math.max(0, i + (dx < 0 ? 1 : -1)))
    if (ni !== i) goDay(r, C.DAYS[ni])
  }, { passive: true })

  // 머리말: 스크롤하면 얇은 선과 그림자로 본문과 나뉜다
  let ticking = false
  window.addEventListener('scroll', () => {
    if (ticking) return
    ticking = true
    requestAnimationFrame(() => { document.body.classList.toggle('scrolled', window.scrollY > 4); ticking = false })
  }, { passive: true })

  window.addEventListener('hashchange', () => { closeSheet(); if (cmdk.open) cmdk.close(); render() })
  render()
})()
