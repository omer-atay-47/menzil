"""LGS lise taban puanı ve yüzdelik dilimlerini indirir.

Kaynaklar
  1) inekle.com il sayfaları: 2023-2026 taban puanı, yüzdelik dilim, kontenjan
     (sayfa notuna göre MEB e-Okul tercih rehberiyle doğrulanmış; robots.txt izinli)
  2) github.com/hasakguldev/acik-veri (CC BY 4.0): pansiyon ve cinsiyet bilgisi

Çıktı: data-raw/lise.json, data-raw/lise-ek.json
Kullanım:  python scripts/fetch_lise.py
"""
import html.parser
import json
import pathlib
import re
import time
import urllib.request

RAW = pathlib.Path(__file__).resolve().parent.parent / "data-raw"
INDEX = "https://inekle.com/blog/lgs-lise-taban-puanlari-2026-2027-il-il-liste/"
EXTRA = "https://raw.githubusercontent.com/hasakguldev/acik-veri/main/lgs/schools.json"


def get(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (veri-indirme; egitim amacli)"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                return response.read().decode("utf-8")
        except Exception:
            if attempt == 3:
                raise
            time.sleep(3 * (attempt + 1))


class Tables(html.parser.HTMLParser):
    """Sayfadaki tablo satırlarını, hücre içi <br> satır sonu olacak şekilde okur."""

    def __init__(self):
        super().__init__()
        self.rows, self.row, self.cell = [], None, None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag == "td" and self.row is not None:
            self.cell = []
        elif tag == "br" and self.cell is not None:
            self.cell.append("\n")

    def handle_endtag(self, tag):
        if tag == "td" and self.cell is not None:
            self.row.append("".join(self.cell).strip())
            self.cell = None
        elif tag == "tr" and self.row is not None:
            if self.row:
                self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)


def main() -> None:
    index = get(INDEX)
    paths = sorted(set(re.findall(r"/blog/[a-z0-9-]+-lise-taban-puanlari-2026[a-z0-9-]*/", index)))
    paths = [p for p in paths if "/lgs-lise-" not in p]
    print(f"{len(paths)} il sayfası")

    rows = []
    for number, path in enumerate(paths, 1):
        parser = Tables()
        parser.feed(get("https://inekle.com" + path))
        found = [r for r in parser.rows if len(r) == 6 and r[0].count(" / ") >= 2]
        if not found:
            print(f"  UYARI: tablo bulunamadı: {path}")
        rows += found
        print(f"  {number:2}/{len(paths)} {path.split('/')[2][:30]:30} {len(found)} satır", flush=True)
        time.sleep(0.8)

    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / "lise.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (RAW / "lise-ek.json").write_text(get(EXTRA), encoding="utf-8")
    print(f"{len(rows)} lise satırı -> {RAW / 'lise.json'}")


if __name__ == "__main__":
    main()
