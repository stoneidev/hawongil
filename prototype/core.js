/* 하원길 핵심 로직 (화면과 분리된 순수 함수). 브라우저: window.Core / Node 테스트: require('./core.js') */
;(function (root) {
  'use strict'

  const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri']
  const DAY_LABEL = { mon: '월', tue: '화', wed: '수', thu: '목', fri: '금' }
  const GRADE_LABEL = {
    k5: '유치원 5세', k6: '유치원 6세', k7: '유치원 7세',
    e1: '초등 1학년', e2: '초등 2학년', e3: '초등 3학년', e4: '초등 4학년', e5: '초등 5학년', e6: '초등 6학년',
  }
  const ARRIVAL_LABEL = { walk: '도보', shuttle: '셔틀', guardian: '보호자 동행' }
  const CATEGORY_LABEL = {
    sports: '태권도·체육', english: '영어', music: '음악', art: '미술', dance: '발레·무용', math: '수학',
    reading: '독서·논술', tutoring: '보습', coding: '코딩', etc: '기타', adult: '성인', study_room: '독서실',
  }
  const KID_CATEGORIES = ['sports', 'english', 'music', 'art', 'dance', 'math', 'reading', 'tutoring', 'coding', 'etc']

  /** 이 시간(분) 이하의 빈 시간은 이동·대기 여유로 보고 경고하지 않는다. */
  const SLACK_MIN = 10
  /** 셔틀은 앞 장소에서 태워 가므로 최대 이 시간까지 탑승(학원이 아이를 맡는 시간)으로 본다. */
  const SHUTTLE_MAX_MIN = 30

  // ── time ──
  function toMin(t) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim())
    if (!m) throw new Error('잘못된 시각 형식: ' + t)
    return Number(m[1]) * 60 + Number(m[2])
  }
  const pad = (n) => String(n).padStart(2, '0')
  const fromMin = (min) => pad(Math.floor(min / 60)) + ':' + pad(min % 60)
  function durationLabel(min) {
    const h = Math.floor(min / 60), m = min % 60
    return h && m ? `${h}시간 ${m}분` : h ? `${h}시간` : `${m}분`
  }
  function clockLabel(t) {
    const min = toMin(t), h = Math.floor(min / 60), m = min % 60
    return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${pad(m)}`
  }
  function wonLabel(n) {
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '만원'
    return n.toLocaleString('ko-KR') + '원'
  }

  // ── geo ──
  function distanceM(a, b) {
    const rad = Math.PI / 180
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
    return 2 * 6371000 * Math.asin(Math.sqrt(h))
  }
  /** 어린이 도보(분): 직선거리×1.3(도로 우회)÷분당 60m + 건널목 여유 2분. 화면엔 항상 '약'을 붙인다. */
  function walkMinutes(a, b) {
    const d = distanceM(a, b)
    return d < 30 ? 0 : Math.ceil((d * 1.3) / 60) + 2
  }
  const distanceLabel = (m) => (m < 1000 ? Math.round(m / 10) * 10 + 'm' : (m / 1000).toFixed(1) + 'km')

  // ── academy helpers ──
  /** 학년 적합성: 과정명에 초등/유아 단서 → fit, 중·고 단서만 → no, 단서 없음 → unknown(예체능 대부분) */
  function gradeFit(a, grade) {
    if (a.category === 'adult' || a.category === 'study_room') return 'no'
    if (!grade) return 'unknown'
    const want = grade[0] === 'k' ? 'kinder' : 'elem'
    if (a.grades.includes(want)) return 'fit'
    if (a.grades.length > 0 && a.grades.every((g) => g === 'middle_high')) return 'no'
    return 'unknown'
  }
  function feeRange(a) {
    if (!a.fees.length) return null
    const v = a.fees.map((f) => f.amount)
    return [Math.min(...v), Math.max(...v)]
  }

  // ── schedule engine ──
  /**
   * 한 아이의 하루(하교 → 학원들 → 보호자 귀가)를 분석한다.
   * error: 겹침, 하교 전 수업, 잘못된 시각 / warning: 도보 이동 부족, 빈 시간, 귀가까지 공백
   */
  function analyzeDay(child, day, allBlocks, returnTime, lookup) {
    const dismissal = toMin(child.dismissal[day])
    const home = toMin(returnTime)
    const schoolPlace = { name: child.schoolName || '학교', loc: child.schoolLoc }
    const issues = []
    const segments = [{ kind: 'dismissal', at: dismissal, place: schoolPlace }]

    const blocks = allBlocks
      .filter((b) => b.childId === child.id && b.day === day)
      .map((b) => ({ b, start: toMin(b.start), end: toMin(b.end), place: lookup(b.placeId) || { name: '(삭제된 장소)', loc: null } }))
      .sort((x, y) => x.start - y.start || x.end - y.end)

    let cursor = dismissal, cursorPlace = schoolPlace, covered = 0, hadBlock = false

    for (const { b, start, end, place } of blocks) {
      if (end <= start) {
        issues.push({ kind: 'invalid_time', severity: 'error', blockId: b.id, message: `${place.name}: 끝나는 시각이 시작 시각보다 빨라요.` })
        continue
      }
      if (start < dismissal) {
        issues.push({ kind: 'before_dismissal', severity: 'error', blockId: b.id, message: `${place.name} 수업(${b.start})이 하교·하원 시각(${child.dismissal[day]})보다 빨라요.` })
      }
      if (hadBlock && start < cursor) {
        issues.push({ kind: 'overlap', severity: 'error', blockId: b.id, message: `${place.name} 수업이 앞 일정(${cursorPlace.name}, ${fromMin(cursor)}까지)과 겹쳐요.` })
      }

      const gapStart = Math.max(cursor, dismissal)
      const available = start - gapStart
      const travel = b.arrival === 'shuttle' ? null : cursorPlace.loc && place.loc ? walkMinutes(cursorPlace.loc, place.loc) : null

      if (available >= 0) {
        if (b.arrival === 'walk' && travel !== null && travel > available) {
          issues.push({ kind: 'tight_move', severity: 'warning', blockId: b.id, message: `${cursorPlace.name} → ${place.name}: 걸어서 약 ${travel}분인데 여유가 ${available}분뿐이에요.` })
        }
        // 도보: 추정 이동시간만 채움. 셔틀: 최대 30분 탑승. 보호자 동행: 보호자가 함께 있으므로 전부.
        const moveMin = b.arrival === 'guardian' ? available
          : b.arrival === 'shuttle' ? Math.min(available, SHUTTLE_MAX_MIN)
          : Math.min(available, travel || 0)
        if (moveMin > 0 || b.arrival !== 'walk') segments.push({ kind: 'move', from: gapStart, to: gapStart + moveMin, travel, arrival: b.arrival })
        const idle = available - moveMin
        if (idle > SLACK_MIN) {
          segments.push({ kind: 'gap', from: gapStart + moveMin, to: start, after: cursorPlace })
          issues.push({
            kind: 'gap', severity: 'warning',
            message: `${fromMin(gapStart + moveMin)}~${b.start} ${idle}분이 비어요. 아이가 혼자 기다려야 해요.`,
            fill: { from: fromMin(gapStart + moveMin), to: b.start, near: cursorPlace.loc || place.loc },
          })
        }
        covered += moveMin
      }

      segments.push({ kind: 'block', block: b, start, end, place })
      const effStart = Math.max(start, cursor, dismissal), effEnd = Math.min(end, home)
      if (effEnd > effStart) covered += effEnd - effStart
      if (end > cursor) { cursor = end; cursorPlace = place }
      hadBlock = true
    }

    const lastFree = Math.max(cursor, dismissal)
    if (home - lastFree > SLACK_MIN) {
      segments.push({ kind: 'gap', from: lastFree, to: home, after: cursorPlace })
      issues.push({
        kind: 'uncovered_end', severity: 'warning',
        message: `${fromMin(lastFree)}~${returnTime} ${home - lastFree}분 동안 아이를 맡아줄 곳이 없어요.`,
        fill: { from: fromMin(lastFree), to: returnTime, near: cursorPlace.loc },
      })
    }
    segments.push({ kind: 'home', at: home })
    const windowMin = Math.max(0, home - dismissal)
    return { childId: child.id, day, segments, issues, coveredMin: Math.min(covered, windowMin), windowMin }
  }

  /** 형제 충돌: 거의 같은 시각(20분 이내)에 서로 다른 곳으로 '보호자 동행'이 필요하면 경고 */
  function siblingConflicts(day, blocks, lookup, childName) {
    const g = blocks.filter((b) => b.day === day && b.arrival === 'guardian').map((b) => ({ b, start: toMin(b.start) }))
    const out = []
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      const x = g[i], y = g[j]
      if (x.b.childId === y.b.childId || x.b.placeId === y.b.placeId) continue
      if (Math.abs(x.start - y.start) < 20) {
        out.push({ kind: 'overlap', severity: 'warning', message:
          `${childName(x.b.childId)}(${(lookup(x.b.placeId) || {}).name || ''} ${x.b.start})와 ${childName(y.b.childId)}(${(lookup(y.b.placeId) || {}).name || ''} ${y.b.start})를 거의 같은 시각에 데려다줘야 해요.` })
      }
    }
    return out
  }

  /** 월 예상 학원비: 아이별 같은 장소는 한 번만(주 여러 번이어도 월 수강료 1회) */
  function monthlyCost(blocks, childId) {
    const seen = new Map()
    for (const b of blocks) {
      if (childId && b.childId !== childId) continue
      if (b.monthlyFee == null) continue
      const k = b.childId + ':' + b.placeId
      seen.set(k, Math.max(seen.get(k) || 0, b.monthlyFee))
    }
    let sum = 0
    for (const v of seen.values()) sum += v
    return sum
  }

  // ── 다니는 기간(시작일·종료일) ── 날짜는 'YYYY-MM-DD' 문자열(사전순 = 날짜순)
  const pad2 = (n) => String(n).padStart(2, '0')
  const isoDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
  const parseIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
  const addDays = (s, n) => { const d = parseIso(s); d.setDate(d.getDate() + n); return isoDate(d) }
  const firstOfNextMonth = (s) => { const d = parseIso(s); return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 1)) }
  const endOfMonth = (s) => { const d = parseIso(s); return isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)) }
  const nextMonday = (s) => { const d = parseIso(s); const k = (8 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + k); return isoDate(d) }
  const dateLabel = (s) => { const d = parseIso(s); return `${d.getMonth() + 1}월 ${d.getDate()}일` }

  /** onDate에 유효한 일정만: startsOn ≤ onDate ≤ endsOn (없으면 제한 없음) */
  function activeBlocks(blocks, onDate) {
    return blocks.filter((b) => (!b.startsOn || b.startsOn <= onDate) && (!b.endsOn || b.endsOn >= onDate))
  }
  /** 같은 아이·같은 장소·같은 기간의 요일별 일정을 '다니는 곳' 하나로 묶는다 */
  function enrollKey(b) { return [b.childId, b.placeId, b.startsOn || '', b.endsOn || ''].join('~') }
  function enrollments(blocks) {
    const m = new Map()
    for (const b of blocks) {
      const k = enrollKey(b)
      if (!m.has(k)) m.set(k, { key: k, childId: b.childId, placeId: b.placeId, startsOn: b.startsOn || null, endsOn: b.endsOn || null, blocks: [] })
      m.get(k).blocks.push(b)
    }
    for (const e of m.values()) e.blocks.sort((x, y) => DAYS.indexOf(x.day) - DAYS.indexOf(y.day))
    return [...m.values()]
  }
  /** 다니는 곳의 상태: 시작 예정 / 다니는 중 / 종료 예정 / 끝남 */
  function enrollStatus(e, today) {
    if (e.startsOn && e.startsOn > today) return 'upcoming'
    if (e.endsOn && e.endsOn < today) return 'ended'
    if (e.endsOn) return 'ending'
    return 'active'
  }

  const Core = {
    DAYS, DAY_LABEL, GRADE_LABEL, ARRIVAL_LABEL, CATEGORY_LABEL, KID_CATEGORIES, SLACK_MIN, SHUTTLE_MAX_MIN,
    toMin, fromMin, durationLabel, clockLabel, wonLabel, distanceM, walkMinutes, distanceLabel,
    gradeFit, feeRange, analyzeDay, siblingConflicts, monthlyCost,
    isoDate, addDays, firstOfNextMonth, endOfMonth, nextMonday, dateLabel, activeBlocks, enrollKey, enrollments, enrollStatus,
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = Core
  else root.Core = Core
})(typeof window !== 'undefined' ? window : globalThis)
