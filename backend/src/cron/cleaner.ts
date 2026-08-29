import cron from 'node-cron';
import fs from 'fs';
import path from 'path';
import { prisma } from '../services/db.service.js';
import { config } from '../config/index.js';
import { SettingsService } from '../services/settings.service.js';

export function setupScheduledCleaner() {
  // Run every hour at minute 0
  cron.schedule('0 * * * *', async () => {
    console.log('[Cleaner] Starting hourly background cleanup tasks...');
    await cleanupTempFiles();
    await cleanupExpiredIpLogs();
  });

  console.log('[Cleaner] Scheduled tasks registered.');
}

/**
 * Clean temporary upload chunks older than 24 hours
 */
async function cleanupTempFiles() {
  try {
    if (!fs.existsSync(config.tempDir)) return;

    const entries = await fs.promises.readdir(config.tempDir, { withFileTypes: true });
    const now = Date.now();
    const MAX_AGE = 24 * 60 * 60 * 1000; // 24h

    for (const entry of entries) {
      if (entry.isDirectory()) {
        const fullPath = path.resolve(config.tempDir, entry.name);
        const stat = await fs.promises.stat(fullPath);
        if (now - stat.mtimeMs > MAX_AGE) {
          console.log(`[Cleaner] Removing expired temp upload directory: ${entry.name}`);
          await fs.promises.rm(fullPath, { recursive: true, force: true }).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.warn('[Cleaner] Error cleaning temp files:', (err as Error).message);
  }
}

/**
 * Clean old download logs based on system settings retention period
 */
async function cleanupExpiredIpLogs() {
  try {
    const settings = await SettingsService.getSettings();
    const retentionDays = settings.ip_log_retention_days || 30;
    const thresholdDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

    const deleted = await prisma.downloadLog.deleteMany({
      where: {
        downloadedAt: { lt: thresholdDate }
      }
    });

    if (deleted.count > 0) {
      console.log(`[Cleaner] Cleaned ${deleted.count} expired download logs older than ${retentionDays} days`);
    }
  } catch (err) {
    console.warn('[Cleaner] Error cleaning expired logs:', (err as Error).message);
  }
}
