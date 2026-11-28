"""Ham veriyi uygulamanın okuduğu sıkıştırılmış JSON dosyalarına dönüştürür.

Girdi : data-raw/{yokatlas,netler,lise,lise-ek,lise-2024}.json
Çıktı : public/data/{meta,uni,uni-net,lise}.json
Kullanım:  python scripts/build_data.py
"""
import bisect
import collections
import datetime
import json
import math
import pathlib
import re

import coefficients as C
from stats import CUMULATIVE_2026, STATS, TYPE_TESTS

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data-raw"
OUT = ROOT / "public" / "data"
YEARS = [2026, 2025, 2024, 2023]
TYPES = ["SAY", "EA", "SÖZ", "DİL", "TYT"]


# ───────────────────────── yardımcılar ─────────────────────────
def read(name):
    return json.loads((RAW / name).read_text(encoding="utf-8"))


def write(name, value):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"  {name:14} {path.stat().st_size / 1024:8.0f} KB")


def tr_lower(text):
    return text.replace("I", "ı").replace("İ", "i").lower()


def tr_upper(text):
    return text.replace("i", "İ").replace("ı", "I").upper()


KEEP_UPPER = {
    "KKTC", "TOBB", "MEF", "T.C.", "TED", "OSTİM", "SANKO", "II", "III", "MSB", "ETÜ",
    "KTO", "İTÜ", "ODTÜ", "ASBÜ", "OSB",
}
KEEP_LOWER = {"ve", "ile"}

# Kılavuzdaki program adlarında büyük/küçük harfi bozulmuş yabancı adlar
NAME_FIXES = [
    ("((uolp-", "(UOLP-"),
    ("(suny Albany)", "(SUNY Albany)"),
    ("North Carolına Wılmıngton Üniversitesi (uncw)", "North Carolina Wilmington Üniversitesi (UNCW)"),
]


def tr_title(text):
    def word(match):
        w = match.group(0)
        if w in KEEP_UPPER:
            return w
        low = tr_lower(w)
        if low in KEEP_LOWER and match.start() > 0:
            return low
        # Tamlama eki küçük kalır: "Bezm-i Âlem", "Ahmed-i Hani"
        if low == "i" and match.string[match.start() - 1 : match.start()] == "-":
            return low
        return tr_upper(low[0]) + low[1:]

    return re.sub(r"T\.C\.|[^\s()/\-,.&]+", word, " ".join(text.split()))


def program_extra(full, group):
    """Program adından bölüm adı atıldıktan sonra kalan ek (dil, burs, yerleşke)."""
    for wrong, right in NAME_FIXES:
        full = full.replace(wrong, right)

    # İki alan "Zeka" / "Zekâ" gibi yalnız şapkada ayrışabiliyor
    def plain(text):
        return tr_lower(text).replace("â", "a")

    return full[len(group) :].strip() if plain(full[: len(group)]) == plain(group) else full


class Index:
    """Tekrarlanan metinleri sözlüğe alır."""

    def __init__(self, *initial):
        self.values, self.lookup = [], {}
        for value in initial:
            self.add(value)

    def add(self, value):
        if value not in self.lookup:
            self.lookup[value] = len(self.values)
            self.values.append(value)
        return self.lookup[value]


def number(value):
    try:
        result = float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return 0
    return result if result > 0 else 0


def isotonic_decreasing(values):
    """Pool Adjacent Violators: x arttıkça artmayan en yakın dizi."""
    blocks = []
    for v in values:
        blocks.append([v, 1])
        while len(blocks) > 1 and blocks[-2][0] < blocks[-1][0]:
            v2, n2 = blocks.pop()
            v1, n1 = blocks.pop()
            blocks.append([(v1 * n1 + v2 * n2) / (n1 + n2), n1 + n2])
    out = []
    for v, n in blocks:
        out += [v] * n
    return out


def interpolate(xs, ys, x):
    i = bisect.bisect_left(xs, x)
    if i <= 0:
        return ys[0]
    if i >= len(xs):
        return ys[-1]
    t = (x - xs[i - 1]) / (xs[i] - xs[i - 1])
    return ys[i - 1] + t * (ys[i] - ys[i - 1])


