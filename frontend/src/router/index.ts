import { createRouter, createWebHistory } from 'vue-router';
import DownloadView from '../views/share/DownloadView.vue';
import LoginView from '../views/admin/LoginView.vue';
import AdminLayout from '../views/admin/AdminLayout.vue';
import DashboardView from '../views/admin/DashboardView.vue';
import FilesView from '../views/admin/FilesView.vue';
import SharesView from '../views/admin/SharesView.vue';
import StatsView from '../views/admin/StatsView.vue';
import SettingsView from '../views/admin/SettingsView.vue';

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/admin/login'
    },
    {
      path: '/s/:shareCode',
      name: 'Download',
      component: DownloadView
    },
    {
      path: '/admin/login',
      name: 'AdminLogin',
      component: LoginView
    },
    {
      path: '/admin',
      component: AdminLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: '',
          redirect: '/admin/dashboard'
        },
        {
          path: 'dashboard',
          name: 'AdminDashboard',
          component: DashboardView
        },
        {
          path: 'files',
          name: 'AdminFiles',
          component: FilesView
        },
        {
          path: 'shares',
          name: 'AdminShares',
          component: SharesView
        },
        {
          path: 'stats',
          name: 'AdminStats',
          component: StatsView
        },
        {
          path: 'settings',
          name: 'AdminSettings',
          component: SettingsView
        }
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/admin/login'
    }
  ]
});

// Navigation guard
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem('youzi_token');
  if (to.matched.some((record) => record.meta.requiresAuth)) {
    if (!token) {
      next({ path: '/admin/login' });
    } else {
      next();
    }
  } else {
    next();
  }
});

export default router;
