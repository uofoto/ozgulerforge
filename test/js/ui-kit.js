/* Ortak arayüz bileşenleri: yalnızca görünüm üretir. */
window.UI={
  pageHeader:(title,back='home',actions='')=>`<div class="hd flex items-center justify-between mb-6"><div><a href="#/${back}" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Geri</a><h3 class="text-xl font-bold text-slate-800">${title}</h3></div>${actions}</div>`,
  stats:cards=>`<div class="ui-stats">${cards}</div>`,
  button:(label,kind='primary',attrs='')=>`<button type="button" class="ui-btn ui-btn-${kind}" ${attrs}>${label}</button>`
};
