import { formatNumber, escapeHtml } from '../utils/format.js';

const NAV_ITEMS = [
  { route: '/', label: 'خانه', icon: 'home' },
  { route: '/game', label: 'بازی', icon: 'play' },
  { route: '/leaderboard', label: 'رتبه‌بندی', icon: 'trophy' },
  { route: '/profile', label: 'پروفایل', icon: 'user' },
];

const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9a1 1 0 0 0 1 1h3v-5h4v5h3a1 1 0 0 0 1-1v-9"/>',
  play: '<path d="M7 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 7 5.5Z"/>',
  trophy: '<path d="M8 4h8v4a4 4 0 0 1-8 0V4Z"/><path d="M8 5H5a2 2 0 0 0 2 4"/><path d="M16 5h3a2 2 0 0 1-2 4"/><path d="M10 13v3M14 13v3"/><path d="M8 20h8M9 16.5h6l.6 3.5H8.4l.6-3.5Z"/>',
  user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1.2-3.6 4-5.5 7-5.5s5.8 1.9 7 5.5"/>',
  logo: '<path d="M7 14c0-3 1.5-6 5-6s5 3 5 6-1.5 5-5 5-5-2-5-5Z"/><path d="M9 9c.5-2 1.5-3 3-3s2.5 1 3 3"/>',
  collapse: '<path d="M15 5 8 12l7 7"/>',
};

function icon(name, extra = '') {
  return `<svg class="nav-icon ${extra}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

let collapsed = localStorage.getItem('dyk:sidebar-collapsed') === '1';

export function renderSidebar(user) {
  const aside = document.getElementById('app-sidebar');
  if (!aside) return;

  aside.classList.toggle('collapsed', collapsed);
  aside.innerHTML = `
    <div class="sidebar-brand">
      <span class="brand-mark" aria-hidden="true">${icon('logo')}</span>
      <span class="brand-wordmark">دست یا خالی</span>
    </div>

    <nav class="sidebar-nav" aria-label="پیمایش اصلی">
      <span class="nav-active-glow" aria-hidden="true"></span>
      ${NAV_ITEMS.map(
        (item) => `
        <a href="#${item.route}" class="nav-item main-nav-item" data-route="${item.route}" data-tooltip="${item.label}">
          ${icon(item.icon)}
          <span class="nav-label">${item.label}</span>
        </a>`
      ).join('')}
    </nav>

    <div class="sidebar-footer">
      <div class="coin-pill" title="موجودی سکه">
        <span class="coin-dot" aria-hidden="true">🪙</span>
        <span class="counter">${formatNumber(user?.coins)}</span>
      </div>
      <button class="sidebar-user" id="user-menu-btn" aria-haspopup="true" aria-label="منوی کاربر">
        <span class="avatar avatar-sm level-ring" style="--ring:${Math.min(100, ((user?.level ?? 1) % 10) * 10)}%">
          ${user?.avatarUrl ? `<img src="${escapeHtml(user.avatarUrl)}" alt="" />` : (user?.displayName?.[0] || '؟')}
        </span>
        <span class="sidebar-user-info">
          <span class="sidebar-user-name">${escapeHtml(user?.displayName || '')}</span>
          <span class="sidebar-user-level">سطح ${user?.level ?? 1}</span>
        </span>
      </button>
      <button class="sidebar-collapse-btn" id="sidebar-toggle" aria-label="${collapsed ? 'باز کردن نوار کناری' : 'جمع کردن نوار کناری'}">
        ${icon('collapse')}
      </button>
    </div>
  `;

  document.getElementById('user-menu-btn')?.addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('ui:open-user-menu'));
  });

  document.getElementById('sidebar-toggle')?.addEventListener('click', () => {
    collapsed = !collapsed;
    localStorage.setItem('dyk:sidebar-collapsed', collapsed ? '1' : '0');
    renderSidebar(user);
  });

  highlightActiveRoute();
}

document.addEventListener('router:active-route', () => highlightActiveRoute());
window.addEventListener('resize', () => highlightActiveRoute());

export function highlightActiveRoute() {
  const path = window.location.hash.replace(/^#/, '') || '/';
  const items = [...document.querySelectorAll('.main-nav-item')];
  const activeEl = items.find((a) => a.dataset.route === path);
  items.forEach((a) => a.classList.toggle('active', a === activeEl));

  const glow = document.querySelector('.nav-active-glow');
  if (glow && activeEl) {
    glow.style.transform = `translateY(${activeEl.offsetTop}px)`;
    glow.style.height = `${activeEl.offsetHeight}px`;
    glow.style.opacity = '1';
  } else if (glow) {
    glow.style.opacity = '0';
  }
}
