// Вывод данных из config.js в разметку: ссылки на Telegram, тарифы, пилот,
// блок «Кто за этим стоит», подвал (ТЗ §4, §7.8, §7.9, §7.12).
// В HTML уже стоят запасные значения для работы без JS; здесь они заменяются значениями из CONFIG.
// Только createElement/textContent — никакого innerHTML.

import { CONFIG } from './config.js?v=6';
import { linkFor } from './lead.js?v=6';
import { NBSP, formatMoney, pluralRu, pilotPrice, isPilotActive } from './format.js?v=6';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = 'assets/img/icons.svg?v=6';

/** Разрешаем только https: и mailto: — защита от случайного javascript: в настройках */
function safeUrl(url, protocols = ['https:']) {
  try {
    const parsed = new URL(url, document.baseURI);
    return protocols.includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
}

function all(name, root = document) {
  return Array.from(root.querySelectorAll(`[data-js="${name}"]`));
}

function one(name, root = document) {
  return root.querySelector(`[data-js="${name}"]`);
}

function visuallyHidden(text) {
  const span = document.createElement('span');
  span.className = 'visually-hidden';
  span.textContent = text;
  return span;
}

function checkIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon icon--sm');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `${ICONS}#i-check`);
  svg.append(use);
  return svg;
}

function initLinks() {
  const links = CONFIG.links || {};
  const set = (name, href) => {
    const url = safeUrl(href);
    if (url) all(name).forEach((link) => { link.href = url; });
  };
  // Общая ссылка на бота-менеджера заявок (шапка, меню, блок заявки, демо)
  set('tg-owner', linkFor(links));
  set('demo-real-bot', linkFor(links, 'demo'));
  set('calc-cta', linkFor(links, 'calc'));
  set('pilot-cta', linkFor(links, 'pilot'));
  all('pricing-select').forEach((link) => {
    const url = safeUrl(linkFor(links, link.dataset.package));
    if (url) link.href = url;
  });
  set('developer-link', links.developer);
}

function initPricing() {
  const packages = Array.isArray(CONFIG.packages) ? CONFIG.packages : [];
  const pilot = CONFIG.pilot || {};
  const pilotOn = isPilotActive(pilot);
  // Пилотная цена в карточках — только если pilot.cardDiscount не выключен
  const discountOnCards = pilotOn && pilot.cardDiscount !== false;

  all('price-card').forEach((card) => {
    const pkg = packages.find((item) => item.id === card.dataset.package);
    if (!pkg) return;
    const from = pkg.from ? `от${NBSP}` : '';

    const old = one('price-old', card);
    const launch = one('price-launch', card);
    if (old) {
      old.hidden = !discountOnCards;
      old.replaceChildren(visuallyHidden('Без скидки: '), `${from}${formatMoney(pkg.launch)}`);
    }
    if (launch) {
      if (discountOnCards) {
        const price = pilotPrice(pkg.launch, pilot.launchDiscount);
        launch.replaceChildren(visuallyHidden('С пилотной скидкой: '), `${from}${formatMoney(price)}`);
      } else {
        launch.replaceChildren(`${from}${formatMoney(pkg.launch)}`);
      }
    }

    const monthly = one('price-monthly', card);
    if (monthly) monthly.textContent = `+ ${formatMoney(pkg.monthly)} в месяц`;

    const list = one('price-features', card);
    if (list && Array.isArray(pkg.features)) {
      list.replaceChildren(...pkg.features.map((text) => {
        const li = document.createElement('li');
        li.append(checkIcon(), document.createTextNode(text));
        return li;
      }));
    }
  });

  const comparePrice = one('compare-price');
  const monthlies = packages.map((pkg) => Number(pkg.monthly)).filter((n) => n > 0);
  if (comparePrice && monthlies.length) {
    comparePrice.textContent = `от ${formatMoney(Math.min(...monthlies))}`;
  }

  const banner = one('pilot-banner');
  if (banner) banner.hidden = !pilotOn;
  if (!pilotOn) return;

  const slots = one('pilot-slots');
  if (slots) {
    // slotsLeft не задан — счётчик мест не показываем
    const counted = pilot.slotsLeft != null;
    const row = slots.closest('p') || slots;
    row.hidden = !counted;
    if (counted) slots.textContent = `${pilot.slotsLeft} из ${pilot.totalSlots}`;
  }

  const text = one('pilot-text');
  if (text) {
    const discount = Number(pilot.launchDiscount);
    const price = discount === 0.5
      ? 'запуск за полцены'
      : `запуск со скидкой ${Math.round((1 - discount) * 100)}${NBSP}%`;
    const days = Number(pilot.freeDays);
    const free = days > 0
      ? ` и ${days}${NBSP}${pluralRu(days, ['день', 'дня', 'дней'])} бесплатно`
      : '';
    text.textContent = `Пилот для первых клиентов: ${price}${free}.`;
  }
}

function initFounder() {
  const founder = CONFIG.founder || {};
  const name = String(founder.name || '').trim();
  const section = one('founder');
  if (!section || !name) return;

  const nameEl = one('founder-name', section);
  const roleEl = one('founder-role', section);
  const textEl = one('founder-text', section);
  if (nameEl) nameEl.textContent = name;
  if (roleEl) roleEl.textContent = founder.role || '';
  if (textEl) textEl.textContent = founder.text || '';

  const photoBox = one('founder-photo', section);
  if (photoBox && founder.photo) {
    const img = document.createElement('img');
    img.className = 'about__img';
    img.src = founder.photo;
    img.alt = name;
    img.width = 160;
    img.height = 160;
    img.loading = 'lazy';
    img.decoding = 'async';
    photoBox.replaceChildren(img);
  }

  section.hidden = false;
  // Чередование фонов: «Кто за этим стоит» — на сером, значит FAQ после него — на белом
  document.getElementById('faq')?.classList.remove('section--alt');
}

function initFooter() {
  const legal = CONFIG.legal || {};

  const legalEl = one('legal');
  const parts = [];
  if (legal.entity) parts.push(String(legal.entity));
  if (legal.inn) parts.push(`ИНН${NBSP}${legal.inn}`);
  if (legalEl && parts.length) {
    legalEl.textContent = parts.join(', ');
    legalEl.hidden = false;
  }

  const emailLink = one('legal-email');
  const emailItem = one('legal-email-item');
  const email = String(legal.email || '').trim();
  if (emailLink && email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    emailLink.href = `mailto:${email}`;
    emailLink.textContent = email;
    if (emailItem) emailItem.hidden = false;
  }

  all('year').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
}

export function init() {
  initLinks();
  initPricing();
  initFounder();
  initFooter();
}
