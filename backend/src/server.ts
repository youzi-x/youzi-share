import { buildApp } from './app.js';
import { config } from './config/index.js';
import { AuthService } from './services/auth.service.js';
import { SettingsService } from './services/settings.service.js';
import { setupScheduledCleaner } from './cron/cleaner.js';

async function main() {
  try {
    console.log('========================================');
    console.log('  游子文件中心 - 后端服务启动中...');
    console.log('========================================');

    // 1. Initialize Default Admin
    await AuthService.initAdmin();

    // 2. Initialize Default Settings
    await SettingsService.initSettings();

    // 3. Register Scheduled Cleaners
    setupScheduledCleaner();

    // 4. Build and Start Server
    const app = await buildApp();
    await app.listen({ port: config.port, host: config.host });

    console.log(`[Server] 服务已成功监听在: http://${config.host}:${config.port}`);
    console.log(`[Storage] 数据目录: ${config.dataDir}`);
    console.log(`[Storage] 文件目录: ${config.filesDir}`);
  } catch (err) {
    console.error('[Server Error] 启动失败:', err);
    process.exit(1);
  }
}

main();