def score_curve(pairs, step, window):
    """(puan, değer) noktalarından, puan arttıkça azalan düzgün bir eğri üretir.

    değer = başarı sırası ya da yüzdelik dilim; logaritmik ölçekte çalışılır.
    """
    pairs = sorted(pairs)
    xs = [p[0] for p in pairs]
    ys = isotonic_decreasing([math.log(p[1]) for p in pairs])
    # Aynı puanlı noktaları birleştir
    merged = collections.OrderedDict()
    for x, y in zip(xs, ys):
        merged.setdefault(x, []).append(y)
    xs = list(merged)
    ys = [sum(v) / len(v) for v in merged.values()]
    grid = []
    x = math.ceil(xs[0] / step) * step
    while x < xs[-1]:
        # Pencere içi ortalama: merdiven basamaklarını yumuşatır
        samples = [interpolate(xs, ys, x + window * k / 4) for k in range(-4, 5)]
        grid.append((round(x, 3), sum(samples) / len(samples)))
        x += step
    grid = [(round(xs[0], 3), ys[0])] + grid + [(round(xs[-1], 3), ys[-1])]
    smooth = isotonic_decreasing([g[1] for g in grid])
    return [[g[0], math.exp(v)] for g, v in zip(grid, smooth)]


# ───────────────────────── üniversite ─────────────────────────
def build_universities():
    raw = read("yokatlas.json")
    unis, uni_ix = [], {}
    faculties, groups, cities, languages = Index(), Index(), Index(), Index("Türkçe")
    burses = Index("", "Burslu", "%50 İndirimli", "%25 İndirimli", "Ücretli")
    modes = Index("Örgün Öğretim", "Uzaktan Öğretim", "Açık Öğretim", "UOLP")
    uni_types = ["DEVLET", "VAKIF", "KKTC", "YURTDIŞI"]
    programs = []
    curve_points = collections.defaultdict(list)

    for p in raw["programlar"]:
        kind = p.get("puanTuru")
        if kind not in TYPES:
            continue
        name = p["universiteAdi"]
        if name not in uni_ix:
            uni_ix[name] = len(unis)
            home = p.get("uniIlAdi") or p.get("ilAdi") or "YURT DIŞI"
            unis.append([tr_title(name), uni_types.index(p["universiteTuru"]), cities.add(tr_title(home))])
        city = p.get("ilAdi") or p.get("uniIlAdi") or "YURT DIŞI"
        if p["universiteTuru"] in ("KKTC", "YURTDIŞI") and not p.get("ilAdi"):
            city = "KKTC" if p["universiteTuru"] == "KKTC" else "YURT DIŞI"

        group = p["birimGrupAdi"].strip()
        full = p["birimAdi"].strip()
        extra = program_extra(full, group)

        ranks, scores = [], []
        for suffix in ("", "1", "2", "3"):
            rank = int(number(p.get("basariSirasi" + suffix)))
            score = round(number(p.get("minPuan" + suffix)), 3)
            ranks.append(rank)
            scores.append(score)
        for i, (rank, score) in enumerate(zip(ranks, scores)):
            if rank and score:
                curve_points[(YEARS[i], kind)].append((score, rank))

        quota = [int(number(p.get(k))) for k in ("kontenjan", "gk1", "gk2", "gk3")]
        staff = [int(number(p.get(k))) for k in ("prof", "doc", "dou", "arGor")]
        conditions = [int(c) for c in str(p.get("kosul") or "").split(",") if c.strip().isdigit()]

        programs.append([
            p["kilavuzKodu"],
            uni_ix[name],
            faculties.add(tr_title(p["fymkAdi"])),
            groups.add(group),
            extra,
            TYPES.index(kind),
            0 if p["birimTuruAdi"] == "LISANS" else 1,
            p.get("ogrenimSuresi") or 0,
            burses.add(p.get("bursOraniAdi") or ""),
            languages.add(p.get("ogrenimDiliAdi") or "Türkçe"),
            modes.add(p.get("ogrenimTuruAdi") or "Örgün Öğretim"),
            cities.add(tr_title(city)),
            quota,
            int(number(p.get("gkY"))),
            ranks,
            scores,
            int(number(p.get("minBasariSirasi"))),
            int(number(p.get("ucret"))),
            p.get("akreditasyon") or "",
            staff if any(staff) else 0,
            conditions,
            p.get("birimEkTuru") or "",
        ])

    used = {c for row in programs for c in row[20]}
    data = {
        "unis": unis,
        "faculties": faculties.values,
        "groups": groups.values,
        "cities": cities.values,
        "languages": languages.values,
        "burses": burses.values,
        "modes": modes.values,
        "uniTypes": uni_types,
        "types": TYPES,
        "conditions": {k: " ".join(v.split()) for k, v in raw["kosullar"].items() if int(k) in used},
        "programs": programs,
    }
    curves = {}
    for year in YEARS:
        curves[year] = {}
        for kind in TYPES:
            points = curve_points[(year, kind)]
            curve = score_curve(points, step=2.0, window=3.0)
            curves[year][kind] = [[s, int(round(max(1, r)))] for s, r in curve]
    extend_curves(curves)
    return data, curves


