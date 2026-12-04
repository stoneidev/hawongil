"""design/story-map.md 를 읽어 design/story-map.html (User Story Map 시각화)을 만든다.

내용은 story-map.md 한 곳에서만 고친다. 고친 뒤 다시 생성:
    python3 -I scripts/build_story_map.py

Patton 원칙 중 기계로 확인할 수 있는 것은 여기서 막는다(어기면 생성 중단):
- 맵과 backlog의 카드가 같고, 카드는 맵의 한 칸에만 있으며, backlog의 작업·slice가 맵 위치와 같다
- slice마다 모든 활동을 지나간다(이전 slice 카드 포함) — end-to-end
- 선 위 카드는 기여(S0은 과제)가 있고, 선 아래 카드는 내린 이유가 있다 — 최소 slice
- 우선순위 라벨(P0/P1/P2) 열을 쓰지 않는다 — 우선순위는 선 위·아래와 칸 안 순서로
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'design' / 'story-map.md'
OUT = ROOT / 'design' / 'story-map.html'

CARD_RE = re.compile(r'([✅◐○])\s*(B\d-\d\d)\s*(.*?)(?=\s*·\s*[✅◐○]|$)')
STATUS = {'✅': 'done', '◐': 'mock', '○': 'new'}
TASK_RE = re.compile(r'T\d+\.\d+')
ACTOR_RE = re.compile(r'^\[([^\]]+)\]\s*')
LATER = 'LATER'


def section(md, num):
    """'## {num}.' 으로 시작하는 장의 본문"""
    m = re.search(rf'^## {num}\..*?$(.*?)(?=^## \d+\.|\Z)', md, re.M | re.S)
    if not m:
        sys.exit(f'story-map.md 에 "## {num}." 장이 없습니다')
    return m.group(1)


def subsection(text, num):
    m = re.search(rf'^### {re.escape(num)}\b.*?$(.*?)(?=^### |\Z)', text, re.M | re.S)
    if not m:
        sys.exit(f'story-map.md 에 "### {num}" 절이 없습니다')
    return m.group(1)


def tables(text):
    """마크다운 표들을 [{'head': [..], 'rows': [[..]]}] 로"""
    out, head, cur, prev = [], None, None, None
    for line in text.splitlines() + ['']:
        line = line.strip()
        if not line.startswith('|'):
            if cur is not None:
                out.append({'head': head, 'rows': cur})
            head, cur, prev = None, None, None
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        if all(re.fullmatch(r':?-{3,}:?', c) for c in cells):
            head, cur = prev, []
            continue
        if cur is not None:
            cur.append(cells)
        prev = cells
    return out


def records(table):
    """머리말 이름으로 접근하는 행 목록"""
    return [dict(zip(table['head'], r)) for r in table['rows']]


def inline(s):
    """표 안에서 쓰는 최소 마크다운 → HTML"""
    s = html.escape(s, quote=False)
    s = s.replace('&lt;br/&gt;', '<br>')
    s = s.replace('✅', '<span style="color:#16A34A;font-weight:700">●</span>')  # 이모지 글꼴이 없는 환경에서도 보이게
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    s = re.sub(r'(?<![\w*])\*(.+?)\*(?![\w*])', r'<i>\1</i>', s)
    s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    s = re.sub(r'\[(.+?)\]\((.+?)\)', r'<a href="\2">\1</a>', s)
    return s


def plain(s):
    return re.sub(r'[*`]', '', s).replace('<br/>', ' ')


def parse(md):
    # 2장 backbone (2.1) + 되돌아가는 길 (2.2)
    s2 = section(md, 2)
    activities = []
    for c in tables(subsection(s2, '2.1'))[0]['rows']:
        name = plain(c[1])
        tasks = []
        for t in c[2].split(' · '):
            m = re.match(r'(T\d+\.\d+)\s+(.*)', t.strip())
            if m:
                actor = ACTOR_RE.match(m.group(2))
                tasks.append({'id': m.group(1), 'name': ACTOR_RE.sub('', m.group(2)), 'actor': actor.group(1) if actor else ''})
        activities.append({'when': plain(c[0]), 'id': name.split()[0], 'name': ' '.join(name.split()[1:]), 'tasks': tasks, 'screens': c[3]})
    loops = [{'from': inline(c[0]), 'to': inline(c[1]), 'why': inline(c[2]), 'proto': inline(c[3])} for c in tables(subsection(s2, '2.2'))[0]['rows']]

    # 3장 slice
    slices = []
    for c in tables(section(md, 3))[0]['rows']:
        head = c[0].split('<br/>')
        sid, *title = plain(head[0]).split()
        slices.append({'id': sid, 'title': ' '.join(title), 'sub': plain(head[1]) if len(head) > 1 else '',
                       'outcome': inline(c[1]), 'impact': inline(c[2]), 'method': inline(c[3]), 'criteria': inline(c[4]),
                       'learn': inline(c[5]), 'measure': re.findall(r'B\d-\d\d', c[6]) if len(c) > 6 else []})

    # 4장 맵 (4.1) + 한 바퀴 (4.2)
    s4 = section(md, 4)
    grid_t = tables(subsection(s4, '4.1'))[0]
    cols = [s['id'] for s in slices]
    if len(grid_t['head']) > len(cols) + 1:
        cols.append(LATER)  # 맨 끝 열 = 나중에(선 아래)
    grid = {}
    for c in grid_t['rows']:
        tid = TASK_RE.search(c[0]).group(0)
        for si, cell in enumerate(c[1:1 + len(cols)]):
            grid[f'{tid}|{cols[si]}'] = [{'status': STATUS[m.group(1)], 'id': m.group(2), 'title': m.group(3).strip()} for m in CARD_RE.finditer(cell)]
    walks = {plain(c[0]): inline(c[1]) for c in tables(subsection(s4, '4.2'))[0]['rows']}

    # 5장 backlog (머리말 이름으로 읽음)
    backlog, columns = {}, {}
    for sub in re.split(r'^### ', section(md, 5), flags=re.M)[1:]:
        sid = LATER if sub.startswith('나중에') else sub.split()[0]
        for t in tables(sub):
            columns[sid] = t['head']
            for r in records(t):
                if not re.fullmatch(r'B\d-\d\d', r.get('ID', '')):
                    continue
                backlog[r['ID']] = {'slice': sid, 'task': r.get('작업', ''), 'card': inline(r.get('카드', '')), 'basis': inline(r.get('근거', '')),
                                    'status': inline(r.get('상태', '')), 'quest': inline(r.get('과제', '')), 'game': plain(r.get('게임', '')),
                                    'contrib': inline(r.get('기여', '')), 'reason': inline(r.get('선 아래로 내린 이유', '')), 'done': inline(r.get('완료 확인', ''))}

    # 6장: 고친 점(6.0), 구멍(6.2)
    s6 = section(md, 6)
    rev_t = tables(subsection(s6, '6.0'))[0]
    revisions = {'head': [plain(h) for h in rev_t['head']], 'rows': [[inline(x) for x in r] for r in rev_t['rows']]}
    gaps = [{'id': c[0], 'gap': inline(c[1]), 'why': inline(c[2]), 'fix': inline(c[3])} for c in tables(subsection(s6, '6.2'))[0]['rows']]

    version = re.search(r'문서 버전 \| (.+?) \|', md)
    return {'activities': activities, 'loops': loops, 'slices': slices, 'later': LATER in cols, 'grid': grid, 'walks': walks,
            'backlog': backlog, 'columns': columns, 'revisions': revisions, 'gaps': gaps, 'version': version.group(1) if version else ''}


def check(data):
    errs = []
    placed = [(c['id'], k) for k, cards in data['grid'].items() for c in cards]
    ids = [i for i, _ in placed]
    dup = sorted({i for i in ids if ids.count(i) > 1})
    if dup:
        errs.append(f'맵의 두 칸 이상에 놓인 카드: {dup}')
    measure = [i for s in data['slices'] for i in s['measure']]
    ids_map, ids_backlog = set(ids) | set(measure), set(data['backlog'])
    if ids_map != ids_backlog:
        errs.append(f'맵·학습/측정과 backlog 카드가 다릅니다. 맵에만: {sorted(ids_map - ids_backlog)} / backlog에만: {sorted(ids_backlog - ids_map)}')
    tasks = [t['id'] for a in data['activities'] for t in a['tasks']]
    missing = [t for t in tasks if not any(k.startswith(t + '|') for k in data['grid'])]
    if missing:
        errs.append(f'맵에 행이 없는 작업: {missing}')
    # 위치: backlog의 작업·slice = 맵의 행·열
    for i, k in placed:
        b = data['backlog'].get(i)
        if not b:
            continue
        tid, col = k.split('|')
        if tid not in TASK_RE.findall(b['task']):
            errs.append(f'{i}: backlog 작업 {b["task"]} ≠ 맵 행 {tid}')
        if col != b['slice']:
            errs.append(f'{i}: backlog slice {b["slice"]} ≠ 맵 열 {col}')
    for i in measure:
        if i in data['backlog'] and data['backlog'][i]['task'] not in ('측정', '학습'):
            errs.append(f'{i}: 학습·측정 카드인데 backlog 작업이 "측정"/"학습"이 아님')
    # 최소 slice: 선 위는 기여(과제), 선 아래는 이유
    for i, b in data['backlog'].items():
        if b['slice'] == LATER:
            if not b['reason']:
                errs.append(f'{i}: 선 아래 카드에 "선 아래로 내린 이유"가 없음')
        elif not (b['contrib'] or b['quest']):
            errs.append(f'{i}: 선 위({b["slice"]}) 카드에 기여(또는 과제)가 없음 — 결과에 기여하지 않으면 "나중에"로')
    for sid, head in data['columns'].items():
        if any(re.fullmatch(r'우선(순위)?', h) for h in head):
            errs.append(f'{sid} backlog에 우선순위 열이 있음 — 우선순위는 선 위·아래와 칸 안 순서로 표현')
    # end-to-end: 각 slice가 모든 활동을 지남(이전 slice 카드 포함, 선 아래는 제외)
    for si, s in enumerate(data['slices']):
        for a in data['activities']:
            if not any(data['grid'].get(f"{t['id']}|{p['id']}") for t in a['tasks'] for p in data['slices'][:si + 1]):
                errs.append(f"{s['id']} 에서 {a['id']} 활동을 지나갈 카드가 없음 (end-to-end 끊김)")
        if s['id'] not in data['walks']:
            errs.append(f"{s['id']} 의 한 바퀴 이야기(4.2)가 없음")
    if errs:
        sys.exit('\n'.join(errs))
    above = sum(1 for b in data['backlog'].values() if b['slice'] != LATER)
    return len(ids_map), len(tasks), above, len(ids_map) - above


TEMPLATE = r'''<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>하원길 User Story Map</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
<style>
  :root {
    --primary: #2563EB; --primary-ink: #1D4ED8; --secondary: #059669; --accent: #D97706;
    --bg: #F8FAFC; --fg: #0F172A; --muted: #475569; --line: #E2E8F0; --card: #FFFFFF;
    --act: #1E3A8A; --task: #DBEAFE; --task-ink: #1E3A8A;
    --done: #DCFCE7; --done-line: #16A34A; --mock: #FEF3C7; --mock-line: #D97706; --new: #FFFFFF; --new-line: #94A3B8;
    --col: 172px; --lane: 232px;
  }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: 'Pretendard Variable', Pretendard, -apple-system, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; color: var(--fg); background: var(--bg); line-height: 1.5; word-break: keep-all; }
  a { color: var(--primary-ink); }
  code { font-size: .92em; background: #EEF2F7; padding: 0 4px; border-radius: 4px; }
  header.top { padding: 20px 24px 12px; display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: flex-end; justify-content: space-between; }
  header.top h1 { margin: 0; font-size: 22px; line-height: 1.3; }
  header.top p { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
  .tools { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .chip { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); font: inherit; font-size: 14px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
  .chip[aria-pressed="true"] { background: var(--fg); color: #fff; border-color: var(--fg); }
  .chip:focus-visible, .card:focus-visible, .lane-head button:focus-visible { outline: 3px solid var(--primary); outline-offset: 2px; }
  .dot { width: 12px; height: 12px; border-radius: 3px; border: 2px solid; display: inline-block; }
  .dot.done { background: var(--done); border-color: var(--done-line); }
  .dot.mock { background: var(--mock); border-color: var(--mock-line); }
  .dot.new { background: var(--new); border-color: var(--new-line); border-style: dashed; }
  input[type=search] { min-height: 40px; padding: 0 12px; border: 1px solid var(--line); border-radius: 10px; font: inherit; font-size: 14px; width: 220px; }

  .board-wrap { margin: 0 16px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); overflow: auto; max-height: calc(100vh - 150px); position: relative; }
  .board { display: grid; grid-template-columns: var(--lane) repeat(var(--n), var(--col)); width: max-content; }
  .board > * { border-right: 1px solid var(--line); }
  .corner { position: sticky; left: 0; z-index: 5; background: var(--card); }
  .phase { position: sticky; top: 0; z-index: 3; background: #0F172A; color: #fff; padding: 0 12px; height: 36px; display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; border-right: 2px solid #fff; }
  .phase span, .act .lbl { position: sticky; left: calc(var(--lane) + 12px); }
  .phase::after { content: ''; flex: 1; height: 2px; background: linear-gradient(90deg, rgba(255,255,255,.5), rgba(255,255,255,.1)); }
  .act { position: sticky; top: 36px; z-index: 3; background: var(--act); color: #fff; padding: 10px 12px; font-weight: 700; font-size: 14px; border-right: 2px solid #fff; min-height: 64px; }
  .act .lbl { display: inline-block; }
  .act small { display: block; font-weight: 400; opacity: .8; font-size: 12px; }
  .corner.c0 { top: 0; z-index: 6; height: 36px; padding: 0 12px; display: flex; align-items: center; font-size: 13px; font-weight: 700; color: #fff; background: #0F172A; }
  .corner.c1 { top: 36px; z-index: 6; padding: 10px 12px; font-size: 13px; color: var(--muted); border-bottom: 1px solid var(--line); }
  .corner.c2 { top: 100px; z-index: 6; padding: 10px 12px; font-size: 13px; color: var(--muted); border-bottom: 2px solid var(--fg); }
  .task { position: sticky; top: 100px; z-index: 2; background: var(--task); color: var(--task-ink); padding: 8px 10px; font-size: 13px; font-weight: 600; border-bottom: 2px solid var(--fg); min-height: 58px; }
  .task span { display: block; font-size: 11px; font-weight: 500; opacity: .75; }
  .lane-head { position: sticky; left: 0; z-index: 1; background: #F8FAFC; padding: 12px; border-top: 2px dashed #94A3B8; }
  .lane-head .sid { font-size: 12px; font-weight: 700; color: #fff; background: var(--primary); border-radius: 6px; padding: 2px 8px; display: inline-block; }
  .lane-head h2 { margin: 6px 0 2px; font-size: 16px; line-height: 1.3; }
  .lane-head .sub { color: var(--muted); font-size: 12px; margin: 0 0 6px; }
  .lane-head .oc { font-size: 13px; margin: 0; }
  .lane-head button { margin-top: 8px; min-height: 36px; font: inherit; font-size: 13px; border: 1px solid var(--line); background: #fff; border-radius: 8px; padding: 0 10px; cursor: pointer; }
  .lane-head .count { font-size: 12px; color: var(--muted); margin-top: 6px; display: flex; gap: 8px; flex-wrap: wrap; }
  .cell { padding: 8px; border-top: 2px dashed #94A3B8; display: flex; flex-direction: column; gap: 8px; min-height: 72px; }
  .cell.empty::after { content: '—'; color: #CBD5E1; font-size: 18px; text-align: center; margin-top: 12px; }
  .cell.lane.dim { opacity: .25; }
  .lane-head.dim > * { opacity: .3; }  /* 머리칸 배경은 불투명하게 둬서 가로 스크롤 시 뒤 카드가 비치지 않게 */
  @media (max-width: 600px) {
    :root { --lane: 168px; --col: 152px; }
    .lane-head h2 { font-size: 15px; }
    .lane-head .oc { font-size: 12px; }
    .board-wrap { margin: 0 8px; }
    header.top { padding: 16px 12px 10px; }
  }
  .card { text-align: left; font: inherit; font-size: 13px; line-height: 1.4; min-height: 44px; padding: 8px 10px; border-radius: 6px; border: 2px solid; cursor: pointer; box-shadow: 0 1px 2px rgba(0,0,0,.06); color: var(--fg); }
  .card:hover { transform: translateY(-1px); box-shadow: 0 4px 8px rgba(0,0,0,.08); }
  .card.done { background: var(--done); border-color: var(--done-line); }
  .card.mock { background: var(--mock); border-color: var(--mock-line); }
  .card.new { background: var(--new); border-color: var(--new-line); border-style: dashed; }
  .task.actor { background: #FCE7F3; color: #831843; }
  .task .who { font-size: 10px; color: #fff; background: #BE185D; border-radius: 4px; padding: 0 4px; margin-left: 2px; }
  .cell.actor { background: #FFF7FB; }
  .lane-head.later, .cell.later { background: #F1F5F9; }
  .lane-head.later { border-top: 4px solid #0F172A; }
  .cell.later { border-top: 4px solid #0F172A; }
  .lane-head .sid.later { background: #0F172A; }
  .card .tag { display: inline-block; margin: 4px 4px 0 0; font-size: 11px; font-weight: 700; color: #1E3A8A; background: #DBEAFE; border-radius: 4px; padding: 0 5px; }
  .card .tag.game { color: #fff; background: #7C3AED; }
  .card .tag.game.mid { background: #2563EB; }
  .card .tag.game.end { background: #475569; }
  .card .role { display: inline-block; font-size: 11px; font-weight: 700; color: #fff; background: #475569; border-radius: 4px; padding: 0 5px; margin-right: 4px; }
  .lane-head .measure { margin-top: 8px; }
  .lane-head .measure .card { width: 100%; font-size: 12px; min-height: 44px; }
  .lane-head .measure p { margin: 0 0 4px; font-size: 11px; color: var(--muted); font-weight: 700; }
  .walk { border-top: 1px solid var(--line); padding: 10px 0; font-size: 13px; }
  .walk b.sid, .loop b.sid { color: #fff; background: var(--primary); border-radius: 6px; padding: 1px 6px; margin-right: 6px; }
  .walk a.ref { color: inherit; text-decoration: underline dotted; cursor: pointer; }
  table.t { border-collapse: collapse; width: 100%; font-size: 13px; }
  table.t th, table.t td { border-top: 1px solid var(--line); padding: 8px 6px; text-align: left; vertical-align: top; }
  table.t th { color: var(--muted); font-weight: 600; }
  table.t td:first-child { white-space: nowrap; }
  section.panel.wide { grid-column: 1 / -1; }
  .card .cid { display: block; font-size: 11px; font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; }
  .card.hide { display: none; }

  main.below { padding: 24px; display: grid; gap: 24px; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); }
  section.panel { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; }
  section.panel h2 { margin: 0 0 12px; font-size: 18px; }
  .oc-card { border-left: 4px solid var(--primary); padding: 4px 0 4px 12px; margin-bottom: 16px; }
  .oc-card h3 { margin: 0 0 4px; font-size: 15px; }
  .oc-card dl { margin: 0; display: grid; grid-template-columns: 72px 1fr; gap: 4px 8px; font-size: 13px; }
  .oc-card dt { color: var(--muted); }
  .oc-card dd { margin: 0; }
  .gap { border-top: 1px solid var(--line); padding: 10px 0; font-size: 13px; }
  .gap b.gid { color: #fff; background: var(--accent); border-radius: 6px; padding: 1px 6px; margin-right: 6px; }
  .gap p { margin: 4px 0 0; color: var(--muted); }

  dialog { border: none; border-radius: 16px; padding: 0; width: min(520px, calc(100vw - 32px)); box-shadow: 0 20px 25px rgba(0,0,0,.15); }
  dialog::backdrop { background: rgba(15,23,42,.45); }
  dialog .in { padding: 20px; }
  dialog h2 { margin: 4px 0 12px; font-size: 18px; line-height: 1.4; }
  dialog .meta { font-size: 12px; color: var(--muted); }
  dialog dl { display: grid; grid-template-columns: 84px 1fr; gap: 8px 12px; margin: 0 0 16px; font-size: 14px; }
  dialog dt { color: var(--muted); }
  dialog dd { margin: 0; }
  dialog .oc { background: var(--bg); border-radius: 10px; padding: 10px 12px; font-size: 13px; }
  dialog .close { float: right; min-width: 44px; min-height: 44px; border: none; background: none; font-size: 22px; cursor: pointer; }
  footer { padding: 0 24px 32px; color: var(--muted); font-size: 12px; }
  @media print {
    header.top .tools, .lane-head button, footer { display: none; }
    .board-wrap { max-height: none; overflow: visible; border: none; }
    .act, .task, .lane-head, .corner { position: static; }
    body { background: #fff; }
  }
</style>
</head>
<body>
<header class="top">
  <div>
    <h1>하원길 User Story Map</h1>
    <p>Jeff Patton 방식 · 가로 = 시간 순서(언제 → 활동 → 작업), 세로 = 원하는 결과별 slice · __VERSION__</p>
  </div>
  <div class="tools" role="toolbar" aria-label="보기 설정">
    <input type="search" id="q" placeholder="카드 검색 (예: 후기, B1-)" aria-label="카드 검색">
    <button class="chip" data-status="all" aria-pressed="true">전체</button>
    <button class="chip" data-status="done" aria-pressed="false"><span class="dot done"></span>프로토타입 검증</button>
    <button class="chip" data-status="mock" aria-pressed="false"><span class="dot mock"></span>목업</button>
    <button class="chip" data-status="new" aria-pressed="false"><span class="dot new"></span>신규</button>
  </div>
</header>

<div class="board-wrap" tabindex="0" aria-label="스토리 맵 (가로로 스크롤)">
  <div class="board" id="board"></div>
</div>

<main class="below">
  <section class="panel wide" aria-labelledby="h-walk"><h2 id="h-walk">Slice별 한 바퀴 — 시간 순서로 걸어 보기</h2><p class="meta" style="margin:-4px 0 8px;font-size:13px;color:var(--muted)">이야기가 끊기지 않으면 그 slice는 end-to-end입니다. 카드 번호를 누르면 내용을 볼 수 있어요.</p><div id="walks"></div></section>
  <section class="panel" aria-labelledby="h-loop"><h2 id="h-loop">되돌아가는 길</h2><div id="loops"></div></section>
  <section class="panel" aria-labelledby="h-rev"><h2 id="h-rev">이번 버전에서 고친 점</h2><div id="revisions"></div></section>
  <section class="panel" aria-labelledby="h-oc"><h2 id="h-oc">Slice별 원하는 결과</h2><div id="outcomes"></div></section>
  <section class="panel" aria-labelledby="h-gap"><h2 id="h-gap">맵으로 찾은 PRD의 구멍</h2><div id="gaps"></div></section>
</main>
<footer>이 파일은 <code>design/story-map.md</code>에서 생성됩니다. 직접 고치지 말고 md를 고친 뒤 <code>python3 -I scripts/build_story_map.py</code>를 실행하세요.</footer>

<dialog id="dlg" aria-labelledby="dlg-title"><div class="in" id="dlg-in"></div></dialog>

<script>
const DATA = __DATA__;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tasks = DATA.activities.flatMap((a) => a.tasks.map((t) => ({ ...t, act: a })));
const LABEL = { done: '프로토타입 검증', mock: '목업', new: '신규' };
const LANES = DATA.slices.concat(DATA.later ? [{ id: 'LATER', title: '나중에 (선 아래)', sub: '어느 slice의 결과에도 기여하지 않는 카드', outcome: '선 위에 있으면 이번에 들어가고, 선 아래면 들어가지 않습니다. 다음 맵핑에서 새 결과와 연결되면 올립니다.', measure: [], later: true }] : []);
const strip = (h) => String(h || '').replace(/<[^>]+>/g, '');
const plainCard = (id) => strip(DATA.backlog[id].card);
function tagOf(b) {
  if (b.slice === 'LATER') return '';
  if (b.game) return `<span class="tag game ${b.game}">${esc(b.game)}</span>${b.contrib ? `<span class="tag">${esc(strip(b.contrib))}</span>` : ''}`;
  const t = strip(b.contrib || b.quest);
  return t ? `<span class="tag">${esc(t)}</span>` : '';
}
function cardHtml(c) {
  const b = DATA.backlog[c.id];
  return `<button type="button" class="card ${c.status}" data-id="${c.id}" data-status="${c.status}" data-text="${esc((c.id + ' ' + c.title + ' ' + plainCard(c.id) + ' ' + strip(b.contrib) + ' ' + b.game).toLowerCase())}"><span class="cid">${esc(c.id)} · ${LABEL[c.status]}</span>${esc(c.title)}${tagOf(b)}</button>`;
}
function renderBoard() {
  const b = $('#board');
  b.style.setProperty('--n', tasks.length);
  let h = '<div class="corner c0">시간 →</div>';
  const phases = [];
  for (const a of DATA.activities) { const last = phases[phases.length - 1]; if (last && last.when === a.when) last.n += a.tasks.length; else phases.push({ when: a.when, n: a.tasks.length }) }
  for (const p of phases) h += `<div class="phase" style="grid-column: span ${p.n}"><span>${esc(p.when)}</span></div>`;
  h += '<div class="corner c1">활동</div>';
  for (const a of DATA.activities) h += `<div class="act" style="grid-column: span ${a.tasks.length}"><span class="lbl">${esc(a.id)} ${esc(a.name)}<small>${esc(a.screens)}</small></span></div>`;
  h += '<div class="corner c2">사용자 작업 →<br>원하는 결과 ↓</div>';
  for (const t of tasks) h += `<div class="task ${t.actor ? 'actor' : ''}"><span>${esc(t.id)}${t.actor ? ` <b class="who">${esc(t.actor)}</b>` : ''}</span>${esc(t.name)}</div>`;
  for (const s of LANES) {
    const cards = tasks.flatMap((t) => DATA.grid[t.id + '|' + s.id] || []);
    const n = (k) => cards.filter((c) => c.status === k).length;
    h += `<div class="lane-head lane ${s.later ? 'later' : ''}" data-slice="${s.id}">${s.later ? '<span class="sid later">선 아래</span>' : `<span class="sid">${esc(s.id)}</span>`}<h2>${esc(s.title)}</h2><p class="sub">${esc(s.sub)}</p><p class="oc">${s.outcome}</p>
      <div class="count"><span>카드 ${cards.length + s.measure.length}</span><span><span class="dot done"></span> ${n('done')}</span><span><span class="dot mock"></span> ${n('mock')}</span><span><span class="dot new"></span> ${n('new')}</span></div>
      ${s.measure.length ? `<div class="measure"><p>학습·측정 (맵 칸 밖)</p>${s.measure.map((id) => cardHtml({ id, status: 'new', title: plainCard(id) })).join('')}</div>` : ''}
      <button type="button" data-focus="${s.id}" aria-pressed="false">이 줄만 보기</button></div>`;
    for (const t of tasks) {
      const cs = DATA.grid[t.id + '|' + s.id] || [];
      h += `<div class="cell lane ${cs.length ? '' : 'empty'} ${s.later ? 'later' : ''} ${t.actor ? 'actor' : ''}" data-slice="${s.id}">${cs.map(cardHtml).join('')}</div>`;
    }
  }
  b.innerHTML = h;
}

function renderBelow() {
  $('#outcomes').innerHTML = DATA.slices.map((s) => `<div class="oc-card"><h3>${esc(s.id)} ${esc(s.title)} <span class="meta">${esc(s.sub)}</span></h3><dl>
    <dt>결과</dt><dd>${s.outcome}</dd><dt>impact</dt><dd>${s.impact}</dd><dt>검증</dt><dd>${s.method}</dd><dt>성공 기준</dt><dd>${s.criteria}</dd><dt>배울 것</dt><dd>${s.learn}</dd></dl></div>`).join('');
  const refs = (html) => html.replace(/B\d-\d\d/g, (id) => DATA.backlog[id] ? `<a class="ref" data-ref="${id}" role="button" tabindex="0">${id}</a>` : id);
  $('#walks').innerHTML = DATA.slices.map((s) => `<div class="walk"><b class="sid">${esc(s.id)}</b><b>${esc(s.title)}</b><br>${refs(DATA.walks[s.id] || '')}</div>`).join('');
  $('#loops').innerHTML = `<table class="t"><tr><th>어디서</th><th>어디로</th><th>왜</th><th>프로토타입</th></tr>${DATA.loops.map((l) => `<tr><td>${l.from}</td><td>${l.to}</td><td>${l.why}</td><td>${l.proto}</td></tr>`).join('')}</table>`;
  const R = DATA.revisions;
  $('#revisions').innerHTML = `<table class="t"><tr>${R.head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${R.rows.map((r) => `<tr>${r.map((x) => `<td>${refs(x)}</td>`).join('')}</tr>`).join('')}</table>`;
  $('#gaps').innerHTML = DATA.gaps.map((g) => `<div class="gap"><b class="gid">${esc(g.id)}</b>${g.gap}<p>왜: ${g.why}</p><p>처리: ${refs(g.fix)}</p></div>`).join('');
}

let status = 'all', focus = null;
function applyFilter() {
  const q = $('#q').value.trim().toLowerCase();
  document.querySelectorAll('.card').forEach((c) => c.classList.toggle('hide', (status !== 'all' && c.dataset.status !== status) || (q && !c.dataset.text.includes(q))));
  document.querySelectorAll('.lane').forEach((l) => l.classList.toggle('dim', !!focus && l.dataset.slice !== focus));
  document.querySelectorAll('[data-focus]').forEach((btn) => { const on = btn.dataset.focus === focus; btn.setAttribute('aria-pressed', on); btn.textContent = on ? '모든 줄 보기' : '이 줄만 보기' });
}

function openCard(id) {
  const b = DATA.backlog[id], s = LANES.find((x) => x.id === b.slice);
  const t = tasks.find((x) => (b.task.match(/T\d+\.\d+/g) || []).includes(x.id));
  const row = (k, v) => (v ? `<dt>${k}</dt><dd>${v}</dd>` : '');
  $('#dlg-in').innerHTML = `<button class="close" aria-label="닫기" data-close>×</button>
    <p class="meta">${esc(id)} · ${s && s.later ? '나중에 (선 아래)' : esc(b.slice + ' ' + (s ? s.title : ''))} · ${t ? esc(t.act.when + ' · ' + t.act.id + ' ' + t.act.name) : '학습·측정 카드 (맵 칸 밖)'}</p>
    <h2 id="dlg-title">${b.card}</h2>
    <dl>${row('사용자 작업', t ? esc(t.id + ' ' + (t.actor ? '[' + t.actor + '] ' : '') + t.name) : esc(b.task))}${row('근거', b.basis)}${row('상태', b.status)}
    ${row('과제', b.quest)}${row('게임', b.game ? esc(b.game) + ' game' : '')}${row('기여', b.contrib)}${row('선 아래 이유', b.reason)}${row('완료 확인', b.done)}</dl>
    ${s && !s.later ? `<div class="oc"><b>이 카드가 기여하는 결과</b><br>${s.outcome}</div>` : ''}`;
  $('#dlg').showModal();
}

renderBoard(); renderBelow();
document.addEventListener('click', (e) => {
  const card = e.target.closest('.card'); if (card) return openCard(card.dataset.id);
  const ref = e.target.closest('[data-ref]'); if (ref) return openCard(ref.dataset.ref);
  const chip = e.target.closest('[data-status]:not(.card)');
  if (chip) { status = chip.dataset.status; document.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === chip)); return applyFilter() }
  const f = e.target.closest('[data-focus]'); if (f) { focus = focus === f.dataset.focus ? null : f.dataset.focus; return applyFilter() }
  if (e.target.closest('[data-close]') || e.target === $('#dlg')) $('#dlg').close();
});
$('#q').addEventListener('input', applyFilter);
document.addEventListener('keydown', (e) => { const ref = e.target.closest && e.target.closest('[data-ref]'); if (ref && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCard(ref.dataset.ref) } });
</script>
</body>
</html>
'''


def main():
    md = SRC.read_text(encoding='utf-8')
    data = parse(md)
    cards, tasks, above, below = check(data)
    page = TEMPLATE.replace('__DATA__', json.dumps(data, ensure_ascii=False).replace('</', '<\\/')).replace('__VERSION__', html.escape(data['version']))
    OUT.write_text(page, encoding='utf-8')
    print(f'{OUT.relative_to(ROOT)}: 활동 {len(data["activities"])} · 작업 {tasks} · slice {len(data["slices"])} · 카드 {cards} (선 위 {above} / 선 아래 {below}) · 구멍 {len(data["gaps"])} · 검사 통과: end-to-end, 최소 slice, 위치 일치')


if __name__ == '__main__':
    main()
