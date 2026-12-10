// Чистые функции заявки: текст заявки и ссылка на Telegram с этим текстом.
// Сайт не собирает данные: человек сам отправляет готовый текст в Telegram.
// Без обращения к странице (DOM) — их импортируют тесты в Node: tests/lead.test.mjs.

export const MAX_LEAD_TEXT = 1500;

const TG_USERNAME_RE = /^[A-Za-z0-9_]{5,32}$/;

const str = (value) => (value == null ? '' : String(value));

// Одна строка без управляющих символов: переносы строк в имени не должны «рисовать» лишние строки заявки
export function oneLine(value) {
  return str(value)
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Подписи ниш и пакетов из config.js: { niches: {id: подпись}, packages: {id: подпись} }. */
export function labelsFromConfig(config = {}) {
  const packages = {};
  for (const item of config.packages ?? []) packages[item.id] = item.title;
  return { niches: { ...(config.niches ?? {}) }, packages };
}

// 135000 → «135 000» (обычные пробелы: текст уходит в письмо и Telegram)
function groupThousands(n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/**
 * Итог калькулятора для строки «Калькулятор».
 * Объект из события a24:prefill (Ф5): { lost: число, уже округлённое; payback: «примерно за 1 месяц» | null }
 * → «теряет около 135 000 ₽/мес, окупаемость примерно за 1 месяц» (без окупаемости, если payback = null).
 * Также принимается готовая строка или объект с полем text/summary.
 */
export function formatCalc(calc) {
  if (!calc) return '';
  if (typeof calc === 'string') return oneLine(calc);
  if (typeof calc !== 'object') return '';
  const ready = calc.text ?? calc.summary;
  if (ready) return oneLine(ready);
  const parts = [];
  const lost = Number(calc.lost);
  if (calc.lost != null && Number.isFinite(lost) && lost > 0) parts.push(`теряет около ${groupThousands(lost)} ₽/мес`);
  const payback = oneLine(calc.payback ?? '');
  if (payback) parts.push(`окупаемость ${payback}`);
  return parts.join(', ');
}

// Обрезка по длине без разрыва суррогатной пары (эмодзи)
function cut(text, max) {
  if (text.length <= max) return text;
  if (max <= 0) return '';
  let result = text.slice(0, max);
  const last = result.charCodeAt(result.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) result = result.slice(0, -1);
  return result;
}

function cutWithEllipsis(text, max) {
  if (text.length <= max) return text;
  if (max < 2) return '';
  return cut(text, max - 1) + '…';
}

/**
 * Текст заявки для Telegram. data: { niche, package, calc }; labels: { niches, packages } (см. labelsFromConfig).
 * Строки «Пакет», «Ниша», «Расчёт» — только если есть данные. Длина ≤ 1 500 символов (укорачивается «Расчёт»).
 */
export function buildRequestText(data = {}, labels = {}) {
  const niches = labels.niches ?? {};
  const packages = labels.packages ?? {};
  const pkgId = str(data.package);
  const nicheId = str(data.niche);

  const lines = ['Здравствуйте! Хочу обсудить ИИ-ассистента для бизнеса (с сайта «Ассистент 24»).'];
  if (pkgId) lines.push(`Пакет: ${oneLine(packages[pkgId] ?? pkgId)}`);
  if (nicheId) lines.push(`Ниша: ${oneLine(niches[nicheId] ?? nicheId)}`);
  let text = lines.join('\n');
  const calc = formatCalc(data.calc);
  if (calc) {
    const prefix = '\nРасчёт: ';
    const room = MAX_LEAD_TEXT - text.length - prefix.length;
    if (room > 1) text += prefix + cutWithEllipsis(calc, room);
  }
  return cut(text, MAX_LEAD_TEXT);
}

/**
 * Имя пользователя Telegram из адреса: https://t.me/USER, t.me/USER, telegram.me/USER, @USER, USER.
 * Возвращает '' при неверном формате.
 */
export function telegramUsernameFromUrl(value) {
  let s = str(value).trim();
  if (!s) return '';
  const resolve = s.match(/^tg:\/\/resolve\?(?:.*&)?domain=([^&#]+)/i);
  if (resolve) s = resolve[1];
  else {
    s = s.replace(/^https?:\/\//i, '').replace(/^(www\.)?(t\.me|telegram\.me|telegram\.dog)\//i, '');
    s = s.split(/[/?#]/)[0];
    s = s.replace(/^@/, '');
  }
  return TG_USERNAME_RE.test(s) ? s : '';
}

/**
 * Ссылка «написать в Telegram с готовым текстом» https://t.me/<username>?text=<encodeURIComponent(текст)>.
 * Без текста — просто https://t.me/<username>. Неверный адрес владельца → null.
 */
export function buildTelegramLink(ownerUrlOrUsername, text) {
  const username = telegramUsernameFromUrl(ownerUrlOrUsername);
  if (!username) return null;
  const base = `https://t.me/${username}`;
  const message = str(text);
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

// Модуль чистых функций: на странице запускать нечего
export function init() {}