def extend_curves(curves):
    """Program tabanlarının kapsamadığı uç bölgeleri tamamlar.

    2026: ÖSYM'nin resmî yığınsal dağılımı kullanılır.
    Önceki yıllar: uçlarda 2026 dağılımının şekli, o yılın uç noktasına oranlanır (tahmindir).
    """
    official = {}
    for kind in TYPES:
        points = dict((s, n) for s, n in CUMULATIVE_2026[kind])
        points[560] = 1
        official[kind] = sorted(points.items())
    for kind in TYPES:
        reference = official[kind]
        ref_x = [p[0] for p in reference]
        ref_y = [math.log(p[1]) for p in reference]
        for year in YEARS:
            curve = curves[year][kind]
            low, high = curve[0], curve[-1]
            low_ratio = 1 if year == 2026 else low[1] / math.exp(interpolate(ref_x, ref_y, low[0]))
            high_ratio = 1 if year == 2026 else high[1] / math.exp(interpolate(ref_x, ref_y, high[0]))
            head = [[s, int(round(n * low_ratio))] for s, n in reference if s < low[0] - 5]
            tail = []
            for s, n in reference:
                if s > high[0] + 5:
                    # Oran düzeltmesi 560'a doğru sönümlenir
                    fade = (560 - s) / (560 - high[0])
                    tail.append([s, int(round(max(1, n * high_ratio ** fade)))])
            merged = head + curve + tail
            # Sıra, puan arttıkça asla artmamalı
            for i in range(1, len(merged)):
                merged[i][1] = min(merged[i][1], merged[i - 1][1])
            curves[year][kind] = merged


def build_nets():
    latest = {}
    for r in read("netler.json"):
        code = r["kilavuzKodu"]
        if r.get("tabanPuan") and (code not in latest or r["yil"] > latest[code]["yil"]):
            latest[code] = r
    out = {}
    for code, r in latest.items():
        kind = r["puanTuru"]
        nets = [r.get(C.net_key(t)) for t in TYPE_TESTS[kind]]
        if any(v is None for v in nets):
            continue
        out[code] = [r["yil"], r.get("obp") or 0, nets]
    return out


def build_coefficients():
    records = C.load_records()
    models = {}
    for kind in TYPE_TESTS:
        fitted = {y: C.fit(records, y, kind) for y in (2023, 2024, 2025)}
        # 2026 tahmininin belirsizliği: aynı yöntemle 2025'i tahmin edip hatayı ölç
        x, actual = C.profiles(records, 2025, kind)
        guess = C.predict(C.estimate(fitted, kind, 2025, [2023, 2024]), kind, x)
        errors = sorted(abs(guess - actual))
        margin = float(errors[int(len(errors) * 0.8)])
        for year in (2023, 2024, 2025):
            models.setdefault(year, {})[kind] = {
                "base": round(fitted[year]["base"], 4),
                "coef": {t: round(v, 4) for t, v in fitted[year]["coef"].items()},
                "margin": 0,
            }
        est = C.estimate(fitted, kind, 2026, [2023, 2024, 2025])
        models.setdefault(2026, {})[kind] = {
            "base": round(est["base"], 4),
            "coef": {t: round(v, 4) for t, v in est["coef"].items()},
            "margin": max(1, round(margin)),
        }
    return models


