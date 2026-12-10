// Появление секций и карточек при прокрутке, один раз (4_Дизайн §9.2, §9.3).
// JS помечает элементы классом `reveal` (только тогда CSS их прячет) и добавляет `is-revealed`,
// когда 15 % элемента вошло в экран. Задержка карточек в группе — CSS-переменная --reveal-delay
// (60 мс на каждую, не больше 4 ступеней). Первый экран (#hero) не трогается.

const STEP_MS = 60;
const MAX_STEPS = 4;
// Списки, у которых появляются отдельные карточки, а не весь список целиком
const GROUP_SELECTOR = '.cards, .steps, .pricing__list, .faq__list';

function collectTargets() {
  const targets = [];
  const sections = document.querySelectorAll('main > section:not(#hero)');

  sections.forEach((section) => {
    const container = section.querySelector(':scope > .container') || section;
    Array.from(container.children).forEach((child) => {
      if (child.hidden || child.tagName === 'NOSCRIPT' || child.tagName === 'SCRIPT') return;
      if (child.dataset.js === 'calc-mini') return; // плавающая строка калькулятора — position: fixed

      // Группа карточек может лежать прямо в контейнере или внутри обёртки
      const group = child.matches(GROUP_SELECTOR) ? child : null;
      if (group) {
        Array.from(group.children).forEach((item, index) => {
          item.style.setProperty('--reveal-delay', `${Math.min(index, MAX_STEPS - 1) * STEP_MS}ms`);
          targets.push(item);
        });
      } else {
        targets.push(child);
      }
    });
  });
  return targets;
}

export function init() {
  const targets = collectTargets();
  if (!targets.length) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      // Очень высокий блок может так и не набрать 15 % своей высоты — тогда хватает 15 % экрана
      const enough = entry.intersectionRatio >= 0.15
        || entry.intersectionRect.height >= window.innerHeight * 0.15;
      if (entry.isIntersecting && enough) {
        entry.target.classList.add('is-revealed');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: [0, 0.05, 0.1, 0.15, 0.3] });

  targets.forEach((el) => {
    el.classList.add('reveal');
    observer.observe(el);
  });
}
