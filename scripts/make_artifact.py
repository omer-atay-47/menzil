"""claude.ai üzerinde yayımlanacak sayfayı hazırlar.

Önce `vite build --mode artifact --outDir dist-artifact` çalışır; bu betik çıkan dosyalardan
yayın iskeletine uygun sayfayı (page.html) ve birlikte yüklenecek dosyaların listesini üretir.
"""

import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist-artifact"
# Yayın sayfasında karşılığı olmayanlar: kendi sayfamız ve telefona yükleme / çevrimdışı dosyaları
SKIP = {
    "index.html", "page.html", "files.json", "sw.js", "manifest.webmanifest",
    "apple-touch-icon.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png",
}

# Yayın iskeleti sayfanın üstüne ve altına telefonun güvenli alanı kadar boşluk bırakır;
# üst çubuk bu boşluğun altında durur, boşluğun kendisi sayfa rengine boyanır.
HOST_CSS = """
  body::before { content: ""; position: fixed; inset: 0 0 auto; height: env(safe-area-inset-top, 0px);
    background: var(--bg); z-index: 45; }
  .topbar { top: env(safe-area-inset-top, 0px); padding-top: 0; }
"""


def main() -> None:
    html = (DIST / "index.html").read_text(encoding="utf-8")
    script = re.search(r'<script type="module"[^>]*\bsrc="([^"]+)"', html)
    styles = re.findall(r'<link rel="stylesheet"[^>]*\bhref="([^"]+)"', html)
    if not script or not styles:
        raise SystemExit("dist-artifact/index.html içinde betik ya da stil bulunamadı")

    page = "\n".join(
        [
            "<title>Menzil</title>",
            *[f'<link rel="stylesheet" href="{href}">' for href in styles],
            f"<style>{HOST_CSS}</style>",
            '<div id="root" lang="tr"></div>',
            "<script>document.documentElement.lang = 'tr';</script>",
            f'<script type="module" src="{script.group(1)}"></script>',
            "",
        ]
    )
    (DIST / "page.html").write_text(page, encoding="utf-8")

    files = sorted(
        path.relative_to(DIST).as_posix()
        for path in DIST.rglob("*")
        if path.is_file() and path.relative_to(DIST).as_posix() not in SKIP
    )
    (DIST / "files.json").write_text(json.dumps({name: name for name in files}, indent=1), encoding="utf-8")
    total = sum((DIST / name).stat().st_size for name in files)
    print(f"{len(files)} dosya, {total / 1_048_576:.1f} MB")
    print(json.dumps({name: name for name in files}))


if __name__ == "__main__":
    main()
