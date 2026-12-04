"""design/user-stories.md 가 story-map.md · PRD.md · IA.md 와 맞고 빠진 것이 없는지 확인한다.

    python3 -I scripts/check_user_stories.py            # 확인만 (어긋나면 exit 1)
    python3 -I scripts/check_user_stories.py --write    # 7장 추적표를 다시 만든 뒤 확인

확인하는 것
- 선 위 사용자 카드는 모두 3장에 `#### ID` Story로 있고, 맵의 활동과 같은 Epic 아래, 같은 slice·작업·근거(PRD 기능)
- Story마다 "~로서" 문장과 AC가 1개 이상
- 측정·학습 카드는 4장, 선 아래 카드는 5장 표에 한 번씩, 근거와 Epic이 맵과 같음
- PRD 6장의 기능 ID가 모두 맵의 어떤 카드에 연결됨 (빠짐 없음)
- IA의 Use Case·흐름(FL)이 모두 2장 Epic 표에 나옴
- 7장 추적표가 맵·PRD·IA에서 다시 계산한 것과 같음
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_story_map as sm  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DOC = ROOT / 'design' / 'user-stories.md'
PRD = ROOT / 'design' / 'PRD.md'
IA = ROOT / 'design' / 'IA.md'
ID = r'B\d-\d\d'
SEC7_HEAD = '## 7. 추적표 (빠짐 확인)'


def expand(text):
    """'F4-1, F4-4~F4-7' 같은 표기를 기능 ID 집합으로"""
    out = set(re.findall(r'F\d+-\d+', text))
    for a, b, c in re.findall(r'F(\d+)-(\d+)~F?(?:\d+-)?(\d+)', text):
        out |= {f'F{a}-{i}' for i in range(int(b), int(c) + 1)}
    return out


def plain(h):
    return re.sub(r'<[^>]+>', '', h)


def load():
    data = sm.parse(sm.SRC.read_text(encoding='utf-8'))
    sm.check(data)
    order = [t['id'] for a in data['activities'] for t in a['tasks']]
    act = {t['id']: i + 1 for i, a in enumerate(data['activities']) for t in a['tasks']}
    f2c = {}
    for cid, b in data['backlog'].items():
        for f in sorted(expand(plain(b['basis']))):
            f2c.setdefault(f, []).append(cid)
    features = re.findall(r'^\| (F\d+-\d+) \| (.*?) \|', PRD.read_text(encoding='utf-8'), re.M)
    ia = IA.read_text(encoding='utf-8')
    ucs = {}
    for m in re.finditer(r'^#### (UC-\d\d) (.*?)$\n- \*\*행위자:\*\* (.*?)$', ia, re.M):
        fs = expand(m.group(3).split('기능:')[1].split('· **')[0]) if '기능:' in m.group(3) else set()
        name = re.sub(r'\*\*.*?\*\*', '', m.group(2)).replace('★ 핵심', '').strip()
        ucs[m.group(1)] = {'name': name, 'fl': re.findall(r'FL-\d\d', m.group(3)),
                           'cards': sorted({c for f in fs for c in f2c.get(f, [])})}
    flows = sorted(set(re.findall(r'^\| \*\*(FL-\d\d)\*\*', ia, re.M)))
    return data, order, act, f2c, features, ucs, flows


def epic_of(data, act, cid):
    m = sm.TASK_RE.search(data['backlog'][cid]['task'])
    return act[m.group(0)] if m else None


def build_sec7(data, f2c, features, ucs):
    def tag(c):
        b = data['backlog'][c]
        sl = '선 아래' if b['slice'] == sm.LATER else '팀 과제' if b['task'] in ('측정', '학습') else b['slice']
        return f'{c}({sl})'
    t1 = ['| PRD 기능 | 요구사항 (요약) | Story · 카드 |', '|---|---|---|']
    for f, desc in features:
        desc = re.sub(r'\*\*', '', desc).replace('|', '/')
        desc = desc if len(desc) <= 40 else desc[:38] + '…'
        t1.append(f"| {f} | {desc} | {', '.join(tag(c) for c in f2c.get(f, [])) or '**없음**'} |")
    t2 = ['| Use Case | 이름 | 흐름 | Story · 카드 |', '|---|---|---|---|']
    for u, v in ucs.items():
        t2.append(f"| {u} | {v['name']} | {', '.join(v['fl']) or '—'} | {', '.join(v['cards']) or '**없음**'} |")
    return (f'{SEC7_HEAD}\n\n`python3 -I scripts/check_user_stories.py`가 이 표를 맵·PRD·IA에서 다시 계산해 비교합니다. '
            '표를 손으로 고치지 말고, 맵 카드의 `근거`를 고친 뒤 `--write`로 다시 만듭니다.\n\n'
            '### 7.1 PRD 기능 → Story\n\nPRD 6장의 기능 ID가 모두 하나 이상의 카드에 연결돼야 합니다. 괄호는 slice(선 아래 · 팀 과제 포함).\n\n'
            + '\n'.join(t1) + '\n\n### 7.2 IA Use Case → Story\n\nUse Case의 기능 ID로 이어지는 카드입니다.\n\n' + '\n'.join(t2) + '\n')


def main():
    data, order, act, f2c, features, ucs, flows = load()
    doc = DOC.read_text(encoding='utf-8')
    sec7 = build_sec7(data, f2c, features, ucs)
    if '--write' in sys.argv:
        head = doc.split(SEC7_HEAD)[0].rstrip('\n')
        doc = head + '\n\n' + sec7
        DOC.write_text(doc, encoding='utf-8')
    errs = []

    # 3장 Story
    s3 = sm.section(doc, 3)
    parts = re.split(r'^### (EP-\d\d)\b.*$', s3, flags=re.M)
    stories = {}
    for ep, body in zip(parts[1::2], parts[2::2]):
        for m in re.finditer(rf'^#### ({ID})\b.*?$(.*?)(?=^#### |\Z)', body, re.M | re.S):
            if m.group(1) in stories:
                errs.append(f'{m.group(1)}: Story가 두 번 있음')
            stories[m.group(1)] = (ep, m.group(2))
    above = {i: b for i, b in data['backlog'].items() if b['slice'] != sm.LATER and b['task'] not in ('측정', '학습')}
    measure = {i for i, b in data['backlog'].items() if b['task'] in ('측정', '학습')}
    later = {i for i, b in data['backlog'].items() if b['slice'] == sm.LATER}
    for i, b in above.items():
        if i not in stories:
            errs.append(f'{i}: 선 위 카드인데 Story가 없음')
            continue
        ep, text = stories[i]
        tid = sm.TASK_RE.search(b['task']).group(0)
        if ep != f'EP-{act[tid]:02d}':
            errs.append(f'{i}: {ep} 아래에 있음 → 맵의 활동은 EP-{act[tid]:02d}')
        head = next((ln for ln in text.splitlines() if ln.strip()), '')
        if f'`{b["slice"]}`' not in head:
            errs.append(f'{i}: 머리줄에 slice `{b["slice"]}` 가 없음')
        if tid not in head:
            errs.append(f'{i}: 머리줄에 작업 {tid} 가 없음')
        if expand(head) != expand(plain(b['basis'])):
            errs.append(f'{i}: 머리줄 기능 {sorted(expand(head))} ≠ 맵 근거 {sorted(expand(plain(b["basis"])))}')
        if '로서' not in text:
            errs.append(f'{i}: "~로서" Story 문장이 없음')
        if not re.search(r'^\d+\. \*\*(?:조건|관찰)', text, re.M):
            errs.append(f'{i}: AC가 없음')
    errs += [f'{i}: 3장 Story인데 맵에서 선 위 사용자 카드가 아님' for i in stories if i not in above]

    # 4장·5장 표
    def rows(num):
        return [[c.strip() for c in ln.strip().strip('|').split('|')]
                for ln in sm.section(doc, num).splitlines() if re.match(rf'^\| {ID} \|', ln)]
    for num, want, name, col_basis, col_epic in ((4, measure, '팀 과제(4장)', 3, None), (5, later, '선 아래(5장)', 3, 1)):
        got = rows(num)
        ids = [r[0] for r in got]
        dup = sorted({x for x in ids if ids.count(x) > 1})
        if dup:
            errs.append(f'{name}에 두 번 있는 ID: {dup}')
        if set(ids) != want:
            errs.append(f'{name}이 맵과 다름. 빠짐: {sorted(want - set(ids))} / 남음: {sorted(set(ids) - want)}')
        for r in got:
            if r[0] not in data['backlog']:
                continue
            if expand(r[col_basis]) != expand(plain(data['backlog'][r[0]]['basis'])):
                errs.append(f'{name} {r[0]}: 근거가 맵과 다름')
            if col_epic is not None and r[col_epic] != f'EP-{epic_of(data, act, r[0]):02d}':
                errs.append(f'{name} {r[0]}: Epic {r[col_epic]} ≠ 맵 EP-{epic_of(data, act, r[0]):02d}')

    # 빠짐: PRD 기능, IA Use Case·흐름
    missing = [f for f, _ in features if f not in f2c]
    if missing:
        errs.append(f'맵의 어떤 카드에도 연결되지 않은 PRD 기능: {missing}')
    epic_table = sm.section(doc, 2)
    for x in list(ucs) + flows:
        if x not in epic_table:
            errs.append(f'{x}: 2장 Epic 표에 없음')
    for u, v in ucs.items():
        if not v['cards']:
            errs.append(f'{u}: 이어지는 카드가 없음')

    # 7장 추적표
    if SEC7_HEAD not in doc or doc.split(SEC7_HEAD)[1].strip() != sec7.split(SEC7_HEAD)[1].strip():
        errs.append('7장 추적표가 맵·PRD·IA와 다름 → python3 -I scripts/check_user_stories.py --write')

    if errs:
        sys.exit('\n'.join(errs))
    print(f'design/user-stories.md: Epic {len(data["activities"])} · Story {len(stories)} · 팀 과제 {len(measure)} · 선 아래 {len(later)}'
          f' · PRD 기능 {len(features)}/{len(features)} 연결 · Use Case {len(ucs)} · 흐름 {len(flows)} — 빠짐 없음')


if __name__ == '__main__':
    main()
