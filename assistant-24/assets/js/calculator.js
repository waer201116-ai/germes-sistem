// Калькулятор окупаемости (ТЗ §8).
// Верх файла — чистые функции без обращения к странице (их импортируют тесты в Node).
// Вся работа со страницей — только внутри init().

import { CONFIG } from './config.js?v=6';
import { NBSP, formatNumber, formatMoney, pluralRu, pilotPrice, isPilotActive } from './format.js?v=6';

// Общие функции форматирования живут в format.js; здесь они переэкспортируются для тестов и старых импортов
export { formatNumber, formatMoney, pluralRu, isPilotActive };
export const pilotLaunch = pilotPrice;

const MONTH_FORMS = ['месяц', 'месяца', 'месяцев'];
const HOUR_FORMS = ['час', 'часа', 'часов'];

export const FIELDS = ['requests', 'unansweredPct', 'conversionPct', 'avgCheck'];

export const MESSAGES = {
  suggestStart: 'Для вашего объёма выгоднее пакет „Старт“',
  notYet: 'При таком объёме ассистент окупится не сразу. Давайте обсудим, где он даст больше пользы',
};

/* ---------- Чистые функции ---------- */

// Основной расчёт (ТЗ §8.4). Проценты приходят как есть (30 = 30 %).
export function calculate(inputs, constants) {
  const { requests, unansweredPct, conversionPct, avgCheck, launch, monthly } = inputs;
  const { daysPerMonth, recoveryRate, automationRate, minutesPerReply } = constants;
  const lost = requests * daysPerMonth * (unansweredPct / 100) * (conversionPct / 100) * avgCheck;
  const recovered = lost * recoveryRate;
  const hours = (requests * daysPerMonth * automationRate * minutesPerReply) / 60;
  const net = recovered - monthly;
  const payback = net > 0 ? launch / net : null;
  const year = net * 12 - launch;
  return { lost, recovered, hours, net, payback, year };
}

// До 1 000 ₽; суммы меньше 1 000 ₽ — до 100 ₽
export function roundMoney(x) {
  if (Math.abs(x) < 1000) return Math.round(x / 100) * 100;
  return Math.round(x / 1000) * 1000;
}

// 67500 → 'около 68 000 ₽'. Отрицательные суммы не показываются: вместо них 0.
export function formatApproxMoney(x) {
  const value = Math.max(0, x);
  const rounded = roundMoney(value);
  if (rounded <= 0 && value > 0) return `меньше 100${NBSP}₽`;
  return `около ${formatMoney(Math.max(0, rounded))}`;
}

// ТЗ §8.5
export function formatPayback(payback) {
  if (payback == null || !Number.isFinite(payback) || payback <= 0) return '';
  if (payback < 0.75) return 'меньше чем за месяц';
  if (payback > 12) return 'больше чем за год';
  const months = Math.max(1, Math.round(payback));
  return `примерно за ${months} ${pluralRu(months, MONTH_FORMS)}`;
}

export function formatHours(hours) {
  const h = Math.max(0, Math.round(hours));
  return `${h} ${pluralRu(h, HOUR_FORMS)} работы сотрудника`;
}

