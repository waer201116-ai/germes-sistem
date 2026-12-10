// Заявка без форм: кнопки ведут в Telegram владельца с готовым текстом заявки.
// Сайт ничего не отправляет и не хранит — текст видит и отправляет сам человек.
// Слушает событие a24:prefill { niche, package, calc } от тарифов, демо и калькулятора
// и обновляет ссылки, пока браузер ещё не перешёл по нажатой кнопке.

import { CONFIG } from './config.js';
import { buildRequestText, buildTelegramLink, labelsFromConfig } from './lead.js';

const labels = labelsFromConfig(CONFIG);
const owner = CONFIG.links?.telegramOwner;
const state = { niche: '', package: '', calc: null };

const all = (name) => [...document.querySelectorAll(`[data-js="${name}"]`)];

function linkFor(data) {
  return buildTelegramLink(owner, buildRequestText(data, labels));
}

function setHref(el, href) {
  if (el && href) el.href = href;
}

function update() {
  const text = buildRequestText(state, labels);
  const href = buildTelegramLink(owner, text);

  all('lead-preview').forEach((el) => { el.textContent = text; });
  all('lead-request').forEach((el) => setHref(el, href));
  all('calc-cta').forEach((el) => setHref(el, href));
  all('demo-cta').forEach((el) => setHref(el, href));
  // Тариф всегда со своим пакетом, плюс уже выбранные ниша и расчёт
  all('pricing-select').forEach((el) => setHref(el, linkFor({ ...state, package: el.dataset.package })));
}

export function init() {
  window.addEventListener('a24:prefill', (event) => {
    const detail = event.detail || {};
    if (detail.niche) state.niche = detail.niche;
    if (detail.package) state.package = detail.package;
    if (detail.calc) state.calc = detail.calc;
    update();
  });
  update();
}
