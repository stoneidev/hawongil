// 실제 브라우저(Chromium) UI 점검: 화면 상태 × 뷰포트마다 스크린샷 + 레이아웃 자동 검사.
// 실행: node tools/ui_check.mjs   (위반 있으면 exit 1)   스크린샷: tools/screens/
import { chromium } from 'playwright'
import { serve } from './serve.mjs'
import { mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const OUT = join(HERE, 'screens')
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const VIEWPORTS = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
]

/** 화면 상태 정의: setup(page)로 그 상태를 만든다. dialog=true면 열린 바텀시트를 검사 */
const STATES = [
  { id: '00-start', setup: async (p) => p.goto(url('#/')) },
  { id: '00-login', setup: async (p) => p.goto(url('#/login')) },
  { id: '00-login-code', setup: async (p) => { await p.goto(url('#/login?phone=num')); await p.fill('#ph-num', '010-1234-5678'); await p.click('#phone-form button[type=submit]'); await p.waitForSelector('#ph-code') } },
  { id: '00-terms-error', setup: async (p) => { await p.goto(url('#/terms')); await p.click('#terms-form button[type=submit]') } },
  { id: '00-ob-area', setup: async (p) => onboardTo(p, 'area') },
  { id: '00-ob-child', setup: async (p) => onboardTo(p, 'child') },
  { id: '00-ob-school', setup: async (p) => onboardTo(p, 'school') },
  { id: '00-ob-kinder', setup: async (p) => onboardTo(p, 'school', 'k6') },
  { id: '00-ob-dismissal', setup: async (p) => onboardTo(p, 'dismissal') },
  { id: '00-ob-dismissal-custom', setup: async (p) => { await onboardTo(p, 'dismissal'); await p.locator('.preset-row').nth(2).getByText('직접', { exact: true }).click() } },
  { id: '00-ob-care', setup: async (p) => onboardTo(p, 'care') },
  { id: '00-ob-places', setup: async (p) => onboardTo(p, 'places') },
  { id: '00-ob-done', setup: async (p) => { await onboardTo(p, 'places'); await p.click('[data-act=ob-finish]') } },
  { id: '20-enroll', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.waitForSelector('text=다니는 일정') } },
  { id: '21-sheet-enroll-edit', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('[data-act=enroll-edit]') } },
  { id: '22-sheet-quit', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('[data-act=quit]') } },
  { id: '23-schedule-next-after-quit', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('[data-act=quit]'); await p.click('#sheet .sheet-f button'); await p.waitForURL(/view=next/) } },
  { id: '24-replace-explore', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('text=다른 학원으로 바꾸기') } },
  { id: '25-sheet-switch', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('text=다른 학원으로 바꾸기'); await p.locator('#results a.acad').nth(1).click(); await p.getByRole('button', { name: '이 학원으로 바꾸기' }).click() } },
  { id: '26-family-enrollments', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click(); await p.locator('#sheet a', { hasText: '다니는 곳 관리' }).click(); await p.click('[data-act=quit]'); await p.click('#sheet .sheet-f button'); await p.waitForURL(/view=next/); await p.goto(url('#/family')); await p.click('summary') } },
  { id: '01-empty-schedule', setup: async (p) => { await onboardTo(p, 'child'); await p.click('[data-act=ob-later]') } },
  { id: '02-schedule-mon', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')) } },
  { id: '03-schedule-tue', setup: async (p) => { await demo(p); await p.goto(url('#/?day=tue')) } },
  { id: '04-schedule-wed', setup: async (p) => { await demo(p); await p.goto(url('#/?day=wed')) } },
  { id: '05-explore', setup: async (p) => { await demo(p); await p.goto(url('#/explore')) } },
  { id: '06-explore-fill', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('.gap a').first().click() } },
  { id: '07-academy-fill', setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('.gap a').first().click(); await p.locator('#results a.acad').first().click() } },
  { id: '08-academy-reviews', setup: async (p) => { await demo(p); const id = await seededAcademy(p); await p.goto(url('#/academy/' + encodeURIComponent(id))) } },
  { id: '09-sheet-place', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="add-block"]').first().click() } },
  { id: '10-sheet-detail', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="add-block"]').first().click(); await p.locator('[data-act="pick-place"]').first().click() } },
  { id: '11-sheet-edit-block', dialog: true, setup: async (p) => { await demo(p); await p.goto(url('#/?day=mon')); await p.locator('[data-act="edit-block"]').first().click() } },
  { id: '12-sheet-child', dialog: true, setup: async (p) => { await p.goto(url('#/family')); await p.locator('[data-act="child"]').first().click() } },
  { id: '13-sheet-child-perday', dialog: true, setup: async (p) => { await p.goto(url('#/family')); await p.locator('[data-act="child"]').first().click(); await p.locator('#sheet [data-act="toggle-perday"]').click() } },
  { id: '14-verify', setup: async (p) => { await demo(p); await p.goto(url('#/verify')) } },
  { id: '15-review-form', setup: async (p) => { await demo(p); await login(p); const id = await seededAcademy(p); await p.goto(url('#/review/' + encodeURIComponent(id))); await p.waitForSelector('#review-form') } },
  { id: '16-review-errors', setup: async (p) => { await demo(p); await login(p); const id = await seededAcademy(p); await p.goto(url('#/review/' + encodeURIComponent(id))); await p.locator('#review-form button[type=submit]').click() } },
  { id: '17-family', setup: async (p) => { await demo(p); await p.goto(url('#/family')) } },
  { id: '18-family-empty', setup: async (p) => p.goto(url('#/family')) },
]

