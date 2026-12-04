// 실제 브라우저(Chromium, 375x812 모바일) end-to-end 전체 여정 점검. 실행: node tools/e2e_browser.mjs (실패 시 exit 1)
// 각 단계는 사용자가 실제로 하는 클릭·입력만 사용한다(localStorage 직접 조작 없음).
import { chromium } from 'playwright'
import { serve } from './serve.mjs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const HERE = dirname(fileURLToPath(import.meta.url))
const SHOTS = join(HERE, 'screens', 'e2e')
mkdirSync(SHOTS, { recursive: true })
const { server, base } = await serve(process.env.PROTO_DIR || join(HERE, '..', 'prototype'))
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, locale: 'ko-KR', deviceScaleFactor: 2 })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => { if (m.type() === 'error' && !/pretendard|net::/i.test(m.text())) errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(e.message))
page.on('dialog', async (d) => (d.type() === 'prompt' ? d.accept('허위 사실') : d.accept()))

let n = 0
const main = page.locator('#main')
const nav = page.getByRole('navigation', { name: '주요 메뉴' })
const sheet = page.locator('#sheet')
async function step(name, fn) {
  n++
  try { await fn() } catch (e) {
    await page.screenshot({ path: join(SHOTS, `FAIL-${String(n).padStart(2, '0')}.png`), fullPage: true })
    console.log(`  ✘ ${n}. ${name}\n     ${e.message.split('\n').slice(0, 4).join('\n     ')}`)
    await browser.close(); server.close(); process.exit(1)
  }
  console.log(`  ✔ ${n}. ${name}`)
}
const expectText = async (loc, re) => { await loc.filter({ hasText: re }).first().waitFor({ timeout: 4000 }) }
const blocksCount = () => page.evaluate(() => JSON.parse(localStorage.getItem('hawongil:proto:v1') || '{"blocks":[]}').blocks.length)
const nowHash = () => page.evaluate(() => location.hash)

await page.goto(base + '/index.html')

await step('첫 방문 → 시작 화면(가치 제안 + 시작하기/둘러보기/로그인 없이)', async () => {
  await expectText(main, /하교부터 퇴근까지/)
  assert.match(await nowHash(), /#\/start/)
  assert.equal(await nav.isHidden(), true, '시작 흐름에서는 탭바 숨김')
  for (const name of ['시작하기', '로그인 없이 시작']) assert.equal(await page.getByRole('link', { name }).count(), 1)
  assert.equal(await page.getByRole('button', { name: '예시로 둘러보기' }).count(), 1)
})

// flow: A>B|시작하기 {시작하기}; B>T {'확인'}
await step('로그인: 휴대폰 번호 형식 오류 → 인증번호 오류 → 000000 성공', async () => {
  await page.getByRole('link', { name: '시작하기' }).click()
  await expectText(main, /카카오로 계속하기/)
  await main.getByRole('link', { name: '휴대폰 번호로 계속하기' }).click()
  await main.getByLabel('휴대폰 번호').fill('1234')
  await main.getByRole('button', { name: '인증번호 받기' }).click()
  await expectText(main, /휴대폰 번호를 확인해 주세요/)
  await main.getByLabel('휴대폰 번호').fill('010-1234-5678')
  await main.getByRole('button', { name: '인증번호 받기' }).click()
  assert.equal(await main.getByLabel('인증번호 6자리').getAttribute('autocomplete'), 'one-time-code')
  await main.getByLabel('인증번호 6자리').fill('111111')
  await main.getByRole('button', { name: '확인' }).click()
  await expectText(main, /인증번호가 맞지 않아요/)
  await main.getByLabel('인증번호 6자리').fill('000000')
  await main.getByRole('button', { name: '확인' }).click()
  await expectText(page.locator('.header'), /010-\*\*\*\*-5678로 로그인했어요/)
})

// flow: T>S1 {동의하고 시작}
await step('약관: 필수 미동의 오류 → 모두 동의 → 1/6 단계', async () => {
  await page.getByRole('button', { name: '동의하고 시작' }).click()
  await expectText(main, /필수 항목에 동의해야/)
  await main.getByLabel('모두 동의해요').check()
  assert.ok(await main.getByLabel(/서비스 이용약관/).isChecked())
  await page.getByRole('button', { name: '동의하고 시작' }).click()
  await expectText(page.locator('.header'), /1\/6 단계/)
  assert.equal(await page.getByRole('progressbar').getAttribute('aria-valuenow'), '1')
})

// flow: S1>S2 {'다음'}
await step('1/6 동네: 준비 안 된 구 선택 시 안내 → 용산구', async () => {
  await main.locator('.seg .opts label').getByText('강남구', { exact: true }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(main, /강남구는 아직 준비 중이에요/)
  await main.locator('.seg .opts label').getByText('용산구', { exact: true }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /2\/6 단계/)
})

// flow: S2>S3 {'다음'}
await step('2/6 아이 정보: 이름 없으면 오류 → 첫째, 초등 1학년', async () => {
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(main, /아이를 부를 이름이나 별명을 써 주세요/)
  await main.getByLabel(/아이를 뭐라고 부를까요/).fill('첫째')
  await main.locator('.seg .opts label').getByText('초등 1학년', { exact: true }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /3\/6 단계 · 첫째/)
})

// flow: S3>S4 {'다음'}
await step('3/6 학교: 미선택 오류 → 검색 "금양" → 서울금양초등학교', async () => {
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(main, /학교를 골라 주세요/)
  await main.getByLabel('학교 이름 검색').fill('금양')
  assert.equal(await main.locator('#ob-schools li:not([hidden])').count(), 1)
  await main.locator('#ob-schools li:not([hidden]) label').click()
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /4\/6 단계/)
})

await step('뒤로 → 3/6 학교 선택 유지 → 다시 4/6', async () => {
  await page.getByRole('button', { name: '이전 단계' }).click()
  await expectText(page.locator('.header'), /3\/6 단계/)
  assert.ok(await main.locator('input[name=school][value="서울금양초등학교"]').isChecked())
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /4\/6 단계/)
})

