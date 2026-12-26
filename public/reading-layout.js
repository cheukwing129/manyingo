(() => {
  if (!document.querySelector) return;
  const nav = document.querySelector('.home-tabs');
  if (nav) {
    const wide = matchMedia('(min-width:1024px)');
    const orient = () => nav.setAttribute('aria-orientation', wide.matches ? 'vertical' : 'horizontal');
    orient();
    wide.addEventListener('change', orient);
  }
  const host = document.querySelector('#quiz, #lessonApp');
  if (!host) return;
  function prepareReading() {
    const source = host.querySelector(':is(.question,.lesson-question) > .question-reading');
    if (!source || source.hasAttribute('tabindex')) return;
    source.tabIndex = 0;
    // Avoid adding a control for brief quotations.
    if (source.textContent.trim().length < 80) return;
    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'reading-return';
    back.textContent = '↑ 返回原文';
    back.addEventListener('click', () => {
      source.focus({preventScroll:true});
      source.scrollIntoView({block:'start',behavior:'instant'});
    });
    source.parentElement.after(back);
  }
  new MutationObserver(prepareReading).observe(host, {childList:true});
  prepareReading();
})();
