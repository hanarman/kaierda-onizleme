/* =====================================================================
   KAIERDA TÜRKİYE – SİTE AYARLARI
   Siteyi altyapınıza bağlamak için yalnızca bu dosyayı düzenlemeniz yeterli.
   Ayrıntılar: entegrasyon/KURULUM.md
   ===================================================================== */
window.KAIERDA_AYAR = {

  // --- Form uç noktası -------------------------------------------------
  // İletişim formu, bülten kaydı ve toplantı talepleri bu adrese JSON olarak
  // gönderilir (alan "tur": "iletisim" | "bulten" | "toplanti").
  // Google Workspace kullanıyorsanız entegrasyon/google-apps-script.gs dosyasını
  // yayınlayıp aldığınız "Web uygulaması" adresini buraya yapıştırın.
  // Boş bırakılırsa site önizleme modunda çalışır (gönderim yapılmaz).
  endpoint: '',

  // Dolu takvim saatlerini okumak için (isteğe bağlı). Apps Script kullanıyorsanız
  // yukarıdaki adresin aynısını yazın; boşsa tüm mesai saatleri müsait görünür.
  musaitlikEndpoint: '',

  // --- Toplantı planlayıcı --------------------------------------------
  toplanti: {
    sureDakika: 45,
    saatler: ['09:30', '10:30', '11:30', '13:30', '14:30', '15:30', '16:30'],
    kacGunIleri: 45,          // ileriye dönük kaç gün seçilebilir
    enErkenSaatSonra: 18,     // en erken kaç saat sonrası için randevu alınabilir
    haftaSonu: false,
    // Resmî tatiller (YYYY-AA-GG). Dinî bayram tarihlerini her yıl kontrol edin.
    tatiller: ['2027-01-01', '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-04-23', '2027-05-01',
               '2027-05-15', '2027-05-16', '2027-05-17', '2027-05-18', '2027-05-19', '2027-07-15', '2027-08-30', '2027-10-29']
  },

  // --- İletişim ----------------------------------------------------------
  eposta: 'info@kaierda.com.tr',
  telefon: '0232 999 01 29',
  mobil: '0535 830 40 22',
  whatsapp: '905358304022',
  adres: 'Kazımdirik Mah. 372/14 Sk. No:13 Bornova / İzmir',
  haritaLinki: 'https://www.google.com/maps/search/?api=1&query=Kaz%C4%B1mdirik+Mah.+372%2F14+Sk.+No%3A13+Bornova+%C4%B0zmir',

  // --- Kampanya ---------------------------------------------------------
  // Finansman kampanyası bandını göstermek için true, kaldırmak için false.
  kampanya: true
};