# ───────────────────────── lise ─────────────────────────
def simple(text):
    return re.sub(r"[^a-z0-9]", "", tr_lower(text).translate(str.maketrans("çğıöşüâî", "cgiosuai")))


class Scores2024:
    """İlk kaynağın yanlış 2024 puanlarının yerine geçen puanları satır satır bulur.

    Bir satır ancak öteki yılların puanları çelişmiyorsa eşleşir; emin olunamayan okulun
    2024 puanı boş bırakılır, yanlış olan eski değere dönülmez.
    """

    def __init__(self, rows):
        self.by_name, self.by_score = collections.defaultdict(list), collections.defaultdict(list)
        for r in rows:
            self.by_name[(simple(r["il"]), simple(r["ilce"]), simple(r["okul"]), simple(r["dil"]))].append(r)
            if r["puan"]["2025"]:
                self.by_score[(simple(r["il"]), simple(r["dil"]), round(r["puan"]["2025"], 3))].append(r)

    @staticmethod
    def agreement(row, known):
        """(uyuşan yıl sayısı, çelişen yıl sayısı)"""
        pairs = [(score, row["puan"][year]) for year, score in known.items() if score and row["puan"][year]]
        same = sum(abs(a - b) < 0.002 for a, b in pairs)
        return same, len(pairs) - same

    def find(self, city, district, name, language, field, known):
        named = self.by_name.get((simple(city), simple(district), simple(name), simple(language)), [])
        rated = [(self.agreement(r, known), simple(r["alan"]) == simple(field), r) for r in named]
        good = [x for x in rated if x[0][0] and not x[0][1]]
        if good:
            return max(good, key=lambda x: (x[0][0], x[1]))[2]["puan"]["2024"] or 0
        same_field = [x for x in rated if x[1] and not x[0][1]]
        if len(same_field) == 1:
            return same_field[0][2]["puan"]["2024"] or 0
        # Adı farklı yazılmış okul: aynı il ve dilde 2025 puanı birebir olan satırlar tek değer veriyorsa
        if known["2025"]:
            pool = self.by_score.get((simple(city), simple(language), round(known["2025"], 3)), [])
            values = {r["puan"]["2024"] for r in pool if not self.agreement(r, known)[1]}
            if len(values) == 1:
                return values.pop() or 0
        return 0


