// US ve Doppler US şablonları. Kaynak: "Dr. Ali Şalbaş USG şablonları (Dr. İmdat Bayram düzenlemesi)".
// Yazım hataları düzeltildi; boşluklar [...], seçenekler [sağ/sol] biçiminde işaretlendi.
const SRC = 'Dr. Ali Şalbaş USG şablonları';
const t = (id, category, modality, region, name, lines) => ({
  id: `us-${id}`, category, modality, region, name, body: lines.join('\n'), source: SRC,
});

const SAG_BOBREK_U = 'Sağ böbreğin lokalizasyonu normaldir. Boyutu olağandır. Konturu düzenlidir, parankim kalınlığı ve parankim ekosu olağandır. Toplayıcı sistem genişliği normaldir. Solid-kistik kitle veya taş izlenmemektedir.';
const SOL_BOBREK_U = SAG_BOBREK_U.replace('Sağ', 'Sol');
const SAG_BOBREK = 'Sağ böbrek normal boyuttadır. Parankim kalınlığı ve parankim ekosu olağandır. Taş veya pelvikaliksiyel genişleme saptanmamıştır. Solid-kistik lezyon izlenmedi.';
const SOL_BOBREK = SAG_BOBREK.replace('Sağ', 'Sol');
const SAFRA = 'Safra kesesi lümen, kontür ve duvar kalınlığı normaldir. Koledok normaldir. İntrahepatik safra yolları normaldir.';
const DALAK = 'Dalak boyutu ve parankim yapısı normaldir.';
const PANKREAS = 'Pankreas baş ve gövde kesimlerinin boyut ve parankim yapısı normaldir.';
const MESANE = 'Mesane duvarı ve lümeni olağandır.';
const SIVI = 'Batın içi serbest sıvı izlenmedi.';
const LAP = 'Her iki servikal bölgede radyopatolojik lenf nodu saptanmamıştır.';
const GRAF = `Graf sınıflaması (gelişimsel kalça displazisi):
Tip I: Matür kalça, alfa açısı > 60 derece
Tip IIa: 3 ayın altında fizyolojik immatürite, alfa açısı 50-59 derece
Tip IIb: 3 aydan sonra devam eden immatürite, alfa açısı 50-59 derece
Tip IIc: Kritik kalça, sublukse, unstabil, alfa açısı 43-49 derece
Tip III: Disloke, eksantrik femur başı, alfa açısı < 43 derece
Tip IV: Şiddetli displazi, invert labrum, alfa açısı < 43 derece`;
const KALCA_BULGU = [
  'BİLATERAL KALÇA EKLEMİ US:',
  'Femur başı ile asetabulum arasındaki ilişki ve asetabulum şekli doğaldır.',
  'Femur başları henüz ossifiye olmaya başlamamıştır.',
  'Displazi veya dislokasyon lehine bulgu saptanmamıştır.',
  '',
  'Sağ kalça: Alfa açısı [...] derece',
  'Sol kalça: Alfa açısı [...] derece',
  '',
];
const venoz = (taraf, tarafda) => [
  `${taraf} alt ekstremite derin venöz sistemi ana femoral venden distalde trifurkasyon seviyesine kadar patent olarak izlenmektedir. Kompresyona ve augmentasyona yanıt tamdır. DVT ile uyumlu bulgu saptanmamıştır.`,
  '',
  `${taraf} alt ekstremitede Valsalva manevrası ile safenofemoral bileşke düzeyinde reflü akım saptanmamıştır.`,
  'VSM\'de uyluk ortası, diz seviyesi ve kruris distal kesim düzeyinde reflü akım saptanmadı.',
  'VSM çapı proksimal kesimde [...] mm, diz seviyesinde [...] mm, kruris orta kesim seviyesinde [...] mm ölçülmüştür.',
  '',
  `${tarafda} safenopopliteal bileşke düzeyinde reflü akım saptanmadı.`,
  'VSP çapı diz seviyesinde [...] mm ölçülmüştür.',
  '',
  `${taraf} alt ekstremitede cilt altında variköz ven saptanmamıştır.`,
  'Perforan venlerde ektazi ile uyumlu görünüm saptanmamıştır.',
];
const SKROTAL = [
  'SKROTAL DOPPLER US:',
  'Bilateral testisler skrotumda, parankimleri homojen olup eko paternleri doğaldır. Solid veya kistik yer kaplayıcı lezyon saptanmamıştır.',
  'Belirgin skrotal sıvı artışı saptanmamıştır.',
  'Her iki epididim homojen ekojenitede olup boyutları normal sınırlardadır.',
  'Renkli Doppler incelemede her iki testis ve epididim kanlanması doğaldır.',
];

