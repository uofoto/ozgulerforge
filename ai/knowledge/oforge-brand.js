// OForge kurumsal hafızası: doğrulanmış marka ilkeleri ve kullanıcı tarafından sağlanan ürün envanteri.
// Bu modül sağlayıcıdan bağımsızdır; prompts.js üzerinden gerektiğinde modele aktarılır.

export const OFORGE_BRAND = {
  name: 'OForge',
  descriptor: 'Teknoloji ve Yazılım Ekosistemi',
  positioning: 'Üretkenlik, belge yönetimi, görsel tasarım, ses işleme ve dijital varlık güvenliği alanlarında kullanıcı odaklı yazılım çözümleri geliştiren bütüncül teknoloji markası.',
  nameMeaning: 'Forge; şekillendirmek, işleyerek üretmek ve ham veriyi işlevsel çıktılara dönüştürmek fikrini taşır.',
  originStory: {
    website: 'ozgulerforge.com.tr',
    founded: 'Ekim 2026',
    purpose: 'Ağır kurumsal yazılımlara, reklam/izleme şişkinliğine ve sunucu bağımlılığına alternatif olarak yalın, hızlı, mahremiyet odaklı ve amaca yönelik tarayıcı araçları geliştirmek.',
    principle: 'Kullanıcının işini gereksiz adımlar, gereksiz izleme ve gereksiz altyapı yükü oluşturmadan tamamlamasına yardımcı olmak.'
  },
  promise: 'Karmaşık dijital iş akışlarını yalın, hızlı ve güvenilir araçlarla herkes için erişilebilir kılmak.',
  personality: ['yenilikçi', 'dinamik', 'mühendislik disiplinine sahip', 'erişilebilir', 'güven veren'],
  communication: {
    tone: ['sakin', 'net', 'güven veren', 'abartısız', 'teknik olarak dürüst'],
    preferred: ['tarayıcıda işlenir', 'gereksiz adım bırakmaz', 'odaklı araç', 'yerel kontrol'],
    avoid: ['devrim niteliğinde', 'sınırsız yapay zekâ mucizesi', 'doğrulanmamış sertifikasyon veya uyumluluk iddiaları'],
    rules: [
      'Her tanıtım metni tek bir somut kullanıcı ihtiyacına ve iş akışına odaklansın.',
      'Dosya boyutu, çevrimdışı çalışma veya cihaz içi işlem vurgusunda ilgili teknik sınırlar gizlenmesin.',
      'Kaynak kod veya güvenilir belgeyle doğrulanmayan özellik kesin bilgi gibi sunulmasın.',
      'KVKK onayı, sıfır veri aktarımı, kurumsal SLA, güvenlik sertifikası veya hatasızlık garantisi iddia edilmesin; bunlar ayrıca kanıtlanmalıdır.',
      'Dosyanın yerel işlenmesi ile sinyalizasyon, Worker, bulut eşitleme veya başka ağ trafiği birbirinden ayrılarak anlatılsın.',
      'Resmî ürün bağlantısı bilinmiyorsa URL uydurulmasın; kullanıcıdan veya güncel ürün kataloğundan doğrulama beklensin.'
    ]
  },
  visual: {
    colors: {
      forgeCrimson: '#D91E18',
      emberOrange: '#F97316',
      moltenGold: '#FBBF24',
      deepForgeNavy: '#0B132B',
      obsidianInk: '#0F172A',
      slateMist: '#F8FAFC'
    },
    fonts: ['Inter', 'Plus Jakarta Sans'],
    alternatives: ['Segoe UI', 'Helvetica Neue'],
    logo: [
      'Logonun en-boy oranını bozma; yatay veya dikey esnetme yapma.',
      'Amblem ve logotype bütünlüğünü koru; ana logoyu birbirinden ayırma.',
      'Açık zeminde standart, koyu zeminde negatif/beyaz logo sürümünü kullan.',
      'Karmaşık ve düşük kontrastlı fotoğraf üzerinde uygun zemin/versiyon olmadan logo kullanma.',
      'Logoya dış ışıma, ağır gölge veya kontur ekleme.',
      'Amblem tek başına kullanıldığında çevresinde amblem çapının en az yüzde 20’si kadar boşluk bırak.'
    ],
    productNaming: 'Ürün adlarını resmî yazımlarıyla kullan; rastgele kısaltma veya yeni ad üretme. Ürün sayfası ve açılış ekranında “Bir OForge Ürünüdür” ibaresi kurumsal kılavuz standardıdır.'
  }
};

