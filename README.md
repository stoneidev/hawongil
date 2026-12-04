# 하원길 (hawongil)

워킹맘을 위한 **하원 시간표 빌더**와 **인증된 동네 학원 후기** 서비스의 HTML 프로토타입입니다. 대상 지역은 서울 용산구입니다.

아이의 하교 시각과 보호자가 아이를 맡을 수 있는 시각 사이의 **빈 시간**을 계산하고, 그 시간에 걸어갈 수 있는 학원을 공공데이터로 찾아 시간표에 넣어 봅니다. 학원을 바꾸거나 그만둘 때 시간표가 따라 바뀌고, 그만둔 뒤에는 같은 학교 학부모로 인증해 후기를 남깁니다.

> 지금은 **흐름과 UI를 검증하는 프로토타입**입니다. 로그인(`000000`), 동네 인증(`1234`), 후기 저장, 영수증 첨부는 목업이며 화면에 "목업"으로 표시됩니다. 아이 이름·학교·시간표는 브라우저 저장소(localStorage)에만 저장하고 서버로 보내지 않습니다.

## 바로 열기
빌드가 필요 없습니다. `prototype/index.html`을 브라우저로 열거나 아래처럼 띄웁니다.

```
python3 -m http.server 8080 --directory prototype
```

첫 화면의 **「예시로 둘러보기」**를 누르면 예시 가족의 시간표가 채워집니다. 자세한 사용법은 [`prototype/README.md`](prototype/README.md)를 보세요.

## 문서
| 무엇 | 어디 |
|---|---|
| 제품 요구사항(PRD) | [`design/PRD.md`](design/PRD.md) |
| IA · 흐름 · Use Case · 기능 목록 | [`design/IA.md`](design/IA.md) |
| 화면 흐름 설계 | [`design/flow.md`](design/flow.md) |
| User Story Map (Jeff Patton 방식) | [`design/story-map.md`](design/story-map.md) · 시각화 [`design/story-map.html`](design/story-map.html) |
| Epic · User Story · 인수 기준(AC) | [`design/user-stories.md`](design/user-stories.md) |
| 디자인 시스템 | [`design-system/hawongil/MASTER.md`](design-system/hawongil/MASTER.md) |
| 시장·경쟁 리서치 | [`research/01-benchmark-report.md`](research/01-benchmark-report.md) |
| 발표 자료 | [`presentation/`](presentation/) |

## 점검
```
cd tools && npm install && npx playwright install chromium && cd ..
node --test prototype/core.test.cjs     # 빈 시간·동선 계산 단위 테스트
node scripts/e2e_smoke.mjs              # 스크립트 수준 E2E
node tools/e2e_browser.mjs              # 실제 브라우저 사용자 여정 E2E
node tools/ui_check.mjs                 # 휴대폰·태블릿 화면 점검 (스크린샷: tools/screens/)
node tools/flow_coverage.mjs            # 흐름도 화살표 ↔ E2E 대조
python3 -I scripts/build_story_map.py   # 스토리 맵 HTML 생성 + 원칙 검사
python3 -I scripts/check_user_stories.py  # Epic·Story가 맵·PRD·IA와 빠짐 없이 맞는지
```

## 데이터 출처
학원 정보와 사용자 후기는 화면에서 분리해 보여 주고, 학원 정보에는 출처와 기준일을 표시합니다. 데이터는 `python3 -I scripts/build_data.py`로만 다시 만듭니다(`prototype/data.js`는 직접 고치지 않음).

| 데이터 | 파일 | 제공 |
|---|---|---|
| 학원·교습소 정보 | `학원교습소정보.csv` | 교육부 NEIS 학원교습소정보 (공공데이터) |
| 체육도장업 인허가 정보 | `생활_체육도장업_서울특별시.csv` | 행정안전부 지방행정 인허가 데이터 (공공데이터) |
| 초등학교 기본정보 | `서울시 초등학교 기본정보.csv` | NEIS 학교 기본정보 (공공데이터) |
| 주소 → 좌표, 학교 위치 | `data/geocode_cache.json`, `data/school_osm_locations.json` | © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/) (Nominatim) |
| 지도 타일 | (실행 중 불러옴) | © OpenStreetMap contributors |

각 공공데이터의 이용 조건은 원 제공처의 안내를 따릅니다.

## 폴더
`.claude/skills/`에는 이 프로젝트 작업에 쓴 Claude Code skill이 있습니다. `flow-feature`는 이 프로젝트용으로 만든 것이고, 나머지(ui-ux-pro-max, design 등)는 외부에서 설치한 것으로 각 폴더의 라이선스를 따릅니다.
