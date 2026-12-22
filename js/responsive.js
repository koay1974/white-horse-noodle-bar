/* Keep layout responsive without reloading or clearing any order/account data. */
(function () {
  'use strict';
  const root = document.documentElement;
  let frame = 0, timer = 0;
  function measure() {
    frame = 0;
    const vv = window.visualViewport;
    // Do not interfere with deliberate pinch zoom. Input text is 16px to avoid Safari focus autozoom.
    const normalScale = !vv || Math.abs(vv.scale - 1) < .05;
    if (normalScale) {
      const h = vv && vv.height ? vv.height : window.innerHeight;
      const top = vv ? Math.max(0, vv.offsetTop) : 0;
      if (h > 0) {
        root.style.setProperty('--visible-height', Math.floor(h) + 'px');
        root.style.setProperty('--visible-top', Math.round(top) + 'px');
        root.classList.toggle('viewport-cramped', h < 260);
      }
    }
    const header = document.getElementById('topbar');
    const nav = document.querySelector('.catnav');
    if (header) {
      const headerHeight = Math.ceil(header.getBoundingClientRect().height);
      root.style.setProperty('--topbar-height', headerHeight + 'px');
      root.style.setProperty('--sticky-stack', (headerHeight + (nav ? Math.ceil(nav.getBoundingClientRect().height) : 0)) + 'px');
    }
    // Repaint maps only after orientation/layout settles. Existing map engine owns its selection.
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (window.DeliveryMap && typeof window.DeliveryMap.refreshInfoMap === 'function' &&
          document.getElementById('infoOverlay')?.classList.contains('show')) {
        window.DeliveryMap.refreshInfoMap();
      }
    }, 200);
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(measure);
  }
  function rotation() {
    schedule();
    // Safari may report intermediate dimensions during rotation; measure again after settling.
    setTimeout(schedule, 250);
    setTimeout(schedule, 600);
  }
  window.addEventListener('resize', schedule, {passive:true});
  window.addEventListener('orientationchange', rotation, {passive:true});
  window.addEventListener('pageshow', rotation, {passive:true});
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', schedule, {passive:true});
    window.visualViewport.addEventListener('scroll', schedule, {passive:true});
  }
  if (window.ResizeObserver) {
    const header = document.getElementById('topbar'), nav = document.querySelector('.catnav');
    const observer = new ResizeObserver(schedule);
    if (header) observer.observe(header);
    if (nav) observer.observe(nav);
  }
  schedule();
})();
