// Model bilgi kesim tarihi eşlemesi. DOM'a dokunmaz.
//
// Amaç: Model, eğitim verisinin bittiği tarihi bilerek konuşsun; kesimden sonraki
// olayları "iç bilgimden biliyormuş" gibi uydurmasın. Tarih yalnızca doğrulanmış
// kayıtlarda verilir; eşleşme bulunamazsa tarih UYDURULMAZ, modele "bilmiyorum de" denir.
//
// Doğrulanan kayıt: OpenAI gpt-oss-120b / gpt-oss-20b model kartı — bilgi kesimi
// Haziran 2024 (https://openai.com/index/gpt-oss-model-card/, developers.openai.com
// model sayfalarında "Jun 01, 2024 knowledge cutoff"). Diğer modeller için doğrulanmış
// bir kesim tarihi bu dosyada tutulmaz; katalog değişirse buraya kanıtıyla eklenir.

const CUTOFF_RECORDS = [
  { pattern: /gpt-oss-(?:20b|120b)/i, cutoff: '2024-06', label: 'Haziran 2024', source: 'OpenAI gpt-oss model kartı' }
];

// model: { provider, model } biçiminde katalog kaydı. Döndürür: { cutoff, label, source } | null
export function cutoffFor(model) {
  if (!model || !model.model) return null;
  const id = String(model.model);
  const rec = CUTOFF_RECORDS.find(r => r.pattern.test(id));
  return rec ? { cutoff: rec.cutoff, label: rec.label, source: rec.source } : null;
}

// Sağlayıcı istemine eklenecek kısa not. webOn açıkken web kaynağının esas alınacağı belirtilir.
export function cutoffNote(model, webOn = false) {
  const c = cutoffFor(model);
  if (!c) {
    return '\n\nBİLGİ GÜNCELLİĞİ: Bu modelin eğitim bilgi kesim tarihi doğrulanmış bir kayıtla eşleşmediğinden tarih uydurma. Kendi kesim tarihini sorarlarsa bilmediğini söyle.' +
      (webOn
        ? ' Web araması açık: güncel ve tarihe duyarlı bilgi için arama sonuçlarındaki kaynakları esas al; sonuçta olmayan güncel bilgiyi kesin gibi sunma.'
        : ' Web araması kapalıyken güncel olaylar sorulursa, bilginin güncel olmayabileceğini belirt ve doğrulama öner.');
  }
  return `\n\nBİLGİ KESİM TARİHİ: Bu modelin eğitim verisi ${c.label} (${c.cutoff}) itibarıyla sona erer (${c.source}). Bu tarihten sonraki olayları, kişileri ve fiyatları iç bilginden biliyormuş gibi anlatma; tahmin veya genel bilgiyle doldurma.` +
    (webOn
      ? ' Web araması açık: güncel bilgi için arama sonuçlarını esas al; kesimden sonraki her kritik iddiayı kaynağıyla [n] göster.'
      : ' Web araması kapalıyken kesimden sonraki güncel bir olay sorulursa, bunu bilmediğini ve bilginin eski olabileceğini açıkça söyle; kullanıcıdan tarih veya kaynak isteyebilirsin.');
}
