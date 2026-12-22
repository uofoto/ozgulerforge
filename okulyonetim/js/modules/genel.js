/* Genel parasal özet: girdi / çıktı / kalan. Kaynaklar tek tek genel toplama dahil edilip çıkarılabilir (tercih cihazda saklanır). */
(()=>{
const SRC=[
{k:'ab',t:'Aidat-Bağış',i:'ab_all_top',o:null,d:0,n:'Açık Hesap-5 gelirine işlendiyse işaretlemeyin'},
{k:'ac',t:'Açık Hesap-5',i:'a_gelir',o:'a_gider',d:1},
{k:'hk',t:'Halk Oyunu',i:'h_top',o:'h_ode',d:1,n:'Çıktı: çalıştırıcıya ödenen'},
{k:'kk',t:'Karakalem ve Resim Eğitimi',i:'kk_top',o:'kk_ode',d:1,n:'Çıktı: eğitmene ödenen'},
{k:'fa',t:'Fotoğraf Albümü (1. sınıflar)',i:'fa_teslim',o:'fa_harc',d:1},
{k:'et',t:'Etkinlik Geliri',i:'e_top',o:null,d:0,n:'Çoğu Açık Hesap-5 gelirinde zaten var'},
{k:'hz',t:'Ortak Harcamalar',i:null,o:'hz_top',d:0,n:'Büyük kısmı Açık Hesap-5 giderinde zaten var'}];
const st=()=>Store.get('gnl',{}),col=()=>!!st().c,on=s=>s.k in st()?!!st()[s.k]:!!s.d,F=App.fx;
SRC.forEach(s=>{F['g_'+s.k+'_in']=()=>s.i?F[s.i]():0;F['g_'+s.k+'_out']=()=>s.o?F[s.o]():0;F['g_'+s.k+'_kalan']=()=>F['g_'+s.k+'_in']()-F['g_'+s.k+'_out']()});
const MOD={ac:'acik5',hk:'halk',kk:'karakalem',fa:'album',hz:'hasan'};
const kaynak=()=>{const ek=App.kalemKaynak();ek.forEach(s=>{F['g_'+s.k+'_in']=()=>F[s.i]();F['g_'+s.k+'_out']=()=>F[s.o]();F['g_'+s.k+'_kalan']=()=>F[s.i]()-F[s.o]()});
 return[...SRC.filter(s=>!MOD[s.k]||App.kalem.has(MOD[s.k])).map(s=>MOD[s.k]?{...s,t:App.esc(App.kalem.ad(MOD[s.k],s.t))}:s),...ek]};
const sum=f=>kaynak().reduce((a,s)=>a+(on(s)?F['g_'+s.k+f]():0),0);
Object.assign(F,{g_in:()=>sum('_in'),g_out:()=>sum('_out'),g_kalan:()=>sum('_in')-sum('_out')});
const card=(l,f,c)=>`<div class="rounded-xl px-3 py-2 border ${c}"><p class="text-[10px] font-semibold opacity-70">${l}</p><p class="text-lg font-bold" data-f="${f}"></p></div>`;
App.genel=()=>`<section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-6"><button type="button" data-gc="1" class="gc"><span class="gc-t"><i class="fas fa-lira-sign text-emerald-500 mr-2"></i>Genel Parasal Durum (Girdi - Çıktı - Kalan)</span>${col()?'<span class="gc-s">Kalan: <b data-f="g_kalan"></b></span>':''}<i class="fas fa-chevron-${col()?'down':'up'} gc-i"></i></button>
<div class="${col()?'hidden':''} mt-3"><div class="grid grid-cols-3 gap-3 max-w-3xl mb-3">${card('Toplam Girdi','g_in','bg-emerald-50 border-emerald-200 text-emerald-800')}${card('Toplam Çıktı','g_out','bg-rose-50 border-rose-200 text-rose-800')}${card('Kalan','g_kalan','bg-amber-50 border-amber-200')}</div>
<div class="overflow-x-auto"><table class="gt w-full text-xs border-collapse max-w-3xl"><thead><tr class="bg-gray-100"><th class="border px-2 py-1 text-left">Kaynak (işaretliler toplama dahil)</th><th class="border px-2 py-1 text-right">Girdi</th><th class="border px-2 py-1 text-right">Çıktı</th><th class="border px-2 py-1 text-right">Kalan</th></tr></thead><tbody>${kaynak().map(s=>`<tr class="${on(s)?'':'opacity-50'}"><td class="border px-2 py-1"><label class="flex items-center gap-2 cursor-pointer"><input type="checkbox" data-gn="${s.k}" ${on(s)?'checked':''}><span class="font-semibold">${s.t}</span></label>${s.n?`<span class="block text-[10px] text-gray-400 ml-6">${s.n}</span>`:''}</td><td class="border px-2 py-1 text-right" data-f="g_${s.k}_in"></td><td class="border px-2 py-1 text-right" data-f="g_${s.k}_out"></td><td class="border px-2 py-1 text-right font-semibold" data-f="g_${s.k}_kalan"></td></tr>`).join('')}</tbody></table></div>
<p class="text-[10px] text-gray-400 mt-2">Aynı para iki kalemde görünüyorsa tekrar saymamak için ilgili kaynağın işaretini kaldırın.</p></div></section>`;
document.addEventListener('click',e=>{if(!e.target.closest('[data-gc]'))return;const v=document.getElementById('view'),y=v.scrollTop;st().c=col()?0:1;Store.save('gnl');App.render();v.scrollTop=y});
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.gn;if(!k)return;st()[k]=e.target.checked?1:0;Store.save('gnl');App.render()});
const old=App.homeHTML;App.homeHTML=()=>old().replace('<!--home-dashboard-slot-->','<div class="mb-3">'+App.bar()+'</div>'+App.genel());
})();
