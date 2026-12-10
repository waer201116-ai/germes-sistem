// Мини-чат первого экрана (ТЗ §7.2): клиент → «Ася печатает…» → ответ → пауза → следующая пара.
// Тексты — первый вопрос каждой ниши из CONFIG.demo; порядок и время — CONFIG.heroChat.
// Пауза, когда чат вне экрана или вкладка скрыта. При prefers-reduced-motion остаётся статичный
// диалог из разметки.

import { CONFIG } from './config.js?v=4';

const BEFORE_TYPING_MS = 500; // клиент написал → Ася начинает печатать

/** Сообщение чата: .msg.msg--client|--bot > p.msg__bubble + span.msg__time */
export function createMessage(side, text, time) {
  const msg = document.createElement('div');
  msg.className = `msg msg--${side}`;
  const bubble = document.createElement('p');
  bubble.className = 'msg__bubble';
  bubble.textContent = text;
  msg.append(bubble);
  if (time) {
    const timeEl = document.createElement('span');
    timeEl.className = 'msg__time';
    timeEl.textContent = time;
    msg.append(timeEl);
  }
  return msg;
}

/** Индикатор «печатает»: .msg.msg--bot.msg--typing > .typing > .typing__dot ×3 */
export function createTyping() {
  const msg = document.createElement('div');
  msg.className = 'msg msg--bot msg--typing';
  const typing = document.createElement('div');
  typing.className = 'typing';
  for (let i = 0; i < 3; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'typing__dot';
    typing.append(dot);
  }
  const label = document.createElement('span');
  label.className = 'visually-hidden';
  label.textContent = 'Ася печатает…';
  msg.append(typing, label);
  return msg;
}

export function init() {
  const feed = document.querySelector('[data-js="hero-chat"]');
  if (!feed) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const settings = CONFIG.heroChat || {};
  const niches = CONFIG.demo?.niches || {};
  const pairs = (settings.pairs || [])
    .map(({ niche, time }) => {
      const first = niches[niche]?.questions?.[0];
      return first ? { q: first.q, a: first.a, time } : null;
    })
    .filter(Boolean);
  if (!pairs.length) return;

  const typingMs = settings.typingMs ?? 1200;
  const pauseMs = settings.pauseMs ?? 2500;
  const maxMessages = settings.maxMessages ?? 4;

  // Разметка уже показывает две пары (как вариант без JS) — продолжаем со второй пары конфига
  let pairIndex = pairs.length > 1 ? 1 : 0;
  let step = 0; // 0 — вопрос клиента, 1 — индикатор, 2 — ответ
  let timer = 0;
  let pendingDelay = 1500; // первая пауза: дать прочитать статичный диалог
  let onScreen = true;
  let pageVisible = document.visibilityState !== 'hidden';
  let running = false;

  const append = (node) => {
    feed.append(node);
    while (feed.children.length > maxMessages) feed.firstElementChild.remove();
  };

  const runStep = () => {
    const pair = pairs[pairIndex];
    if (step === 0) {
      append(createMessage('client', pair.q, pair.time));
      step = 1;
      return BEFORE_TYPING_MS;
    }
    if (step === 1) {
      append(createTyping());
      step = 2;
      return typingMs;
    }
    feed.querySelector('.msg--typing')?.remove();
    append(createMessage('bot', pair.a, pair.time));
    step = 0;
    pairIndex = (pairIndex + 1) % pairs.length;
    return pauseMs;
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      pendingDelay = runStep();
      schedule();
    }, pendingDelay);
  };

  const sync = () => {
    const shouldRun = onScreen && pageVisible;
    if (shouldRun === running) return;
    running = shouldRun;
    if (running) {
      schedule();
    } else {
      // На паузе: таймер снимаем, текущий шаг продолжится с начала своей задержки
      clearTimeout(timer);
    }
  };

  document.addEventListener('visibilitychange', () => {
    pageVisible = document.visibilityState !== 'hidden';
    sync();
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      sync();
    }).observe(feed);
  }

  sync();
}
