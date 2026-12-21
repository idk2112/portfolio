(() => {
  const nav = document.querySelector('header nav');
  const buttons = nav.querySelectorAll('button');
  const strings = Array.from(document.querySelectorAll('[data-zh]'), el => {
    const attr = {IMG:'alt', VIDEO:'aria-label', META:'content'}[el.tagName];
    return {el, attr, en:attr ? el.getAttribute(attr) : el.textContent};
  });
  const initial = document.documentElement.lang;
  function switchTo(lang) {
    const zh = lang === 'zh-CN';
    document.documentElement.lang = lang;
    for (const {el, attr, en} of strings) {
      const value = zh ? el.dataset.zh : en;
      if (attr) el.setAttribute(attr, value);
      else el.textContent = value;
    }
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.lang === lang));
  }
  function fromURL() {
    const code = location.hash.slice(1);
    switchTo(({zh:'zh-CN',en:'en'})[code] || initial);
  }
  for (const button of buttons) button.addEventListener('click', () => {
    switchTo(button.lang);
    const hash = button.lang === 'en' ? '#en' : '#zh';
    try { history.replaceState(null, '', hash); }
    catch { location.hash = hash; }
  });
  nav.hidden = false;
  window.addEventListener('hashchange', fromURL);
  fromURL();
})();
