"""YKS puan katsayıları.

2023-2025: YÖK Atlas "son yerleşen adayın netleri" verisinden sağlam (robust) en küçük
kareler ile çözülür; medyan hata 0,001 puanın altındadır.
2026: Netler henüz yayımlanmadığı için tahmindir. Her testin katsayısı, önceki yıllardaki
(katsayı x standart sapma) ilişkisi ve 2026 resmî standart sapmalarıyla ölçeklenir.

Doğrudan çalıştırılırsa yöntemin hata payını raporlar:  python scripts/coefficients.py
"""
import json
import pathlib

import numpy as np

from stats import STATS, TYPE_TESTS

RAW = pathlib.Path(__file__).resolve().parent.parent / "data-raw" / "netler.json"


def net_key(test: str) -> str:
    return "ydtYdilNet" if test == "ydt" else f"{test}Net"


def load_records() -> list[dict]:
    return json.loads(RAW.read_text(encoding="utf-8"))


def profiles(records, year, kind):
    """(netler matrisi, OBP'siz puan) döndürür."""
    tests = TYPE_TESTS[kind]
    rows = [r for r in records
            if r["yil"] == year and r["puanTuru"] == kind and r.get("obp") and r.get("tabanPuan")
            and r.get("katsayi") and all(r.get(net_key(t)) is not None for t in tests)]
    x = np.array([[r[net_key(t)] for t in tests] for r in rows], dtype=float)
    y = np.array([r["tabanPuan"] - r["katsayi"] * r["obp"] for r in rows])
    return x, y


def fit(records, year, kind) -> dict:
    x, y = profiles(records, year, kind)
    design = np.column_stack([np.ones(len(x)), x])
    keep = np.ones(len(x), bool)
    # Ek puanlı (meslek lisesi vb.) kayıtlar aykırıdır; iteratif olarak elenir.
    for _ in range(12):
        coef = np.linalg.lstsq(design[keep], y[keep], rcond=None)[0]
        residual = np.abs(y - design @ coef)
        keep = residual < max(0.02, 3 * np.median(residual))
    error = float(np.median(np.abs(y - design @ coef)[keep]))
    return {"base": float(coef[0]), "coef": dict(zip(TYPE_TESTS[kind], map(float, coef[1:]))),
            "error": error, "samples": int(keep.sum())}


def estimate(fitted: dict, kind: str, target: int, sources: list[int]) -> dict:
    """Kaynak yıllardan hedef yılın katsayılarını tahmin eder."""
    tests = TYPE_TESTS[kind]
    # katsayı * sapma: testin ağırlığıyla orantılı, yıldan yıla görece kararlı
    strength = {t: np.mean([fitted[y]["coef"][t] * STATS[y][t][2] for y in sources]) for t in tests}
    shape = {t: strength[t] / STATS[target][t][2] for t in tests}
    base = float(np.mean([fitted[y]["base"] for y in sources]))
    full = float(np.mean([fitted[y]["base"] + sum(fitted[y]["coef"][t] * STATS[y][t][0] for t in tests)
                          for y in sources]))
    scale = (full - base) / sum(shape[t] * STATS[target][t][0] for t in tests)
    return {"base": base, "coef": {t: float(shape[t] * scale) for t in tests}}


def predict(model: dict, kind: str, x: np.ndarray) -> np.ndarray:
    return model["base"] + x @ np.array([model["coef"][t] for t in TYPE_TESTS[kind]])


if __name__ == "__main__":
    data = load_records()
    for kind in TYPE_TESTS:
        fitted = {y: fit(data, y, kind) for y in (2023, 2024, 2025)}
        x, y = profiles(data, 2025, kind)
        scaled = predict(estimate(fitted, kind, 2025, [2023, 2024]), kind, x)
        naive = predict(fitted[2024], kind, x)
        for name, guess in (("ölçekli tahmin", scaled), ("geçen yılın aynısı", naive)):
            error = np.abs(guess - y)
            print(f"{kind:4} 2025 sınaması | {name:20} medyan {np.median(error):5.2f}  "
                  f"%90 {np.percentile(error, 90):6.2f}")
        print("     çözüm hatası:", {k: (round(v["error"], 4), v["samples"]) for k, v in fitted.items()})
