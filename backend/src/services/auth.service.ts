import { prisma } from './db.service.js';
import { hashPassword, verifyPassword } from '../utils/crypto.js';
import { config } from '../config/index.js';

interface FailedAttempt {
  count: number;
  lastAttempt: number;
}

const failedAttemptsMap = new Map<string, FailedAttempt>();
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes

export class AuthService {
  /**
   * Initialize default admin user if none exists
   */
  static async initAdmin(): Promise<void> {
    const count = await prisma.admin.count();
    if (count === 0) {
      const username = config.adminUsername;
      const password = config.adminPassword;
      const passwordHash = await hashPassword(password);

      await prisma.admin.create({
        data: {
          username,
          passwordHash
        }
      });
      console.log(`[Auth] Initial admin account initialized: ${username}`);
    }
  }

  /**
   * Admin login with brute-force protection
   */
  static async login(username: string, password: string, clientIp: string) {
    const key = `${clientIp}_${username}`;
    const now = Date.now();
    const attempt = failedAttemptsMap.get(key);

    if (attempt && attempt.count >= MAX_FAILED_ATTEMPTS) {
      if (now - attempt.lastAttempt < LOCKOUT_DURATION) {
        const remainingMinutes = Math.ceil((LOCKOUT_DURATION - (now - attempt.lastAttempt)) / 60000);
        throw new Error(`登录失败过多，账户已锁定。请在 ${remainingMinutes} 分钟后再试。`);
      } else {
        failedAttemptsMap.delete(key);
      }
    }

    const admin = await prisma.admin.findUnique({
      where: { username }
    });

    if (!admin) {
      this.recordFailedAttempt(key);
      throw new Error('用户名或密码错误');
    }

    const isMatch = await verifyPassword(password, admin.passwordHash);
    if (!isMatch) {
      this.recordFailedAttempt(key);
      throw new Error('用户名或密码错误');
    }

    // Reset failed attempts on success
    failedAttemptsMap.delete(key);

    return {
      id: admin.id,
      username: admin.username
    };
  }

  /**
   * Change admin password
   */
  static async changePassword(adminId: string, oldPassword: string, newPassword: string) {
    if (!newPassword || newPassword.length < 6) {
      throw new Error('新密码长度不能少于 6 位');
    }

    const admin = await prisma.admin.findUnique({
      where: { id: adminId }
    });

    if (!admin) {
      throw new Error('管理员用户不存在');
    }

    const isMatch = await verifyPassword(oldPassword, admin.passwordHash);
    if (!isMatch) {
      throw new Error('原密码输入错误');
    }

    const newHash = await hashPassword(newPassword);
    await prisma.admin.update({
      where: { id: adminId },
      data: { passwordHash: newHash }
    });

    return { success: true };
  }

  private static recordFailedAttempt(key: string) {
    const current = failedAttemptsMap.get(key) || { count: 0, lastAttempt: 0 };
    current.count += 1;
    current.lastAttempt = Date.now();
    failedAttemptsMap.set(key, current);
  }
}