let BASE = ''
const url = (hash) => BASE + '/index.html' + hash
async function demo(p) {
  await p.goto(url('#/start'))
  await p.locator('[data-act="demo"]').first().click()
  await p.waitForFunction(() => document.querySelector('.kid-head'))
}
/** 실제 화면 흐름으로 시작 단계를 진행해 원하는 단계에서 멈춘다 */
async function onboardTo(p, stop, grade = 'e1') {
  await p.goto(url('#/start'))
  await p.click('text=로그인 없이 시작')
  await p.click('#terms-all')
  await p.click('#terms-form button[type=submit]')
  if (stop === 'area') return
  await p.click('#ob-form button[type=submit]')
  if (stop === 'child') return
  await p.fill('#ob-name', '첫째')
  await p.locator('.seg .opts label').getByText(grade === 'k6' ? '유치원 6세' : '초등 1학년', { exact: true }).click()
  await p.click('#ob-form button[type=submit]')
  if (stop === 'school') return
  await p.locator('#ob-schools label').first().click()
  await p.click('#ob-form button[type=submit]')
  if (stop === 'dismissal') return
  await p.click('#ob-form button[value=next]')
  if (stop === 'care') return
  await p.click('#ob-form button[type=submit]')
}
async function login(p) {
  // 실제 화면 흐름으로 인증(앱은 상태를 메모리에 들고 있으므로 localStorage 직접 수정은 반영되지 않는다)
  await p.goto(url('#/verify'))
  await p.selectOption('#v-school', { index: 1 })
  await p.fill('#v-code', '1234')
  await p.click('#verify-form button[type=submit]')
  await p.waitForFunction(() => !location.hash.includes('verify'))
}
// 예시 후기가 달린 학원(첫 번째 찜 = 태권도)
const seededAcademy = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('hawongil:proto:v1')).favorites[0])

