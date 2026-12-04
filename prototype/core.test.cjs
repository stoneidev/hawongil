// node --test prototype/
const { test } = require('node:test')
const assert = require('node:assert/strict')
const C = require('./core.js')

const SCHOOL = { lat: 37.544, lng: 126.962 }
const NEAR = { lat: 37.5465, lng: 126.963 }   // 약 300m
const FAR = { lat: 37.53, lng: 126.97 }       // 약 1.8km
const places = { tkd: { name: '태권도', loc: NEAR }, eng: { name: '영어', loc: FAR }, piano: { name: '피아노', loc: NEAR }, noloc: { name: '좌표없음', loc: null } }
const lookup = (id) => places[id]
const child = { id: 'c1', name: '첫째', grade: 'e1', schoolName: '효창초', schoolLoc: SCHOOL,
  dismissal: { mon: '13:00', tue: '13:00', wed: '12:10', thu: '13:00', fri: '13:00' } }
let seq = 0
const blk = (placeId, start, end, arrival = 'walk', extra = {}) =>
  ({ id: 'b' + ++seq, childId: 'c1', day: 'mon', placeId, start, end, arrival, monthlyFee: null, ...extra })
const kinds = (p) => p.issues.map((i) => i.kind)

test('일정이 없으면 하교~귀가 전체 공백 경고 + 채우기 구간', () => {
  const p = C.analyzeDay(child, 'mon', [], '19:00', lookup)
  assert.equal(p.windowMin, 360)
  assert.deepEqual(kinds(p), ['uncovered_end'])
  assert.deepEqual(p.issues[0].fill, { from: '13:00', to: '19:00', near: SCHOOL })
})

test('빈틈없는 하루는 경고 없음', () => {
  const p = C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('eng', '15:30', '17:30', 'shuttle'), blk('piano', '17:30', '18:55', 'shuttle')], '19:00', lookup)
  assert.deepEqual(p.issues, [])
})

test('도보 이동 시간이 간격보다 길면 tight_move', () => {
  const p = C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('eng', '15:10', '17:00')], '17:00', lookup)
  const t = p.issues.find((i) => i.kind === 'tight_move')
  assert.ok(t)
  assert.match(t.message, /여유가 10분/)
})

test('셔틀 30분까지는 탑승, 넘으면 gap', () => {
  assert.deepEqual(C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('eng', '15:30', '19:00', 'shuttle')], '19:00', lookup).issues, [])
  const long = C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('eng', '16:00', '19:00', 'shuttle')], '19:00', lookup)
  assert.deepEqual(kinds(long), ['gap'])
  assert.match(long.issues[0].message, /30분/)
})

test('보호자 동행이면 사이 시간을 공백으로 보지 않음', () => {
  assert.deepEqual(C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('eng', '16:00', '19:00', 'guardian')], '19:00', lookup).issues, [])
})

test('대기 공백은 gap + 직전 위치 근처 채우기', () => {
  const p = C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '14:00'), blk('piano', '15:00', '19:00')], '19:00', lookup)
  const g = p.issues.find((i) => i.kind === 'gap')
  assert.equal(g.fill.to, '15:00')
  assert.deepEqual(g.fill.near, NEAR)
})

test('겹침/하교 전/잘못된 시각은 error', () => {
  assert.ok(C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('piano', '14:30', '16:00')], '16:00', lookup).issues.some((i) => i.kind === 'overlap' && i.severity === 'error'))
  assert.ok(kinds(C.analyzeDay(child, 'wed', [blk('tkd', '12:00', '13:00', 'walk', { day: 'wed' })], '13:00', lookup)).includes('before_dismissal'))
  assert.ok(kinds(C.analyzeDay(child, 'mon', [blk('tkd', '15:00', '14:00')], '19:00', lookup)).includes('invalid_time'))
})

test('좌표 없으면 이동 판단 안 함(거짓 경고 방지), 다른 요일·아이 무시', () => {
  assert.deepEqual(C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '15:00'), blk('noloc', '15:05', '19:00')], '19:00', lookup).issues, [])
  assert.deepEqual(kinds(C.analyzeDay(child, 'mon', [blk('tkd', '13:10', '19:00', 'walk', { day: 'tue' }), blk('tkd', '13:10', '19:00', 'walk', { childId: 'c2' })], '19:00', lookup)), ['uncovered_end'])
})

