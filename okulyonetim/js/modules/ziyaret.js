/* Sınıf Ziyaretleri menüsünde index.zip içindeki bağımsız uygulama gömülü olarak açılır. */
(()=>{
  App.mods.ziyaret=()=>App.head('Sınıf Ziyaretleri','ziyaret')+
    `<section class="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div class="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-gray-100">
        <div><h3 class="font-bold text-gray-800 text-sm">Entegre Denetim Uygulaması</h3>
        <p class="text-xs text-gray-500 mt-1">Yüklediğiniz index.zip uygulaması bu bölümün içine yerleştirilmiştir.</p></div>
        <a href="sinif-ziyaretleri-uygulamasi/index.html" target="_blank" rel="noopener" class="text-xs font-semibold text-sky-700 hover:underline"><i class="fas fa-up-right-from-square mr-1"></i>Ayrı pencerede aç</a>
      </div>
      <iframe title="Sınıf Ziyaretleri Entegre Uygulaması" src="sinif-ziyaretleri-uygulamasi/index.html"
        style="display:block;width:100%;height:calc(100vh - 190px);min-height:760px;border:0;background:#f8fafc"
        loading="eager" allow="clipboard-read; clipboard-write"></iframe>
    </section>`;
})();