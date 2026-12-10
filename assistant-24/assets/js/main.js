// Точка входа. Подключается в index.html: <script type="module" src="assets/js/main.js?v=1">.
// Модули загружаются и запускаются по очереди, каждый в своём try/catch:
// ошибка одного модуля (даже при загрузке) не ломает остальные.

const MODULES = [
  ['content', () => import('./content.js?v=6')],
  ['nav', () => import('./nav.js?v=6')],
  ['reveal', () => import('./reveal.js?v=6')],
  ['hero-chat', () => import('./hero-chat.js?v=6')],
  ['demo', () => import('./demo.js?v=6')],
  ['calculator', () => import('./calculator.js?v=6')],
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
