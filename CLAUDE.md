# 하원길 (hakwon) — 프로젝트 원칙

워킹맘을 위한 하원 시간표 빌더와 인증된 동네 학원 후기 서비스입니다. 지금 단계는 **흐름과 UI를 검증하기 위한 HTML 프로토타입**(`prototype/`)이고, 대상 지역은 용산구입니다.

## 반드시 지킬 것
1. **기능은 흐름 단위로 다룬다.** `prototype/`에 기능을 추가하거나 바꿀 때는 `flow-feature` skill(`.claude/skills/flow-feature/SKILL.md`)의 순서를 따른다: `design/flow.md` 흐름 설계 → 구현 → 사용자 여정 E2E → 화면 점검 → 점검 4종 → 스크린샷 육안 확인. 화면만 추가하고 진입점·나가는 길·취소 경로가 없는 상태로 끝내지 않는다.
2. **완료 선언 전에 점검 4종을 통과시킨다.** `node --test prototype/core.test.cjs`, `node scripts/e2e_smoke.mjs`, `node tools/e2e_browser.mjs`, `node tools/ui_check.mjs`. Stop hook(`tools/flow_gate.sh`)이 prototype 변경을 감지하면 자동으로 다시 돌리고, 실패하면 작업 종료를 막는다.
3. **아이 개인정보는 서버로 보내지 않는다.** 아이 이름·학교·시간표는 기기 localStorage에만 저장한다(만 14세 미만 개인정보 최소화).
4. **목업은 화면에 표시한다.** 로그인(`000000`), 동네 인증(`1234`), 후기 저장, 영수증 첨부는 목업이며 `mock()` 태그로 드러낸다.
5. **공공데이터 출처를 지킨다.** 학원 정보와 사용자 후기는 분리해서 보여주고, 출처와 기준일을 표시한다. 데이터는 `python3 -I scripts/build_data.py`로만 다시 만든다(직접 수정 금지).

## 위치
| 무엇 | 어디 |
|---|---|
| 제품 요구사항(PRD) | `design/PRD.md` |
| IA · 흐름 · Use Case · 기능 목록 | `design/IA.md` |
| User Story Map (원하는 결과별 slice와 backlog) | `design/story-map.md` → `design/story-map.html` (`python3 -I scripts/build_story_map.py`로 생성, html 직접 수정 금지) |
| Epic · User Story · 인수 기준(AC) | `design/user-stories.md` (맵의 활동 = Epic, 선 위 카드 = Story. `python3 -I scripts/check_user_stories.py`로 맵·PRD·IA와 빠짐 없이 맞는지 확인, 7장 추적표는 `--write`로 생성) |
| 흐름 설계(시작 흐름 / 메인 루프 / 다니는 동안) | `design/flow.md` |
| 디자인 시스템 | `design-system/hawongil/MASTER.md` (ui-ux-pro-max skill로 생성, 한국어 글꼴만 덮어씀) |
| 화면 / 로직 / 스타일 / 데이터 | `prototype/app.js`, `prototype/core.js`, `prototype/styles.css`, `prototype/data.js` |
| 점검 | `prototype/core.test.cjs`, `scripts/e2e_smoke.mjs`, `tools/e2e_browser.mjs`, `tools/ui_check.mjs` (스크린샷은 `tools/screens/`) |
| 원천 데이터 | `학원교습소정보.csv`, `생활_체육도장업_서울특별시.csv`, `서울시 초등학교 기본정보.csv` |
| 리서치 | `research/01-benchmark-report.md` |
| 보관(사용 안 함) | `_archive/` (예전 React·서버 구현) |

## 자주 하는 실수
- 앱은 상태를 메모리(`S`)에 들고 있다. localStorage를 직접 고쳐도 화면에 반영되지 않으니, 점검은 실제 UI 흐름으로 상태를 만든다.
- `prototype/` 파일을 고친 뒤 브라우저에 예전 화면이 보이면 `python3 -I scripts/stamp_versions.py`로 캐시 버전 번호를 갱신한다.
- 시간·날짜는 `'HH:MM'`, `'YYYY-MM-DD'` 문자열로 다룬다(문자열 순서 = 시간 순서). 날짜 계산은 `core.js`의 도우미(`addDays`, `firstOfNextMonth` 등)를 쓴다.
