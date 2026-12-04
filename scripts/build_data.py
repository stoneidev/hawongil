"""용산구 학원 + 체육도장 데이터 정제 + 지오코딩.

입력: 학원교습소정보.csv (NEIS 학원교습소정보, 서울 전체)
      생활_체육도장업_서울특별시.csv (지방행정 인허가 체육도장업, CP949, 좌표 EPSG:5174)
출력: prototype/data.js (window.HAWON_DATA = {district, academies, schools}, file:// 에서도 열리도록 JS로)
지오코딩: OpenStreetMap Nominatim (1 req/s 정책 준수, 결과는 data/geocode_cache.json에 캐시)

사용: python3 -I scripts/build_data.py [--district 용산구] [--no-geocode]
"""
import csv, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT / "학원교습소정보.csv"
DOJANG_PATH = ROOT / "생활_체육도장업_서울특별시.csv"
CACHE_PATH = ROOT / "data" / "geocode_cache.json"
OUT_DIR = ROOT / "prototype"
UA = {"User-Agent": "hakwon-prototype/0.1"}

def is_fake_phone(p):
    """'02-0000-0000', '02-000-0000', '010-0000-0000' 처럼 지역번호 뒤가 전부 0이면 자리표시용 가짜 번호"""
    d = re.sub(r"\D", "", p or "")
    if not d:
        return True
    rest = d[2:] if d.startswith("02") else d[3:]
    return set(rest) <= {"0"}

# 하원 돌봄 관점의 카테고리 (앱 필터용)
def categorize(r):
    realm, crse, lst = r["분야명"], r["교습과정명"], r["교습과정목록명"]
    text = f"{crse} {lst} {r['학원명']}"
    if realm == "독서실" or "독서실" in crse:
        return "study_room"
    if any(k in text for k in ("성인", "고시", "바리스타", "이·미용", "직업", "간호", "조리", "운전")):
        return "adult"
    if realm == "직업기술":
        return "adult"
    if "음악" in crse or "피아노" in text or "바이올린" in text:
        return "music"
    if "미술" in crse or "미술" in text or "서예" in crse or "디자인" in crse:
        return "art"
    if "무용" in crse or "발레" in text or "댄스" in crse or "연기" in crse or "연극" in crse:
        return "dance"
    if realm == "국제화" or "외국어" in crse or "영어" in text or "어학" in crse:
        return "english"
    if "논술" in crse or "독서" in text or "국어" in text:
        return "reading"
    if "수학" in text or "산수" in text or "연산" in text:
        return "math"
    if realm == "정보" or "컴퓨터" in crse or "코딩" in text:
        return "coding"
    if realm == "입시.검정 및 보습":
        return "tutoring"
    return "etc"

GRADE_HINTS = {
    "kinder": ("유아", "유치", "키즈", "kids", "Kids", "KIDS", "7세", "6세", "5세"),
    "elem": ("초등", "초1", "초2", "초3", "초저", "어린이", "주니어", "유아/초"),
    "middle_high": ("중등", "중학", "고등", "고1", "고2", "고3", "수능", "내신", "입시"),
}

def grade_tags(r):
    text = f"{r['교습과정명']} {r['교습과정목록명']} {r['인당수강료']} {r['학원명']}"
    return [k for k, words in GRADE_HINTS.items() if any(w in text for w in words)]

FEE_RE = re.compile(r"([^:,]+):\s*(\d+)")

def parse_fees(s):
    out = []
    for name, amount in FEE_RE.findall(s or ""):
        name = name.strip().replace("　", " ").strip()
        amt = int(amount)
        if name and amt > 0:
            out.append({"name": name, "amount": amt})
    return out

DONG_RE = re.compile(r"\(([^,)]+)")

def dong_of(detail):
    m = DONG_RE.search(detail or "")
    return m.group(1).strip() if m else ""

def load_cache():
    return json.loads(CACHE_PATH.read_text()) if CACHE_PATH.exists() else {}

def save_cache(c):
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(c, ensure_ascii=False, indent=0))