// flow: S4>S5 {'다음'}
await step('4/6 하교: 4교시 기본 → 화~금 월요일과 같게 → 수요일 직접 12:10', async () => {
  const rows = main.locator('.preset-row')
  await rows.nth(0).getByText('5교시', { exact: true }).click()
  await main.getByRole('button', { name: /화~금도 월요일과 같게/ }).click()
  assert.ok(await rows.nth(3).locator('input[type=radio][value="13:40"]').isChecked(), '목요일도 5교시')
  await rows.nth(0).getByText('4교시', { exact: true }).click()
  await main.getByRole('button', { name: /화~금도 월요일과 같게/ }).click()
  await rows.nth(2).getByText('직접', { exact: true }).click()
  await main.getByLabel('수요일 시각 직접 입력').fill('12:10')
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /5\/6 단계/)
})

// flow: S5>S6 {'다음'}
await step('5/6 맡을 수 있는 시각: 18:30 → 월요일과 같게 + 메모', async () => {
  await main.locator('.preset-row').nth(0).getByText('18:30', { exact: true }).click()
  await main.getByRole('button', { name: /화~금도 월요일과 같게/ }).click()
  await main.getByLabel(/도와주는 분이 있나요/).fill('수요일은 할머니가 픽업')
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /6\/6 단계/)
})

// flow: S6>D {다니는 곳 없어요}
await step('6/6 지금 다니는 곳: 건너뛰기 → 완료 화면에 이번 주 빈 시간 요약', async () => {
  await page.getByRole('button', { name: '다니는 곳 없어요' }).click()
  await expectText(page.locator('.header'), /준비가 끝났어요/)
  await expectText(main, /이번 주 아이를 맡아줄 곳이 없는 시간이/)
  await expectText(main, /가장 긴 빈 시간: 수요일 12:10~18:30/)
  assert.equal(await nav.isVisible(), true, '완료 후 탭바 다시 보임')
})

// flow: D>E|가장 큰 빈 시간 채우기 {이 시간 채울 곳 찾기}
await step("완료 → '이 시간 채울 곳 찾기' → 가장 긴 빈 시간(수 12:10~18:30)으로 학원 찾기 → 뒤로 완료 화면", async () => {
  await main.getByRole('link', { name: '이 시간 채울 곳 찾기' }).first().click()
  await expectText(main, /수요일 12:10~18:30 빈 시간 채우기/)
  assert.ok(await main.locator('#results a.acad').count() > 0)
  await page.goBack()
  await expectText(page.locator('.header'), /준비가 끝났어요/)
})

// flow: D>M|시간표 보기 {전체 시간표 보기}
await step('완료 → 전체 시간표: 머리말·공백 경고·수요일 12:10 반영', async () => {
  await main.getByRole('link', { name: '전체 시간표 보기' }).click()
  await expectText(page.locator('.header'), /엄마 귀가 오후 6:30 · 수요일은 할머니가 픽업/)
  await expectText(main, /12:50~18:30 340분 동안 아이를 맡아줄 곳이 없어요/)
  await page.getByRole('link', { name: /^수/ }).click()
  await expectText(main, /12:10~18:30/)
  await page.getByRole('link', { name: /^월/ }).click()
})

// flow: M>E|빈 시간 카드 {이 시간 채우기}
await step("'이 시간 채우기' → 학원 찾기(빈 시간 배너, 학교 근처 순)", async () => {
  await main.getByRole('link', { name: '이 시간 채우기' }).first().click()
  await expectText(main, /월요일 12:50~18:30 빈 시간 채우기/)
  const first = await main.locator('#results .meta').first().innerText()
  assert.match(first, /\d+m/, '거리 표시')
})

await step('분야 필터(태권도·체육) + 검색(태권도) + 학년 필터 토글', async () => {
  await main.getByRole('button', { name: /태권도·체육/ }).click()
  await expectText(main.locator('#rescount'), /\d+곳/)
  const sports = Number((await main.locator('#rescount').innerText()).replace(/\D/g, ''))
  assert.ok(sports > 0 && sports <= 35, `태권도·체육 ${sports}`)
  await main.getByLabel('학원 이름, 동네, 과목 검색').fill('태권도')
  const tkd = Number((await main.locator('#rescount').innerText()).replace(/\D/g, ''))
  assert.ok(tkd > 0 && tkd <= sports)
  await main.getByLabel('학원 이름, 동네, 과목 검색').fill('')
  await main.getByRole('button', { name: /^전체/ }).click()
  const fitOn = Number((await main.locator('#rescount').innerText()).replace(/\D/g, ''))
  await main.getByLabel(/안 맞는 곳 숨기기/).uncheck()
  const fitOff = Number((await main.locator('#rescount').innerText()).replace(/\D/g, ''))
  assert.ok(fitOff > fitOn, `학년 필터 해제 시 더 많아야 함 ${fitOn} → ${fitOff}`)
  await main.getByLabel(/안 맞는 곳 숨기기/).check()
  await main.getByRole('button', { name: /태권도·체육/ }).click()
})

let tkdName = ''
let newName = ''
// flow: E>F {#results a.acad').first().click()}
await step('학원 상세: 빈 시간 배너, 공공데이터, 출처, 전화/지도 버튼', async () => {
  tkdName = (await main.locator('#results a.acad .nm').first().innerText()).trim()
  await main.locator('#results a.acad').first().click()   // 검색 결과의 학원 카드 누르기
  await expectText(page.locator('.header h1'), new RegExp(tkdName.replace(/[()]/g, '.')))
  await expectText(main, /빈 시간에 넣을 수 있어요/)
  await expectText(main, /공공데이터 정보/)
  await expectText(main, /출처: 지방행정 인허가\(체육도장업\)/)
  assert.equal(await main.getByRole('link', { name: '지도' }).count(), 1)
  // 예시 후기가 섞인 다수결은 목업·출처를 드러낸다 (원칙 4·5)
  const parent = main.locator('section[aria-labelledby="h-parent"]')
  await expectText(parent, /후기 \d+개/)
  await expectText(parent.locator('.mock-tag'), /예시 \d+개 포함/)
  await expectText(parent, /출처: 이 학원 학부모 후기 \d+개의 다수결/)
  assert.equal(await parent.getByText(/인증 후기 \d/).count(), 0, '예시가 섞인 수를 "인증 후기"로 부르지 않음')
})