/** 브라우저 안에서 실행되는 레이아웃 검사 */
function inspect({ dialog }) {
  const v = []
  const W = window.innerWidth, H = window.innerHeight
  const root = dialog ? document.querySelector('#sheet') : document.body
  const visible = (el) => {
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return false
    const cs = getComputedStyle(el)
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false
    if (el.closest('[hidden]')) return false
    if (el.closest('.sr-only')) return false
    return true
  }
  const inHScroller = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX
      if (ox === 'auto' || ox === 'scroll') return true
    }
    return false
  }
  const label = (el) => {
    const t = (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.id || el.tagName).trim().replace(/\s+/g, ' ')
    return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${t.slice(0, 30)}"`
  }

  // (a) 가로 스크롤 (원인 요소도 함께)
  if (document.documentElement.scrollWidth > W + 1) {
    let widest = null
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect()
      if (r.right > W + 1 && (!widest || r.right > widest.r.right)) widest = { el, r }
    }
    v.push(`가로 스크롤 발생: scrollWidth ${document.documentElement.scrollWidth} > ${W}${widest ? ' ← ' + label(widest.el) + ` right ${Math.round(widest.r.right)}` : ''}`)
  }

  // (f) 아이콘 크기 이상 (크기 지정 누락 시 svg가 300px 이상으로 커짐)
  for (const svg of root.querySelectorAll('svg')) {
    if (!visible(svg) || svg.closest('.leaflet-container')) continue // 지도 그림판은 아이콘이 아님
    const r = svg.getBoundingClientRect()
    if (r.width > 40 || r.height > 40) { v.push(`아이콘이 비정상적으로 큼: ${label(svg.parentElement)} 안 svg ${Math.round(r.width)}×${Math.round(r.height)}`); break }
  }

  // (g) 글자가 세로로 쌓임 (폭이 좁아 한 글자씩 줄바꿈)
  for (const el of root.querySelectorAll('p, span, b, h1, h2, h3, a, button, li, dd')) {
    if (!visible(el)) continue
    const t = el.textContent.trim()
    if (t.length < 4) continue
    const r = el.getBoundingClientRect()
    const lh = parseFloat(getComputedStyle(el).lineHeight) || 24
    if (r.width < 40 && r.height > lh * 3) { v.push(`글자가 세로로 쌓임: ${label(el)} (${Math.round(r.width)}×${Math.round(r.height)})`); break }
  }

  // (c) 뷰포트 밖으로 넘친 요소
  for (const el of root.querySelectorAll('*')) {
    if (!visible(el) || inHScroller(el) || el.closest('.leaflet-container')) continue // 지도는 바깥 타일을 미리 깔고 테두리에서 잘라 보여줌(가로 스크롤 검사는 그대로)
    const r = el.getBoundingClientRect()
    if (r.right > W + 1 || r.left < -1) { v.push(`뷰포트 밖으로 넘침: ${label(el)} (left ${Math.round(r.left)}, right ${Math.round(r.right)})`); break }
  }

  // (d) 터치 대상 44px
  const targets = new Set()
  for (const el of root.querySelectorAll('button, a[href], select, input:not([type=hidden]), textarea, summary')) {
    if (dialog === false && el.closest('dialog')) continue
    let t = el
    if (el.matches('input[type=radio], input[type=checkbox]')) t = el.closest('label') || el
    if (el.matches('a') && getComputedStyle(el).display === 'inline' && el.closest('p, li, dd')) continue // 문장 속 인라인 링크 예외(WCAG 2.5.8)
    if (el.id === 'skip') continue
    if (el.closest('.leaflet-control-attribution')) continue // 지도 출처 표기 속 글줄 링크(WCAG 2.5.8 인라인 예외)
    targets.add(t)
  }
  for (const t of targets) {
    if (!visible(t)) continue
    const r = t.getBoundingClientRect()
    if (r.height < 43.5 || r.width < 43.5) v.push(`터치 대상 44px 미만: ${label(t)} (${Math.round(r.width)}×${Math.round(r.height)})`)
  }

  // (e) 고정 바에 가려지는 마지막 콘텐츠 (페이지 맨 아래까지 스크롤한 상태에서)
  if (!dialog) {
    window.scrollTo(0, document.documentElement.scrollHeight)
    const bars = [...document.querySelectorAll('.tabbar, .sticky-cta, .ob-footer')].filter(visible)
    const barTop = Math.min(...bars.map((b) => b.getBoundingClientRect().top))
    const main = document.querySelector('#main')
    let last = null
    // 실제 내용(글자·버튼·입력·아이콘)만 본다: 바깥 상자의 padding 영역은 가려져도 문제가 아니다
    for (const el of main.querySelectorAll('p, span, b, h1, h2, h3, a, button, input, select, textarea, li, dd, dt, svg, label')) {
      if (!visible(el) || el.closest('.sticky-cta, .ob-footer')) continue
      const r = el.getBoundingClientRect()
      if (!last || r.bottom > last.r.bottom) last = { el, r }
    }
    if (last && last.r.bottom > barTop + 1) v.push(`하단 고정 바가 마지막 콘텐츠를 가림: ${label(last.el)} bottom ${Math.round(last.r.bottom)} > bar top ${Math.round(barTop)}`)
  } else {
    const d = document.querySelector('#sheet')
    if (!d.open) v.push('바텀시트가 열리지 않음')
    else {
      const r = d.getBoundingClientRect()
      if (r.top < -1 || r.bottom > H + 1 || r.left < -1 || r.right > W + 1) v.push(`바텀시트가 화면 밖: top ${Math.round(r.top)} bottom ${Math.round(r.bottom)} (H ${H})`)
      const f = d.querySelector('.sheet-f')
      if (f) { const fr = f.getBoundingClientRect(); if (fr.bottom > H + 1 || fr.top < 0) v.push(`바텀시트 하단 버튼이 화면 밖: ${Math.round(fr.top)}~${Math.round(fr.bottom)}`) }
      const h = d.querySelector('.sheet-h')
      if (h && h.getBoundingClientRect().top < -1) v.push('바텀시트 제목줄이 화면 위로 잘림')
    }
  }

  // 텍스트가 상자 밖으로 잘리는지(가로)
  for (const el of root.querySelectorAll('.btn, .chip, .badge, .seg label, .tabbar a, .daytabs a')) {
    if (!visible(el) || el.classList.contains('truncate')) continue
    if (el.scrollWidth > el.clientWidth + 2) v.push(`텍스트가 잘림: ${label(el)} (${el.scrollWidth} > ${el.clientWidth})`)
  }
  return v
}