// Ограничение значения диапазоном
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Разбор ввода из числового поля: нечисловое → null
export function parseNumber(raw) {
  if (raw == null) return null;
  const text = String(raw).replace(/[\s ]/g, '').replace(',', '.');
  if (text === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

// Полный разбор для блока результата, включая особые случаи ТЗ §8.6.
// values — четыре поля; packageId — выбранный пакет; packages, pilot, constants — из CONFIG.
export function evaluate({ values, packageId, packages, pilot, constants }) {
  const pkg = packages.find((p) => p.id === packageId) ?? packages[0];
  const result = calculate({ ...values, launch: pkg.launch, monthly: pkg.monthly }, constants);

  let mode = 'normal';
  if (result.net <= 0) {
    const start = packages.find((p) => p.id === 'start');
    const startResult = start
      ? calculate({ ...values, launch: start.launch, monthly: start.monthly }, constants)
      : null;
    mode = pkg.id !== 'start' && startResult && startResult.net > 0 ? 'suggestStart' : 'notYet';
  }

  const paybackText = mode === 'normal' ? formatPayback(result.payback) : '';
  const showYear = result.year > 0;

  let pilotText = '';
  let pilotPayback = null;
  const pilotActive = isPilotActive(pilot);
  if (mode === 'normal' && pilotActive) {
    const launch = pilotLaunch(pkg.launch, pilot.launchDiscount);
    pilotPayback = launch / result.net;
    pilotText = `С пилотной скидкой окупаемость — ${formatPayback(pilotPayback)}`;
  }

  return {
    packageId: pkg.id,
    result,
    mode,
    paybackText,
    showYear,
    pilotPayback,
    pilotText,
    message: mode === 'normal' ? '' : MESSAGES[mode],
    showSwitch: mode === 'suggestStart',
    texts: {
      lost: formatApproxMoney(result.lost),
      recovered: `${formatApproxMoney(result.recovered)} в месяц`,
      hours: formatHours(result.hours),
      year: showYear ? `${formatApproxMoney(result.year)} выгоды` : '',
      mini: formatMoney(Math.max(0, roundMoney(Math.max(0, result.lost)))),
    },
  };
}

// Подписи значений полей: видимая (output) и для экранных дикторов (aria-valuetext)
export function fieldLabels(field, value) {
  switch (field) {
    case 'requests':
      return {
        visible: formatNumber(value),
        spoken: `${formatNumber(value)} ${pluralRu(value, ['обращение', 'обращения', 'обращений'])} в день`,
      };
    case 'unansweredPct':
    case 'conversionPct':
      return {
        visible: `${formatNumber(value)}${NBSP}%`,
        spoken: `${formatNumber(value)} ${pluralRu(value, ['процент', 'процента', 'процентов'])}`,
      };
    case 'avgCheck':
      return {
        visible: formatMoney(value),
        spoken: `${formatNumber(value)} ${pluralRu(value, ['рубль', 'рубля', 'рублей'])}`,
      };
    default:
      return { visible: formatNumber(value), spoken: formatNumber(value) };
  }
}

/* ---------- Работа со страницей ---------- */

const ANIMATION_MS = 300;
const LIVE_DELAY_MS = 500;
const MOBILE_QUERY = '(max-width: 899.98px)';

export function init() {
  const root = document.querySelector('[data-js="calc"]');
  if (!root) return;

  const settings = CONFIG.calculator;
  const constants = {
    daysPerMonth: settings.daysPerMonth,
    recoveryRate: settings.recoveryRate,
    automationRate: settings.automationRate,
    minutesPerReply: settings.minutesPerReply,
  };
  const limits = settings.limits;

  const q = (name, scope = root) => scope.querySelector(`[data-js="${name}"]`);
  const qField = (name, field) => root.querySelector(`[data-js="${name}"][data-field="${field}"]`);

  const nicheGroup = q('calc-niche');
  const packageGroup = q('calc-package');
  const section = root.closest('section') ?? document;
  const el = {
    result: q('calc-result'),
    lost: q('calc-lost'),
    recovered: q('calc-recovered'),
    hours: q('calc-hours'),
    payback: q('calc-payback'),
    year: q('calc-year'),
    rowPayback: q('calc-row-payback'),
    rowYear: q('calc-row-year'),
    pilot: q('calc-pilot'),
    message: q('calc-message'),
    switchStart: q('calc-switch-start'),
    cta: q('calc-cta'),
    live: q('calc-live'),
    mini: q('calc-mini', section),
    miniValue: q('calc-mini-value', section),
  };

  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');

  const fields = {};
  for (const name of FIELDS) {
    fields[name] = {
      range: qField('calc-range', name),
      input: qField('calc-input', name),
      output: root.querySelector(`output[data-field="${name}"]`),
      limit: limits[name],
    };
  }

  const checkedValue = (group, fallback) =>
    group?.querySelector('input[type="radio"]:checked')?.value ?? fallback;

  // Начальное состояние берём со страницы (браузер мог восстановить значения после «Назад»)
  const state = { niche: checkedValue(nicheGroup, 'services'), packageId: checkedValue(packageGroup, settings.defaultPackage), values: {} };
  const preset = settings.presets[state.niche] ?? settings.presets.services;
  for (const name of FIELDS) {
    const { range, input, limit } = fields[name];
    const fromPage = parseNumber(input?.value ?? range?.value);
    state.values[name] = clamp(fromPage ?? preset[name], limit.min, limit.max);
  }


  /* Поля */

  function paintField(name, { skipInput = false } = {}) {
    const { range, input, output, limit } = fields[name];
    const value = state.values[name];
    const labels = fieldLabels(name, value);
    if (range) {
      range.value = String(value);
      range.setAttribute('aria-valuetext', labels.spoken);
      const fill = ((clamp(value, limit.min, limit.max) - limit.min) / (limit.max - limit.min)) * 100;
      range.style.setProperty('--fill', `${fill}%`);
    }
    if (input && !skipInput) input.value = String(value);
    if (output) output.textContent = labels.visible;
  }

  for (const name of FIELDS) {
    const { range, input, limit } = fields[name];

    range?.addEventListener('input', () => {
      const n = parseNumber(range.value);
      if (n == null) return;
      state.values[name] = clamp(n, limit.min, limit.max);
      paintField(name);
      update();
    });

    if (input) {
      // Во время набора: нечисловое игнорируем, в расчёт идёт значение в пределах диапазона,
      // текст в поле не трогаем, чтобы не мешать вводу
      input.addEventListener('input', () => {
        const n = parseNumber(input.value);
        if (n == null) return;
        state.values[name] = clamp(n, limit.min, limit.max);
        paintField(name, { skipInput: true });
        update();
      });
      // При потере фокуса / подтверждении — приводим текст поля к допустимому значению
      const commit = () => {
        const n = parseNumber(input.value);
        if (n != null) state.values[name] = clamp(n, limit.min, limit.max);
        paintField(name);
      };
      input.addEventListener('change', commit);
      input.addEventListener('blur', commit);
    }
  }

  nicheGroup?.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'radio') return;
    const next = settings.presets[target.value];
    if (!next) return;
    state.niche = target.value;
    for (const name of FIELDS) {
      state.values[name] = clamp(next[name], fields[name].limit.min, fields[name].limit.max);
      paintField(name);
    }
    update();
  });

  packageGroup?.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'radio') return;
    state.packageId = target.value;
    update();
  });

  el.switchStart?.addEventListener('click', () => {
    const startRadio = packageGroup?.querySelector('input[type="radio"][value="start"]');
    if (startRadio) {
      startRadio.checked = true;
      startRadio.focus({ preventScroll: true });
    }
    state.packageId = 'start';
    update();
  });

  /* Плавный пересчёт чисел */

  const shown = new Map(); // элемент → { value, frame }

  // Длина строки числа → CSS-переменная --chars: размер шрифта подстраивается так,
  // чтобы число не переносилось и не выходило за блок (см. premium.css)
  const setChars = (node, ...texts) => {
    node.style.setProperty('--chars', String(Math.max(...texts.map((t) => t.length))));
  };

  function setNumber(node, value, format) {
    if (!node) return;
    const prev = shown.get(node);
    const instant =
      !prev || reducedMotion?.matches || prev.frame != null || typeof window.requestAnimationFrame !== 'function';

    if (prev?.frame != null) window.cancelAnimationFrame(prev.frame);

    if (instant || prev.value === value) {
      shown.set(node, { value, frame: null });
      node.textContent = format(value);
      setChars(node, node.textContent);
      return;
    }

    const from = prev.value;
    // На время анимации — по самой длинной из двух строк, чтобы промежуточные числа тоже помещались
    setChars(node, format(from), format(value));
    const startTime = performance.now();
    const entry = { value, frame: null };
    shown.set(node, entry);
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / ANIMATION_MS);
      const eased = 1 - (1 - t) ** 3;
      node.textContent = format(t >= 1 ? value : from + (value - from) * eased);
      if (t < 1) {
        entry.frame = window.requestAnimationFrame(step);
      } else {
        entry.frame = null;
        setChars(node, node.textContent);
      }
    };
    entry.frame = window.requestAnimationFrame(step);
  }

  /* Объявление итога для экранных дикторов */

  let liveTimer = null;
  function announce(view) {
    if (!el.live) return;
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(() => {
      const tail = view.mode === 'normal' ? `Окупится ${view.paybackText}.` : `${view.message}.`;
      el.live.textContent = `Вы теряете ${view.texts.lost} в месяц. Ася вернёт ${view.texts.recovered}. ${tail}`;
    }, LIVE_DELAY_MS);
  }

  /* Вывод результата */

  let lastView = null;

  function render(view, { initial = false } = {}) {
    const r = view.result;
    const money = (x) => formatApproxMoney(x);

    setNumber(el.lost, Math.max(0, r.lost), money);
    setNumber(el.recovered, Math.max(0, r.recovered), (x) => `${money(x)} в месяц`);
    setNumber(el.hours, Math.max(0, r.hours), formatHours);
    setNumber(el.miniValue, Math.max(0, r.lost), (x) => formatMoney(Math.max(0, roundMoney(x))));

    if (el.rowYear) el.rowYear.hidden = !view.showYear;
    if (view.showYear) {
      setNumber(el.year, r.year, (x) => `${money(x)} выгоды`);
    } else if (el.year) {
      const prev = shown.get(el.year);
      if (prev?.frame != null) window.cancelAnimationFrame(prev.frame);
      shown.delete(el.year);
      el.year.textContent = '';
    }

    if (el.rowPayback) el.rowPayback.hidden = view.mode !== 'normal';
    if (el.payback) el.payback.textContent = view.paybackText;

    if (el.pilot) {
      el.pilot.hidden = !view.pilotText;
      el.pilot.textContent = view.pilotText;
    }
    if (el.message) {
      el.message.hidden = !view.message;
      el.message.textContent = view.message;
    }
    if (el.switchStart) el.switchStart.hidden = !view.showSwitch;

    if (!initial) announce(view);
  }

  function update(options) {
    lastView = evaluate({
      values: state.values,
      packageId: state.packageId,
      packages: CONFIG.packages,
      pilot: CONFIG.pilot,
      constants,
    });
    render(lastView, options);
  }

  /* Мини-строка на телефоне */

  function setupMini() {
    const mini = el.mini;
    if (!mini || !el.result || typeof IntersectionObserver !== 'function') return;
    const mobile = window.matchMedia?.(MOBILE_QUERY);
    const fieldNodes = [...root.querySelectorAll('[data-js="calc-field"]')];
    const visibleFields = new Set();
    let resultVisible = false;
    // «Результат виден» — когда на экране сумма потерь, а не только край блока
    const sumNode = el.lost ?? el.result;

    const refresh = () => {
      const show = Boolean(mobile?.matches) && visibleFields.size > 0 && !resultVisible;
      mini.classList.toggle('is-visible', show);
      mini.hidden = !show;
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === sumNode) {
          resultVisible = entry.isIntersecting;
        } else if (entry.isIntersecting) {
          visibleFields.add(entry.target);
        } else {
          visibleFields.delete(entry.target);
        }
      }
      refresh();
    });
    fieldNodes.forEach((node) => observer.observe(node));
    observer.observe(sumNode);
    mobile?.addEventListener?.('change', refresh);

    mini.addEventListener('click', (event) => {
      event.preventDefault();
      el.result.scrollIntoView({ behavior: reducedMotion?.matches ? 'auto' : 'smooth', block: 'start' });
    });
  }

  for (const name of FIELDS) paintField(name);
  update({ initial: true });
  setupMini();
}
