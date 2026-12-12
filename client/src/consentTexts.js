// Keep in sync with the "Radiowiki kayıt onay metinleri" document.
// When these texts change, bump CONSENT_VERSION on the server so users re-accept.
// Fill the [bracketed] placeholders before going live.
export const CONSENTS = [
  {
    kind: 'terms',
    label: 'Kullanım Koşulları ve Sorumluluk Reddi\'ni okudum, kabul ediyorum.',
    title: 'Kullanım Koşulları ve Sorumluluk Reddi',
    body: `1. Amaç. Radiowiki, radyoloji asistanları ve hekimler için yalnızca eğitim ve çalışma düzenine destek amaçlı bir araçtır. Tıbbi cihaz değildir. Tanı, tedavi veya klinik karar vermek için tek başına kullanılamaz.

2. Rapor asistanı. Rapor asistanının ürettiği şablon ve metinler öneri niteliğindedir. Her rapor, onu imzalayan hekim tarafından kontrol edilmeli ve gerekirse düzeltilmelidir. Raporun içeriğinden ve klinik sonuçlarından raporu imzalayan hekim sorumludur.

3. Hasta verisi. Uygulamaya hastanın adı, T.C. kimlik numarası, protokol numarası veya kimliğini belirleyebilecek başka bir bilgi girilmemelidir. Bu kurala aykırı veri girişinden doğan sorumluluk, veriyi giren kullanıcıya aittir.

4. Üçüncü taraf siteler. Uygulamada açılan IMAIOS, Radiopaedia, EVToday, Radiology Assistant, TÜRKRAD, Ultrasoundcases ve benzeri siteler Radiowiki'den bağımsızdır. Bu sitelerin içeriği, doğruluğu, erişilebilirliği ve ücretlendirmesi ilgili sitenin sorumluluğundadır. Ücretli sitelere kullanıcı kendi üyeliğiyle girer ve o sitenin kullanım koşullarına uymayı kabul eder. Radiowiki bu sitelerin içeriğini kopyalamaz veya saklamaz.

5. Hesap güvenliği. Kullanıcı şifresini ve hesabını başkasıyla paylaşmamakla yükümlüdür. Hesabın başkası tarafından kullanıldığını fark ederse derhal [iletişim e-postası] adresine bildirir.

6. Hizmetin sürekliliği. Uygulama "olduğu gibi" sunulur. Kesintisiz, hatasız veya her zaman güncel olacağı garanti edilmez. Uygulama önceden bildirimle veya zorunlu hallerde bildirimsiz olarak değiştirilebilir, durdurulabilir.

7. Sorumluluğun sınırlandırılması. Kanunun izin verdiği en geniş ölçüde, uygulamanın kullanımından veya kullanılamamasından doğan dolaylı zararlar, kâr kaybı, veri kaybı ve üçüncü taraf sitelerden kaynaklanan zararlardan [veri sorumlusu adı/unvanı] sorumlu değildir. Bu sınırlama kast ve ağır kusur hallerini kapsamaz.

8. Kullanıcının sorumluluğu. Kullanıcı, uygulamayı bu koşullara ve yürürlükteki mevzuata aykırı kullanmasından doğan her türlü talepten [veri sorumlusu adı/unvanı]'nı sorumlu tutmayacağını kabul eder.

9. Değişiklikler. Bu koşullar güncellenebilir. Önemli değişikliklerde kullanıcıdan bir sonraki girişte yeniden onay istenir.

10. Uygulanacak hukuk. Bu koşullara Türk hukuku uygulanır. Uyuşmazlıklarda [yetkili mahkeme şehri] mahkemeleri ve icra daireleri yetkilidir.`,
  },
  {
    kind: 'kvkk',
    label: 'KVKK Aydınlatma Metni\'ni okudum.',
    title: 'KVKK Aydınlatma Metni',
    body: `6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 10. maddesi uyarınca, veri sorumlusu sıfatıyla [veri sorumlusu adı/unvanı] ([adres]) olarak kişisel verilerinizi aşağıdaki şekilde işliyoruz.

• Ad, soyad, e-posta, kurum: hesap oluşturma ve iletişim. Hesap silinene kadar saklanır.
• Şifre (geri çevrilemez şekilde şifrelenmiş): giriş. Hesap silinene kadar saklanır.
• Kayıt sırasında alınan yüz videosu ve yüz şablonu: kimlik doğrulama ve hesabın gerçek kişiye ait olduğunun yönetici tarafından kontrolü. Video 90 gün, şablon hesap silinene kadar saklanır.
• Her girişte alınan yüz videosu: girişte kimlik doğrulama, yönetici tarafından hesap paylaşımı ve yetkisiz erişim kontrolü. 90 gün saklanır.
• Okundu işaretleri, günlük program geçmişi: çalışma takibi. Hesap silinene kadar saklanır.
• Giriş zamanı, IP adresi, cihaz bilgisi: güvenlik ve yasal kayıt yükümlülüğü. 2 yıl saklanır.

Hukuki sebep. Hesap ve kullanım verileri sözleşmenin ifası (md. 5/2-c) ve veri sorumlusunun meşru menfaati (md. 5/2-f) kapsamında işlenir. Yüz videosu ve yüz şablonu biyometrik veri olduğundan özel nitelikli kişisel veridir ve yalnızca açık rızanıza dayanılarak işlenir (md. 6).

Kimler erişebilir. Yüz videolarını yalnızca uygulama yöneticisi izleyebilir. Her izleme kayıt altına alınır. Videolar şifreli olarak saklanır. Veriler barındırma hizmeti sağlayıcısı [sağlayıcı adı ve ülkesi] sunucularında tutulur. Sunucu yurt dışındaysa aktarım md. 9 kapsamındaki şartlara uygun yapılır.

Haklarınız (md. 11). Verilerinizin işlenip işlenmediğini öğrenme, bilgi isteme, düzeltilmesini veya silinmesini isteme, aktarıldığı kişileri öğrenme, itiraz etme ve zararın giderilmesini talep etme haklarına sahipsiniz. Başvurularınızı [iletişim e-postası] adresine yapabilirsiniz. Başvurular en geç 30 gün içinde yanıtlanır.`,
  },
  {
    kind: 'biometric',
    label: 'Yüz videomun kayıtta ve her girişte alınıp saklanmasına açık rıza veriyorum.',
    title: 'Biyometrik Veri İçin Açık Rıza Beyanı',
    body: `KVKK Aydınlatma Metni'ni okudum ve anladım. Bu kapsamda:

• Hesap oluştururken yüzümün video olarak kaydedilmesine ve bu videodan bir yüz şablonu çıkarılmasına,
• Uygulamaya her girişimde yüzümün video olarak kaydedilip kayıtlı şablonla karşılaştırılmasına,
• Bu videoların şifreli olarak 90 gün saklanmasına ve bu süre içinde uygulama yöneticisi tarafından kimlik ve hesap güvenliği kontrolü amacıyla izlenebilmesine

açık rıza veriyorum.

Rızamı istediğim zaman [iletişim e-postası] adresine bildirerek veya uygulamadaki "Hesabımı sil" seçeneğiyle geri alabileceğimi biliyorum. Rızamı geri aldığımda yüz verilerim silinir. Giriş yüz doğrulamasına dayandığı için hesabım da kapatılır.`,
  },
];
