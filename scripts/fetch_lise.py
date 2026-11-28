"""LGS lise taban puanı ve yüzdelik dilimlerini indirir.

Kaynaklar
  1) inekle.com il sayfaları: 2023-2026 taban puanı, yüzdelik dilim, kontenjan
     (sayfa notuna göre MEB e-Okul tercih rehberiyle doğrulanmış; robots.txt izinli)
  2) github.com/hasakguldev/acik-veri (CC BY 4.0): pansiyon ve cinsiyet bilgisi
  3) github.com/muhammerozturk55/lgs-taban-puanlar (lisans belirtilmemiş): 2024 taban puanları.
     1. kaynağın 2024 puanları yanlış çıktı; bu kaynağınkiler resmî İstanbul verisi ve
     22.07.2024 ilk yerleştirme listeleriyle uyuşuyor. 2023 ve 2025 satır eşleştirmek için okunur.

Çıktı: data-raw/lise.json, data-raw/lise-ek.json, data-raw/lise-2024.json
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
# Denetlenen sürüme sabitlenir: kaynak sonradan değişirse veri sessizce değişmesin
REPO_2024 = "muhammerozturk55/lgs-taban-puanlar"
COMMIT_2024 = "aac65258d9f2b8ed6156640cce71deee8744f373"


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


def fetch_2024() -> None:
    """İl dosyalarını okur. Dosyalar JavaScript'tir; çalıştırılmaz, içindeki JSON dizisi ayrıştırılır."""
    tree = json.loads(get(f"https://api.github.com/repos/{REPO_2024}/git/trees/{COMMIT_2024}"))
    files = [f["path"] for f in tree["tree"] if re.fullmatch(r"[a-z]+\.js", f["path"]) and f["path"] != "okullar.js"]
    if len(files) != 81:
        raise SystemExit(f"81 il dosyası beklenirken {len(files)} bulundu")
    rows = []
    for path in files:
        text = get(f"https://raw.githubusercontent.com/{REPO_2024}/{COMMIT_2024}/{path}")
        for r in json.loads(text[text.index("["): text.rindex("]") + 1]):
            rows.append({
                "il": r["il"], "ilce": r["ilce"], "okul": r["okulAdi"], "alan": r.get("alanAdi") or "",
                "dil": r["yabanciDil"],
                "puan": {y: (r["yillar"].get(y) or {}).get("puan") for y in ("2023", "2024", "2025")},
            })
        time.sleep(0.2)
    RAW.mkdir(parents=True, exist_ok=True)
    (RAW / "lise-2024.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(rows)} satır -> {RAW / 'lise-2024.json'}")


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
    fetch_2024()


if __name__ == "__main__":
    main()
