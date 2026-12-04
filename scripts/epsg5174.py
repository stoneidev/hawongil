"""EPSG:5174 (Korean 1985 / Modified Central Belt, Bessel) → WGS84 변환. 외부 라이브러리 없이 구현.
지방행정 인허가 데이터(localdata.go.kr)의 좌표정보(X,Y)가 이 좌표계를 쓴다."""
import math

A_B, F_B = 6377397.155, 1 / 299.1528128          # Bessel 1841
A_W, F_W = 6378137.0, 1 / 298.257223563           # WGS84
LAT0, LON0 = math.radians(38.0), math.radians(127.0028902777778)
K0, X0, Y0 = 1.0, 200000.0, 500000.0
# proj towgs84 (Position Vector): dx,dy,dz[m], rx,ry,rz[arcsec], ds[ppm]
TOWGS84 = (-115.80, 474.99, 674.11, 1.16, -2.31, -1.63, 6.43)

def _meridian(phi, a, e2):
    e4, e6 = e2 * e2, e2 ** 3
    return a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
                - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * math.sin(2 * phi)
                + (15 * e4 / 256 + 45 * e6 / 1024) * math.sin(4 * phi)
                - (35 * e6 / 3072) * math.sin(6 * phi))

def _tm_inverse(x, y):
    a, e2 = A_B, F_B * (2 - F_B)
    ep2 = e2 / (1 - e2)
    M = _meridian(LAT0, a, e2) + (y - Y0) / K0
    mu = M / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256))
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    phi1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu)
            + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
            + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    s, c, t = math.sin(phi1), math.cos(phi1), math.tan(phi1)
    C1, T1 = ep2 * c * c, t * t
    N1 = a / math.sqrt(1 - e2 * s * s)
    R1 = a * (1 - e2) / (1 - e2 * s * s) ** 1.5
    D = (x - X0) / (N1 * K0)
    lat = phi1 - (N1 * t / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * D ** 4 / 24
                                  + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * D ** 6 / 720)
    lon = LON0 + (D - (1 + 2 * T1 + C1) * D ** 3 / 6
                  + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * D ** 5 / 120) / c
    return lat, lon

def _to_ecef(lat, lon, a, f):
    e2 = f * (2 - f)
    N = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
    return (N * math.cos(lat) * math.cos(lon), N * math.cos(lat) * math.sin(lon), N * (1 - e2) * math.sin(lat))

def _from_ecef(X, Y, Z, a, f):
    e2 = f * (2 - f)
    lon = math.atan2(Y, X)
    p = math.hypot(X, Y)
    lat = math.atan2(Z, p * (1 - e2))
    for _ in range(6):
        N = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
        lat = math.atan2(Z + e2 * N * math.sin(lat), p)
    return lat, lon

def to_wgs84(x, y):
    """(X, Y) in EPSG:5174 → (lat, lng) in degrees WGS84."""
    lat, lon = _tm_inverse(x, y)
    X, Y, Z = _to_ecef(lat, lon, A_B, F_B)
    dx, dy, dz, rx, ry, rz, ds = TOWGS84
    rx, ry, rz = (math.radians(v / 3600) for v in (rx, ry, rz))
    m = 1 + ds * 1e-6
    Xw = dx + m * (X - rz * Y + ry * Z)
    Yw = dy + m * (rz * X + Y - rx * Z)
    Zw = dz + m * (-ry * X + rx * Y + Z)
    lat, lon = _from_ecef(Xw, Yw, Zw, A_W, F_W)
    return math.degrees(lat), math.degrees(lon)