// Güncel uygulama envanteri: kullanıcı tarafından bu konuşmada sağlanan paket amaçları ve sınırları.
// Bu envanter, ürünlerin kaynak kodlarının yeniden incelendiği anlamına gelmez.
export const OFORGE_PRODUCTS = [
  {
    id: 'hadiget', name: 'hadiGET', package: 'hadiget.zip',
    purpose: 'Yakın/eşler arası (P2P) dosya paylaşımı; QR/sinyalizasyon tabanlı bağlantı ve paketleme.',
    strengths: ['P2P dosya paylaşımı', 'QR/sinyalizasyon tabanlı bağlantı', 'paketleme'],
    limits: [
      'worker/ katmanı nedeniyle tamamen sıfır-sunucu değildir.',
      'NAT veya güvenlik duvarı arkasında WebRTC/peer bağlantıları düşebilir.',
      'icon.svg yaklaşık 2,41 MB olduğundan ilk yüklemede varlık boyutu performansı etkileyebilir.'
    ],
    guidance: 'Bağlantı kurulumu ve dosya aktarımı ağ koşullarına bağlı olabilir; “sunucusuz” veya her ağda kesintisiz gibi kesin iddialar kullanma.'
  },
  {
    id: 'pdfad', name: 'Pdfad', package: 'pdfad.zip',
    purpose: 'Tarayıcıda hızlı PDF işlemleri.',
    strengths: ['Tarayıcı tabanlı PDF işlemleri'],
    limits: [
      'Otomatik test klasörü ve vendor dökümü mevcut envanterde görünmüyor; test kapsamı doğrulanmış sayılmaz.',
      'Bozuk, şifreli veya karmaşık fontlu PDF dosyalarında tarayıcı belleği zorlanabilir.'
    ],
    guidance: 'Temel PDF işleri için öner; karmaşık/şifreli dosyalarda ve büyük belgelerde uyumluluğun dosyaya ve cihaza bağlı olduğunu belirt.'
  },
  {
    id: 'posterforge', name: 'PosterForge', package: 'posterforge.zip',
    purpose: 'Yerel yazı tipleri ve jsPDF ile afiş, duyuru ve kart üretimi.',
    strengths: ['Afiş ve duyuru', 'kart tasarımı', 'yerel yazı tipleri', 'jsPDF ile çıktı'],
    limits: [
      'Matbaa düzeyinde CMYK/taşma payı (bleed) ve gelişmiş katmanlı tipografi motoru yerine hızlı dijital/ofis çıktısına daha uygundur.'
    ],
    guidance: 'Dijital yayın ve ofis çıktısı için konumlandır; profesyonel matbaa baskı öncesi hazırlığı garantisi verme.'
  },
  {
    id: 'sescebi', name: 'SesCebi', package: 'sescebi.zip',
    purpose: 'Mobil/web ses kaydı, MP3 dışa aktarım, OForge köprüsü ve bulut eşitleme.',
    strengths: ['Mobil ve web ses kaydı', 'MP3 dışa aktarım', 'OForge köprüsü', 'bulut eşitleme'],
    limits: [
      'Çift yönlü bulut senkronizasyonunda çakışma çözümü, token yenileme ve dist/ senkron disiplini satır düzeyinde doğrulanmalıdır.'
    ],
    guidance: 'Bulut eşitlemenin hata/çakışma davranışı kaynak kod ve gerçek ortam testiyle doğrulanmadan tam güvenilir senkronizasyon iddiası verme.'
  },
  {
    id: 'donusturucu', name: 'Dönüştürücü', package: 'donusturucu.zip',
    purpose: 'İstemci tarafında ses, video, görsel, PDF ve Türkçe OCR (Tesseract) dönüşümleri.',
    strengths: ['İstemci tarafı dönüşümler', 'ses/video/görsel/PDF', 'Türkçe OCR (Tesseract)'],
    limits: [
      'Açılmış paket boyutu yaklaşık 47,4 MB.',
      'WASM, FFmpeg ve Whisper iş yükleri düşük RAM’li mobil cihazlarda sekme çökmesine veya uzun beklemeye yol açabilir.'
    ],
    guidance: 'Yerel işlem ve gizlilik avantajını anlatırken ağır medya/OCR işlerinde cihaz belleği ve işlem gücünün belirleyici olduğunu belirt.'
  },
  {
    id: 'fotoritim', name: 'FotoRitim', package: 'fotoritm.zip',
    purpose: 'Fotoğraf seçkisi, akış veya ritim odaklı sunum/çalışma aracı.',
    strengths: ['Fotoğraf seçkisi', 'görsel akış', 'ritim odaklı sunum/çalışma'],
    limits: [
      'Mevcut envanterde modüler ayrım ve test altyapısı görünmüyor; yeni özelliklerde regresyon riski artabilir.'
    ],
    guidance: 'Fotoğraf seçkisi ve sunum akışı için tanıt; otomatik fotoğraf düzenleme veya video montajı gibi belgelenmemiş yetenekler atfetme.'
  }
];

const BRAND_TERMS = /\boforge\b|kurumsal kimlik|marka (?:kimliği|vaadi|hikâyesi|konumlandırması)|ürün ailesi|alt marka|uygulamalarımız|uygulamanız|ürünleriniz/i;
const PRODUCT_TERMS = /\bhadiget\b|\bpdfad\b|\bposterforge\b|\bses ?cebi\b|\bdönüştürücü\b|\bfotoritim\b|oforge araç|oforge uygulama|oforge ürün/i;

