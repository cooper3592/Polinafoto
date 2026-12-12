/* ==========================================================================
   Полина Саблина — фотограф. Скрипт лендинга (Vanilla JS, ES6+).
   Реализует:
   1) мобильное меню (бургер);
   2) лайтбокс галереи (Esc / клик по фону / стрелки);
   3) плавный скролл по якорям;
   4) появление секций при скролле (IntersectionObserver);
   5) sticky-эффект шапки (смена фона при прокрутке).
   ========================================================================== */

'use strict';

// Добавляем класс .js на <html> — он включает скрытие .reveal до появления.
document.documentElement.classList.add('js');

/* ==========================================================================
   НАСТРОЙКА 1: Telegram-бот для записи (кнопки «Записаться»).
   Впишите юзернейм бота (без @ и без https://t.me/).
   Пример: 'PolinaFotoBot'
   Пока пусто — кнопки ведут на раздел «Контакты».
   ========================================================================== */
const TELEGRAM_BOT = 'PolinaFoto_bot';

/* ==========================================================================
   НАСТРОЙКА 2: приём заявок через Google Apps Script → Telegram.
   Вставьте URL веб-приложения Apps Script:
   вида https://script.google.com/macros/s/XXXX/exec
   Пока пусто — форма работает в запасном режиме:
   открывает Telegram и копирует текст заявки в буфер обмена.
   ========================================================================== */
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzGwyJYd_ohAQt_YwtQqX_i7vwjY2bDTn0066EstxSk7FCYESbedJYMh90_FRfNfkpAUw/exec';

document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initHeroSlideshow();
  initBurger();
  initBooking();      // сначала перенаправляем кнопки на бота
  initSmoothScroll(); // затем вешаем плавный скролл на оставшиеся якоря
  initReveal();
  initGallery();
  initContactForm();
});

/* --------------------------------------------------------------------------
   1) Sticky-эффект шапки: добавляем фон после небольшой прокрутки
   -------------------------------------------------------------------------- */
function initHeader() {
  const header = document.getElementById('header');
  if (!header) return;

  const onScroll = () => {
    header.classList.toggle('is-scrolled', window.scrollY > 10);
  };

  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });
}

/* --------------------------------------------------------------------------
   1.1) Карусель фото на главном экране (смена каждые 5 секунд)
   -------------------------------------------------------------------------- */
function initHeroSlideshow() {
  const slides = document.querySelectorAll('.hero__slide');
  if (slides.length < 2) return;

  // При уменьшенном движении оставляем статичное первое фото
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) return;

  let current = 0;
  setInterval(() => {
    slides[current].classList.remove('is-active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('is-active');
  }, 5000);
}

/* --------------------------------------------------------------------------
   2) Мобильное меню (бургер)
   -------------------------------------------------------------------------- */
function initBurger() {
  const burger = document.getElementById('burger');
  const nav = document.getElementById('site-nav');
  if (!burger || !nav) return;

  const setOpen = (open) => {
    burger.classList.toggle('is-open', open);
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    // Блокируем прокрутку страницы при открытом меню
    document.body.style.overflow = open ? 'hidden' : '';
  };

  burger.addEventListener('click', () => {
    setOpen(!nav.classList.contains('is-open'));
  });

  // Закрытие по клику на пункт меню
  nav.addEventListener('click', (event) => {
    if (event.target.closest('.nav__link')) setOpen(false);
  });

  // Закрытие по клавише Esc
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      burger.focus();
    }
  });
}

/* --------------------------------------------------------------------------
   3) Плавный скролл по якорям с учётом высоты шапки
   -------------------------------------------------------------------------- */
function initSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (id.length <= 1) return; // пропускаем "#"

      const target = document.querySelector(id);
      if (!target) return;

      event.preventDefault();

      const header = document.getElementById('header');
      const offset = header ? header.offsetHeight : 0;
      const top = target.getBoundingClientRect().top + window.pageYOffset - offset + 1;

      window.scrollTo({ top, behavior: 'smooth' });

      // Обновляем URL без резкого прыжка
      history.pushState(null, '', id);
    });
  });
}

/* --------------------------------------------------------------------------
   4) Появление секций и карточек при скролле
   -------------------------------------------------------------------------- */
