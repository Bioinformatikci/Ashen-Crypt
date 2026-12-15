# Ashen Crypt

Tarayıcıda ve masaüstünde çalışan 2D, kafatası değiştirmeli bir zindan kaçış oyunu (prototip, v0.9).
Bütün görseller kodla çiziliyor; dışarıdan alınmış resim ya da ses yok.

## Oynamak

- **Linux:** [Releases](../../releases) sayfasından `AshenCrypt-0.9.0.AppImage` dosyasını indir,
  çalıştırılabilir yap (`chmod +x AshenCrypt-0.9.0.AppImage`) ve çift tıkla.
  Ayrıntı: `ashen-crypt-desktop/OKU-BENI.txt`.
- **Tarayıcı:** `ashen-crypt/` klasöründe bir yerel sunucu başlat ve `index.html`'i aç:
  ```
  cd ashen-crypt && python3 -m http.server 8000
  ```
  sonra http://localhost:8000

## Klasörler

| Klasör | İçerik |
|---|---|
| `ashen-crypt/` | Oyunun kendisi: düz JavaScript + canvas, derleme adımı yok. `index.html` betikleri sırayla yükler. |
| `ashen-crypt/config.js` | Ayarlanabilir bütün sayılar (hasar, hız, animasyon süreleri). Denge değişikliği buradan. |
| `ashen-crypt/screenshots/` | Ekran görüntüleri ve açıklamaları. |
| `ashen-crypt-desktop/` | Electron masaüstü sarmalayıcısı ve AppImage derlemesi. |

## AppImage'ı kendin derlemek (Linux)

```
cd ashen-crypt-desktop
npm install
npm run dist:linux      # çıktı: dist/AshenCrypt-<sürüm>.AppImage
```
Sürüm `ashen-crypt/config.js` içindeki `GAME_VERSION` ile `package.json` aynı olmalı, yoksa derleme durur.

## Katkı

1. Depoyu fork'la, yeni bir dal aç.
2. Değişikliği yap; oyunu tarayıcıda açıp dene (geliştirici konsolunda hata olmamalı).
3. Ne değiştiğini ve nasıl denediğini yazarak bir pull request aç.

Kurallar: oyun içi sayılar `config.js`'e; oynanıştaki rastgelelik `Math.random` değil tohumlu `rng()` ile.

## Lisans

GPL-3.0 (`LICENSE`). Kodu görebilir, değiştirebilir ve paylaşabilirsin. Değiştirilmiş sürümü
dağıtırsan onun kaynak kodunu da aynı lisansla açman gerekir.

Copyright (C) 2026 Ashen Crypt geliştiricileri
