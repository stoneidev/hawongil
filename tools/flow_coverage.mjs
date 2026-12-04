// 흐름도 ↔ E2E 대조: design/flow.md 의 mermaid 화살표가 tools/e2e_browser.mjs 단계로 모두 검증되는지 확인한다.
// - 화살표 id: `출발>도착|라벨` (라벨 없으면 `출발>도착`). flowchart 는 노드 id, stateDiagram 은 상태 이름.
// - E2E 쪽 표시: step 바로 위에 `// flow: id1 {트리거}; id2 {트리거}` 주석
//   트리거 = 그 화살표를 일으키는 버튼·동작 글자. 단계 본문(다음 step 전까지)에 그대로 있어야 '검증'으로 센다
//   (리뷰에서 표시가 결과만 확인하는 옆 단계에 붙어 있던 일이 있어, 트리거가 본문에 없으면 실패로 처리)
// 실행: node tools/flow_coverage.mjs   (미검증 있으면 exit 1)  결과: design/flow-coverage.md
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const md = readFileSync(join(ROOT, 'design', 'flow.md'), 'utf8')
const e2e = readFileSync(process.env.E2E_FILE || join(ROOT, 'tools', 'e2e_browser.mjs'), 'utf8')

// ── 1. mermaid 화살표 추출 ──
const blocks = [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => m[1])
const edges = []        // { id, from, to, label, fromName, toName, diagram }
const names = {}        // 노드 id → 표시 이름
const clean = (s) => s.replace(/<br\/?>/g, ' ').replace(/\s+/g, ' ').trim()
for (const b of blocks) {
  const isState = /^\s*stateDiagram/m.test(b)
  for (const raw of b.split('\n')) {
    const line = raw.trim()
    if (isState) {
      const m = /^(\[\*\]|[^\s:]+)\s*-->\s*(\[\*\]|[^\s:]+)\s*(?::\s*(.+))?$/.exec(line)
      if (m) edges.push({ from: m[1], to: m[2], label: (m[3] || '').trim(), diagram: 'state' })
      continue
    }
    // flowchart: A[이름] -->|라벨| B[이름]   또는  A --> B
    const node = String.raw`([A-Za-z][\w]*)(?:\[([^\]]*)\]|\{([^}]*)\})?`
    const m = new RegExp(`^${node}\\s*-->\\s*(?:\\|([^|]*)\\|\\s*)?${node}$`).exec(line)
    if (!m) continue
    const [, a, an1, an2, label, bId, bn1, bn2] = m
    if (an1 || an2) names[a] = clean(an1 || an2)
    if (bn1 || bn2) names[bId] = clean(bn1 || bn2)
    edges.push({ from: a, to: bId, label: (label || '').trim(), diagram: 'flow' })
  }
}
for (const e of edges) {
  e.id = `${e.from}>${e.to}${e.label ? '|' + e.label : ''}`
  e.fromName = e.diagram === 'flow' ? names[e.from] || e.from : e.from
  e.toName = e.diagram === 'flow' ? names[e.to] || e.to : e.to
}

