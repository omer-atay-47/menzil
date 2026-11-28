# Menzil

YKS ve LGS sonucuna göre hangi bölümlere ve liselere yetişebileceğini gösteren web uygulaması.
Telefonda ve bilgisayarda çalışır; netlerini, listeni ve ayarlarını yalnız kendi tarayıcında saklar.

## Açmak

`baslat.bat` dosyasına çift tıkla. İlk açılışta gerekenleri kurar, uygulamayı derler ve tarayıcıda
`http://localhost:4180` adresini açar. Açılan siyah pencere kapanınca uygulama da kapanır.

Bilgisayarda [Node.js](https://nodejs.org) kurulu olmalı.

## Yayındaki adres

<https://omer-atay-47.github.io/menzil/>

`main` dalına gönderilen her değişiklik GitHub Actions ile sınanır, derlenir ve birkaç dakika içinde
bu adreste yayımlanır (`.github/workflows/yayinla.yml`).

## Bilgisayardan telefona açmak (yayımlamadan)

1. Telefon ile bilgisayar aynı Wi-Fi ağında olsun.
2. `telefonda-ac.bat` dosyasına çift tıkla.
3. Pencerede **Network:** ile başlayan adresi (örnek: `http://192.168.1.20:4181`) telefonun tarayıcısına yaz.
4. Windows izin sorarsa yalnız **Özel ağlar** için izin ver.

Pencere açıkken aynı ağdaki herkes uygulamayı açabilir; okul ya da kafe gibi ortak ağlarda kullanma.
Telefondaki liste ve netler telefonda saklanır, bilgisayardakilerle eşitlenmez.

### Telefona uygulama gibi yüklemek

Ana ekran simgesi, tam ekran açılış ve **çevrimdışı çalışma** `https` ister; yayındaki adreste çalışır,
yukarıdaki `http` Wi-Fi adresinde çalışmaz. Yayındaki adresi telefonda açtıktan sonra:

- Android (Chrome): ⋮ menüsü → **Uygulamayı yükle** ya da **Ana ekrana ekle**
- iPhone (Safari): Paylaş → **Ana Ekrana Ekle**

## Neler yapıyor?

| Ekran | İşlevi |
| --- | --- |
| Ana sayfa | Öteki ekranlara kısayollar; sıranı ya da puanını yazıp aday dağılımında yerini gör. |
| Taban sorgula | Üniversiteyi yaz, bölümü seç: son yerleşenin puanı, sırası, netleri ve 4 yıllık geçmişi. |
| Üniversiteler | Puan türü, bölüm, şehir, üniversite, burs, dil ve öğretim türüne göre arama; 4 yıllık taban eğilimi. |
| Program paneli | Taban sırası ve puanı, kontenjan, son yerleşenin netleri (senin netlerinle yan yana), ücret, kadro, kılavuz koşulları, benzer programlar. |
| Liseler | Yüzdelik dilime göre sınavla öğrenci alan liseler; il, tür, dil, pansiyon filtreleri. |
| Hesapla | Netten YKS ve LGS puanı; aynı netlerle 2023–2026'da kaçıncı olacağın; sıra ↔ puan çevirici. |
| Listem | 24 üniversite / 10 lise tercihi, sıralama, liste uyarıları, yazdırma ve Excel'e aktarma. |
| Karşılaştır | Üç programa kadar yan yana. |
| Rehber | Tercih yaparken dikkat edilecekler, başarı sırası şartları, veri kaynakları. |

## Sonuçlar ne kadar güvenilir?

Menzil resmî bir uygulama değildir. Tercih yapmadan önce ÖSYM ve MEB'in güncel kılavuzuna bak.

**YKS puanı**

- 2023–2025 katsayıları, o yıl programlara son yerleşen adayların gerçek net ve puanlarından çözüldü.
- 2026 katsayıları **tahmindir**. Yöntem 2025 üzerinde sınandığında sapma (ortanca / yüzde 90'lık dilim):

| Puan türü | Ortanca | Yüzde 90 | Uygulamada gösterilen pay |
| --- | --- | --- | --- |
| TYT | 0,56 | 1,90 | ±1 |
| SAY | 0,44 | 1,21 | ±1 |
| EA | 2,26 | 3,22 | ±3 |
| SÖZ | 6,58 | 11,28 | ±10 |
| DİL | 2,01 | 4,19 | ±4 |

- Sıralamalar yayımlanmış puan–sıra noktalarından ara değerlenir; 2025 ve öncesinin uç sıraları yaklaşıktır.
- Meslek lisesi ek puanı hesaba katılmaz.

**LGS puanı** her yıl için tahmindir (±8): MEB testlerin standart sapmasını yayımlamadığı için katsayılar
2026 sınav raporundaki güçlük ve güvenirlik değerlerinden türetildi.

**"Rahat / Yetiyor / Sınırda / Zor"** etiketleri sıranı ya da dilimini geçen yılın tabanıyla karşılaştırır.
Yerleşme garantisi değildir.

## Veri

Veriler 28 Kasım 2026'da derlendi: 21.491 üniversite programı, 228 üniversite, 3.180 lise seçeneği.
Lise 2024 taban puanları 29 Kasım 2026'da değiştirildi: ilk kaynaktaki değerler yanlıştı. Yeni değerler
resmî İstanbul verisi ve 22 Temmuz 2024 İstanbul ve Ordu listeleriyle karşılaştırıldı. Eşleştirilemeyen
okullarda 2024 puanı boştur. 2024 yüzdelik dilimleri değişmedi; puanlarla tam tutarlı olmadıkları için
2024 LGS dilim tahmini öteki yıllardan daha kabadır.

| Veri | Kaynak |
| --- | --- |
| Tabanlar, sıralar, kontenjan, koşullar, son yerleşen netleri | [YÖK Atlas](https://yokatlas.yok.gov.tr/) |
| Test istatistikleri ve puan dağılımı | [ÖSYM](https://www.osym.gov.tr/) |
| Lise taban puanı (2023, 2025, 2026), yüzdelik dilim ve kontenjan | [inekle.com](https://inekle.com/blog/lgs-lise-taban-puanlari-2026-2027-il-il-liste/) (üçüncü taraf; MEB e-Okul ile doğrulandığını belirtiyor) |
| Lise 2024 taban puanı | [lgs-taban-puanlar](https://github.com/muhammerozturk55/lgs-taban-puanlar) (üçüncü taraf; lisans belirtilmemiş) |
| Pansiyon ve cinsiyet bilgisi | [acik-veri](https://github.com/hasakguldev/acik-veri), Hasan Akgül, CC BY 4.0 |

Veriler kaynaklarına aittir; bu depo onlar üzerinde bir kullanım hakkı vermez. Bir kaynak kendi verisinin
kaldırılmasını isterse ilgili dosya yayından çıkarılır.

### Veriyi yenilemek

Python 3 gerekir.

```powershell
npm run data:fetch
```

```powershell
npm run data:build
```

Yeni bir sınav yılı için ayrıca `scripts/stats.py` içine ÖSYM'nin test istatistikleri ve puan dağılımı
eklenmeli, `scripts/build_data.py` içindeki yıl listesi güncellenmelidir. Bazı ekran yazıları da yılı
doğrudan içerir.

## Geliştirme

```powershell
npm run dev
```

```powershell
npm test
```

```powershell
npm run build
```

- `src/pages` ekranlar, `src/components` ortak parçalar
- `src/lib` hesaplama, veri okuma, filtreleme ve kayıt
- `src/styles` tasarım değişkenleri ve stiller (açık ve koyu tema)
- `src/styles/touch.css` telefona özgü dokunma, güvenli alan ve alttan açılan panel kuralları
- `scripts` veri indirme ve işleme, çevrimdışı katman (`sw-plugin.ts`) ve simge üretimi (`make_icons.py`)
- `tests` hesaplama mantığı ve veri dosyası testleri

`npm run build` sonrası oluşan `dist` klasörü herhangi bir statik web sunucusunda yayımlanabilir.
Dosyayı doğrudan çift tıklayarak açmak çalışmaz; veri dosyaları bir sunucu üzerinden okunur.
