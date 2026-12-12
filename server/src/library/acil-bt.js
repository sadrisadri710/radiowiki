// Acil (ön kanaat) BT/MR rapor şablonları. Kaynak: kullanıcının "ACİL KONNNS" dosyası, yazım ve biçim düzeltildi.
// Boş bırakılacak yerler [...] ile, seçenekler [sağ/sol] biçiminde işaretlidir.
const GIRIS = 'İnceleme acil servis koşullarında yapılmış olup ön kanaat bildirimidir.';
const GIRIS_KONTRASTSIZ = `${GIRIS} Tetkik kontrastsız olup değerlendirme suboptimaldir.`;
const KAPANIS = 'Hastanın yatırıldığı kliniğe, taburcu edilecekse hasta ve yakınlarına resmi rapor takibi hakkında bilgi verilmesi önerilir.\nSaygılarımla.';
const UYUMSUZLUK = 'Klinik-radyolojik bulguların uyumsuzluğu halinde görüntülemenin primer hekim tarafından da değerlendirilmesi, primer hekimin uygun bulması halinde kontrol veya ileri görüntülemeler ile değerlendirilmesi uygundur.';
const BEYIN = 'Beyin BT\'de kanama veya shift saptanmamıştır. Kafa tabanı ve kalvaryum olağandır.';
const DIFUZYON = 'Difüzyon ağırlıklı görüntülerde erken evre infarkt ile uyumlu difüzyon kısıtlılığı saptanmamıştır.';
const TORAKS = 'Toraks BT\'de akciğer parankiminde pnömoni ile uyumlu infiltrasyon saptanmamıştır.';
const ABDOMEN_K = 'Solid abdominal organlarda acil patoloji, batın içi serbest sıvı veya hava izlenmedi. Abdominal ana vasküler yapılar açıktır.';
const ABDOMEN_KS = 'Solid abdominal organlarda acil patoloji, batın içi serbest sıvı veya hava izlenmedi.\nÇekime dahil vasküler yapılar tetkikin kontrastsız olması nedeniyle değerlendirilememektedir.';
const PULMONER = 'Pulmoner BT anjiyografide tromboembolik dolum defekti izlenmedi. Pnömonik infiltrasyon saptanmadı.';
const AORT = 'Torakoabdominal aorta ve ana dalları açıktır. Diseksiyon, anevrizma veya stenoz izlenmedi. Arteriyel fazda suboptimal olan incelemede abdominal solid organlarda acil bulgu saptanmadı. Batın içi serbest sıvı veya hava izlenmedi.';
const SIVI_HAVA = 'Batın içi serbest sıvı veya hava izlenmemiştir. Abdominal ana vasküler yapılar açıktır.';

const t = (id, modality, region, name, lines) => ({
  id: `acil-${id}`, category: 'Acil ön kanaat (BT/MR)', modality, region, name, body: lines.join('\n'), source: 'Acil şablonları',
});

