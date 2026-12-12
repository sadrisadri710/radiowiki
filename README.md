# Radiowiki

Radyoloji asistanları için çalışma ve raporlama uygulaması. Tek sunucu, iki istemci:

- **server/**: Fastify + SQLite (Node 22 `node:sqlite`). Hesaplar, şifreli giriş, yüz doğrulama, onay kayıtları, admin API'si, yüz videosu saklama ve otomatik silme. Web istemcisini de sunar.
- **client/**: React + Vite. Kayıt, giriş, sekmeli ana ekran, yönetim paneli. Yüz algılama tarayıcıda `@vladmandic/face-api` ile yapılır.
- **desktop/**: Electron kabuğu. Web uygulamasını sunucudan yükler, site sekmelerini gerçek tarayıcı görünümünde (`<webview>`) açar. GitHub Releases üzerinden kendini günceller.

## Kurulum

```bash
npm install                # masaüstü bağımlılıkları dahil
cp .env.example .env       # VIDEO_ENCRYPTION_KEY değerini doldurun
npm run build              # web istemcisini derler
npm start                  # http://127.0.0.1:3000
```

Geliştirme için iki terminalde `npm run dev:server` ve `npm run dev:client` (Vite, http://localhost:5173).

Masaüstü uygulaması: `desktop/config.json` içindeki `serverUrl` sunucuyu gösterir. `npm run dev:desktop` ile çalışır, `npm run dist -w desktop` ile kurulum dosyası üretir.

## İlk yönetici

1. Uygulamadan normal şekilde kayıt olun (yüz kaydı dahil).
2. Sunucuda: `npm run create-admin -- eposta@adres.com`
3. Giriş yapın. "Yönetim" sekmesinden diğer hesapları onaylayabilir, yüz videolarını izleyebilirsiniz.

## Giriş akışı

1. E-posta ve şifre → 5 dakikalık ara anahtar.
2. 4 saniyelik yüz videosu: kullanıcı başını sağa sola çevirir (basit canlılık kontrolü). Tarayıcı ortalama yüz vektörünü hesaplar, sunucu kayıttaki vektörle karşılaştırır.
3. Her denemenin videosu (başarısız olanlar dahil) şifreli saklanır ve admin panelinde görünür.

## Site sekmeleri ve okuma listesi

- Siteler `server/src/sites.js` listesinden gelir. Yeni site eklemek için bu listeye bir satır eklemek yeterli.
- Masaüstünde her sekmenin üstünde gezinme çubuğu var. "Okundu olarak işaretle" açık olan sayfanın adını ve linkini kullanıcının listesine işaretli olarak kaydeder, "Sonra okuyacağım" işaretsiz ekler.
- Sağdaki okuma listesinde tik atılıp kaldırılabilir. Web sürümünde link elle eklenir.
- Aynı sayfa #çapa ve utm_ parametrelerinden bağımsız olarak tek kayıt sayılır. Sekme adındaki rozet okunan/toplam sayısını gösterir.

## Günlük çalışma programı

- Her kullanıcıya her gün bir makale ve bir video seçilir. Seçim gün boyunca sabit kalır, gece yarısı (Türkiye saati, `APP_TIMEZONE`) değişir.
- Aday havuzu üç kaynaktan oluşur:
  1. EVToday ve Ultrasoundcases'in herkese açık site haritaları (yalnızca linkler okunur, robots.txt'ye uyulur). Haftada bir otomatik yenilenir.
  2. Yöneticinin "Yönetim → Program havuzu" bölümünden elle eklediği linkler ve videolar (Radiopaedia, IMAIOS, Radiology Assistant, YouTube vb.).
  3. Kullanıcının kendi "sonra okuyacağım" listesi.
- Okunmuş ya da daha önce seçilmiş içerik tekrar seçilmez. Programdaki tik, okuma listesiyle aynı kaydı kullanır.
- Radiopaedia site haritası robots.txt ile kapalı, IMAIOS'un koşulları içerik çekmeyi yasaklıyor. Bu yüzden bu sitelerden otomatik link toplanmıyor.

## Rapor asistanı

- Şablon kütüphanesi başlıklara ayrılmıştır: Acil ön kanaat (BT/MR) `server/src/library/acil-bt.js`, Abdomen US, Tiroid ve boyun US, Doppler US – damar, Diğer US `server/src/library/usg.js`, Genel normal şablonlar `server/src/templates.js`.
- Cümle kütüphanesi başlıklara ayrılmıştır. Tıklanan cümle imlecin olduğu yere eklenir. Kullanıcı kendi cümlelerini kaydedebilir.
- Şablonlarda doldurulacak yerler `[...]`, seçenekler `[sağ/sol]` biçimindedir.
- Kullanıcı düzenlediği raporu kendi kişisel şablonu olarak kaydedebilir.
- Yapay zekâ taslağı: bulgular + seçilen şablon Claude'a (`claude-opus-5-5`, `CLAUDE_MODEL` ile değişir) gönderilir, rapor akış halinde gelir. Sunucuda `ANTHROPIC_API_KEY` tanımlı değilse bu düğme kapalıdır.
- Gönderilmeden önce metin T.C. kimlik no, telefon, "Hasta adı:" ve protokol no kalıpları için taranır, varsa istek reddedilir. Rapor metni sunucuda saklanmaz, işlem kaydına yalnızca "taslak istendi" yazılır.
- Model reddederse sunucu tarafı yedek model (`fallbacks: "default"`) devreye girer.

## Dikte

- Bulgular ve rapor kutusunun yanında mikrofon düğmesi var. Türkçe noktalama komutları: "nokta", "virgül", "iki nokta", "noktalı virgül", "yeni satır" / "satır başı", "yeni paragraf", "aç parantez" / "kapa parantez", "soru işareti".
- Sesli mod komutları: mikrofon açıldığında **deşifre modu** başlar ve söylenenler yazılır. "**bekleme modu**" denince mikrofon dinlemeye devam eder ama hiçbir şey yazılmaz; "**deşifre modu**" denince yazmaya geri döner. Düğmenin yanında hangi modda olunduğu görünür.
- Sunucu modunda (ElevenLabs) konuşma kısa duraklamalarla parçalara bölünüp gönderilir; sessiz parçalar gönderilmez. Bekleme modunda konuşulan parçalar yine çevrilir (ücretlendirilir) ama yazılmaz; uzun beklemelerde mikrofonu kapatmak daha ekonomiktir.
- Sunucuda `ELEVENLABS_API_KEY` varsa ses sunucuya gönderilip ElevenLabs Scribe ile metne çevrilir (masaüstü uygulaması bunu gerektirir). Ses saklanmaz.
- Anahtar yoksa web sürümü tarayıcının kendi konuşma tanımasını kullanır (Chrome/Edge).


### Dikte önizleme ve "rapor oluştur"
- Rapor asistanındaki **Dikte önizleme** kutusuna söylenenler önce burada yazılır. "**rapor oluştur**" denince (ya da düğmeye basınca) metin düzenlenip rapora aktarılır. **Geri al** ile önceki hâline dönülebilir.
- Düzenleme her zaman ücretsiz bir kural katmanından geçer: bölünmüş terimler birleşir ("hipo ekoik" → "hipoekoik"), sayılar ve birimler rakama çevrilir ("on iki milimetre" → "12 mm", "ti rads dört" → "TI-RADS 4"), aynı organa ait cümleler tek paragrafta toplanır.
- Daha akıllı düzeltme için ücretsiz **yerel yapay zekâ** (Ollama) kullanılabilir. Rapor metni bilgisayardan çıkmaz. Kurulum: https://ollama.com adresinden Ollama'yı kurun, `ollama pull gemma3:4b` çalıştırın (yaklaşık 3,3 GB disk, en az 8 GB RAM önerilir) ve `.env` dosyasına `OLLAMA_MODEL=gemma3:4b` yazın. Bu durumda yanlış duyulan kelimeler bağlama göre düzeltilir, ilişkili patolojiler aynı paragrafta toplanır ve seçili şablonla birleştirilir. Ollama çalışmazsa kural katmanı yine uygulanır.
- `POLISH_PROVIDER=claude` ile Claude da kullanılabilir (ücretli, ANTHROPIC_API_KEY gerekir).

## Temalar
Üst çubuktaki menüden Gündüz, Gece, Lacivert ya da Sistem varsayılanı (işletim sisteminin açık/koyu ayarını izler) seçilebilir. Seçim cihaz başına saklanır.

## Kaynaklar (PDF)

- Her kullanıcı başlık altı seçerek PDF yükleyebilir (en fazla 1 GB, paylaşım hakkı onayı zorunlu).
- Yöneticinin yüklediği PDF doğrudan yayınlanır, diğerleri "Yönetim → PDF onayı" bölümünde onay bekler. Yükleyen, bekleyen veya reddedilen belgesini görebilir ve geri çekebilir.
- Onaylanan PDF'ler uygulama içinde açılır ve okundu olarak işaretlenebilir. Dosyalar `data/resources/` altında tutulur.

## Veri koruma

- Videolar AES-256-GCM ile şifrelenir (`VIDEO_ENCRYPTION_KEY`).
- Admin her video izlediğinde işlem kaydına yazılır.
- Videolar varsayılan 90 gün sonra silinir. Süre admin panelinden değiştirilir.
- Kayıtta üç ayrı onay (kullanım koşulları, KVKK aydınlatma, biyometrik açık rıza) sürüm ve IP ile saklanır. Metinler: `client/src/consentTexts.js`. Metin değişirse `CONSENT_VERSION` artırılmalı.

## Bilinen sınırlar

- Yüz vektörü istemcide hesaplanıyor. Teknik bilgisi olan biri sahte vektör gönderebilir. Bu yüzden videolar admin incelemesine açık. Sunucu tarafı doğrulama ileride eklenebilir.
- Canlılık kontrolü basit (baş hareketi). Ekrandaki bir videoya karşı tam koruma sağlamaz.
- Web sürümünde siteler uygulama içinde açılamaz (siteler çerçeveye izin vermiyor). Masaüstünde açılır.