function initReveal() {
  const targets = document.querySelectorAll('.reveal');
  if (!targets.length) return;

  // Отключаем анимацию появления, если она недоступна
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  // Фолбэк: если IntersectionObserver недоступен — показываем всё сразу
  if (!('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
  );

  targets.forEach((el) => observer.observe(el));
}

/* --------------------------------------------------------------------------
   5) Галерея: фильтрация + лайтбокс
   -------------------------------------------------------------------------- */
function initGallery() {
  const filters = document.querySelectorAll('.filter');
  const items = Array.from(document.querySelectorAll('.gallery__item'));
  const lightbox = document.getElementById('lightbox');

  let activeFilter = 'all';

  /* --- Фильтрация по категориям --- */
  const applyFilter = (filter) => {
    activeFilter = filter;
    filters.forEach((btn) => {
      const isActive = btn.dataset.filter === filter;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });

    items.forEach((item) => {
      // Вкладка «Все» показывает по 3 фото из каждой категории (data-all),
      // остальные вкладки — все фото своей категории.
      const show = filter === 'all'
        ? item.dataset.all === '1'
        : item.dataset.category === filter;
      item.classList.toggle('is-hidden', !show);
    });
  };

  filters.forEach((btn) => {
    btn.addEventListener('click', () => applyFilter(btn.dataset.filter));
  });

  // При загрузке сразу применяем вкладку «Все»
  applyFilter('all');

  if (!lightbox) return;

  /* --- Лайтбокс --- */
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const prevBtn = document.getElementById('lightbox-prev');
  const nextBtn = document.getElementById('lightbox-next');
  const closeBtn = document.getElementById('lightbox-close');
  const backdrop = document.getElementById('lightbox-backdrop');

  let currentIndex = 0;
  let lastFocused = null;

  // Видимые элементы с учётом активного фильтра
  const visibleItems = () => items.filter((el) => !el.classList.contains('is-hidden'));

  const render = (index) => {
    const list = visibleItems();
    if (!list.length) return;
    currentIndex = (index + list.length) % list.length;

    const item = list[currentIndex];
    const img = item.querySelector('img');
    lightboxImg.src = img.getAttribute('src');
    lightboxImg.alt = img.getAttribute('alt') || '';
    lightboxCaption.textContent = item.dataset.caption || '';
  };

  const open = (item) => {
    lastFocused = document.activeElement;
    const list = visibleItems();
    currentIndex = list.indexOf(item);
    render(currentIndex);

    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    closeBtn.focus();
  };

  const close = () => {
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lastFocused) lastFocused.focus();
  };

  // Открытие по клику на элемент галереи
  items.forEach((item) => {
    item.addEventListener('click', () => open(item));
    item.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open(item);
      }
    });
    // Делаем элементы доступными с клавиатуры
    item.setAttribute('tabindex', '0');
    item.setAttribute('role', 'button');
    item.setAttribute('aria-label', 'Открыть фотографию');
  });

  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  prevBtn.addEventListener('click', () => render(currentIndex - 1));
  nextBtn.addEventListener('click', () => render(currentIndex + 1));

  // Клавиатура: Esc — закрыть, стрелки — перелистывание
  document.addEventListener('keydown', (event) => {
    if (lightbox.hidden) return;
    if (event.key === 'Escape') {
      close();
    } else if (event.key === 'ArrowLeft') {
      render(currentIndex - 1);
    } else if (event.key === 'ArrowRight') {
      render(currentIndex + 1);
    }
  });
}

/* --------------------------------------------------------------------------
   6) Запись через Telegram: кнопки «Записаться» ведут на бота
   -------------------------------------------------------------------------- */
// Ссылка на бота (null, если бот не задан).
function telegramLink(startParam) {
  if (!TELEGRAM_BOT) return null;
  let url = `https://t.me/${TELEGRAM_BOT}`;
  if (startParam) url += `?start=${encodeURIComponent(startParam)}`;
  return url;
}

function initBooking() {
  const botLink = telegramLink();
  if (!botLink) return; // бот не задан — оставляем обычное поведение

  // Кнопки «Записаться» в карточках прайса (передаём категорию через ?start=)
  document.querySelectorAll('[data-booking]').forEach((btn) => {
    btn.setAttribute('href', telegramLink(btn.dataset.booking));
    btn.setAttribute('target', '_blank');
    btn.setAttribute('rel', 'noopener');
  });

  // Кнопка «Связаться со мной» в блоке «Об авторе»
  const aboutBtn = document.querySelector('#about .btn');
  if (aboutBtn) {
    aboutBtn.setAttribute('href', botLink);
    aboutBtn.setAttribute('target', '_blank');
    aboutBtn.setAttribute('rel', 'noopener');
  }

}

/* --------------------------------------------------------------------------
   7) Форма обратной связи
   -------------------------------------------------------------------------- */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const status = document.getElementById('form-status');
  if (!form || !status) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    // Читаем поля формы
    const name = form.name.value.trim();
    const phone = form.phone.value.trim();
    const message = form.message.value.trim();

    // Простая проверка на пустые обязательные поля
    if (!name || !phone || !message) {
      status.textContent = 'Пожалуйста, заполните все поля формы.';
      status.className = 'form__status is-error';
      return;
    }

    // Текст заявки (используется и в запасном варианте)
    const text = `Заявка с сайта\nИмя: ${name}\nТелефон: ${phone}\nСообщение: ${message}`;

    // 1) Пытаемся отправить через Apps Script (если настроен)
    if (APPS_SCRIPT_URL) {
      status.textContent = 'Отправка…';
      status.className = 'form__status';
      try {
        const response = await fetch(APPS_SCRIPT_URL, {
          method: 'POST',
          body: JSON.stringify({ name, phone, message })
        });
        const data = await response.json();
        if (data && data.ok) {
          status.textContent = 'Спасибо! Заявка отправлена — я скоро свяжусь с вами.';
          status.className = 'form__status is-success';
          form.reset();
          return;
        }
        throw new Error((data && data.error) || 'Ошибка сервера');
      } catch (err) {
        // Не получилось — откатываемся на запасной вариант ниже
        console.warn('Apps Script недоступен, переключаюсь на Telegram-фолбэк:', err.message);
      }
    }

    // 2) Запасной вариант: открыть Telegram и скопировать текст заявки
    if (TELEGRAM_BOT) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      }
      window.open(telegramLink(), '_blank', 'noopener');
      status.textContent = 'Открываю Telegram. Текст заявки скопирован — вставьте его в чат.';
      status.className = 'form__status is-success';
    } else {
      // Демо-режим (ни бот, ни Apps Script не настроены)
      status.textContent = 'Спасибо! Ваше сообщение отправлено (демо-режим).';
      status.className = 'form__status is-success';
      form.reset();
    }
  });
}
