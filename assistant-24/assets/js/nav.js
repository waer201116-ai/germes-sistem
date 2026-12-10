// Шапка, подсветка пунктов, мобильное меню, закреплённая кнопка, кнопки тарифов (ТЗ §7.1, §7.8, §7.13).


const MOBILE_QUERY = '(max-width: 899.98px)';
const MENU_CLOSE_MS = 450; // чуть больше --dur-slow: после анимации меню получает hidden
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const one = (name, root = document) => root.querySelector(`[data-js="${name}"]`);
const all = (name, root = document) => Array.from(root.querySelectorAll(`[data-js="${name}"]`));

let menuOpen = false;
let updateSticky = () => {};

/* ---------- Шапка: фон после прокрутки > 8 px ---------- */
function initHeader() {
  const header = one('header');
  if (!header) return;
  let ticking = false;
  const update = () => {
    ticking = false;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
}

/* ---------- Подсветка активного пункта ---------- */
function initActiveLinks() {
  if (!('IntersectionObserver' in window)) return;
  const links = all('nav-link').filter((link) => (link.getAttribute('href') || '').length > 1);
  const ids = [...new Set(['how', 'demo', 'calculator', 'pricing', 'faq']
    .filter((id) => links.some((link) => link.getAttribute('href') === `#${id}`)))];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  if (!sections.length) return;

  const visible = new Set();
  const setActive = (id) => {
    links.forEach((link) => {
      const active = id !== null && link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };

  // Секция активна, когда пересекает полосу в середине экрана
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visible.add(entry.target.id);
      else visible.delete(entry.target.id);
    });
    const current = ids.find((id) => visible.has(id));
    setActive(current ?? null);
  }, { rootMargin: '-45% 0px -50% 0px' });

  sections.forEach((section) => observer.observe(section));
}

/* ---------- Мобильное меню ---------- */
function initMenu() {
  const toggle = one('nav-toggle');
  const menu = one('nav-menu');
  if (!toggle || !menu) return;
  const closeBtn = one('nav-close', menu);
  const mq = window.matchMedia(MOBILE_QUERY);
  let hideTimer = 0;

  const focusables = () => Array.from(menu.querySelectorAll(FOCUSABLE))
    .filter((el) => el.getClientRects().length > 0);

  const open = () => {
    if (menuOpen) return;
    menuOpen = true;
    clearTimeout(hideTimer);
    menu.hidden = false;
    void menu.offsetWidth; // перерисовка, чтобы сработал переход к is-open
    menu.classList.add('is-open');
    toggle.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-menu-open');
    document.addEventListener('keydown', onKeydown);
    (focusables()[0] || menu).focus();
    updateSticky();
  };

  const close = ({ restoreFocus = true } = {}) => {
    if (!menuOpen) return;
    menuOpen = false;
    menu.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-menu-open');
    document.removeEventListener('keydown', onKeydown);
    hideTimer = window.setTimeout(() => { menu.hidden = true; }, MENU_CLOSE_MS);
    if (restoreFocus) toggle.focus();
    updateSticky();
  };

  function onKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !menu.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !menu.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  toggle.addEventListener('click', () => (menuOpen ? close() : open()));
  closeBtn?.addEventListener('click', () => close());
  // Пункт меню: закрываем до перехода по якорю, чтобы прокрутка не была заблокирована
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (link && menu.contains(link)) close({ restoreFocus: false });
  });
  // Перешли на ширину компьютера — меню больше не нужно
  mq.addEventListener?.('change', (event) => {
    if (!event.matches) close({ restoreFocus: false });
  });
}

/* ---------- Закреплённая кнопка (только < 900 px) ---------- */
function initStickyCta() {
  const sticky = one('sticky-cta');
  if (!sticky) return;
  const mq = window.matchMedia(MOBILE_QUERY);
  const hero = document.getElementById('hero');
  const lead = document.getElementById('lead');
  const footer = one('footer');

  let pastHero = false;
  const blockers = new Set();

  sticky.hidden = false;

  updateSticky = () => {
    const visible = mq.matches && pastHero && blockers.size === 0 && !menuOpen;
    sticky.classList.toggle('is-visible', visible);
    sticky.inert = !visible;
    if (!visible) sticky.setAttribute('aria-hidden', 'true');
    else sticky.removeAttribute('aria-hidden');
    document.body.classList.toggle('has-sticky-cta', visible);
  };

  if (!('IntersectionObserver' in window)) {
    const onScroll = () => {
      pastHero = hero ? hero.getBoundingClientRect().bottom <= 0 : window.scrollY > window.innerHeight;
      updateSticky();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  } else {
    if (hero) {
      new IntersectionObserver(([entry]) => {
        pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        updateSticky();
      }).observe(hero);
    }
    const blockObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) blockers.add(entry.target);
        else blockers.delete(entry.target);
      });
      updateSticky();
    });
    [lead, footer].filter(Boolean).forEach((el) => blockObserver.observe(el));
  }

  mq.addEventListener?.('change', updateSticky);
  updateSticky();
}

/* ---------- Кнопки тарифов и «Посмотреть, как работает» ---------- */
function initCtas() {
  all('pricing-select').forEach((button) => {
    button.addEventListener('click', () => {
      const pkg = button.dataset.package;
      window.dispatchEvent(new CustomEvent('a24:prefill', { detail: { package: pkg } }));
    });
  });
}

export function init() {
  initHeader();
  initActiveLinks();
  initMenu();
  initStickyCta();
  initCtas();
}