// flow: F>M|시간표에 추가 {시간표에 추가}; [*]>다니는중|시간표에 추가 {시간표에 넣기}
await step('시간표에 추가: 시간 미리 채움(12:50~13:50), 월·수·금 선택, 셔틀 기본', async () => {
  await page.getByRole('button', { name: '시간표에 추가' }).click()
  await sheet.waitFor({ state: 'visible' })
  assert.equal(await sheet.locator('#bs-start').inputValue(), '12:50')
  assert.equal(await sheet.locator('#bs-end').inputValue(), '13:50')
  assert.ok(await sheet.getByLabel('학원 셔틀').isChecked())
  await sheet.locator('#bs-start').fill('13:10')
  await sheet.locator('#bs-end').fill('14:30')
  await sheet.locator('.seg .opts label').getByText('수', { exact: true }).click()
  await sheet.locator('.seg .opts label').getByText('금', { exact: true }).click()
  await sheet.getByLabel('월 수강료 (선택)').fill('150000')
  const before = await blocksCount()
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  assert.equal(await blocksCount(), before + 3)
  assert.match(await nowHash(), /day=mon/)
})

await step('시간표 반영: 태권도 블록, 학원비 15만원, 남은 공백 경고', async () => {
  await expectText(main, new RegExp(tkdName.replace(/[()]/g, '.')))
  await expectText(main, /13:10~14:30 · 셔틀 · 월 15만원/)
  await expectText(main, /14:30~18:30 240분 동안/)
  await expectText(main.locator('.card').last(), /15만원/)
})

await step('일정 추가(장소 고르기): 검색 → 선택 → 시작 시각 14:30 제안', async () => {
  await main.getByRole('button', { name: '첫째 일정 추가' }).click()
  await sheet.getByLabel('학원 이름 검색').fill('피아노')
  await sheet.locator('[data-act="pick-place"]').first().click()
  assert.equal(await sheet.locator('#bs-start').inputValue(), '14:30', '마지막 일정 끝 시각 제안')
  assert.equal(await sheet.locator('#bs-end').inputValue(), '15:30')
  await sheet.locator('.seg .opts label').getByText('걸어서', { exact: true }).click()
  await sheet.locator('#bs-start').fill('14:35')
  await sheet.locator('#bs-end').fill('15:35')
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await sheet.waitFor({ state: 'hidden' })
})

await step('잘못된 시간(끝<시작) → 필드 오류, 저장 안 됨', async () => {
  await main.getByRole('button', { name: '첫째 일정 추가' }).click()
  await sheet.locator('[data-act="pick-place"]').first().click()
  await sheet.locator('#bs-start').fill('17:00')
  await sheet.locator('#bs-end').fill('16:00')
  const before = await blocksCount()
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await expectText(sheet, /끝나는 시각이 시작 시각보다 늦어야 해요/)
  assert.equal(await blocksCount(), before)
  await sheet.getByRole('button', { name: '닫기' }).click()
  await sheet.waitFor({ state: 'hidden' })
})

await step('목록에 없는 곳 직접 추가(할머니 댁) → 시간표 반영', async () => {
  await main.getByRole('button', { name: '첫째 일정 추가' }).click()
  await sheet.getByLabel('장소 이름').fill('할머니 댁')
  await sheet.getByRole('button', { name: '추가' }).click()
  await expectText(sheet, /직접 추가한 곳/)
  await sheet.locator('#bs-start').fill('15:40')
  await sheet.locator('#bs-end').fill('18:30')
  await sheet.locator('.seg .opts label').getByText('보호자 동행', { exact: true }).click()
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await expectText(main, /할머니 댁/)
})