// ── 2. E2E 단계의 // flow: 주석 수집 ──
const steps = []        // { n, title, ids, refs: [{id, trigger}], body }
let n = 0, pending = [], cur = null
const badRefs = []
for (const line of e2e.split('\n')) {
  const f = /^\/\/\s*flow:\s*(.+)$/.exec(line.trim())
  if (f) {
    for (const part of f[1].split(';').map((x) => x.trim()).filter(Boolean)) {
      const m = /^(.+?)\s*\{(.+)\}$/.exec(part)
      pending.push(m ? { id: m[1].trim(), trigger: m[2].trim() } : { id: part, trigger: null })
    }
    continue
  }
  const s = /^await step\((['"`])(.+?)\1/.exec(line.trim())
  if (s) {
    n++
    cur = { n, title: s[2], refs: pending, body: '' }
    steps.push(cur)
    pending = []
  }
  if (cur) cur.body += line + '\n'
}
// 트리거는 '동작 줄'(클릭·입력·선택·파일·시계 이동)에 있어야 한다 — 확인(assert/expectText) 줄의 문구는 결과일 뿐 원인이 아니다
const ACTION = /\.(click|dblclick|check|uncheck|fill|selectOption|setInputFiles|press|tap|goBack)\(|clock\.setFixedTime\(/
for (const st of steps) {
  const actionLines = st.body.split('\n').slice(1).filter((l) => ACTION.test(l)) // 제목 줄 제외
  const ok = (r) => r.trigger && actionLines.some((l) => l.includes(r.trigger))
  for (const r of st.refs) {
    if (!r.trigger) badRefs.push(`${st.n}. ${st.title} → "${r.id}": 트리거 {..} 없음`)
    else if (!ok(r)) badRefs.push(`${st.n}. ${st.title} → "${r.id}": 트리거 "${r.trigger}"가 동작(클릭·입력) 줄에 없음`)
  }
  st.ids = st.refs.filter(ok).map((r) => r.id)
}
const known = new Set(edges.map((e) => e.id))
const unknownRefs = steps.flatMap((s) => s.refs.filter((r) => !known.has(r.id)).map((r) => `${s.n}. ${s.title} → "${r.id}"`))

// ── 3. 대조 ──
const rows = edges.map((e) => ({ ...e, by: steps.filter((s) => s.ids.includes(e.id)) }))
const missing = rows.filter((r) => !r.by.length)

const out = []
out.push('# 흐름도 ↔ E2E 대조표', '', `> 자동 생성: \`node tools/flow_coverage.mjs\` — design/flow.md 의 mermaid 화살표 ${rows.length}개를 tools/e2e_browser.mjs 단계(${steps.length}개)의 \`// flow:\` 주석과 대조`, '')
out.push(`**결과: 검증 ${rows.length - missing.length} / ${rows.length}, 미검증 ${missing.length}**`, '')
for (const diagram of ['flow', 'state']) {
  out.push(diagram === 'flow' ? '## 1장 전체 흐름 (flowchart)' : '## 5장 다니는 동안 (stateDiagram)', '', '| 화살표 | 검증하는 E2E 단계 | 상태 |', '|---|---|---|')
  for (const r of rows.filter((x) => x.diagram === diagram)) {
    out.push(`| ${r.fromName} → ${r.toName}${r.label ? ` (${r.label})` : ''} | ${r.by.map((s) => `${s.n}. ${s.title}`).join('<br>') || '—'} | ${r.by.length ? '✅' : '❌ 미검증'} |`)
  }
  out.push('')
}
if (unknownRefs.length) out.push('## 흐름도에 없는 화살표를 가리키는 주석', '', ...unknownRefs.map((x) => `- ${x}`), '')
if (badRefs.length) out.push('## 트리거가 맞지 않는 표시 (검증으로 세지 않음)', '', ...badRefs.map((x) => `- ${x}`), '')
if (!process.env.E2E_FILE) writeFileSync(join(ROOT, 'design', 'flow-coverage.md'), out.join('\n'))

for (const r of rows) console.log(`${r.by.length ? '✔' : '✘'} ${r.id}${r.by.length ? `  ← ${r.by.map((s) => s.n).join(',')}` : ''}`)
if (unknownRefs.length) console.log('\n흐름도에 없는 id를 가리키는 주석:\n  ' + unknownRefs.join('\n  '))
if (badRefs.length) console.log('\n트리거가 맞지 않는 표시:\n  ' + badRefs.join('\n  '))
console.log(`\n화살표 ${rows.length}개 중 검증 ${rows.length - missing.length}, 미검증 ${missing.length}  → design/flow-coverage.md`)
process.exit(missing.length || unknownRefs.length || badRefs.length ? 1 : 0)
