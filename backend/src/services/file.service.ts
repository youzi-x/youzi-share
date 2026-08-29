import fs from 'fs';
import path from 'path';
import { prisma } from './db.service.js';
import { config } from '../config/index.js';
import { isSafePath } from '../utils/sanitize.js';

export class FileService {
  /**
   * Admin: List files with filters and pagination
   */
  static async listFiles(params: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    extension?: string;
    sha256?: string;
  }) {
    const page = params.page || 1;
    const pageSize = params.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const where: any = {};

    if (params.keyword) {
      where.originalName = { contains: params.keyword };
    }
    if (params.extension) {
      where.extension = params.extension.toLowerCase().trim();
    }
    if (params.sha256) {
      where.sha256 = { contains: params.sha256.trim() };
    }

    const [total, list] = await Promise.all([
      prisma.file.count({ where }),
      prisma.file.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          shares: {
            select: {
              id: true,
              shareCode: true,
              isEnabled: true,
              currentDownloads: true,
              expireAt: true
            }
          },
          _count: {
            select: {
              downloadLogs: true
            }
          }
        }
      })
    ]);

    return {
      total,
      page,
      pageSize,
      list: list.map((item) => ({
        id: item.id,
        originalName: item.originalName,
        extension: item.extension,
        mimeType: item.mimeType,
        size: Number(item.size),
        sha256: item.sha256,
        isApk: item.isApk,
        apkPackageName: item.apkPackageName,
        apkVersionName: item.apkVersionName,
        apkVersionCode: item.apkVersionCode,
        apkMinSdk: item.apkMinSdk,
        apkTargetSdk: item.apkTargetSdk,
        createdAt: item.createdAt,
        shares: item.shares,
        totalDownloads: item._count.downloadLogs
      }))
    };
  }

  /**
   * Admin: Delete file safely (Shares -> DownloadLogs -> DB File -> Physical File)
   */
  static async deleteFile(id: string) {
    const file = await prisma.file.findUnique({
      where: { id }
    });

    if (!file) {
      throw new Error('文件记录不存在');
    }

    const physicalPath = path.resolve(config.filesDir, file.storagePath);

    // Delete DB records cascade
    await prisma.file.delete({
      where: { id }
    });

    // Delete physical file on disk
    if (isSafePath(config.filesDir, physicalPath) && fs.existsSync(physicalPath)) {
      try {
        await fs.promises.unlink(physicalPath);
      } catch (err) {
        console.warn(`[File Delete] Failed to unlink physical file: ${physicalPath}`, (err as Error).message);
      }
    }

    return { success: true, id };
  }
}