await step('일정 수정(할머니 댁 시작 시각 변경) → 반영', async () => {
  await main.locator('[data-act="edit-block"]', { hasText: '할머니 댁' }).click()
  await expectText(sheet.locator('#sheet-title'), /일정 고치기/)
  await sheet.locator('#bs-start').fill('15:45')
  await sheet.getByRole('button', { name: '저장' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await expectText(main, /15:45~18:30 · 보호자 동행/)
})

await step('일정 삭제 → 토스트 되돌리기 → 복원', async () => {
  const before = await blocksCount()
  await main.locator('[data-act="edit-block"]', { hasText: '할머니 댁' }).click()
  await sheet.getByRole('button', { name: '삭제' }).click()
  await sheet.waitFor({ state: 'hidden' })
  assert.equal(await blocksCount(), before - 1)
  await page.getByRole('button', { name: '되돌리기' }).click()
  assert.equal(await blocksCount(), before)
  await expectText(main, /할머니 댁/)
})

await step('둘째(유치원 6세) 등록 + 같은 시각 다른 곳 보호자 동행 → 형제 동선 경고', async () => {
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await main.getByRole('button', { name: '아이 추가' }).click()
  await sheet.getByLabel('이름 또는 별명').fill('둘째')
  await sheet.getByText('유치원 6세', { exact: true }).click()
  assert.equal(await sheet.locator('#c-dis-all').inputValue(), '15:00', '유치원 하원 기본 15:00')
  await sheet.getByLabel('학교·유치원').selectOption('__other')
  await sheet.getByLabel('이름 직접 입력').fill('금양초 병설유치원')
  await sheet.getByLabel(/가까운 초등학교 위치로 계산하기/).check()
  await sheet.getByLabel('기준 초등학교').selectOption('서울금양초등학교')
  await sheet.getByRole('button', { name: '저장' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await nav.getByRole('link', { name: '시간표' }).click()
  await page.getByRole('link', { name: /^월/ }).click()
  await main.getByRole('button', { name: '둘째 일정 추가' }).click()
  await sheet.getByLabel('학원 이름 검색').fill('미술')
  await sheet.locator('[data-act="pick-place"]').first().click()
  await sheet.locator('#bs-start').fill('15:40')
  await sheet.locator('#bs-end').fill('16:40')
  await sheet.locator('.seg .opts label').getByText('보호자 동행', { exact: true }).click()
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await expectText(main, /형제 동선이 겹쳐요/)
})

await step('찜 → 일정 추가 장소 목록 맨 위 노출', async () => {
  await nav.getByRole('link', { name: '학원 찾기' }).click()
  const want = (await main.locator('#results a.acad .nm').nth(2).innerText()).trim()
  await main.locator('#results a.acad').nth(2).click()
  // 주소가 바뀐 뒤 hashchange 렌더까지 기다린다(주소 변경만 기다리면 이전 화면 제목을 읽을 수 있음)
  await page.locator('.header h1', { hasText: want }).waitFor({ timeout: 4000 })
  const name = want
  await page.getByRole('button', { name: '찜하기' }).click()
  assert.equal(await page.getByRole('button', { name: '찜 해제' }).getAttribute('aria-pressed'), 'true')
  await nav.getByRole('link', { name: '시간표' }).click()
  await main.getByRole('button', { name: '첫째 일정 추가' }).click()
  await expectText(sheet, /찜·직접 추가한 곳/)
  assert.equal((await sheet.locator('.pick b').first().innerText()).trim(), name)
  await sheet.getByRole('button', { name: '닫기' }).click()
})

let acadUrl = ''
// flow: X>XB|지도 확대·이동 {leaflet-control-zoom-out}; X>XL|목록 크게 {목록 크게}; XL>X|지도 크게 {지도 크게}
await step('지도: 처음엔 아이 학교 주변 걸어서 15분 → 축소하면 목록이 늘어남 / 목록 크게 ↔ 지도 크게', async () => {
  await nav.getByRole('link', { name: '학원 찾기' }).click()
  await page.locator('#emap.leaflet-container').waitFor()
  await page.waitForTimeout(500)
  const num = async () => Number((await main.locator('#rescount').innerText()).replace(/\D/g, ''))
  const total = Number((await main.locator('#restotal').innerText()).match(/전체 (\d+)곳/)[1])
  assert.equal(await page.locator('path.pin').count(), total, '핀 수 = 전체 결과 수')
  assert.equal(await page.locator('path.base-pin').count(), 1, '기준점(아이 학교)')
  const first = await num()
  assert.ok(first > 0 && first < total, `처음엔 15분 반경만 ${first}/${total}`)
  // 지도 안 핀이 실제 크기로 그려졌는지(전역 svg 규칙에 눌려 1px로 몰린 버그 재발 방지)
  const drawn = await page.evaluate(() => { const m = document.querySelector('#emap').getBoundingClientRect(); return [...document.querySelectorAll('path.pin')].filter((p) => { const r = p.getBoundingClientRect(); return r.width >= 10 && r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom }).length })
  assert.ok(drawn >= first * 0.9, `지도 안 그려진 핀 ${drawn} / 목록 ${first}`)
  await page.locator('.leaflet-control-zoom-out').click(); await page.waitForTimeout(600)
  assert.ok((await num()) > first, '축소하면 목록이 늘어남')
  await page.locator('.leaflet-control-zoom-in').click(); await page.waitForTimeout(600)
  await main.getByRole('button', { name: '목록 크게' }).click()
  assert.match(await main.locator('#mapwrap').getAttribute('class'), /small/)
  await main.getByRole('button', { name: '지도 크게' }).click()
  assert.doesNotMatch(await main.locator('#mapwrap').getAttribute('class'), /small/)
})

// flow: X>XP|핀 누르기 {path.pin}; XP>XF|상세 보기 {상세 보기}; XF>X|뒤로 {goBack}
await step('지도 핀 누르기 → 카드 강조·동선·걸어서 약 N분 → 상세 보기 → 뒤로 오면 지도 위치·선택 유지', async () => {
  await page.locator('#emap').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const findPin = () => page.evaluate(() => { const m = document.querySelector('#emap').getBoundingClientRect(); return [...document.querySelectorAll('path.pin')].findIndex((p) => { const r = p.getBoundingClientRect(); if (!(r.width && r.left > m.left + 20 && r.right < m.right - 70 && r.top > m.top + 20 && r.bottom < m.bottom - 40)) return false; return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === p }) }) // 겹친 핀 중 맨 위(사용자가 실제로 누르게 되는 핀)
  let idx = await findPin()
  if (idx < 0) { await page.locator('.leaflet-control-zoom-out').click(); await page.waitForTimeout(500); idx = await findPin() }
  assert.ok(idx >= 0, '화면 안 핀')
  const before = await main.locator('#rescount').innerText()
  await page.locator('path.pin').nth(idx).click()
  await expectText(main.locator('#pinsel'), /걸어서 약 \d+분/)
  const name = (await main.locator('#pinsel b').first().innerText()).trim()
  assert.equal(await page.locator('path.route-line').count(), 1, '기준점 → 학원 동선')
  assert.equal(await main.locator('#results a.acad.hl').count(), 1, '목록 카드 강조')
  await main.locator('#pinsel').getByRole('link', { name: '상세 보기' }).click()
  await page.locator('.header h1', { hasText: name }).waitFor()
  await page.goBack()
  await page.locator('#emap.leaflet-container').waitFor()
  await page.waitForTimeout(500)
  assert.equal(await main.locator('#rescount').innerText(), before, '확대 상태 유지')
  await expectText(main.locator('#pinsel'), new RegExp(name.replace(/[()]/g, '.')))
  assert.equal(await page.locator('path.pin-on').count(), 1, '선택한 핀 유지')
})

// flow: 다니는중>다니는중|요일·시간 바꾸기 {요일·시간 바꾸기}
await step('다니는 곳 관리: 요일·시간 바꾸기(월·수·금 → 월·수, 13:20~14:40)', async () => {
  await nav.getByRole('link', { name: '시간표' }).click()
  await page.getByRole('link', { name: /^월/ }).click()
  await main.locator('[data-act="edit-block"]', { hasText: tkdName }).first().click()
  await sheet.getByRole('link', { name: /다니는 곳 관리/ }).click()
  await expectText(main, /다니는 일정/)
  await expectText(main, /다니는 중/)
  await main.getByRole('button', { name: '요일·시간 바꾸기' }).click()
  await sheet.locator('.seg .opts label').getByText('금', { exact: true }).click()
  await sheet.locator('#ee-start').fill('13:20')
  await sheet.locator('#ee-end').fill('14:40')
  await sheet.getByRole('button', { name: '바꾸기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await expectText(page.locator('#toast'), /월·수 13:20~14:40로 바꿨어요/)
  assert.equal(await main.locator('.fees li').count(), 2)
})

// flow: 다니는중>종료예정|그만두기(이번 달 말·날짜) {그만두기로 하기}
await step('그만두기: 이번 달 말까지 + 이유 → 다음 달 시간표에서 빠지고 빈 시간·후기 요청', async () => {
  await main.getByRole('button', { name: '그만두기', exact: true }).click()
  await sheet.locator('.seg .opts label').getByText('시간이 안 맞아요', { exact: true }).click()
  await sheet.getByRole('button', { name: '그만두기로 하기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  assert.match(await nowHash(), /view=next/)
  await expectText(main, /부터의 시간표예요/)
  assert.equal(await main.locator('.blk', { hasText: tkdName }).count(), 0, '다음 달엔 빠짐')
  await expectText(main, new RegExp(tkdName.replace(/[()]/g, '.') + ' 다녀본 경험을 남겨 주세요'))
  await page.getByRole('link', { name: '이번 주' }).click()
  await expectText(main.locator('.blk', { hasText: tkdName }).first(), /12월 31일까지|월 31일까지/)
})

// flow: 종료예정>다니는중|그만두기 취소 {그만두기 취소}
await step('그만두기 취소 → 다시 다니는 중', async () => {
  await main.locator('[data-act="edit-block"]', { hasText: tkdName }).first().click()
  await sheet.getByRole('link', { name: /다니는 곳 관리/ }).click()
  await expectText(main, /종료 예정/)
  await main.getByRole('button', { name: /그만두기 취소/ }).click()
  await expectText(main, /다니는 중/)
})

// flow: [*]>시작예정|다른 학원으로 바꾸기(새 학원) {이 학원으로 바꾸기}; 다니는중>종료예정|다른 학원으로 바꾸기(기존 학원) {이 학원으로 바꾸기}
await step('다른 학원으로 바꾸기: 대신 다닐 곳 찾기 → 다음 달 1일부터 → 다음 달 시간표 반영', async () => {
  await main.getByRole('link', { name: '다른 학원으로 바꾸기' }).click()
  await expectText(main, new RegExp(tkdName.replace(/[()]/g, '.') + ' 대신 다닐 곳 찾기'))
  const other = main.locator('#results a.acad').filter({ hasNotText: tkdName }).first()
  newName = (await other.locator('.nm').innerText()).trim()
  await other.click()
  await page.getByRole('button', { name: '이 학원으로 바꾸기' }).click()
  await sheet.getByRole('button', { name: '이 학원으로 바꾸기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  assert.match(await nowHash(), /view=next/)
  await expectText(main.locator('.blk', { hasText: newName }).first(), /1일부터/)
  assert.equal(await main.locator('.blk', { hasText: tkdName }).count(), 0)
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await expectText(main, /시작 예정/)
  await main.getByText(/그만둔 곳 \d/).click()
  await expectText(main, new RegExp('→ ' + newName.replace(/[()]/g, '.')))
})

// flow: F>G|후기 쓰기 {후기 쓰기}; G>H|아니요 {동네 인증하기}
await step('후기 쓰기 진입(미인증) → 동네 인증 안내', async () => {
  await nav.getByRole('link', { name: '학원 찾기' }).click()
  await main.locator('#results a.acad').first().click()
  acadUrl = await nowHash()
  await main.getByRole('link', { name: '후기 쓰기' }).click()
  await expectText(main, /먼저 동네 인증이 필요해요/)
  await main.getByRole('link', { name: '동네 인증하기' }).click()
  await expectText(main, /프로토타입 인증/)
})

// flow: H>I {인증하기}
await step('동네 인증: 틀린 코드 오류 → 맞는 코드(1234) → 후기 폼으로 복귀', async () => {
  assert.equal(await main.getByLabel('아이 학교').inputValue(), '서울금양초등학교', '아이 학교 미리 선택')
  await main.getByLabel('인증 코드').fill('0000')
  await main.getByRole('button', { name: '인증하기' }).click()
  await expectText(main, /인증 코드가 맞지 않아요/)
  await main.getByLabel('인증 코드').fill('1234')
  await main.getByRole('button', { name: '인증하기' }).click()
  await page.locator('#review-form').waitFor()
  await expectText(main, /금양 학부모 \d+\(으\)로 올라가요/)
})

await step('후기 빈 제출 → 오류 요약(링크 클릭 시 해당 항목으로 포커스)', async () => {
  await main.getByRole('button', { name: '후기 올리기' }).click()
  await expectText(main.locator('#rv-errsum'), /항목을 채워 주세요/)
  await main.locator('#rv-errsum').getByRole('link', { name: '영수증·수강증 사진' }).click()
  assert.equal(await page.evaluate(() => document.activeElement.id), 'rv-receipt')
})

// flow: I>F {후기 올리기}
await step('후기 작성·등록 → 상세에 후기·셔틀 정류장·혜택 표시', async () => {
  const f = main.locator('#review-form')
  const pickOpt = async (legend, label) => f.locator('fieldset', { hasText: legend }).getByText(label, { exact: true }).click()
  await pickOpt('다닌 기간', '3개월~1년')
  await pickOpt('초1·유아도 받아주나요?', '예')
  await pickOpt('셔틀이 있나요?', '예')
  await f.getByLabel('셔틀 정류장 (선택)').fill('금양초 정문')
  await pickOpt('기다릴 공간', '아니요')
  await pickOpt('보강', '모르겠어요')
  await pickOpt('선생님 교체', '드묾')
  await pickOpt('숙제량', '적당')
  await pickOpt('연락 응답', '빠름')
  await f.getByLabel('좋은 점').fill('브라우저 E2E 후기: 하교 시간에 맞춰 데리러 와요')
  await f.getByLabel(/영수증·수강증 사진/).setInputFiles({ name: 'receipt.png', mimeType: 'image/png', buffer: Buffer.from('89504e47', 'hex') })
  await f.getByLabel(/혜택을 받고 쓰는 후기/).check()
  await main.getByRole('button', { name: '후기 올리기' }).click()
  await expectText(main, /동네 후기/)
  await expectText(main, /브라우저 E2E 후기/)
  await expectText(main, /수강 인증 검토 중/)
  await expectText(main, /혜택을 받고 쓴 후기/)
  await expectText(main, /금양초 정문/)
  await expectText(main.locator('.review', { hasText: '브라우저 E2E 후기' }), /이 기기에만 저장/)
  await expectText(main, /출처: 이 학원 학부모 후기 \d+개의 다수결 \(수강 인증 검토 중 1개 포함\)/)
  assert.equal(await nowHash(), acadUrl)
})

await step('같은 학원 두 번째 후기 차단', async () => {
  await main.getByRole('link', { name: '후기 쓰기' }).click()
  await expectText(main, /이미 이 학원에 후기를 남기셨어요/)
  await page.getByRole('button', { name: '뒤로' }).click()
})

await step('신고 → 후기 즉시 가림', async () => {
  const mine = main.locator('.review', { hasText: '브라우저 E2E 후기' })
  await mine.getByRole('button', { name: '신고' }).click()
  await expectText(page.locator('#toast'), /신고했어요.*이 기기에서만/)
  assert.equal(await main.locator('.review', { hasText: '브라우저 E2E 후기' }).count(), 0)
  await expectText(main, /신고해서 가린 후기 1개/)
})

// flow: G>I|예 {후기 쓰기}
await step('인증된 상태에서 다른 학원 후기 쓰기 → 인증 없이 바로 후기 폼', async () => {
  await nav.getByRole('link', { name: '학원 찾기' }).click()
  const card = main.locator('#results a.acad').nth(4)
  const name = (await card.locator('.nm').innerText()).trim()
  await card.click()
  await page.locator('.header h1', { hasText: name }).waitFor()
  await main.getByRole('link', { name: '후기 쓰기' }).click()
  await page.locator('#review-form').waitFor({ timeout: 4000 })
  assert.equal(await main.getByText('먼저 동네 인증이 필요해요').count(), 0)
  await page.goBack()
})

// flow: 시작예정>다니는중|시작일이 되면 {setFixedTime}; 종료예정>끝남|마지막 날이 지나면 {setFixedTime}
await step('시계를 다음 달 2일로 → 바꾼 새 학원은 다니는 중, 기존 학원은 끝남(목록에서 빠지고 기록으로)', async () => {
  const now = new Date()
  await page.clock.setFixedTime(new Date(now.getFullYear(), now.getMonth() + 1, 2, 9, 0))
  await page.reload()
  await nav.getByRole('link', { name: '우리 가족' }).click()
  const row = main.locator('a.acad', { hasText: newName })
  await expectText(row, /다니는 중/)
  assert.equal(await main.locator('a.acad', { hasText: tkdName }).count(), 0, '끝난 곳은 다니는 곳 목록에서 빠짐')
  await nav.getByRole('link', { name: '시간표' }).click()
  await page.getByRole('link', { name: /^월/ }).click()
  assert.equal(await main.locator('.viewtabs').count(), 0, '예정된 변화가 없으면 이번 주/다음 달 전환 숨김')
  await expectText(main.locator('.blk', { hasText: newName }).first(), /월|셔틀|도보/)
  assert.equal(await main.locator('.blk', { hasText: tkdName }).count(), 0)
})

// flow: 끝남>[*]|그만둔 곳 기록 + 후기 요청 {그만둔 곳}
await step('끝난 학원: 시간표의 후기 요청 → 다음에 / 그만둔 곳 기록 → 후기 쓰기로 이동', async () => {
  await expectText(main, new RegExp(tkdName.replace(/[()]/g, '.') + ' 다녀본 경험을 남겨 주세요'))
  await main.getByRole('button', { name: '다음에' }).click()
  assert.equal(await main.getByText('다녀본 경험을 남겨 주세요').count(), 0)
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await main.getByText(/그만둔 곳 \d/).click()
  const h = main.locator('li', { hasText: tkdName }).filter({ hasText: '→' })
  await expectText(h, /시간이 안 맞아요|다른 곳으로 옮겨요/)
  await h.getByRole('link', { name: '후기' }).click()
  await page.locator('#review-form').waitFor({ timeout: 4000 })
  await page.locator('.header', { hasText: tkdName }).waitFor()
  await page.goBack()
})

// flow: 다니는중>끝남|그만두기(오늘부터) {오늘부터 빼기}
await step('그만두기(오늘부터 빼기) → 이번 주 시간표에서 바로 빠지고 기록 추가', async () => {
  await nav.getByRole('link', { name: '시간표' }).click()
  await page.getByRole('link', { name: /^월/ }).click()
  await main.locator('[data-act="edit-block"]', { hasText: newName }).first().click()
  await sheet.getByRole('link', { name: /다니는 곳 관리/ }).click()
  await main.getByRole('button', { name: '그만두기', exact: true }).click()
  await sheet.locator('.seg .opts label').getByText('오늘부터 빼기', { exact: true }).click()
  await sheet.getByRole('button', { name: '그만두기로 하기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  assert.doesNotMatch(await nowHash(), /view=next/)
  await expectText(page.locator('#toast'), /시간표에서 뺐어요/)
  assert.equal(await main.locator('.blk', { hasText: newName }).count(), 0)
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await expectText(main, /그만둔 곳 2/)
  await page.clock.setFixedTime(new Date()) // 이후 단계는 오늘 날짜로
  await page.reload()
})

await step('새로고침 후 상태 유지(아이 2명·일정·인증·찜)', async () => {
  const blocks = await blocksCount()
  await page.reload()
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await expectText(main, /첫째/)
  await expectText(main, /둘째/)
  await expectText(main, /\(으\)로 후기를 쓸 수 있어요/)
  assert.equal(await blocksCount(), blocks)
})

await step('뒤로가기(브라우저 history)로 이전 화면 복귀', async () => {
  await nav.getByRole('link', { name: '학원 찾기' }).click()
  await main.locator('#results a.acad').first().click()
  await page.goBack()
  await expectText(page.locator('.header h1'), /학원 찾기/)
})

await step('예시 가족 불러오기 → 월~금 시간표·경고 렌더', async () => {
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await main.getByRole('button', { name: '예시 가족 다시 불러오기' }).click()
  for (const d of ['월', '화', '수', '목', '금']) {
    await page.getByRole('link', { name: new RegExp('^' + d) }).click()
    await expectText(main, /첫째/)
    assert.ok(await main.locator('.tl li').count() >= 4, `${d}요일 타임라인`)
  }
})

await step('전체 초기화 → 첫 방문 시작 화면으로', async () => {
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await main.getByRole('button', { name: '모든 정보 지우고 처음부터 시작' }).click()
  await expectText(main, /하교부터 퇴근까지/)
  assert.match(await nowHash(), /#\/start/)
  assert.equal(await blocksCount(), 0)
})

// flow: A>B|시작하기 {시작하기}; B>T {카카오로 계속하기}; S4>S2|아이 한 명 더 {아이 한 명 더 등록}
await step('두 번째 여정: 카카오 로그인 → 아이 한 명 더(유치원생) → 다니는 곳 추가 → 완료에 두 아이', async () => {
  await page.getByRole('link', { name: '시작하기' }).click()
  await main.getByRole('button', { name: '카카오로 계속하기' }).click()
  await expectText(page.locator('.header'), /카카오 사용자로 로그인했어요/)
  await main.getByLabel('모두 동의해요').check()
  await page.getByRole('button', { name: '동의하고 시작' }).click()
  await page.getByRole('button', { name: '다음' }).click()                       // 1 동네
  await main.getByLabel(/아이를 뭐라고 부를까요/).fill('첫째')
  await page.getByRole('button', { name: '다음' }).click()                       // 2 아이
  await main.getByLabel('학교 이름 검색').fill('용산')
  await main.locator('#ob-schools li:not([hidden]) label').first().click()
  await page.getByRole('button', { name: '다음' }).click()                       // 3 학교
  await page.getByRole('button', { name: '아이 한 명 더 등록' }).click()         // 4 하교 → 아이 추가
  await expectText(page.locator('.header'), /2\/6 단계 · 2번째 아이/)
  await main.getByLabel(/아이를 뭐라고 부를까요/).fill('둘째')
  await main.locator('.seg .opts label').getByText('유치원 6세', { exact: true }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await main.getByLabel('유치원·어린이집 이름').fill('용산 병설유치원')
  await main.getByLabel('가장 가까운 초등학교').selectOption('서울용산초등학교')
  await page.getByRole('button', { name: '다음' }).click()
  assert.ok(await main.locator('.preset-row').nth(0).locator('input[type=radio][value="15:00"]').isChecked(), '유치원 하원 기본 15:00')
  await page.getByRole('button', { name: '다음' }).click()                       // 4 하원
  await page.getByRole('button', { name: '다음' }).click()                       // 5 맡을 수 있는 시각
  await main.getByRole('button', { name: '둘째가 다니는 곳 추가' }).click()
  await sheet.getByLabel('학원 이름 검색').fill('미술')
  await sheet.locator('[data-act="pick-place"]').first().click()
  assert.equal(await sheet.locator('#bs-start').inputValue(), '15:00', '하원 시각부터 제안')
  await sheet.getByRole('button', { name: '시간표에 넣기' }).click()
  await sheet.waitFor({ state: 'hidden' })
  await expectText(main, /둘째 · 월 15:00~16:00/)
  assert.match(await nowHash(), /#\/ob\/places/, '추가 후에도 6단계에 머묾')
  await page.getByRole('button', { name: '다 넣었어요' }).click()
  await expectText(main.locator('.card').nth(0), /첫째/)
  await expectText(main.locator('.card').nth(1), /둘째.*유치원 6세/)
})

await step('로그아웃해도 이 기기의 아이 정보 유지', async () => {
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await expectText(main, /카카오 사용자\(으\)로 로그인했어요/)
  await main.getByRole('button', { name: '로그아웃' }).click()
  await expectText(main, /시간표는 로그인해도 이 휴대폰에만 있어요/)
  assert.equal(await main.getByText(/기기를 바꿔도/).count(), 0)
  await expectText(main, /둘째/)
})

// flow: A>DEMO|예시로 둘러보기 {예시로 둘러보기}
await step('초기화 → 시작 화면 → 예시로 둘러보기 → 예시 가족 시간표', async () => {
  await main.getByRole('button', { name: '모든 정보 지우고 처음부터 시작' }).click()
  await expectText(main, /하교부터 퇴근까지/)
  await page.getByRole('button', { name: '예시로 둘러보기' }).click()
  await expectText(main, /첫째/)
  await expectText(main, /둘째/)
  assert.equal(await nav.isVisible(), true)
})

// flow: A>T|로그인 없이 시작 {로그인 없이 시작}
await step('초기화 → 로그인 없이 시작 → 약관(로그인 없이 시작해요) → 1/6', async () => {
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await main.getByRole('button', { name: '모든 정보 지우고 처음부터 시작' }).click()
  await page.getByRole('link', { name: '로그인 없이 시작' }).click()
  await expectText(page.locator('.header'), /로그인 없이 시작해요/)
  await main.getByLabel('모두 동의해요').check()
  await page.getByRole('button', { name: '동의하고 시작' }).click()
  await expectText(page.locator('.header'), /1\/6 단계/)
})

await step('시작 흐름 3/6에서 새로고침 → 같은 단계·입력 중인 아이 이름 유지', async () => {
  await page.getByRole('button', { name: '다음' }).click()
  await main.getByLabel(/아이를 뭐라고 부를까요/).fill('막내')
  await page.getByRole('button', { name: '다음' }).click()
  await expectText(page.locator('.header'), /3\/6 단계 · 막내/)
  await page.reload()
  await expectText(page.locator('.header'), /3\/6 단계 · 막내/)
  await page.goto(page.url().split('#')[0] + '#/')   // 홈으로 나갔다가
  await expectText(page.locator('.header'), /3\/6 단계/)   // 시작 흐름 단계로 되돌아옴
})

await step("'나중에 할게요' → 빈 시간표 → '아이 등록하기' → 2/6 단계로 이어짐", async () => {
  await page.getByRole('button', { name: '이전 단계' }).click()
  await expectText(page.locator('.header'), /2\/6 단계/)
  await page.getByRole('button', { name: '나중에 할게요' }).click()
  await expectText(main, /아이를 등록하면 빈 시간을 찾아드려요/)
  assert.equal(await nav.isVisible(), true)
  await main.getByRole('link', { name: '아이 등록하기' }).click()
  await expectText(page.locator('.header'), /2\/6 단계/)
})

await step('직접 접속: 잘못되거나 오래된 주소도 오류 없이 안내 + 나가는 길', async () => {
  const urls = ['#/academy/NOPE', '#/review/NOPE', '#/enroll/NOPE', '#/ob/school', '#/ob/done', '#/explore?replace=NOPE', '#/login?phone=code']
  const base = page.url().split('#')[0]
  for (const u of urls) {
    const p2 = await ctx.newPage()
    const errs2 = []
    p2.on('pageerror', (e) => errs2.push(e.message))
    p2.on('console', (m) => { if (m.type() === 'error' && !/pretendard|net::/i.test(m.text())) errs2.push(m.text()) })
    await p2.goto(base + u)
    await p2.waitForTimeout(150)
    const text = (await p2.locator('#main').innerText()).trim()
    assert.ok(text.length > 0, `${u}: 빈 화면`)
    const exits = await p2.locator('[data-act=back], [data-act=ob-back], #main a[href^="#/"], .tabbar:not([hidden]) a').count()
    assert.ok(exits > 0, `${u}: 나가는 길 없음`)
    assert.deepEqual(errs2, [], `${u}: 콘솔 오류`)
    // 화면별 의미 확인: 사실과 다른 안내나 막다른 입력이 없어야 함
    if (u === '#/ob/done') assert.ok(!/준비가 끝났어요/.test(text) && /아이 등록하기/.test(text), '아이 없이 완료 화면: 등록 안내')
    if (u === '#/review/NOPE') assert.equal(await p2.locator('#main a[href="#/explore"]').count(), 1, '없는 학원 후기: 학원 찾기 링크')
    if (u === '#/login?phone=code') {
      assert.equal(await p2.locator('#ph-num').getAttribute('readonly'), null, '번호 없이 인증번호 단계: 번호 입력 가능')
      assert.equal(await p2.locator('#ph-code').count(), 0)
    }
    await p2.close()
  }
})

await step('우리 가족: 귀가 시각 수정 → 시간표 머리말 반영 / 비우면 오류·저장 안 됨 → 되돌리기', async () => {
  const header = page.locator('.header')
  await page.goto(page.url().split('#')[0] + '#/family')
  await main.getByRole('button', { name: /예시 가족/ }).first().click()
  await nav.getByRole('link', { name: '우리 가족' }).click()
  const rt = main.locator('#return-form')
  await rt.getByRole('button', { name: '매일 같은 시각으로' }).click()
  await rt.locator('#rt-all').fill('19:00')
  await rt.getByRole('button', { name: '저장' }).click()
  await expectText(page.locator('#toast'), /빈 시간을 다시 계산했어요/)
  await nav.getByRole('link', { name: '시간표' }).click()
  await expectText(header, /엄마 귀가 오후 7:00/)
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await rt.locator('#rt-all').fill('')
  await rt.getByRole('button', { name: '저장' }).click()
  await expectText(rt.locator('#rt-err'), /귀가 시각을 넣어 주세요/)
  assert.equal(await rt.locator('#rt-all').getAttribute('aria-invalid'), 'true')
  await nav.getByRole('link', { name: '시간표' }).click()
  await expectText(header, /엄마 귀가 오후 7:00/)
  await nav.getByRole('link', { name: '우리 가족' }).click()
  await rt.locator('#rt-all').fill('18:30')
  await rt.getByRole('button', { name: '저장' }).click()
  await nav.getByRole('link', { name: '시간표' }).click()
  await expectText(header, /엄마 귀가 오후 6:30/)
})

await step('전 과정 콘솔 오류 0건', async () => { assert.deepEqual(errors, []) })

await page.screenshot({ path: join(SHOTS, 'END.png') })
await browser.close()
server.close()
console.log(`\n브라우저 E2E 통과: ${n}단계`)
