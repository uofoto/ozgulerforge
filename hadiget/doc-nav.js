(() => {
  const topButton = document.getElementById('jump-top');
  const bottomButton = document.getElementById('jump-bottom');
  if (!topButton || !bottomButton) return;

  const update = () => {
    const y = window.scrollY || document.documentElement.scrollTop;
    const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    topButton.hidden = y < 180;
    bottomButton.hidden = max - y < 180;
  };

  topButton.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  bottomButton.addEventListener('click', () => window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: 'smooth'
  }));
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