export const ACIL_TEMPLATES = [
  t('beyin-bt', 'BT', 'Beyin', 'Beyin BT – acil normal', [GIRIS, BEYIN, KAPANIS]),
  t('difuzyon-mr', 'MR', 'Beyin', 'Difüzyon MR – acil normal', [GIRIS, DIFUZYON, KAPANIS]),
  t('difuzyon-beyin-bt', 'BT + MR', 'Beyin', 'Difüzyon MR + Beyin BT – acil normal', [GIRIS, BEYIN, DIFUZYON, KAPANIS]),
  t('toraks-bt', 'BT', 'Toraks', 'Toraks BT – acil normal', [GIRIS, TORAKS, KAPANIS]),
  t('abdomen-bt-kontrastli', 'BT', 'Abdomen', 'Kontrastlı abdomen BT – acil normal', [GIRIS, ABDOMEN_K, KAPANIS]),
  t('abdomen-bt-kontrastsiz', 'BT', 'Abdomen', 'Kontrastsız abdomen BT – acil normal', [GIRIS_KONTRASTSIZ, ABDOMEN_KS, KAPANIS]),
  t('pulmoner-bta', 'BT anjiyo', 'Pulmoner', 'Pulmoner BT anjiyografi – acil normal', [GIRIS, PULMONER, KAPANIS]),
  t('pulmoner-bta-suboptimal', 'BT anjiyo', 'Pulmoner', 'Pulmoner BT anjiyografi – uygun olmayan faz', [
    GIRIS, 'Tetkik uygun fazda elde edilmemiş olup değerlendirilebildiği kadarıyla;',
    'Pulmoner BT anjiyografide ana dallarda tromboembolik dolum defekti izlenmedi. Pnömonik infiltrasyon saptanmadı.', KAPANIS]),
  t('aort-bta', 'BT anjiyo', 'Aorta', 'Aort BT anjiyografi – acil normal', [GIRIS, AORT, 'Toraks kesitlerde pnömonik infiltrasyon saptanmadı.', KAPANIS]),
  t('pulmoner-aort-bta', 'BT anjiyo', 'Pulmoner + aorta', 'Pulmoner + aort BT anjiyografi – acil normal', [GIRIS, PULMONER, AORT, KAPANIS]),
  t('toraks-abdomen-kontrastli', 'BT', 'Toraks + abdomen', 'Kontrastlı toraks + abdomen BT – acil normal', [GIRIS, TORAKS, ABDOMEN_K, KAPANIS]),
  t('toraks-abdomen-kontrastsiz', 'BT', 'Toraks + abdomen', 'Kontrastsız toraks + abdomen BT – acil normal', [GIRIS_KONTRASTSIZ, TORAKS, ABDOMEN_KS, KAPANIS]),
  t('bas-boyun-bta', 'BT anjiyo', 'Baş-boyun', 'Baş-boyun BT anjiyografi – acil normal', [GIRIS, 'Boyun ve beyin vasküler yapılarında anevrizma, stenoz veya oklüzyon saptanmamıştır.', KAPANIS]),
  t('akut-apandisit', 'BT', 'Abdomen', 'Akut apandisit (+)', [
    'İnceleme acil servis koşullarında akut apandisit ön tanısına yönelik yapılmış olup ön kanaat bildirimidir.',
    'Apendiks en kalın yerinde [...] mm ölçülmüştür. Çevre yağ planlarında inflamatuvar süreçlerle uyumlu dansite artışları mevcuttur. Görünüm akut apandisit ile uyumludur.',
    'Solid abdominal organlarda acil patoloji, serbest sıvı veya hava izlenmemiştir. Abdominal ana vasküler yapılar açıktır.', KAPANIS]),
  t('ileus', 'BT', 'Abdomen', 'İleus (+)', [
    'İnceleme acil servis koşullarında ileus ön tanısına yönelik yapılmış olup ön kanaat bildirimidir.',
    'Abdomen BT\'de [...] proksimalinde barsak anslarında ileus ile uyumlu dilatasyon ve retansiyon izlenmektedir; distalindeki barsak ansları kollabe görünümdedir.',
    'Serbest sıvı veya hava izlenmemiştir. Abdominal ana vasküler yapılar açıktır.', KAPANIS, UYUMSUZLUK]),
  t('akut-pankreatit-negatif', 'BT', 'Abdomen', 'Akut pankreatit (−)', [
    'İnceleme acil servis koşullarında akut pankreatit ön tanısına yönelik yapılmış olup ön kanaat bildirimidir.',
    'Pankreas ve peripankreatik yağ planları olağandır. Akut pankreatit tablosunda ilk 48-72 saat BT bulgusu olmayabileceğinden ekartasyonu sağlanamamaktadır; klinik ve laboratuvar korelasyonu önerilir.',
    SIVI_HAVA, KAPANIS, UYUMSUZLUK]),
  t('akut-pankreatit-pozitif', 'BT', 'Abdomen', 'Akut pankreatit (+)', [
    'İnceleme acil servis koşullarında akut pankreatit ön tanısına yönelik yapılmış olup ön kanaat bildirimidir.',
    'Pankreas ödemli görünümdedir; çevre yağ planlarında inflamatuvar süreçler ile uyumlu dansite artışları mevcuttur. Görünüm akut pankreatit ile uyumludur. Klinik ve laboratuvar korelasyonu önerilir.',
    SIVI_HAVA, KAPANIS, UYUMSUZLUK]),
  t('travma-bt', 'BT', 'Travma (tüm vücut)', 'Travma BT – acil normal', [
    GIRIS, BEYIN, 'Yüz BT\'de fraktür izlenmedi.', 'Spinal BT\'de fraktür izlenmedi.', 'Toraks BT\'de hemopnömotoraks izlenmedi.',
    'Abdomen BT\'de posttravmatik bulgu saptanmadı.', KAPANIS]),
];

export const ACIL_PHRASES = [
  { category: 'Acil – giriş ve kapanış', text: GIRIS },
  { category: 'Acil – giriş ve kapanış', text: GIRIS_KONTRASTSIZ },
  { category: 'Acil – giriş ve kapanış', text: 'Hastanın yatırıldığı kliniğe, taburcu edilecekse hasta ve yakınlarına resmi rapor takibi hakkında bilgi verilmesi önerilir.' },
  { category: 'Acil – giriş ve kapanış', text: UYUMSUZLUK },
  { category: 'Acil – giriş ve kapanış', text: 'Saygılarımla.' },
];