export function isOForgeRelated(text = '') {
  return BRAND_TERMS.test(String(text || '')) || PRODUCT_TERMS.test(String(text || ''));
}

export function buildOForgeCorporateGuidance(text = '') {
  const t = String(text || '');
  if (!isOForgeRelated(t)) return '';
  const brand = [
    'OFORGE KURUMSAL HAFIZASI — GÜVENİLİR REFERANS',
    `Marka: ${OFORGE_BRAND.name} — ${OFORGE_BRAND.descriptor}.`,
    `Kuruluş amacı ve marka hikâyesi: ${OFORGE_BRAND.originStory.founded} tarihinde ${OFORGE_BRAND.originStory.website} adresinde hayata geçirilen OForge; ${OFORGE_BRAND.originStory.purpose} Temel ilke: ${OFORGE_BRAND.originStory.principle}`,
    `Konumlandırma: ${OFORGE_BRAND.positioning}`,
    `Marka vaadi: ${OFORGE_BRAND.promise}`,
    `Marka kişiliği: ${OFORGE_BRAND.personality.join(', ')}.`,
    `İletişim tonu: ${OFORGE_BRAND.communication.tone.join(', ')}.`,
    'Kurumsal davranış: Somut kullanıcı ihtiyacına odaklan. Teknik avantajı ve sınırı birlikte anlat. Abartılı pazarlama dili, doğrulanmamış sertifika/KVKK/SLA/güvenlik/hatasızlık iddiası kullanma. Bilinmeyen bağlantı veya özellik uydurma.',
    'Görsel üretim/tasarım taleplerinde OForge renkleri: ' + Object.entries(OFORGE_BRAND.visual.colors).map(([k,v]) => `${k} ${v}`).join('; ') + '. Yazı tipi tercihi Inter veya Plus Jakarta Sans; alternatif Segoe UI/Helvetica Neue. Logo oranı, kontrastı, güvenli boşluğu ve amblem-logotype bütünlüğünü koru; glow, ağır gölge ve kontur ekleme.'
  ].join('\n');

  const products = OFORGE_PRODUCTS.map(p =>
    `• ${p.name}: ${p.purpose} Güçlü yönler: ${p.strengths.join(', ')}. Sınırlar: ${p.limits.join(' ')} Yönlendirme: ${p.guidance}`
  ).join('\n');

  const catalogNote = [
    'ÜRÜN ENVANTERİ VE KAYNAK ÖNCELİĞİ:',
    'Bu altı uygulamalı teknik envanter, kullanıcı tarafından sağlanan güncel paket açıklamalarına dayanır; paketlerin kaynak kodu bu açıklamalarla yeniden denetlenmiş değildir.',
    'Önceki kurumsal PDF içindeki ürün tablosunda TopluPDF, PosterForge, Ses Cebi, Kontak Studio, hadiGET ve Filigran adları yer alıyor. Bu tablo ile güncel teknik paket envanteri arasında ad/ürün kapsamı farkı vardır. Pdfad = TopluPDF, Dönüştürücü = Kontak Studio veya FotoRitim = Filigran eşitliği varsayma. Resmî ürün adları ve eşleştirmeler kullanıcı tarafından teyit edilene kadar güncel paket envanterindeki adları bu teknik konuşmada kullan; kurumsal görsel standartları için PDF kılavuzunu esas al.'
  ].join('\n');

  const workflows = [
    'ÖRNEK İŞ AKIŞLARI:',
    '• Okul töreni/veli duyurusu: PosterForge ile afiş; Pdfad veya Dönüştürücü ile uygun belge işlemi; hadiGET ile salondaki cihaza aktarım. Her adımın gerçek desteklenen işlevini ve ağ/cihaz sınırını gözet.',
    '• Saha röportajı/toplantı: SesCebi ile kayıt ve MP3 dışa aktarım; ihtiyaç varsa Dönüştürücü ile yerel metin/medya işleme. Whisper/OCR gibi ağır işlemlerde cihaz kaynağı uyarısını bağlama göre belirt.',
    '• Gizlilik duyarlı evrak: Dönüştürücüdeki istemci tarafı OCR/PDF akışlarını değerlendir. “Hiçbir veri sunucuya gitmez” deme; kullanılan akış, Worker, senkronizasyon ve ağ istekleri doğrulanmadan veri akışını kesinleştirme.',
    '• Fotoğraf seçkisi: FotoRitim ile görsel akışı düzenle; dışa aktarma/dönüştürme biçimini uygulamanın gerçek desteğiyle sınırla.'
  ].join('\n');

  return '\n\n' + [brand, 'ÜRÜN KATALOĞU:\n' + products, catalogNote, workflows].join('\n\n');
}
