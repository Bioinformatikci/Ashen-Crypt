# Game Brief: Ashen Crypt

## In your words
`/prototype rougelike/ bunu düzgün prototip yap`
Yol seçimi: "Tarayıcıya taşı" — oyunu HTML5 Canvas + JavaScript'e yeniden yazar: prototypes/ashen-crypt/ altına, aynı mekaniklerle. Orijinal Python klasörüne dokunulmaz.
After play: kaldığın yerden devam et oyunu geliştir gerçek bir indie oyun yap yaratıcı güzel olsun basit olmasın ilerlet
After play: bir sürü güzel şey eklemişsin ama istediğim şey şuydu akıcı karakter haraket animasyonu düz çizgi değil yani deadcells gibi akıcı animasyonlar gibi şimdilik bunu not al bir dahakinebunun üzeirnde çalışcaz

After play: hala basit bir oyun oynuyorum hissi geçmedi bu oyun bir indie ve kendine has özellikleri olsun sen sadece kopyalamışsın basit şeyler eklemişsin kötü değil bir kaç saat için ama sadece sana bana gerçekten kaliteli indie oyun yap demem yeterli değil sanırım genel bir oyunda yapılanları olanları eksikleri oyun devamı için notlar yaz md ye kaydet
After play: oyuna yeni bölümler özellikler ekleme var olan şeyleri güzelleştir mükemmelleştir bir kaç ajanla mükemmeleştir
After play: commitle iyi fena değil çok az kasıyo
**Pitch:** Kafatası değiştiren küçük bir iskeletle, her ölümün son 4 saniyeni tekrar oynayan bir kül hayaleti bıraktığı, kat kat inen bir souls-like mahzen. *(inferred (strong))*

**Genre:** 2D yandan görünüşlü aksiyon roguelite / souls-like platform

**Controls:** A/D veya oklar yürü · Space/W zıpla (basılı tut = yüksek) · J saldırı · K/Shift dodge · U özel yetenek · L kafa değiştir · E şişe · F etkileşim · Esc duraklat

**Question:** Pygame sürümünün dövüş hissi ve Ash Echo döngüsü tarayıcıda, ayarlanabilir değerlerle aynı şekilde çalışıyor mu? *(guessed)*

**Hooks:** Ash Echo — ruhların, son 4 saniyeni döngüyle tekrar oynayan ve sana vurabilen bir hayalette kalır. Marrow Resonance — isabetten sonra 0.3 sn içinde kafa değiştir → sonraki vuruş ×1.5, +20 stamina.

**Intent:**

## Look and references
- Look: karanlık mor-gri gotik mahzen; paralaks sütun/kemer katmanları, yükselen kor zerreleri, meşalelerin sıcak haleleri. Oyuncu hep en açık renk (kemik beyazı), düşmanlar mat mor-gri, tehlike turuncu/kırmızı. Telegraph dili: beyaz göz = normal saldırı, turuncu göz = ağır, kırmızı zemin alanı = alan saldırısı. Her figür kodla çizilmiş (orijinal `art.py`/`enemy_art.py` birebir taşınır); emoji yok, düz daire yok.
- References: kendi pygame sürümü (`rougelike/`); tür referansı Dark Souls (bonfire, ruhları geri alma) ve Skul (kafa değiştirme) — değer, imza değil.
- View: 2D · Camera: yandan, oyuncuyu bakış yönüne 60 px önden takip eden yumuşak yatay kamera, 960×540.

## First minute
Başlık ekranı → Enter. Bonfire odasında doğarsın; kontroller ekranın altında. Sağa yürü, kapıdan ilk dövüş odasına geç: 2-3 Hollow/Archer. Gözü beyaz parlayan Hollow'a dodge at, J ile kes, ruhlar sayaçta artar. Oda temizlenince "The way is open", kapı açılır. Bir ölümde "YOU DIED" → bonfire'da doğ → öldüğün odaya dön: kendi kül hayaletin son hareketlerini tekrar ediyor (hook'un ilk karşılığı).

## Challenge
İlk dövüş odasında 2-3 düşman; Archer oku + Hollow saldırısı birlikte gelince bir dakika içinde gerçek baskı. Ölüm: ruhlar Ash Echo'da kalır, ona ulaşmadan tekrar ölürsen sonsuza dek gider. Derinlikle düşman HP +%35, hasar +%20; kat 2'de Knight, Mourner, Pyre Priest eklenir. Her kat sonunda Kiln Matron boss'u, <%50 HP'de faz 2.

## Core loop
- Odaya gir → düşmanları telegraph'larını okuyarak dodge'la ve kes → ruh topla
- Treasure odasında yeni kafa al (en fazla 2), L ile değiştir, Resonance ile kombo yap
- Bonfire'da ruhla Vigor/Endurance/Strength seviyesi al (düşmanlar geri gelir, checkpoint)
- Öl → ruhlar Ash Echo'da → geri dön, hayaleti dağıt → devam; boss → aşağı in → sonraki kat

## Goal & fail state
- Kazanç: 3. katın finali Mother of Cinders'ı yen ("THE CRYPT FALLS SILENT"). Kat 1 boss'u Kiln Matron, kat 2 The Bellwarden.
- Her ölüm bir Candle söndürür ve son bonfire'a dönersin (ruhlar Echo'da kalır). Candle'lar bitince run biter, kazanılan Embers kalıcıdır.