test('형제 충돌: 다른 곳 동시 동행만 경고', () => {
  const out = C.siblingConflicts('mon', [blk('tkd', '15:00', '16:00', 'guardian'), blk('piano', '15:10', '16:00', 'guardian', { childId: 'c2' })], lookup, (id) => (id === 'c1' ? '첫째' : '둘째'))
  assert.equal(out.length, 1)
  assert.deepEqual(C.siblingConflicts('mon', [blk('tkd', '15:00', '16:00', 'guardian'), blk('tkd', '15:00', '16:00', 'guardian', { childId: 'c2' })], lookup, () => ''), [])
})

test('월 학원비: 같은 아이·같은 학원은 1회', () => {
  const b = [blk('tkd', '13:10', '14:00', 'walk', { monthlyFee: 150000 }), blk('tkd', '13:10', '14:00', 'walk', { day: 'tue', monthlyFee: 150000 }),
    blk('eng', '15:00', '16:00', 'walk', { monthlyFee: 250000 }), blk('tkd', '13:10', '14:00', 'walk', { childId: 'c2', monthlyFee: 150000 })]
  assert.equal(C.monthlyCost(b), 550000)
  assert.equal(C.monthlyCost(b, 'c1'), 400000)
})

test('학년 적합성', () => {
  const a = (grades, category = 'english') => ({ grades, category, fees: [] })
  assert.equal(C.gradeFit(a(['elem']), 'e1'), 'fit')
  assert.equal(C.gradeFit(a(['middle_high']), 'e1'), 'no')
  assert.equal(C.gradeFit(a([]), 'e1'), 'unknown')
  assert.equal(C.gradeFit(a([], 'adult'), 'e1'), 'no')
})

test('날짜 도우미: 다음 달 1일, 이달 말, 다음 주 월요일, 하루 전', () => {
  assert.equal(C.firstOfNextMonth('2026-12-02'), '2027-01-01')
  assert.equal(C.endOfMonth('2026-02-10'), '2026-02-28')
  assert.equal(C.nextMonday('2026-12-02'), '2026-12-07') // 수 → 다음 월
  assert.equal(C.nextMonday('2026-12-07'), '2026-12-14') // 월 → 그다음 월
  assert.equal(C.addDays('2027-01-01', -1), '2026-12-31')
  assert.equal(C.dateLabel('2026-12-31'), '12월 31일')
})

test('activeBlocks: 시작일·종료일 기준으로 그날 다니는 일정만', () => {
  const b = [
    blk('tkd', '13:10', '14:00'),
    blk('eng', '15:00', '16:00', 'walk', { endsOn: '2026-12-31' }),
    blk('piano', '15:00', '16:00', 'walk', { startsOn: '2027-01-01' }),
  ]
  assert.deepEqual(C.activeBlocks(b, '2026-12-02').map((x) => x.placeId), ['tkd', 'eng'])
  assert.deepEqual(C.activeBlocks(b, '2026-12-31').map((x) => x.placeId), ['tkd', 'eng'])
  assert.deepEqual(C.activeBlocks(b, '2027-01-01').map((x) => x.placeId), ['tkd', 'piano'])
})

test('enrollments: 같은 아이·장소·기간을 하나로 묶고 상태 계산', () => {
  const b = [
    blk('tkd', '13:10', '14:00', 'walk', { day: 'wed' }), blk('tkd', '13:10', '14:00', 'walk', { day: 'mon' }),
    blk('tkd', '13:10', '14:00', 'walk', { childId: 'c2' }),
    blk('eng', '15:00', '16:00', 'walk', { endsOn: '2026-12-31' }),
    blk('piano', '15:00', '16:00', 'walk', { startsOn: '2027-01-01' }),
    blk('art', '15:00', '16:00', 'walk', { endsOn: '2026-11-30' }),
  ]
  const es = C.enrollments(b)
  assert.equal(es.length, 5)
  const tkd = es.find((e) => e.placeId === 'tkd' && e.childId === 'c1')
  assert.deepEqual(tkd.blocks.map((x) => x.day), ['mon', 'wed'], '요일순 정렬')
  const st = (p) => C.enrollStatus(es.find((e) => e.placeId === p), '2026-12-02')
  assert.equal(st('tkd'), 'active'); assert.equal(st('eng'), 'ending'); assert.equal(st('piano'), 'upcoming'); assert.equal(st('art'), 'ended')
})