def build_schools():
    rows = read("lise.json")
    scores_2024 = Scores2024(read("lise-2024.json"))
    found_2024 = 0
    extra = collections.defaultdict(list)
    for s in read("lise-ek.json"):
        extra[(simple(s["city"]), simple(s["school"]))].append(s)

    cities, districts = Index(), Index()
    types, languages, fields = Index(), Index("İngilizce"), Index("")
    schools, curve_points, matched = [], collections.defaultdict(list), 0

    for cells in rows:
        parts = [x.strip() for x in cells[0].split(" / ")]
        city, district, name = parts[0], parts[1], " / ".join(parts[2:])
        info = cells[1].split("\n")
        school_type = info[0].strip()
        language = info[1].strip() if len(info) > 1 else "İngilizce"
        field = tr_title(info[2].strip()) if len(info) > 2 else ""
        by_year = {}
        columns = [cells[i].split("\n") for i in (2, 3, 4, 5)]
        for year, quota, score, pct in zip(*columns):
            by_year[int(year)] = (int(number(quota)), round(number(score), 4), number(pct))
        values = [by_year.get(y, (0, 0, 0)) for y in YEARS]
        known = {str(y): values[YEARS.index(y)][1] for y in (2025, 2023)}
        corrected = round(scores_2024.find(city, district, name, language, field, known), 4)
        found_2024 += bool(corrected)
        quota, _, percentile = values[YEARS.index(2024)]
        values[YEARS.index(2024)] = (quota, corrected, percentile)
        for year, (_, score, pct) in zip(YEARS, values):
            if score and pct:
                curve_points[year].append((score, pct))

        candidates = extra.get((simple(city), simple(name)), [])
        best = None
        if candidates:
            best = min(candidates, key=lambda s: (
                abs((s.get("minScore") or 0) - values[0][1]), s.get("language") != language))
            matched += 1
        boarding, gender = "", ""
        if best:
            flat = " ".join((best.get("boarding") or "").split())
            if flat.startswith("Var"):
                boys = re.search(r"Erkek\((\d+)\)", flat)
                girls = re.search(r"K[ıi]z\((\d+)\)", flat)
                has_boys = boys and int(boys.group(1)) > 0
                has_girls = girls and int(girls.group(1)) > 0
                boarding = "KE" if has_boys and has_girls else "E" if has_boys else "K" if has_girls else "V"
            elif flat == "Yok":
                boarding = "-"
            gender = {"Kız": "K", "Erkek": "E", "Kız/Erkek": "KE"}.get(best.get("gender"), "")

        schools.append([
            cities.add(city), districts.add(district), name, types.add(school_type),
            languages.add(language), fields.add(field),
            [v[0] for v in values], [v[1] for v in values], [v[2] for v in values],
            boarding, gender,
        ])

    print(f"  pansiyon/cinsiyet eşleşmesi: {matched}/{len(rows)}")
    print(f"  2024 puanı bulunan satır: {found_2024}/{len(rows)}")
    curves = {}
    for year in YEARS:
        curve = score_curve(curve_points[year], step=2.0, window=4.0)
        curves[year] = [[s, round(max(0.01, min(100, p)), 3)] for s, p in curve]
    data = {
        "cities": cities.values, "districts": districts.values, "types": types.values,
        "languages": languages.values, "fields": fields.values, "schools": schools,
    }
    return data, curves


def lgs_model():
    """MEB 2026 Merkezî Sınav Raporu'ndaki resmî test istatistiklerinden LGS katsayı tahmini.

    Standart sapma yayımlanmadığı için madde güçlüğü (p) ve KR-20 güvenirliğinden türetilir.
    """
    tests = {  # soru, ağırlık, güçlük, güvenirlik
        "tur": (20, 4, 0.47, 0.82), "ink": (10, 1, 0.53, 0.81), "din": (10, 1, 0.63, 0.72),
        "dil": (10, 1, 0.44, 0.88), "mat": (20, 4, 0.28, 0.86), "fen": (20, 4, 0.45, 0.87),
    }
    shape = {}
    for key, (k, weight, p, r) in tests.items():
        item_variance = k * p * (1 - p) * 0.9
        sd = math.sqrt(item_variance / (1 - r * (k - 1) / k))
        shape[key] = weight / sd
    base = 194.75
    scale = (500 - base) / sum(shape[t] * tests[t][0] for t in tests)
    return {"base": base, "coef": {t: round(shape[t] * scale, 4) for t in tests}, "margin": 8}


def main():
    print("Üniversite programları…")
    uni, rank_curves = build_universities()
    print("Lise verisi…")
    schools, pct_curves = build_schools()
    print("Katsayılar…")
    meta = {
        "built": datetime.date.today().isoformat(),
        "years": YEARS,
        "yks": {
            "models": build_coefficients(),
            "stats": {y: {t: list(v) for t, v in STATS[y].items()} for y in STATS},
            "typeTests": TYPE_TESTS,
            "rankCurves": rank_curves,
        },
        "lgs": {"model": lgs_model(), "pctCurves": pct_curves},
        "counts": {
            "programs": len(uni["programs"]),
            "universities": len(uni["unis"]),
            "schools": len(schools["schools"]),
        },
    }
    print("Yazılıyor…")
    write("meta.json", meta)
    write("uni.json", uni)
    write("uni-net.json", build_nets())
    write("lise.json", schools)


if __name__ == "__main__":
    main()