## Features
- [x] Oyuncu hareketi ve game feel: coyote time, jump buffer, değişken zıplama, düşüş yerçekimi, apex hang, input buffer, dodge i-frame, dodge-cancel, hitstop, ekran sarsıntısı, hasar sayıları
- [x] 3 kafa (Wanderer/Ember Slash, Shade/çift zıplama + Phantom Dash, Warden/Grave Slam) + kafa değiştirme + Marrow Resonance
- [x] 7 düşman türü, her biri farklı saldırıyla: Hollow, Archer, Knight, Ash Wisp, Reassembler, Pyre Priest, Mourner
- [x] Kiln Matron boss'u (Bellows Breath, Slag Rain, Kiln Slam, faz 2 "WEAK" penceresi)
- [x] Kat üretimi: rest → combat → treasure → combat → rest → combat → boss, 3 kat, kat isimleri, oda haritası
- [x] Bonfire: dinlen, seviye al, şişe (heal) sistemi
- [x] Ash Echo ölüm döngüsü
- [x] Ekranlar: başlık, pause, ölüm, bonfire menüsü, zafer · Web Audio prosedürel ses + mute (thin stand-in) *(guessed)*
- [x] Run yapısı ve meta ilerleme: Candle (run ömrü), run sonu ekranı, Embers + kayıt, Antechamber hub ve Ember Shrine'ları, Bonfire Offering
- [x] Ember Gauge + perfect dodge (slow-mo) + Bone Charms (3 slot, 10+ charm)
- [x] 4 yeni kafa: Wick (menzil), Hush (parry), Gravedigger (zemin), Glass Crown (lanetli)
- [x] Oda çeşitleri: Elite, Ossuary Shrine, Ember Trial, Ash Peddler (dükkân), Collapsed Hall, Cursed Altar, Sealed Crypt, iki kapı seçimi, kat renkleri
- [x] 2 yeni boss: The Bellwarden (kat 2), Mother of Cinders (kat 3, final)
- [x] 4 yeni düşman: Gnawer, Censer Bearer, Lantern Widow, Bonehound
- [x] Dead Cells tarzı akıcı animasyon: dolgun hacimli uzuvlar, koşu döngüsü, squash/stretch, saldırı hazırlığı + kılıç izi, yuvarlanma, pelerin/atkı fiziği, düşmanlarda yürüyüş/geri tepme/ölüm
- [x] Prosedürel uyarlanır müzik (kat/dövüş/boss/bonfire/başlık katmanları) ve katmanlı ses efektleri

## Your systems
- kafa değiştirme · in the slice
- bonfire / seviye · in the slice
- Ash Echo · in the slice
- boss · in the slice
- ses · in the slice
- meta ilerleme (Candle, Embers, hub, kayıt) · in the slice
- Ember Gauge / Bone Charms · in the slice
- oda çeşitleri ve dükkân · in the slice

## Keep
-

## Avoid
- "oyuna yeni bölümler özellikler ekleme": yeni oda/düşman/kafa/sistem yok; var olanı güzelleştir
- Orijinal `rougelike/` klasörünü değiştirmek
- "sen sadece kopyalamışsın basit şeyler eklemişsin": bilinen oyunların imzalarını kopyalayan, birbirinden kopuk, basit eklemeler

## Out of scope
- Bone Cracks, Choirbone ve Hookjaw kafaları, Bestiary/Codex, Ash Vows zorluk modları: add it as a feature *(provisional)*

## Build order
1. Tüm oyunun taşınması: 3 kat + boss + zafer ve ölüm döngüsüyle baştan sona oynanabilir; değerler `config.js`'te.
2. Indie büyütme: run/meta yapısı, dövüş derinliği, yeni kafalar, oda çeşitleri, yeni bosslar ve düşmanlar, müzik.

---
**Kill condition:** Tarayıcı sürümü pygame sürümünden belirgin kötü hissettirirse. *(guessed)*

**Who it's for / what they feel:** souls-like sevenler; telegraph okuyup doğru anda dodge atmanın tokluğu. *(guessed)*

**Games you love / don't:** —
