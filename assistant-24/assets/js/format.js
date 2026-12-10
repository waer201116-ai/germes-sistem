// Общие чистые функции форматирования и правил пилота (ТЗ §4, §7.8, §8.5).
// Используют content.js (тарифы, плашка пилота) и calculator.js. Без обращения к странице —
// их импортируют тесты в Node.

export const NBSP = ' ';

const numberFormat = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });

/** 29900 → «29 900» с неразрывным пробелом (U+00A0) между разрядами */
export function formatNumber(value) {
  return numberFormat.format(value).replace(/\s/g, NBSP);
}

/** 29900 → «29 900 ₽» (пробелы неразрывные) */
export function formatMoney(value) {
  return `${formatNumber(value)}${NBSP}₽`;
}

/** Склонение: pluralRu(2, ['месяц', 'месяца', 'месяцев']) → 'месяца' */
export function pluralRu(n, forms) {
  const abs = Math.abs(Math.trunc(Number(n) || 0));
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1];
  return forms[2];
}

/** Цена запуска со скидкой пилота (discount — множитель, 0.5 = полцены), округление до 100 ₽ вниз */
export function pilotPrice(launch, discount) {
  return Math.floor((launch * discount) / 100 + 1e-9) * 100;
}

/**
 * Активен ли пилот: включён и есть свободные места.
 * slotsLeft не задан (null/undefined) — счётчик мест не ведётся, пилот активен, если включён.
 */
export function isPilotActive(pilot) {
  if (!pilot || !pilot.enabled) return false;
  if (pilot.slotsLeft == null) return true;
  return Number(pilot.slotsLeft) > 0;
}

export function init() {}