const ABD = 'Abdomen US';
const VAS = 'Doppler US – damar';
const BOY = 'Tiroid ve boyun US';
const DIG = 'Diğer US';

export const USG_TEMPLATES = [
  t('uriner', ABD, 'US', 'Üriner sistem', 'Üriner sistem US – normal', [
    'ÜRİNER SİSTEM US:', '', SAG_BOBREK_U, '', SOL_BOBREK_U, '', MESANE, '',
    'Prostat hacmi [...] cc ölçülmüştür.',
  ]),
  t('abdomen-normal', ABD, 'US', 'Tüm abdomen', 'Tüm abdomen US – normal', [
    'TÜM ABDOMEN US:', '',
    'Karaciğer normal boyutta olup parankim yapısı homojen, parankim ekosu olağandır. Karaciğerde solid veya kistik yer kaplayan lezyon saptanmamıştır.', '',
    SAFRA, '', DALAK, '', PANKREAS, '', SAG_BOBREK, '', SOL_BOBREK, '', SIVI, '', MESANE,
  ]),
  t('abdomen-steatoz', ABD, 'US', 'Tüm abdomen', 'Tüm abdomen US – hepatosteatoz', [
    'TÜM ABDOMEN US:', '',
    'Karaciğer normal boyutta olup parankim yapısı homojendir. Parankim ekosu grade [...] hepatosteatoz ile uyumlu olarak artmıştır. Hepatosteatoz zemininde karaciğer parankiminde belirgin solid veya kistik yer kaplayan lezyon saptanmamıştır.', '',
    SAFRA, '', DALAK, '', PANKREAS, '', SAG_BOBREK, '', SOL_BOBREK, '', SIVI, '', MESANE,
  ]),
  t('abdomen-steatoz-megali', ABD, 'US', 'Tüm abdomen', 'Tüm abdomen US – hepatosteatoz + hepatomegali', [
    'TÜM ABDOMEN US:', '',
    'Karaciğer kraniokaudal boyutu [...] mm ölçülmüş olup normalden büyüktür. Parankim yapısı homojendir. Parankim ekosu grade [...] hepatosteatoz ile uyumlu olarak artmıştır. Hepatosteatoz zemininde karaciğer parankiminde belirgin solid veya kistik yer kaplayan lezyon saptanmamıştır.', '',
    SAFRA, '', DALAK, '', PANKREAS, '', SAG_BOBREK, '', SOL_BOBREK, '', SIVI, '', MESANE,
  ]),
  t('abdomen-acil', ABD, 'US', 'Tüm abdomen', 'Acil tüm abdomen US', [
    'Ön kanaat bildirimidir.', '',
    '"[...]" istem notu ile yapılan acil US incelemede:', '',
    'Batın orta hat gazlı olup pankreas ve diğer orta hat yapıları değerlendirilemedi.',
    'Diğer üst batın solid organlarında acil sonopatoloji saptanmadı.',
    'Safra kesesi ve safra yolları olağandır.',
    'Mesane boştur. Pelvik inceleme yapılamadı.',
    SIVI,
    'Akut apandisit ile uyumlu radyolojik bulgu saptanmadı. Hastanın klinik ve laboratuvar bulguları ile birlikte değerlendirilmesi önerilir.',
  ]),
  t('fast', ABD, 'US', 'Batın (FAST)', 'Acil FAST', [
    '"[...]" istem notuna yönelik yapılan incelemede;',
    'Solid organ yaralanması izlenmedi.',
    'Batın içi serbest sıvı izlenmedi.',
  ]),
  t('pelvik-doppler', ABD, 'Doppler US', 'Pelvis', 'Pelvik Doppler US – normal', [
    'PELVİK DOPPLER US:', '', MESANE, '',
    'Uterus normal boyutlardadır.', 'Myometrium homojen görünümdedir. Endometrium çift duvar kalınlığı normaldir.', '',
    'Her iki over normal boyutlardadır.', 'Her iki adneksiyal alanda kistik-solid yer kaplayan lezyon saptanmadı.', '',
    'Pelvik sahada patolojik vaskülarizasyon saptanmadı.', 'Pelvik bölgede serbest sıvı saptanmadı.',
  ]),
  t('renal-doppler', ABD, 'Doppler US', 'Böbrek', 'Renal Doppler US – normal', [
    'RENAL DOPPLER US:',
    'Gri skala incelemede her iki böbreğin boyutu, yerleşimi, parankim kalınlığı, ekojenitesi ve toplayıcı yapıları normaldir. Taş ya da yer kaplayıcı solid lezyon saptanmamıştır.', '',
    'Spektral örneklemelerde renal arter akım formu ve hızları ile renal arter-aorta akım hız oranları normaldir.', '',
    'Renal parankim düzeyinde interlobar arterlerden yapılan spektral örneklemelerde akım formu ve periferik direnç parametreleri normal sınırlardadır.', '',
    'SONUÇ:', 'Normal renal Doppler US bulguları.',
  ]),
  t('tiroid-normal', BOY, 'US', 'Tiroid', 'Tiroid US – normal', [
    'TİROİD US:', '',
    'Tiroid bezi normal boyutlardadır. Parankim ekojenitesi homojendir. Nodül ayırt edilmemiştir.', '', LAP, '',
    'SONUÇ: Normal sınırlarda tiroid US.',
  ]),
  t('tiroid-parankim', BOY, 'US', 'Tiroid', 'Tiroid US – parankim hastalığı (tiroidit)', [
    'TİROİD US:', '',
    'Tiroid bezi sağ lob boyutu [...] x [...] x [...] mm,',
    'sol lob boyutu [...] x [...] x [...] mm ve',
    'istmus kalınlığı [...] mm ölçüldü.', '',
    'Tiroid bezi konturları lobüle görünümdedir. Parankim ekojenitesi azalmış olup heterojen yapıdadır. Parankim içinde yaygın milimetrik hipoekoik psödonodül oluşumları mevcuttur. Parankim içinde sınırları ayırt edilebilen solid veya kistik nodül saptanmadı.', '',
    'Boyunda patolojik boyut ve karakterde lenf nodu saptanmadı.',
  ]),
  t('tiroid-doppler', BOY, 'Doppler US', 'Tiroid', 'Tiroid Doppler US – normal', [
    'TİROİD DOPPLER US:', '',
    'Tiroid bezi normal boyutlardadır. Parankim ekojenitesi homojendir. Nodül ayırt edilmemiştir.', '', LAP,
    'Patolojik vaskülarizasyon saptanmamıştır.', '',
    'SONUÇ: Normal sınırlarda tiroid Doppler US.',
  ]),
  t('tiroid-opere', BOY, 'Doppler US', 'Tiroid', 'Opere tiroid Doppler US', [
    'TİROİD DOPPLER US:',
    'Tiroid bezi operasyona sekonder izlenmemektedir.',
    'Belirgin rezidü veya nüks tiroid dokusu saptanmamıştır.', '', LAP,
    'Patolojik vaskülarizasyon saptanmamıştır.',
  ]),
  t('boyun', BOY, 'US', 'Boyun', 'Boyun US – normal', [
    'BOYUN US:',
    'Tiroid bezi boyutları normal, parankim ekosu homojendir. Nodül saptanmamıştır.',
    'Parotis ve submandibular bez parankim yapıları homojen, parankim ekojenitesi olağandır.', LAP,
  ]),
  t('karotis-normal', VAS, 'Doppler US', 'Karotis', 'Karotis Doppler US – normal', [
    'Gri skala görüntülemede:',
    'Her iki yanda ana karotid arterlerin, ICA ve ECA\'nın çapları ve duvar kalınlıkları normaldir. Aterom plağı saptanmamıştır.', '',
    'Renkli Doppler incelemede:',
    'Her iki yanda ana karotid ve internal karotid arterlerde akım hızları normal sınırlardadır. Spektral dalga formları düşük dirençli monofazik karakterdedir. Darlık bulgusu saptanmamıştır.', '',
    'SONUÇ: Normal sınırlarda bilateral karotis renkli Doppler US.',
  ]),
  t('karotis-plakli', VAS, 'Doppler US', 'Karotis', 'Karotis Doppler US – aterosklerotik plak', [
    'Gri skala görüntülemede:',
    'Her iki karotis arter sisteminde intimal kalınlaşmalar ve lümende belirgin stenoza yol açmayan yer yer aterosklerotik plak formasyonları dikkati çekmektedir.', '',
    'Renkli Doppler incelemede:',
    'Her iki yanda ana karotid ve internal karotid arterlerde akım hızları normal sınırlardadır. Spektral dalga formları düşük dirençli monofazik karakterdedir. Darlık bulgusu saptanmamıştır.', '',
    'SONUÇ: Aterosklerotik değişiklikler. Hemodinamik anlamlı darlık bulgusu saptanmamıştır.',
  ]),
  t('vertebral', VAS, 'Doppler US', 'Vertebral arter', 'Vertebral Doppler US – normal', [
    'Gri skala görüntülemede:',
    'Her iki yanda vertebral arterlerin çapları ve duvar kalınlıkları normaldir.', '',
    'Renkli Doppler incelemede:',
    'Her iki vertebral arterin dolumu, akım yönleri ve akım hızları normaldir. Spektral dalga formları düşük dirençli monofazik özelliktedir. Darlık bulgusu saptanmamıştır.',
  ]),
  t('ust-ekstremite-arter', VAS, 'Doppler US', 'Üst ekstremite', 'Üst ekstremite arteriyel Doppler US – normal', [
    'BİLATERAL ÜST EKSTREMİTE ARTERİYEL SİSTEM RENKLİ DOPPLER US:',
    'Gri skala incelemede üst ekstremite arterlerinde lümen, duvar ve çap özellikleri normaldir.',
    'Renkli ve spektral analizde üst ekstremite arterlerinde akım spektrumları normal trifazik karakterde olup akım hızları normaldir.',
  ]),
  t('ust-ekstremite-arter-ven', VAS, 'Doppler US', 'Üst ekstremite', 'Üst ekstremite arteriyel + venöz Doppler US – normal', [
    'BİLATERAL ÜST EKSTREMİTE ARTERİYEL VE VENÖZ SİSTEM RENKLİ DOPPLER US:',
    'Gri skala incelemede üst ekstremite arter ve venlerinde lümen, duvar ve çap özellikleri normaldir.',
    'Renkli ve spektral analizde üst ekstremite arterlerinde akım spektrumları normal trifazik karakterde olup akım hızları normaldir.',
    'Üst ekstremite venöz yapıları açıktır. Tromboz saptanmamıştır.',
  ]),
  t('dvt-poliklinik', VAS, 'Doppler US', 'Alt ekstremite ven', 'Alt ekstremite venöz Doppler US – DVT yok (poliklinik)', [
    'ALT EKSTREMİTE VENÖZ SİSTEM RENKLİ DOPPLER US:',
    'İnceleme DVT ön tanısına yönelik yapılmıştır.', '',
    '[Bilateral/Sağ/Sol] alt ekstremite derin venöz sistemi ana femoral venden distalde trifurkasyon seviyesine kadar patent olarak izlendi. Bu düzeylerde kompresyona yanıt tamdır. Trunkal venlerde tromboz saptanmadı.', '',
    'SONUÇ: DVT ile uyumlu bulgu saptanmadı.',
  ]),
  t('dvt-acil', VAS, 'Doppler US', 'Alt ekstremite ven', 'Alt ekstremite venöz Doppler US – DVT yok (acil)', [
    'İnceleme acil servis koşullarında DVT ön tanısına yönelik yapıldı.', '',
    '[Bilateral/Sağ/Sol] alt ekstremite derin venöz sistemi ana femoral venden distalde trifurkasyon seviyesine kadar patent olarak izlendi. Bu düzeylerde kompresyona yanıt tamdır.', '',
    'SONUÇ: Akut DVT ile uyumlu bulgu saptanmadı.',
  ]),
  t('venoz-sag', VAS, 'Doppler US', 'Alt ekstremite ven', 'Sağ alt ekstremite venöz Doppler US (DVT + reflü) – normal', venoz('Sağ', 'Sağda')),
  t('venoz-sol', VAS, 'Doppler US', 'Alt ekstremite ven', 'Sol alt ekstremite venöz Doppler US (DVT + reflü) – normal', venoz('Sol', 'Solda')),
  t('skrotal-normal', DIG, 'Doppler US', 'Skrotum', 'Skrotal Doppler US – normal', [
    ...SKROTAL,
    'Her iki pampiniform pleksus veninde dilatasyon, belirgin sayı artışı veya Valsalva manevrası sonrası reflü izlenmedi.',
  ]),
  t('skrotal-sol-varikosel', DIG, 'Doppler US', 'Skrotum', 'Skrotal Doppler US – sol varikosel', [
    ...SKROTAL,
    'Sol testis komşuluğunda en geniş yerinde [...] mm çapa ulaşan genişlemiş variköz venler izlenmektedir. Valsalva ile reflü akım mevcuttur (sol varikosel).',
  ]),
  t('inguinal-normal', DIG, 'US', 'İnguinal', 'İnguinal US – herni yok', [
    '[Sağda/Solda/Her iki tarafta] inguinal bölgede belirgin herni saptanmamıştır.',
    'Radyopatolojik lenf nodu saptanmamıştır.',
  ]),
  t('inguinal-herni', DIG, 'US', 'İnguinal', 'İnguinal US – herni var', [
    '[Sağda/Solda] inguinal bölgede mediolateral çapı [...] mm ölçülen fasyal defekt ve bu defektten herniasyon gösteren omental yağ dokusu ve intestinal yapılar mevcuttur (inguinal herni).',
  ]),
  t('yuzeyel-normal', DIG, 'US', 'Yüzeyel doku', 'Yüzeyel doku US – kitle yok', [
    'Hastanın şişlik tariflediği lokalizasyonda belirgin yer kaplayan lezyon saptanmamıştır.',
    'Klinik ve fizik muayene bulguları ile birlikte değerlendirilmesi önerilir.',
  ]),
  t('meme', DIG, 'US', 'Meme', 'Meme US – normal', [
    'Her iki meme parankimi [ekodens/dış kadranlarda ekodens/tama yakın yağlı] özelliktedir. Cilt ve cilt altı yağlı planlar olağandır.',
    'Solid veya kistik yer kaplayan lezyon saptanmamıştır.',
    'Her iki aksillada radyopatolojik lenf nodu saptanmamıştır.', '',
    'SONUÇ:', 'BI-RADS [...]',
  ]),
  t('kalca-tip1', DIG, 'US', 'Kalça (bebek)', 'Bilateral kalça US – Graf tip I', [
    ...KALCA_BULGU, 'SONUÇ:', 'Normal bulgular.', 'Fizik muayene bulguları ile korelasyon önerilir.', '', GRAF,
  ]),
  t('kalca-tip2a', DIG, 'US', 'Kalça (bebek)', 'Bilateral kalça US – Graf tip IIa', [
    ...KALCA_BULGU, 'SONUÇ:', 'Sağ tip [...], sol tip [...] kalça ile uyumlu bulgular.', '3. ayda sonografik kontrol önerilir.', '', GRAF,
  ]),
];

