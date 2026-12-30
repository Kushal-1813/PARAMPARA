// Powers data-reveal and data-count. No libraries needed.
(function () {
  if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function countUp(el) {
    const target = Number(el.dataset.count) || 0;
    if (reduce) {
      el.textContent = target.toLocaleString();
      return;
    }
    const start = performance.now();
    requestAnimationFrame(function tick(now) {
      const p = Math.max(0, Math.min((now - start) / 1500, 1));
      el.textContent = Math.round(target * p).toLocaleString();
      if (p < 1) requestAnimationFrame(tick);
    });
  }

  function init() {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          observer.unobserve(target);
          if (target.hasAttribute('data-reveal')) target.setAttribute('data-shown', '');
          if (target.hasAttribute('data-count')) countUp(target);
        });
      },
      { threshold: 0.1 }
    );

    const seen = new WeakSet();
    function scan() {
      document.querySelectorAll('[data-reveal], [data-count]').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        observer.observe(el);
      });
    }

    document.documentElement.setAttribute('data-anim-ready', '');
    scan();
    // Also catches elements added later (React, API data, route changes)
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
