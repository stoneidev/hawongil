// 프로토타입 end-to-end 흐름 점검 (jsdom). 실행: node scripts/e2e_smoke.mjs
// 흐름: 빈 시간표 → 예시 가족 → 경고 확인 → '이 시간 채우기' → 학원 찾기(필터) → 상세 → 시간표에 추가
//      → 동네 인증(틀린 코드/맞는 코드) → 후기 검증 오류 → 후기 등록 → 상세에 반영 → 신고 시 가림 → 아이 직접 등록
import { JSDOM } from 'jsdom'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'prototype')
const html = readFileSync(join(DIR, 'index.html'), 'utf8')
  .replace(/<link rel="stylesheet" href="https:[^>]+>/, '')
  .replace(/<script src="(\w+\.js)(\?v=\w+)?"><\/script>/g, (_, f) => `<script>${readFileSync(join(DIR, f), 'utf8')}</script>`)

const errors = []
const dom = new JSDOM(html, {
  url: 'http://localhost/index.html', runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse(w) {
    w.HTMLDialogElement.prototype.showModal = function () { this.open = true }
    w.HTMLDialogElement.prototype.close = function () { this.open = false }
    w.scrollTo = () => {}
    w.confirm = () => true
    w.prompt = () => '허위 사실'
    w.addEventListener('error', (e) => errors.push(e.message))
  },
})
const w = dom.window, d = w.document
const $ = (s) => d.querySelector(s)
const $$ = (s) => [...d.querySelectorAll(s)]
const text = () => $('#main').textContent.replace(/\s+/g, ' ')
const tick = () => new Promise((r) => setTimeout(r, 0))
async function nav(hash) { w.location.hash = hash; await tick(); await tick() }
const click = async (el) => { assert.ok(el, 'click target missing'); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await tick() }
const submit = async (form) => { form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await tick() }
const setVal = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true })) }
const pick = (form, name, value) => { const i = form.querySelector(`[name="${name}"][value="${value}"]`); assert.ok(i, `${name}=${value}`); i.checked = true }
let step = 0
const ok = (m) => console.log(`  ✔ ${++step}. ${m}`)