const { server, base } = await serve(process.env.PROTO_DIR || join(HERE, '..', 'prototype'))
BASE = base
const browser = await chromium.launch()
const report = []
let total = 0
for (const vp of VIEWPORTS) {
  for (const st of STATES) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 2, isMobile: vp.name === 'phone', hasTouch: true, locale: 'ko-KR' })
    const page = await ctx.newPage()
    const errs = []
    page.on('console', (m) => { if (m.type() === 'error' && !/pretendard|ERR_INTERNET|net::/i.test(m.text())) errs.push('console.error: ' + m.text()) })
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message))
    let v = []
    try {
      await st.setup(page)
      await page.waitForTimeout(350) // 바텀시트 애니메이션(220ms) 종료 대기
      await page.evaluate(() => { document.querySelector('#toast').innerHTML = '' }) // 일시적인 토스트는 스크린샷·검사에서 제외
      const file = join(OUT, `${st.id}-${vp.name}.png`)
      // 무한 반복 애니메이션(빈 시간 깜박임 등) 때문에 가끔 촬영이 시간 초과되어, 애니메이션을 멈추고 한 번 재시도한다
      const shot = () => page.screenshot({ path: file, fullPage: !st.dialog, animations: 'disabled', timeout: 45000 })
      try { await shot() } catch { await page.waitForTimeout(500); await shot() }
      v = await page.evaluate(inspect, { dialog: !!st.dialog })
    } catch (e) {
      v.push('상태 만들기 실패: ' + e.message.split('\n')[0])
    }
    v.push(...errs)
    total += v.length
    report.push({ state: st.id, viewport: vp.name, violations: v })
    await ctx.close()
  }
}
await browser.close()
server.close()

for (const r of report) {
  const mark = r.violations.length ? '✘' : '✔'
  console.log(`${mark} ${r.state} [${r.viewport}]${r.violations.length ? '' : ' OK'}`)
  for (const x of r.violations) console.log('    - ' + x)
}
console.log(`\n화면 ${report.length}개 (상태 ${STATES.length} × 뷰포트 ${VIEWPORTS.length}), 위반 ${total}건, 스크린샷: tools/screens/`)
process.exit(total ? 1 : 0)
