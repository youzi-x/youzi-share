import { prisma } from './db.service.js';

export interface SystemSettingsMap {
  site_name: string;
  site_description: string;
  site_domain: string;
  site_logo: string;
  allowed_extensions: string;
  default_chunk_size: number;
  default_expire_days: number;
  default_max_downloads: number;
  allow_permanent_share: boolean;
  enable_download_stats: boolean;
  ip_log_retention_days: number;
}

const DEFAULT_SETTINGS: Record<string, { value: string; description: string }> = {
  site_name: { value: '游子文件中心', description: '网站主标题名称' },
  site_description: { value: '极速安全的大文件与 APK 软件发布平台', description: '网站描述信息' },
  site_domain: { value: '', description: '站点公开访问域名 (例如 https://download.example.com)' },
  site_logo: { value: '', description: '站点自定义 Logo URL' },
  allowed_extensions: {
    value: 'apk,ipa,exe,msi,zip,rar,7z,pdf,doc,docx,xls,xlsx,ppt,pptx,jpg,jpeg,png,gif,webp,mp4,mp3,iso,tar,gz,bin,dmg',
    description: '允许上传的文件扩展名白名单（逗号分隔）'
  },
  default_chunk_size: { value: '10485760', description: '默认分片上传大小 (字节, 默认 10MB)' },
  default_expire_days: { value: '0', description: '默认分享有效期天数 (0 表示永久)' },
  default_max_downloads: { value: '0', description: '默认最大允许下载次数 (0 表示不限)' },
  allow_permanent_share: { value: 'true', description: '是否允许创建永久有效的分享链接' },
  enable_download_stats: { value: 'true', description: '是否启用下载行为统计' },
  ip_log_retention_days: { value: '30', description: 'IP 日志保存天数 (超过自动清理)' }
};

export class SettingsService {
  /**
   * Initialize default settings if not exists
   */
  static async initSettings(): Promise<void> {
    for (const [key, item] of Object.entries(DEFAULT_SETTINGS)) {
      const existing = await prisma.systemSetting.findUnique({ where: { key } });
      if (!existing) {
        await prisma.systemSetting.create({
          data: {
            key,
            value: item.value,
            description: item.description
          }
        });
      }
    }
  }

  /**
   * Get all settings as key-value map
   */
  static async getSettings(): Promise<SystemSettingsMap> {
    const list = await prisma.systemSetting.findMany();
    const map: Record<string, string> = {};
    for (const item of list) {
      map[item.key] = item.value;
    }

    return {
      site_name: map['site_name'] || DEFAULT_SETTINGS['site_name'].value,
      site_description: map['site_description'] || DEFAULT_SETTINGS['site_description'].value,
      site_domain: map['site_domain'] || '',
      site_logo: map['site_logo'] || '',
      allowed_extensions: map['allowed_extensions'] || DEFAULT_SETTINGS['allowed_extensions'].value,
      default_chunk_size: parseInt(map['default_chunk_size'] || DEFAULT_SETTINGS['default_chunk_size'].value, 10),
      default_expire_days: parseInt(map['default_expire_days'] || DEFAULT_SETTINGS['default_expire_days'].value, 10),
      default_max_downloads: parseInt(map['default_max_downloads'] || DEFAULT_SETTINGS['default_max_downloads'].value, 10),
      allow_permanent_share: (map['allow_permanent_share'] || 'true') === 'true',
      enable_download_stats: (map['enable_download_stats'] || 'true') === 'true',
      ip_log_retention_days: parseInt(map['ip_log_retention_days'] || DEFAULT_SETTINGS['ip_log_retention_days'].value, 10)
    };
  }

  /**
   * Update settings
   */
  static async updateSettings(updates: Partial<SystemSettingsMap>): Promise<void> {
    for (const [key, val] of Object.entries(updates)) {
      if (val !== undefined) {
        await prisma.systemSetting.upsert({
          where: { key },
          update: { value: String(val) },
          create: {
            key,
            value: String(val),
            description: DEFAULT_SETTINGS[key]?.description || ''
          }
        });
      }
    }
  }
}
