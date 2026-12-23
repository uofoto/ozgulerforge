/* Okula özel bilgiler kodda tutulmaz: JSON dosyasından yüklenir (Temel Veriler › Okul Verisi Dosyası).
   Ayarlar 'mni:' önekli localStorage anahtarında durur; böylece JSON yedeğine de dahil olur ve
   modüller açılışta eşzamanlı okuyabilir. Biçim değişirse OKUL_VERI.md güncellenmeli. */
(()=>{
const KEY='mni:okul_ayar';
let o={};try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))o=v}catch(e){}
const str=v=>String(v??'').trim();
const list=v=>Array.isArray(v)?[...new Set(v.map(str).filter(Boolean))]:[];
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const num=(v,d)=>{const n=Number(v);return v!==''&&v!=null&&Number.isFinite(n)&&n>=0?n:d};
const s=obj(o.siniflar),u=obj(o.ucretler);
const OKUL={
  KEY,raw:o,
  ad:str(o.okulAdi),il:str(o.il),ilce:str(o.ilce),
  siniflar:{aidat:list(s.aidat),karakalem:list(s.karakalem),album:list(s.album),dersProgrami:list(s.dersProgrami)},
  aidatDonemlik:num(u.aidatDonemlik,0),halkOyunu:num(u.halkOyunu,0),
  servisSayisi:Math.min(20,Math.max(1,Math.floor(num(o.servisSayisi,1)))),
  dersProgrami:obj(o.dersProgrami)
};
window.OKUL=OKUL;
})();
