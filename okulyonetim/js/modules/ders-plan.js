/* Ders Planı modülü: uygulama kendi CSS/JS alanında iframe ile izole çalışır. */
App.mods['ders-plan'] = () => `
  <section class="w-full min-w-0">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div>
        <h3 class="text-xl font-bold text-gray-800">Ders Planı</h3>
        <p class="text-xs text-gray-500 mt-1">Haftalık sınıf çizelgeleri ve öğretmen dağılımı</p>
      </div>
      <a href="#/home" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Ana sayfaya dön</a>
    </div>
    <div class="w-full overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm" style="height:calc(100vh - 210px);min-height:720px">
      <iframe
        src="js/modules/ders-plan/index.html"
        title="Ders Planı modülü"
        class="w-full h-full border-0"
        loading="eager"
        referrerpolicy="same-origin"
        allow="clipboard-read; clipboard-write"
      ></iframe>
    </div>
  </section>`;
