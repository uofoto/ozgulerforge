/* Ortak arayüz bileşenleri: yalnızca görünüm üretir. */
window.UI={
  pageHeader:(title,back='home',actions='')=>`<div class="hd flex items-center justify-between mb-6"><div><a href="#/${back}" class="back-link"><i class="fas fa-arrow-left" aria-hidden="true"></i><span>Geri</span></a><h3 class="text-xl font-bold text-gray-800">${title}</h3></div>${actions}</div>`,
  stats:cards=>`<div class="ui-stats">${cards}</div>`,
  button:(label,kind='primary',attrs='')=>`<button type="button" class="ui-btn ui-btn-${kind}" ${attrs}>${label}</button>`
};
