import { defineStore } from 'pinia';
import { authApi, settingsApi } from '../api/modules';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('youzi_token') || '',
    admin: JSON.parse(localStorage.getItem('youzi_admin') || 'null') as { id: string; username: string } | null
  }),
  getters: {
    isLoggedIn: (state) => !!state.token
  },
  actions: {
    async login(username: string, password: string) {
      const res: any = await authApi.login({ username, password });
      this.token = res.token;
      this.admin = res.admin;
      localStorage.setItem('youzi_token', res.token);
      localStorage.setItem('youzi_admin', JSON.stringify(res.admin));
      return res;
    },
    async logout() {
      try {
        await authApi.logout();
      } catch (err) {
        // ignore
      }
      this.token = '';
      this.admin = null;
      localStorage.removeItem('youzi_token');
      localStorage.removeItem('youzi_admin');
    }
  }
});

export const useSettingsStore = defineStore('settings', {
  state: () => ({
    siteName: '游子文件中心',
    siteDescription: '极速安全的大文件与 APK 软件发布平台',
    siteLogo: '',
    siteDomain: ''
  }),
  actions: {
    async fetchPublicSettings() {
      try {
        const res: any = await settingsApi.getPublic();
        if (res.site_name) this.siteName = res.site_name;
        if (res.site_description) this.siteDescription = res.site_description;
        if (res.site_logo) this.siteLogo = res.site_logo;
        if (res.site_domain) this.siteDomain = res.site_domain;
        document.title = `${this.siteName} - ${this.siteDescription}`;
      } catch (err) {
        console.warn('Failed to load public settings:', err);
      }
    }
  }
});