const P = (category, texts) => texts.map((text) => ({ category, text }));

export const USG_PHRASES = [
  ...P('US – inceleme kısıtlılığı', [
    'Yoğun gaz artefaktları ve yetersiz inspiryum nedeniyle değerlendirme sınırlıdır.',
    'Hasta kooperasyonunun kısıtlı olması ve gaz artefaktları nedeniyle değerlendirme sınırlıdır.',
    'Abdominal obezite nedeniyle inceleme suboptimaldir.',
    'Nefes kooperasyonu kısıtlı olduğundan inceleme suboptimaldir.',
    'İnceleme supin pozisyonda gerçekleştirilmiştir. Bu nedenle inceleme sınırlıdır.',
    'Bandaj materyalleri nedeniyle değerlendirme sınırlıdır.',
    'US rezolüsyon sınırları dahilinde, postoperatif kalsifik değişikliklere ve/veya metalik sütürlere sekonder posterior akustik gölgelenme artefaktları nedeniyle bu alanlar suboptimal değerlendirilmiştir.',
    'Değerlendirilebildiği kadarıyla;',
    'Pankreas ve orta hat yapıları gaz artefaktları nedeniyle net olarak değerlendirilememiştir.',
  ]),
  ...P('US – karaciğer ve safra', [
    'Karaciğer ve safra yolları yoğun gaz artefaktları nedeniyle interkostal aralıktan sınırlı olarak değerlendirilebilmiştir.',
    'Karaciğer ve safra yolları subkostal olarak görüntülenememiş olup inceleme interkostal aralıktan yapılmıştır.',
    'Karaciğer kraniokaudal boyutu [...] mm ölçülmüş olup normalden büyüktür.',
    'Safra kesesi kontrakte olup lümen, kontür ve duvar kalınlığı değerlendirilememektedir.',
    'Kese lümeninde seviyelenme veren çamur formasyonu mevcuttur.',
  ]),
  ...P('US – böbrek, mesane, prostat', [
    'Sol böbrekte medüller ekojenite orta hatta hipoekoik bir alan ile ikiye ayrılmaktadır (çift toplayıcı sistem?).',
    'Her iki böbrekte büyüğü [sağda/solda] [...] mm çapında olmak üzere birkaç adet basit özellikte kortikal kistik lezyon izlenmektedir.',
    'Bilateral interlobar arterlerden yapılan değerlendirmede periferik direnç değerlerinde artış izlenmiş olup RI 0,80-0,85 aralığında ölçülmüştür.',
    'Mesane boştur.',
    'Mesane yarı dolulukta olup değerlendirilebildiği kadarıyla lümeni olağandır.',
    'Prostat hacmi [...] cc ölçülmüş olup normalden büyüktür.',
  ]),
  ...P('US – tiroid', [
    'Tiroid bezi parankimi hafif heterojen görünümdedir (kronik tiroidit?).',
    'Tiroid bezi parankimi heterojen görünümde olup parankimde ekojenite kaybı ve yer yer psödonodül formasyonları izlenmektedir. Kronik tiroidit ile uyumlu olduğu düşünülmüştür.',
    'Tiroid bezi her iki lobunda en büyüğü [...] lobda [...] mm boyutunda olmak üzere bazıları kistik-solid, bazıları kistik ya da süngerimsi özellikte [multipl/birkaç adet] nodül mevcuttur (TI-RADS 1 ve 2).',
    'Tiroid bezi her iki lobunda en büyüğü [...] lobda [...] mm boyutunda olmak üzere birkaç adet izo-hiperekoik solid nodül mevcuttur (TI-RADS 3).',
    'Tiroid bezi [sağ/sol] lobda [...] mm boyutunda periferik rim şeklinde kalsifikasyon içeren, bu nedenle iç yapısı değerlendirilemeyen nodül mevcuttur (TI-RADS 4).',
    'Tiroid lojunda [sağda/solda] [...] x [...] mm boyutunda rezidü tiroid dokusuna ait olabilecek hafif hiperekoik alan dikkati çekmiştir.',
  ]),
  ...P('Doppler – arter', [
    'Sol ICA proksimalinde hemodinamik anlamlı darlık saptanmamıştır.',
    'Sağda subklavyen arter çıkımında belirgin darlığa yol açmayan milimetrik kalsifik plaklar izlenmektedir.',
    'Sağda subklavyen arter çıkımında ve brakiyosefalik trunkusta belirgin darlığa yol açmayan milimetrik kalsifik plaklar izlenmektedir.',
    'Solda CCA distalinde darlığa yol açmayan birkaç adet milimetrik kalsifik plak mevcuttur.',
    'Sağda ICA proksimalinde darlığa yol açmayan birkaç adet milimetrik kalsifik plak mevcuttur.',
    '[Sağ/Sol] vertebral arter görüntülenemedi (hipoplazik?).',
    'Sağda bulbus normale kıyasla yüksek konumludur. Bu nedenle sağ ICA proksimalde oldukça kısa bir segmentte görüntülenebilmiştir.',
    'Solda CCA distalinden ICA proksimaline uzanan stent materyali mevcuttur. Stent açıktır.',
    'Her iki tarafta femoral arterlerde aterosklerotik değişiklikler ve lümende belirgin darlığa yol açmayan kalsifik aterom plakları izlenmektedir.',
    'Her iki tarafta alt ekstremite arteriyel yapılarında aterosklerotik değişiklikler ve lümende belirgin darlığa yol açmayan kalsifik aterom plakları izlenmektedir.',
    'Belirgin darlık veya oklüzyon saptanmadı.',
    'Her iki tarafta temporal arter çapı ve akım formu olağandır. Temporal arterit düşündüren radyolojik bulgu saptanmamıştır.',
    'Gaz artefaktları nedeniyle renal arterlerin aortik çıkımı net olarak değerlendirilememiştir.',
  ]),
  ...P('Doppler – ven', [
    'Safenofemoral bileşke düzeyinde Valsalva manevrası ile yaklaşık [...] süreli reflü akım izlenmektedir.',
    'Safenofemoral bileşke düzeyinde, VSM proksimalinden diz seviyesine dek devam eden, Valsalva manevrası ile yaklaşık [...] süreli reflü akım izlenmektedir.',
    'Safenopopliteal bileşke düzeyinde Valsalva manevrası ile yaklaşık [...] süreli reflü akım izlenmektedir.',
    'Uyluk medialinde ve kruris posteromedialinde VSM ile ilişkili cilt altı variköz venöz yapılar izlenmektedir.',
    'Çoğunlukla kruris posteriorunda VSP ile ilişkili cilt altı variköz venöz yapılar izlenmektedir.',
    'Hastada perforan ven patolojisi düşünülüyorsa perforan ven Doppler US ile değerlendirme önerilir.',
    'Kruris düzeyinde cilt ve cilt altı yumuşak dokuda ödem mevcuttur. Hastanın enfektif süreçler açısından değerlendirilmesi uygun olacaktır.',
    '[Sağda/Solda] popliteal fossa medialinde [...] cm çapında Baker kisti mevcuttur.',
    'Probel sisteminde istem tek taraflıdır ancak yön belirtilmemiştir. Hastanın şikâyeti üzerine inceleme sağ alt ekstremiteye yönelik gerçekleştirilmiştir.',
  ]),
  ...P('US – pelvis ve skrotum', [
    'Sol adneksiyal alanda [...] x [...] mm çapında belirgin solid komponent veya patolojik vaskülarizasyon göstermeyen anekoik kistik lezyon mevcuttur.',
    'Mesane yarı doluluktadır. Bu nedenle değerlendirme suboptimaldir. Değerlendirilebildiği kadarıyla lümeni olağandır.',
    'Pelvik bölgede fizyolojik kabul edilebilecek minimal serbest sıvı mevcuttur.',
    '[Sağ/Sol] epididimde [...] mm çapında basit özellikte kistik lezyon izlenmektedir.',
  ]),
  ...P('US – yüzeyel doku ve duvar', [
    'Paraumbilikal bölgede yaklaşık [...] cm\'lik defektten yağ doku içerikli herniasyon tespit edilmiştir.',
    'Cilt altı yağ dokuda [...] mm boyutlarında oval, izo-hiperekoik, ince psödokapsül ile çevrili yer kaplayıcı lezyon izlenmektedir (lipom?).',
    'Cilt altında [...] mm boyutunda düzgün sınırlı, yoğun içerikli kistik lezyon izlenmektedir (hemorajik kist?).',
    'Cilt altı yerleşimli [...] mm boyutunda, hipoekoik-yoğun içerikli, kistik-solid ayrımı net yapılamayan, düzgün sınırlı, vaskülarizasyon göstermeyen benign natürde yer kaplayıcı lezyon izlendi.',
  ]),
  ...P('Genel – öneri ve not', [
    'Klinik ve fizik muayene bulguları ile birlikte değerlendirilmesi önerilir.',
    'Hastanın öykü, klinik ve laboratuvar verileri ile birlikte değerlendirilmesi önerilir.',
    'KLİNİK BİLGİ: [...]',
    'Tüm gelişlerinizde eski raporlarınızı mutlaka getiriniz.',
  ]),
];
