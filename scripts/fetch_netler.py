"""YÖK Atlas "Net Sihirbazı" verisini indirir: her programa son yerleşen adayın netleri.

Hem puan hesaplama katsayılarını doğrulamak hem de program detayında göstermek için kullanılır.
Çıktı: data-raw/netler.json
Kullanım:  python scripts/fetch_netler.py
"""
import json
import pathlib
import time
import urllib.request

API = "https://yokatlas.yok.gov.tr/api/netler/search"
OUT = pathlib.Path(__file__).resolve().parent.parent / "data-raw" / "netler.json"


def fetch(page: int) -> dict:
    request = urllib.request.Request(
        API,
        data=json.dumps({"page": page, "size": 1000}).encode(),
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
    print(f"{first['totalElements']} kayıt, {first['totalPages']} sayfa")
    for page in range(1, first["totalPages"]):
        records += fetch(page)["content"]
        time.sleep(0.5)
        if page % 10 == 0:
            print(f"  sayfa {page + 1}/{first['totalPages']}", flush=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(records)} kayıt -> {OUT}")


if __name__ == "__main__":
    main()