def nominatim(q, limit=1):
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(
        {"q": q, "format": "json", "limit": limit, "countrycodes": "kr"})
    time.sleep(1.1)
    try:
        return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
    except Exception as e:  # 네트워크 오류는 캐시에 남기지 않고 다음 실행에서 재시도
        print("geocode error", q, e, file=sys.stderr)
        return None

def geocode(addr, dong, district, cache):
    """주소 → (lat, lng, precision). precision: address | street | dong | none"""
    if addr in cache:
        return cache[addr]
    result = None
    r = nominatim(addr)
    if r:
        result = [float(r[0]["lat"]), float(r[0]["lon"]), "address"]
    elif r is not None:
        street = re.sub(r"\s*\d+(-\d+)?\s*$", "", addr)  # 번지 제거 → 도로 단위
        r2 = nominatim(street)
        if r2:
            result = [float(r2[0]["lat"]), float(r2[0]["lon"]), "street"]
        elif r2 is not None and dong:
            r3 = nominatim(f"서울특별시 {district} {dong}")
            result = [float(r3[0]["lat"]), float(r3[0]["lon"]), "dong"] if r3 else [None, None, "none"]
        elif r2 is not None:
            result = [None, None, "none"]
    if result is not None:
        cache[addr] = result
        save_cache(cache)
    return result or [None, None, "none"]

def build_academies(district, do_geocode):
    rows = [r for r in csv.DictReader(open(CSV_PATH, encoding="utf-8-sig"))
            if r["행정구역명"] == district and r["등록상태명"] == "개원"]
    cache = load_cache()
    out = []
    for i, r in enumerate(rows):
        addr = r["도로명주소"].strip()
        detail = r["도로명상세주소"].strip().lstrip(",").strip()
        dong = dong_of(detail)
        lat = lng = None
        precision = "none"
        if do_geocode:
            lat, lng, precision = geocode(addr, dong, district, cache)
            if (i + 1) % 20 == 0:
                print(f"  geocoded {i + 1}/{len(rows)}", flush=True)
        phone = r["전화번호"].strip()
        out.append({
            "id": r["학원지정번호"].strip(),
            "name": r["학원명"].strip(),
            "type": r["학원교습소명"].strip(),          # 학원 | 교습소
            "realm": r["분야명"].strip(),
            "course": r["교습과정명"].strip(),
            "courseList": r["교습과정목록명"].replace("　", " ").strip(),
            "category": categorize(r),
            "grades": grade_tags(r),
            "fees": parse_fees(r["인당수강료"]),
            "capacity": int(r["정원합계"] or 0),
            "address": addr,
            "addressDetail": detail,
            "dong": dong,
            "phone": None if is_fake_phone(phone) else phone,
            "openedAt": r["개설일자"].strip(),
            "lat": lat, "lng": lng, "geoPrecision": precision,
            "source": "NEIS 학원교습소정보",
            "sourceUpdatedAt": r["수정일자"].strip(),
        })
    return out

def fmt_phone(p):
    d = re.sub(r"\D", "", p or "")
    if is_fake_phone(d):
        return None
    if d.startswith("02"):
        return f"02-{d[2:-4]}-{d[-4:]}" if len(d) >= 9 else None
    if len(d) in (10, 11):
        return f"{d[:3]}-{d[3:-4]}-{d[-4:]}"
    return None

SPORT_LABEL = {"태권도": "태권도", "권투": "복싱", "유도": "유도", "검도": "검도", "합기도": "합기도",
               "레슬링": "레슬링·주짓수", "우슈": "우슈", "특공무술": "특공무술"}

