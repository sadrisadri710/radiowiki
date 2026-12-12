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

- Hazır normal rapor şablonları: `server/src/templates.js` (PA akciğer, toraks BT, abdomen BT, beyin MR, lomber MR, tüm abdomen US, tiroid US, mamografi). Her şablonun hazır bulgu cümleleri var.
- Kullanıcı düzenlediği raporu kendi kişisel şablonu olarak kaydedebilir.
- Yapay zekâ taslağı: bulgular + seçilen şablon Claude'a (`claude-opus-5-5`, `CLAUDE_MODEL` ile değişir) gönderilir, rapor akış halinde gelir. Sunucuda `ANTHROPIC_API_KEY` tanımlı değilse bu düğme kapalıdır.
- Gönderilmeden önce metin T.C. kimlik no, telefon, "Hasta adı:" ve protokol no kalıpları için taranır, varsa istek reddedilir. Rapor metni sunucuda saklanmaz, işlem kaydına yalnızca "taslak istendi" yazılır.
- Model reddederse sunucu tarafı yedek model (`fallbacks: "default"`) devreye girer.

## Veri koruma

- Videolar AES-256-GCM ile şifrelenir (`VIDEO_ENCRYPTION_KEY`).
- Admin her video izlediğinde işlem kaydına yazılır.
- Videolar varsayılan 90 gün sonra silinir. Süre admin panelinden değiştirilir.
- Kayıtta üç ayrı onay (kullanım koşulları, KVKK aydınlatma, biyometrik açık rıza) sürüm ve IP ile saklanır. Metinler: `client/src/consentTexts.js`. Metin değişirse `CONSENT_VERSION` artırılmalı.

## Bilinen sınırlar

- Yüz vektörü istemcide hesaplanıyor. Teknik bilgisi olan biri sahte vektör gönderebilir. Bu yüzden videolar admin incelemesine açık. Sunucu tarafı doğrulama ileride eklenebilir.
- Canlılık kontrolü basit (baş hareketi). Ekrandaki bir videoya karşı tam koruma sağlamaz.
- Web sürümünde siteler uygulama içinde açılamaz (siteler çerçeveye izin vermiyor). Masaüstünde açılır.
