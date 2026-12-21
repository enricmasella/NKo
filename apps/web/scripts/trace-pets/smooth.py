"""
Alisa los contornos calcados de las mascotas: el calco deja escalones de un píxel que en los planos cortos se ven como un borde rugoso.
Cada contorno se remuestrea a paso fijo, se suaviza sin encoger (Taubin) respetando las esquinas marcadas, se simplifica y se vuelve a escribir en curvas.

  python scripts/trace-pets/smooth.py src/pets/*.json     (sobrescribe; ejecutar una sola vez sobre el calco original)
"""
import glob, json, re, sys
import numpy as np

STEP, SIGMA, EPS = 4.0, 2.6, 0.9

def parse(d):
    out, cur, p = [], [], (0, 0)
    for cmd, args in re.findall(r"([MCLZ])([^MCLZ]*)", d):
        n = [float(x) for x in re.findall(r"-?[\d.]+", args)]
        if cmd == "M":
            if len(cur) > 2: out.append(np.array(cur))
            p = (n[0], n[1]); cur = [p]; n = n[2:]
            for i in range(0, len(n), 2): p = (n[i], n[i + 1]); cur.append(p)
        elif cmd == "L":
            for i in range(0, len(n), 2): p = (n[i], n[i + 1]); cur.append(p)
        elif cmd == "C":
            for i in range(0, len(n), 6):
                a, b, c, e = map(np.array, (p, n[i:i + 2], n[i + 2:i + 4], n[i + 4:i + 6]))
                for t in np.linspace(0, 1, 9)[1:]: cur.append(tuple((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * e))
                p = tuple(e)
    if len(cur) > 2: out.append(np.array(cur))
    return out

def resample(P):
    P = np.vstack([P, P[:1]]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    n = max(12, int(s[-1] / STEP)); t = np.linspace(0, s[-1], n, endpoint=False)
    return np.c_[np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])], s[-1]

def blur(P, sigma):
    r = min(int(sigma * 3) + 1, (len(P) - 1) // 2); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * sigma ** 2)); k /= k.sum()
    return sum(w * np.roll(P, -j, axis=0) for j, w in zip(range(-r, r + 1), k))

def smooth(P, length):
    s = SIGMA * min(1, length / 260)
    if s < 0.6: return P
    Q = P
    for _ in range(3): B = blur(Q, s); Q = B + (B - blur(B, s))
    # esquinas de verdad (se separan mucho del suavizado): se quedan donde estaban
    d = np.hypot(*(Q - P).T); w = np.clip((d - 3.2) / 3.0, 0, 1)[:, None]; w = blur(w, 1.2)
    return Q * (1 - w) + P * w

def rdp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop()
        if b - a < 2: continue
        v = P[b] - P[a]; L = np.hypot(*v); q = P[a + 1:b] - P[a]
        d = np.abs(v[0] * q[:, 1] - v[1] * q[:, 0]) / L if L > 1e-6 else np.hypot(*q.T)
        i = int(np.argmax(d))
        if d[i] > eps: m = a + 1 + i; keep[m] = True; st += [(a, m), (m, b)]
    return P[keep]

f = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
def write(P):
    n = len(P); out = [f"M{f(P[0][0])} {f(P[0][1])}"]
    for i in range(n):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % n], P[(i + 2) % n]; L = np.hypot(*(c - b))
        def tan(u, v, w): t = w - u; l = np.hypot(*t); return t / l * L / 3 if l > 1e-6 else t * 0
        q, r = b + tan(a, b, c), c - tan(b, c, d); out.append("C" + " ".join(f(x) for x in (*q, *r, *c)))
    return "".join(out) + "Z"

for pat in sys.argv[1:]:
    for path in glob.glob(pat):
        j = json.load(open(path, encoding="utf8"))
        for l in j["layers"]:
            subs = []
            for P in parse(l["d"]):
                R, L = resample(P); S = smooth(R, L); m = len(S) // 2
                K = np.vstack([rdp(S[:m + 1], EPS), rdp(np.vstack([S[m:], S[:1]]), EPS)[1:-1]])
                if len(K) >= 3: subs.append(write(K))
            l["d"] = "".join(subs)
        json.dump(j, open(path, "w", encoding="utf8"), separators=(",", ":"), ensure_ascii=False)