def build_dojangs(district):
    """체육도장업(태권도 등) — 학원법이 아니라 체육시설법 대상이라 NEIS에 없다."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from epsg5174 import to_wgs84
    if not DOJANG_PATH.exists():
        return []
    out = []
    for r in csv.DictReader(open(DOJANG_PATH, encoding="cp949")):
        addr_full = r["도로명주소"].strip() or r["지번주소"].strip()
        if district not in addr_full or not r["영업상태명"].startswith("영업"):
            continue
        addr, _, detail = addr_full.partition(",")
        dm = DONG_RE.search(addr_full)
        x, y = r["좌표정보(X)"].strip(), r["좌표정보(Y)"].strip()
        lat = lng = None
        if x and y:
            lat, lng = to_wgs84(float(x), float(y))
        sport = r["업태구분명"].strip() or "체육도장"
        out.append({
            "id": "D-" + r["관리번호"].strip(),
            "name": r["사업장명"].strip(),
            "type": "체육도장",
            "realm": "체육도장업",
            "course": SPORT_LABEL.get(sport, sport),
            "courseList": "",
            "category": "sports",
            "grades": ["kinder", "elem"] if sport in ("태권도", "합기도", "검도", "유도", "특공무술") else [],
            "fees": [],
            "capacity": int(r["회원모집총인원"] or 0) if (r["회원모집총인원"] or "").strip().isdigit() else 0,
            "address": addr.strip(),
            "addressDetail": detail.strip(),
            "dong": dm.group(1).strip() if dm else "",
            "phone": fmt_phone(r["전화번호"]),
            "openedAt": r["인허가일자"].replace("-", ""),
            "lat": lat, "lng": lng, "geoPrecision": "address" if lat else "none",
            "source": "지방행정 인허가(체육도장업)",
            "sourceUpdatedAt": r["최종수정시점"][:10].replace("-", ""),
        })
    return out

SCHOOL_PATH = ROOT / "서울시 초등학교 기본정보.csv"

def build_schools(district, do_geocode):
    """서울시 초등학교 기본정보(NEIS, CP949)에서 해당 구 학교 목록 + 주소 지오코딩."""
    if not SCHOOL_PATH.exists():
        return []
    cache = load_cache()
    # OSM에 학교 이름으로 등록된 위치(학교 부지 자체)를 주소 지오코딩보다 우선한다.
    # 주소 지오코딩은 번지 보간 때문에 최대 1km 넘게 어긋난 사례가 있었다(신용산초·신광초).
    osm_path = ROOT / "data" / "school_osm_locations.json"
    osm = {}
    if osm_path.exists():
        for x in json.loads(osm_path.read_text()):
            osm[x["name"].split(".")[-1].removeprefix("서울")] = x
    out = []
    for r in csv.DictReader(open(SCHOOL_PATH, encoding="cp949")):
        addr = r["도로명주소"].strip()
        if district not in addr:
            continue
        lat = lng = None
        o = osm.get(r["학교명"].strip().removeprefix("서울"))
        if o:
            lat, lng = o["lat"], o["lng"]
        elif do_geocode:
            lat, lng, _ = geocode(addr, dong_of(r["도로명상세주소"]), district, cache)
        out.append({"name": r["학교명"].strip(), "code": r["표준학교코드"].strip(), "type": r["설립구분"].strip(),
                    "address": addr, "phone": r["전화번호"].strip(), "lat": lat, "lng": lng})
    return sorted(out, key=lambda x: x["name"])

def main():
    args = sys.argv[1:]
    district = args[args.index("--district") + 1] if "--district" in args else "용산구"
    do_geocode = "--no-geocode" not in args
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    academies = build_academies(district, do_geocode) + build_dojangs(district)
    schools = build_schools(district, do_geocode)
    payload = {"district": district, "builtFrom": ["NEIS 학원교습소정보", "지방행정 인허가(체육도장업)", "NEIS 초등학교 기본정보"],
               "academies": academies, "schools": schools}
    (OUT_DIR / "data.js").write_text("// 자동 생성: python3 -I scripts/build_data.py\nwindow.HAWON_DATA = "
                                     + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n")
    from collections import Counter
    print("academies", len(academies), Counter(a["category"] for a in academies).most_common())
    print("geo", Counter(a["geoPrecision"] for a in academies).most_common())
    print("schools", len(schools), [s["name"] for s in schools])

if __name__ == "__main__":
    main()