await tick()
// 1. 첫 화면
assert.match(text(), /하교부터 퇴근까지/); assert.match(w.location.hash, /#\/start/); ok('첫 방문 → 시작 화면(가치 제안) 표시')

// 2. 예시 가족
await click($('[data-act="demo"]'))
await tick()
assert.match(text(), /첫째/); assert.match(text(), /둘째/); ok('예시 가족 로드 → 두 아이 시간표 렌더')
const monWarn = $$('.issues li').map((l) => l.textContent)
assert.ok(monWarn.some((t) => /맡아줄 곳이 없어요/.test(t)), '월요일 귀가 전 공백 경고'); ok(`월요일 경고 ${monWarn.length}개: ${monWarn[0].trim().slice(0, 40)}…`)

// 요일 탭 이동 (화요일: 둘째 보호자 동행 / 피아노 도보 이동)
await nav('#/?day=tue')
assert.match($('.daytabs [aria-current="true"]').textContent, /화/); ok('요일 탭 전환(화)')

// 3. 빈 시간 채우기 → 학원 찾기
await nav('#/?day=mon')
const fillLink = $('.gap a')
assert.ok(fillLink, '이 시간 채우기 링크'); const href = fillLink.getAttribute('href')
await nav(href)
assert.match(text(), /빈 시간 채우기/); ok(`'이 시간 채우기' → 학원 찾기 (${href.slice(0, 60)}…)`)
const firstCount = Number($('#rescount').textContent.replace(/\D/g, ''))
await click($('[data-act="cat"][data-cat="music"]'))
const musicCount = Number($('#rescount').textContent.replace(/\D/g, ''))
assert.ok(musicCount > 0 && musicCount < firstCount); ok(`분야 필터(음악) ${firstCount} → ${musicCount}곳`)
setVal($('#q'), '피아노')
await tick()
ok(`검색 '피아노' → ${$('#rescount').textContent}`)
setVal($('#q'), '')
await tick()

// 4. 상세 → 시간표에 추가 (빈 시간이 미리 채워짐)
const card = $('#results a.acad')
const acadName = card.querySelector('.nm').textContent
await nav(card.getAttribute('href'))
assert.match(text(), /공공데이터 정보/); assert.match(text(), /빈 시간에 넣을 수 있어요/); ok(`학원 상세: ${acadName}`)
await click($('[data-act="add-block"]'))
const bf = $('#block-form')
assert.ok(bf, '일정 시트'); assert.ok($('#bs-start').value, '시작 시각 미리 채움'); ok(`일정 시트 시간 미리 채움 ${$('#bs-start').value}~${$('#bs-end').value}`)
const before = JSON.parse(w.localStorage.getItem('hawongil:proto:v1')).blocks.length
await submit(bf)
await tick()
const after = JSON.parse(w.localStorage.getItem('hawongil:proto:v1')).blocks.length
assert.equal(after, before + 1); assert.ok(text().includes(acadName), "블록 이름 표시"); ok('시간표에 추가 → 월요일 시간표로 이동, 블록 반영')

// 5. 잘못된 시간 입력 검증
await click($('[data-act="add-block"]'))
await click($('[data-act="pick-place"]'))
setVal($('#bs-start'), '17:00'); setVal($('#bs-end'), '16:00')
await submit($('#block-form'))
assert.match($('#bs-time-err').textContent, /늦어야/); ok('끝 < 시작 입력 시 필드 오류 표시')
await click($('[data-act="close-sheet"]'))

// 6. 일정 삭제 + 되돌리기
await click($('[data-act="edit-block"]'))
await click($('[data-act="del-block"]'))
const afterDel = JSON.parse(w.localStorage.getItem('hawongil:proto:v1')).blocks.length
await click($('[data-act="toast-action"]'))
assert.equal(JSON.parse(w.localStorage.getItem('hawongil:proto:v1')).blocks.length, afterDel + 1); ok('일정 삭제 → 되돌리기')

// 7. 후기: 미인증 → 인증 유도
const anyAcad = new URLSearchParams(href.split('?')[1])
const acadId = decodeURIComponent(card.getAttribute('href').split('/')[2].split('?')[0])
await nav('#/review/' + encodeURIComponent(acadId))
assert.match(text(), /먼저 동네 인증이 필요해요/); ok('미인증 상태 후기 → 인증 안내')
await nav($('#main a.btn-primary').getAttribute('href'))
$('#v-code').value = '0000'; await submit($('#verify-form'))
assert.match($('#v-err').textContent, /맞지 않아요/); ok('틀린 인증 코드 → 오류')
$('#v-code').value = '1234'; await submit($('#verify-form')); await tick()
assert.match(w.location.hash, /review/); assert.match(text(), /학부모 \d/); ok('인증 성공 → 후기 쓰기로 복귀')

// 8. 후기 검증 오류 요약 → 작성
await submit($('#review-form'))
assert.match($('#rv-errsum').textContent, /항목을 채워 주세요/); ok(`빈 후기 제출 → 오류 요약 (${$('#rv-errsum').textContent.match(/\d+개/)[0]})`)
const rf = $('#review-form')
pick(rf, 'childGrade', 'e1'); pick(rf, 'period', '3to12m'); pick(rf, 'acceptsFirstGrader', 'yes'); pick(rf, 'shuttle', 'yes')
pick(rf, 'waitingSpace', 'no'); pick(rf, 'makeupClass', 'yes'); pick(rf, 'teacherTurnover', 'low'); pick(rf, 'homework', 'mid'); pick(rf, 'responsiveness', 'high')
$('#rv-stops').value = '테스트 정류장'
$('#rv-good').value = '자동 점검 후기'
Object.defineProperty($('#rv-receipt'), 'files', { value: [{ name: 'r.jpg' }] })
await submit(rf); await tick()
assert.match(w.location.hash, /academy/); assert.match(text(), /자동 점검 후기/); assert.match(text(), /테스트 정류장/); ok('후기 등록 → 상세에 후기·셔틀 정류장 요약 반영')
await nav('#/review/' + encodeURIComponent(acadId))
assert.match(text(), /이미 이 학원에 후기를 남기셨어요/); ok('같은 학원 중복 후기 차단')

// 9. 신고 → 즉시 가림
await nav('#/academy/' + encodeURIComponent(acadId))
const myReport = $$('[data-act="report"]').find((b) => b.closest('.review').textContent.includes('자동 점검 후기'))
await click(myReport)
assert.doesNotMatch(text(), /자동 점검 후기/); ok('신고 → 후기 즉시 가림(임시조치)')

// 10. 초기화 후 아이 직접 등록 흐름
await nav('#/family')
await click($('[data-act="reset"]'))
assert.match(w.location.hash, /#\/start/); ok('초기화 → 첫 화면으로 이동')
await nav('#/family')
await click($('[data-act="child"]'))
await submit($('#child-form'))
assert.match($('#c-name-err').textContent, /입력해 주세요/); ok('이름 없이 저장 → 필드 오류')
$('#c-name').value = '막내'; pick($('#child-form'), 'grade', 'e1'); setVal($('#c-school'), '서울용산초등학교')
await submit($('#child-form')); await tick()
await nav('#/')
assert.match(text(), /막내/); assert.match(text(), /맡아줄 곳이 없어요/); ok('아이 직접 등록 → 시간표에 공백 경고')

// 11. 학원 찾기 기본 진입 (아이 학교 기준 거리순)
await nav('#/explore')
assert.match(text(), /서울용산초등학교 가까운 순/); ok('학원 찾기: 아이 학교 기준 거리순')
const cnt = Number($('#rescount').textContent.replace(/\D/g, ''))
await click($('[data-act="cat"][data-cat="sports"]'))
ok(`태권도·체육 ${$('#rescount').textContent} (전체 ${cnt}곳)`)

assert.deepEqual(errors, [], 'JS 오류 없음')
console.log(`\nE2E 통과: ${step}단계, 스크립트 오류 0건`)
