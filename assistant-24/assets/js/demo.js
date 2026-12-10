// Демо-чат (ТЗ §7.5, тест-кейсы Д1–Д7): вкладки ниш (ARIA tabs), приветствие, кнопки-вопросы,
// «Ася печатает…», карточка уведомления после целевого вопроса, «Начать заново».
// Все тексты — из CONFIG.demo, вывод только через createElement/textContent.

import { CONFIG } from './config.js?v=6';
import { createMessage, createTyping } from './hero-chat.js?v=6';

const one = (name, root = document) => root.querySelector(`[data-js="${name}"]`);
const all = (name, root = document) => Array.from(root.querySelectorAll(`[data-js="${name}"]`));

function nowTime() {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Текст уведомления без ведущего символа колокольчика: иконка уже есть в разметке карточки */
function stripBell(text) {
  return String(text || '').replace(/^\s*\u{1F514}\s*/u, '');
}


/** Строгая SVG-иконка «стрелка» для целевого вопроса (вместо эмодзи) */
function targetIcon() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'icon icon--sm chat-question__icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', 'assets/img/icons.svg?v=6#i-arrow-right');
  svg.append(use);
  return svg;
}

export function init() {
  const root = one('demo');
  const demo = CONFIG.demo;
  if (!root || !demo?.niches) return;

  const tabs = all('demo-tab', root).filter((tab) => demo.niches[tab.dataset.niche]);
  const panel = one('demo-panel', root);
  const company = one('demo-company', root);
  const log = one('demo-log', root);
  const questionsBox = one('demo-questions', root);
  const resetBtn = one('demo-reset', root);
  const notice = one('demo-notice', root);
  const noticeText = one('demo-notice-text', root);
  const noticeTime = one('demo-notice-time', root);
  const realBot = one('demo-real-bot', root);
  if (!tabs.length || !log || !questionsBox) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const typingRange = demo.typingMs || { min: 800, max: 1200 };

  let niche = demo.niches[demo.defaultNiche] ? demo.defaultNiche : tabs[0].dataset.niche;
  let busy = false;
  let timer = 0;
  let noticeTimer = 0;

  const cta = one('demo-cta', root);
  if (cta && demo.ctaLead) cta.textContent = demo.ctaLead;
  if (realBot && demo.ctaRealBot) realBot.textContent = demo.ctaRealBot;

  const scrollToEnd = () => {
    log.scrollTo({ top: log.scrollHeight, behavior: reduced ? 'auto' : 'smooth' });
  };

  const setBusy = (value) => {
    busy = value;
    questionsBox.classList.toggle('is-typing', value);
    questionsBox.setAttribute('aria-busy', String(value));
    questionsBox.querySelectorAll('.chat-question').forEach((btn) => {
      btn.disabled = value || btn.classList.contains('is-used');
    });
  };

  const hideNotice = () => {
    clearTimeout(noticeTimer);
    if (!notice) return;
    notice.classList.remove('is-visible');
    notice.hidden = true;
  };

  const showNotice = () => {
    if (!notice) return;
    const data = demo.niches[niche].notification || {};
    if (noticeText) noticeText.textContent = stripBell(data.text);
    if (noticeTime) noticeTime.textContent = data.time || '';
    notice.hidden = false;
    void notice.offsetWidth; // перерисовка, чтобы сработал переход к is-visible
    notice.classList.add('is-visible');
  };

  const renderQuestions = () => {
    const buttons = (demo.niches[niche].questions || []).map((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = item.target ? 'chat-question is-target' : 'chat-question';
      if (item.target) btn.append(targetIcon());
      btn.append(document.createTextNode(item.q));
      btn.dataset.index = String(index);
      return btn;
    });
    questionsBox.replaceChildren(...buttons);
  };

  /** Начать чат ниши заново: приветствие и все вопросы доступны */
  const restart = () => {
    clearTimeout(timer);
    setBusy(false);
    hideNotice();
    const data = demo.niches[niche];
    if (company) company.textContent = data.company || '';
    log.replaceChildren(createMessage('bot', data.greeting, nowTime()));
    renderQuestions();
    log.scrollTop = 0;
  };

  /** Фокус пропал вместе с отключённой кнопкой — возвращаем его на следующий вопрос */
  const restoreFocus = (fromIndex) => {
    const active = document.activeElement;
    if (active && active !== document.body && root.contains(active) && !active.disabled) return;
    if (active && active !== document.body && !root.contains(active)) return;
    const buttons = Array.from(questionsBox.querySelectorAll('.chat-question'));
    const next = buttons.slice(fromIndex + 1).concat(buttons.slice(0, fromIndex))
      .find((btn) => !btn.disabled);
    (next || resetBtn)?.focus({ preventScroll: true });
  };

  const ask = (btn) => {
    if (busy || btn.disabled || btn.classList.contains('is-used')) return;
    const index = Number(btn.dataset.index);
    const item = demo.niches[niche].questions[index];
    if (!item) return;


    btn.classList.add('is-used');
    setBusy(true);

    log.append(createMessage('client', item.q, nowTime()));
    scrollToEnd();

    const answer = () => {
      log.querySelector('.msg--typing')?.remove();
      log.append(createMessage('bot', item.a, nowTime()));
      scrollToEnd();
      setBusy(false);
      restoreFocus(index);
      if (item.target) {
        // Карточка появляется сразу после ответа (при reduced-motion — без задержки)
        if (reduced) showNotice();
        else noticeTimer = window.setTimeout(showNotice, 300);
      }
    };

    if (reduced) {
      answer();
      return;
    }
    const typing = createTyping();
    log.append(typing);
    scrollToEnd();
    const min = Number(typingRange.min) || 800;
    const max = Math.max(min, Number(typingRange.max) || 1200);
    timer = window.setTimeout(answer, min + Math.random() * (max - min));
  };

  /* ---------- Вкладки ---------- */
  const selectTab = (tab, { focus = false } = {}) => {
    tabs.forEach((item) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      item.classList.toggle('is-active', selected);
    });
    if (panel && tab.id) panel.setAttribute('aria-labelledby', tab.id);
    if (focus) tab.focus();
    if (tab.dataset.niche !== niche || !log.children.length) {
      niche = tab.dataset.niche;
      restart();
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      const current = tabs.indexOf(tab);
      let next = -1;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      if (next < 0) return;
      event.preventDefault();
      selectTab(tabs[next], { focus: true });
    });
  });

  questionsBox.addEventListener('click', (event) => {
    const btn = event.target.closest('.chat-question');
    if (btn && questionsBox.contains(btn)) ask(btn);
  });

  resetBtn?.addEventListener('click', () => {
    restart();
    questionsBox.querySelector('.chat-question')?.focus({ preventScroll: true });
  });


  // Д1: активна ниша по умолчанию, в чате приветствие
  const initial = tabs.find((tab) => tab.dataset.niche === niche) || tabs[0];
  log.replaceChildren();
  selectTab(initial);
}
