// Ссылки на бота-менеджера заявок через Deep Link (https://t.me/<бот>?start=<метка>).
// Бот по метке понимает, откуда пришёл человек: тариф, пилот, калькулятор или демо.
// Сайт ничего не отправляет и не хранит. Чистые функции — их проверяют тесты в Node: tests/lead.test.mjs.

const TG_USERNAME_RE = /^[A-Za-z0-9_]{5,32}$/;
// Параметр start в Telegram: до 64 символов, только A–Z, a–z, 0–9, _ и -
const START_RE = /^[A-Za-z0-9_-]{1,64}$/;

const str = (value) => (value == null ? '' : String(value));

/**
 * Имя пользователя Telegram из адреса: https://t.me/USER, t.me/USER, telegram.me/USER, @USER, USER.
 * Возвращает '' при неверном формате.
 */
export function telegramUsernameFromUrl(value) {
  let s = str(value).trim();
  if (!s) return '';
  s = s.replace(/^https?:\/\//i, '').replace(/^(www\.)?(t\.me|telegram\.me|telegram\.dog)\//i, '');
  s = s.split(/[/?#]/)[0].replace(/^@/, '');
  return TG_USERNAME_RE.test(s) ? s : '';
}

/**
 * Ссылка на бота с меткой: botLink('https://t.me/assistant24_order_bot', 'tarif_start')
 * → 'https://t.me/assistant24_order_bot?start=tarif_start'. Без метки или с неверной меткой — ссылка без параметра.
 * Неверный адрес бота → null.
 */
export function botLink(botUrl, payload) {
  const username = telegramUsernameFromUrl(botUrl);
  if (!username) return null;
  const base = `https://t.me/${username}`;
  const start = str(payload);
  return START_RE.test(start) ? `${base}?start=${start}` : base;
}

/** Ссылка по ключу из config.links.start: 'start' | 'business' | 'pro' | 'pilot' | 'calc' | 'demo'. */
export function linkFor(links = {}, key) {
  return botLink(links.orderBot, key ? (links.start ?? {})[key] : '');
}

// Модуль чистых функций: на странице запускать нечего
export function init() {}
