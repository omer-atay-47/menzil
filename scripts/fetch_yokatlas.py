"""YÖK Atlas'ın herkese açık tercih kılavuzu API'sinden tüm programları indirir.

Çıktı: data-raw/yokatlas.json  (koşul metinleri ayıklanmış ham kayıtlar)
Kullanım:  python scripts/fetch_yokatlas.py
"""
import json
import pathlib
import time
import urllib.request

API = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data-raw" / "yokatlas.json"
PAGE_SIZE = 1000


def fetch(page: int) -> dict:
    request = urllib.request.Request(
        API,
        data=json.dumps({"page": page, "size": PAGE_SIZE}).encode(),
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "Mozilla/5.0 (veri-indirme; egitim amacli)",
        },
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                return json.load(response)
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


def main() -> None:
    first = fetch(0)
    records = list(first["content"])
    print(f"{first['totalElements']} kayıt, {first['totalPages']} sayfa, yıl {first.get('yil')}")
    for page in range(1, first["totalPages"]):
        records += fetch(page)["content"]
        time.sleep(0.5)  # sunucuyu yormamak için
        print(f"  sayfa {page + 1}/{first['totalPages']}", flush=True)

    conditions: dict[str, str] = {}
    for record in records:
        for item in record.pop("kosulList", None) or []:
            conditions.update(item)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps({"yil": first.get("yil"), "kosullar": conditions, "programlar": records},
                   ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"{len(records)} kayıt -> {OUT} ({OUT.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
