// Built-in normal report templates (Turkish). Each has sections and quick finding phrases.
// Radiologists start from the normal template and change what differs.
import { ACIL_TEMPLATES, ACIL_PHRASES } from './library/acil-bt.js';
import { USG_TEMPLATES, USG_PHRASES } from './library/usg.js';

const GENERAL = [
  {
    id: 'akciger-grafisi', modality: 'Direkt grafi', region: 'Akciğer (PA)', name: 'PA akciğer grafisi – normal',
    body: `TEKNİK:
PA akciğer grafisi.

BULGULAR:
Trakea orta hatta. Mediasten genişliği normaldir.
Kardiyotorasik oran normal sınırlardadır.
Her iki akciğer parankiminde aktif infiltrasyon, kitle veya konsolidasyon izlenmedi.
Kostofrenik sinüsler açıktır.
Diyafram konturları düzgündür.
İzlenen kemik yapılarda belirgin patoloji saptanmadı.

SONUÇ:
Aktif akciğer patolojisi izlenmedi.`,
    phrases: [
      'Sağ alt zonda havalı bronkogramlar içeren konsolidasyon alanı izlendi.',
      'Sol kostofrenik sinüste künt görünüm (plevral efüzyon ile uyumlu).',
      'Kardiyotorasik oran artmıştır.',
      'Bilateral perihiler vasküler belirginleşme izlendi.',
    ],
  },
  {
    id: 'bt-toraks', modality: 'BT', region: 'Toraks', name: 'Kontrastsız toraks BT – normal',
    body: `TEKNİK:
Kontrast madde verilmeden aksiyel planda toraks BT incelemesi yapıldı.

BULGULAR:
Trakea ve ana bronşlar açıktır.
Mediastinal ve hiler yerleşimli patolojik boyutta lenf nodu izlenmedi.
Kalp boyutları normaldir. Perikardiyal efüzyon izlenmedi.
Her iki akciğer parankiminde nodül, kitle veya konsolidasyon saptanmadı.
Plevral efüzyon veya pnömotoraks izlenmedi.
Kesit alanına giren üst abdomen organlarında belirgin patoloji izlenmedi.
Kemik yapılarda litik veya blastik lezyon saptanmadı.

SONUÇ:
Toraks BT incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'Sağ akciğer üst lob apikal segmentte X mm çaplı solid nodül izlendi.',
      'Bilateral alt loblarda periferik yerleşimli buzlu cam opasiteleri izlendi.',
      'Sağda X mm kalınlığa ulaşan plevral efüzyon izlendi.',
      'Bilateral üst loblarda sentrilobüler amfizem bulguları izlendi.',
    ],
  },
  {
    id: 'bt-abdomen', modality: 'BT', region: 'Abdomen-pelvis', name: 'Kontrastlı abdomen-pelvis BT – normal',
    body: `TEKNİK:
IV kontrast madde verilerek portal venöz fazda abdomen ve pelvis BT incelemesi yapıldı.

BULGULAR:
Karaciğer boyutları normal, parankim dansitesi homojendir. Fokal lezyon izlenmedi.
İntra ve ekstrahepatik safra yolları normal genişliktedir.
Safra kesesi doğal görünümdedir.
Pankreas, dalak ve sürrenal bezler normal görünümdedir.
Her iki böbrek normal boyut ve konumdadır. Taş veya hidronefroz izlenmedi.
Mesane doğal görünümdedir.
Barsak anslarında belirgin duvar kalınlaşması veya dilatasyon izlenmedi.
Batın içinde serbest sıvı veya serbest hava izlenmedi.
Patolojik boyutta lenf nodu izlenmedi.
İzlenen kemik yapılarda belirgin patoloji saptanmadı.

SONUÇ:
Abdomen-pelvis BT incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'Apendiks X mm çapında olup çevresinde yağ planlarında kirlenme izlendi.',
      'Sağ böbrek alt pol kaliksinde X mm çaplı taş izlendi.',
      'Karaciğer segment X\'te X mm çaplı hipodens lezyon izlendi.',
      'Pelviste az miktarda serbest sıvı izlendi.',
    ],
  },
  {
    id: 'mr-beyin', modality: 'MR', region: 'Beyin', name: 'Kontrastsız beyin MR – normal',
    body: `TEKNİK:
Kontrast madde verilmeden T1, T2, FLAIR, difüzyon ağırlıklı ve SWI sekanslar ile beyin MR incelemesi yapıldı.

BULGULAR:
Ventriküler sistem ve sulkuslar yaşla uyumlu genişliktedir.
Orta hat yapıları normal konumdadır.
Beyin parankiminde akut infarkt lehine difüzyon kısıtlılığı izlenmedi.
Supratentoriyal ve infratentoriyal parankimde patolojik sinyal değişikliği izlenmedi.
Kanama lehine bulgu saptanmadı.
Ekstraaksiyel sıvı koleksiyonu izlenmedi.
Majör damar yapılarında normal akım boşlukları izlendi.

SONUÇ:
Beyin MR incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'Bilateral periventriküler ve subkortikal beyaz cevherde T2/FLAIR hiperintens nonspesifik gliotik odaklar izlendi.',
      'Sol MCA sulama alanında difüzyon kısıtlılığı gösteren akut infarkt alanı izlendi.',
      'Sağ frontal lobda X mm çaplı ekstraaksiyel kitle izlendi.',
    ],
  },
  {
    id: 'mr-lomber', modality: 'MR', region: 'Lomber vertebra', name: 'Lomber MR – normal',
    body: `TEKNİK:
Sagittal T1, T2 ve aksiyel T2 ağırlıklı sekanslar ile lomber MR incelemesi yapıldı.

BULGULAR:
Lomber lordoz korunmuştur.
Vertebra korpus yükseklikleri ve sinyal intensiteleri normaldir.
İntervertebral disk mesafeleri korunmuştur.
Disk herniasyonu veya spinal kanal darlığı izlenmedi.
Nöral foramenler açıktır.
Konus medullaris normal seviye ve sinyaldedir.

SONUÇ:
Lomber MR incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'L4-L5 düzeyinde sağ paramedian disk ekstrüzyonu izlendi; sağ L5 sinir kökü ile temas etmektedir.',
      'L5-S1 düzeyinde diffüz disk bulgingi izlendi.',
      'L4-L5 ve L5-S1 disklerinde dejeneratif sinyal kaybı izlendi.',
    ],
  },
  {
    id: 'usg-abdomen', modality: 'US', region: 'Tüm abdomen', name: 'Tüm abdomen US – normal',
    body: `BULGULAR:
Karaciğer normal boyutta olup parankim ekojenitesi homojendir. Fokal lezyon izlenmedi.
İntrahepatik safra yolları ve koledok normal genişliktedir.
Safra kesesi normal distansiyonda olup lümeninde taş izlenmedi. Duvar kalınlığı normaldir.
Pankreas görülebilen kesimleri doğal görünümdedir.
Dalak normal boyut ve ekojenitededir.
Her iki böbrek normal boyut ve parankim kalınlığındadır. Taş veya hidronefroz izlenmedi.
Mesane doğal görünümdedir.
Batın içinde serbest sıvı izlenmedi.

SONUÇ:
Tüm abdomen US incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'Karaciğer parankim ekojenitesi diffüz artmıştır (grade X hepatosteatoz ile uyumlu).',
      'Safra kesesi lümeninde akustik gölge veren, en büyüğü X mm boyutlu taşlar izlendi.',
      'Sağ böbrekte grade X hidronefroz izlendi.',
      'Morrison poşunda az miktarda serbest sıvı izlendi.',
    ],
  },
  {
    id: 'usg-tiroid', modality: 'US', region: 'Tiroid', name: 'Tiroid US – TI-RADS',
    body: `BULGULAR:
Sağ lob boyutları: X x X x X mm. Sol lob boyutları: X x X x X mm. İstmus kalınlığı: X mm.
Tiroid bezi normal boyutta olup parankim ekojenitesi homojendir.
Her iki lobda nodül izlenmedi.
Boyun her iki tarafında patolojik görünümde lenf nodu izlenmedi.

SONUÇ:
Tiroid US incelemesinde belirgin patoloji izlenmedi.`,
    phrases: [
      'Sağ lob orta kesimde X x X mm boyutlu, solid, hipoekoik, düzgün konturlu, mikrokalsifikasyon içermeyen nodül izlendi (ACR TI-RADS: TR4).',
      'Parankim ekojenitesi heterojen olup kronik tiroidit ile uyumlu görünümdedir.',
    ],
  },
  {
    id: 'mamografi', modality: 'Mamografi', region: 'Bilateral meme', name: 'Bilateral mamografi – BI-RADS 1',
    body: `TEKNİK:
Bilateral CC ve MLO projeksiyonlarda dijital mamografi incelemesi yapıldı.

BULGULAR:
Meme dokusu yoğunluğu: ACR tip X.
Her iki memede kitle, yapısal distorsiyon veya şüpheli mikrokalsifikasyon izlenmedi.
Cilt ve meme başı doğal görünümdedir.
Aksiller bölgelerde patolojik görünümde lenf nodu izlenmedi.

SONUÇ:
BI-RADS 1: Negatif.`,
    phrases: [
      'Sağ meme üst dış kadranda X mm boyutlu, düzgün sınırlı, oval kitle izlendi.',
      'Sol meme alt iç kadranda segmental dağılım gösteren ince pleomorfik mikrokalsifikasyonlar izlendi.',
      'Her iki memede benign özellikte makrokalsifikasyonlar izlendi.',
    ],
  },
];

export const TEMPLATES = [
  ...ACIL_TEMPLATES,
  ...USG_TEMPLATES,
  ...GENERAL.map((t) => ({ ...t, category: 'Genel normal şablonlar' })),
];

// Phrase library shown in the report assistant, grouped by category.
export const PHRASES = [...ACIL_PHRASES, ...USG_PHRASES];
