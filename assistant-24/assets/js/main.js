// Точка входа. Подключается в index.html: <script type="module" src="assets/js/main.js?v=1">.
// Модули загружаются и запускаются по очереди, каждый в своём try/catch:
// ошибка одного модуля (даже при загрузке) не ломает остальные.

const MODULES = [
  ['content', () => import('./content.js')],
  ['nav', () => import('./nav.js')],
  ['reveal', () => import('./reveal.js')],
  ['hero-chat', () => import('./hero-chat.js')],
  ['demo', () => import('./demo.js')],
  ['calculator', () => import('./calculator.js')],
  ['lead-cta', () => import('./lead-cta.js')],
];

// Признак «JavaScript работает» — для стилей запасных подсказок без JS
document.documentElement.classList.add('js');

async function start() {
  // Загружаем все модули параллельно, запускаем строго по порядку
  const loaded = await Promise.allSettled(MODULES.map(([, load]) => load()));

  loaded.forEach((result, index) => {
    const name = MODULES[index][0];
    if (result.status === 'rejected') {
      console.error(`[a24] модуль ${name} не загрузился`, result.reason);
      return;
    }
    try {
      result.value.init?.();
    } catch (error) {
      console.error(`[a24] ошибка в модуле ${name}`, error);
    }
  });
}

start();
