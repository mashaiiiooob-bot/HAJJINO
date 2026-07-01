import { AuthStore } from './services/authStore.js';
import { renderHeader } from './components/Header.js';
import { renderSidebar } from './components/Sidebar.js';
import { renderLoginPage } from './pages/LoginPage.js';
import { renderDashboardPage } from './pages/DashboardPage.js';
import { renderGamePage } from './pages/GamePage.js';
import { renderLeaderboardPage } from './pages/LeaderboardPage.js';
import { renderProfilePage } from './pages/ProfilePage.js';
import { registerRoute, setRouteGuard, startRouter, navigate } from './router.js';
import { toast } from './components/Toast.js';
import { initRipples } from './utils/effects.js';

const PUBLIC_ROUTES = new Set(['/login']);

function setShellVisibility() {
  const isAuthed = !!AuthStore.user;
  document.getElementById('app-header')?.classList.toggle('visible', isAuthed);
  document.getElementById('app-sidebar')?.classList.toggle('visible', isAuthed);
  document.body.classList.toggle('authed', isAuthed);
}

AuthStore.subscribe((user) => {
  if (user) {
    renderHeader(user);
    renderSidebar(user);
  }
  setShellVisibility();
});

document.addEventListener('auth:expired', () => {
  toast('نشست شما منقضی شد، دوباره وارد شوید', 'info');
  navigate('/login');
});

function boot() {
  const root = document.getElementById('app-root');

  registerRoute('/login', renderLoginPage);
  registerRoute('/', renderDashboardPage);
  registerRoute('/game', renderGamePage);
  registerRoute('/leaderboard', renderLeaderboardPage);
  registerRoute('/profile', renderProfilePage);
  registerRoute('/404', (r) => {
    r.innerHTML = `<div class="container page-pad"><div class="empty-state"><span class="empty-icon">🔍</span><p>صفحه یافت نشد</p></div></div>`;
  });

  setRouteGuard((path) => {
    const isPublic = PUBLIC_ROUTES.has(path);
    if (!AuthStore.user && !isPublic) {
      navigate('/login');
      return false;
    }
    if (AuthStore.user && isPublic) {
      navigate('/');
      return false;
    }
    return true;
  });

  startRouter(root);
  initRipples(document.body);
}

document.getElementById('loading-screen')?.classList.add('hidden');

AuthStore.restoreSession().finally(() => {
  setShellVisibility();
  if (AuthStore.user) {
    renderHeader(AuthStore.user);
    renderSidebar(AuthStore.user);
  }
  boot();
});
