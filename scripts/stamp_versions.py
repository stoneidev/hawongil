"""prototype/index.html의 css·js 주소에 내용 해시(?v=xxxx)를 붙인다.
파일이 바뀌면 주소가 바뀌어서 브라우저가 예전 파일을 캐시에서 꺼내 쓰지 않는다.
prototype/ 파일을 고친 뒤에 실행한다: python3 -I scripts/stamp_versions.py
"""
import hashlib
import re
from pathlib import Path

D = Path(__file__).resolve().parent.parent / "prototype"
html = (D / "index.html").read_text()
for f in ["styles.css", "data.js", "core.js", "app.js"]:
    v = hashlib.sha256((D / f).read_bytes()).hexdigest()[:8]
    html = re.sub(rf'(href|src)="{re.escape(f)}(\?v=[0-9a-f]+)?"', rf'\1="{f}?v={v}"', html)
    print(f"{f}?v={v}")
(D / "index.html").write_text(html)
