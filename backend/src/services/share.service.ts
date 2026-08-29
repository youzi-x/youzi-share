import { prisma } from './db.service.js';
import { generateShareCode, hashPassword, verifyPassword } from '../utils/crypto.js';

export interface CreateShareDto {
  fileId?: string;
  folderId?: string;
  expireDays?: number; // 0 = permanent
  customExpireAt?: string | Date;
  password?: string;
  maxDownloads?: number; // 0 = unlimited
}

export class ShareService {
  /**
   * Create or update a share link (preserves shareCode and keeps only 1 share record per file/folder)
   */
  static async createShare(dto: CreateShareDto) {
    if (!dto.fileId && !dto.folderId) {
      throw new Error('必须指定要分享的文件或文件夹');
    }

    let expireAt: Date | null = null;
    if (dto.customExpireAt) {
      expireAt = new Date(dto.customExpireAt);
    } else if (dto.expireDays && dto.expireDays > 0) {
      expireAt = new Date(Date.now() + dto.expireDays * 24 * 60 * 60 * 1000);
    }

    let passwordHash: string | null = null;
    if (dto.password && dto.password.trim().length > 0) {
      passwordHash = await hashPassword(dto.password.trim());
    }

    // 1. Handling Folder Sharing
    if (dto.folderId) {
      const folder = await prisma.folder.findUnique({ where: { id: dto.folderId } });
      if (!folder) throw new Error('指定的文件夹不存在');

      const existingShares = await prisma.share.findMany({
        where: { folderId: dto.folderId },
        orderBy: { createdAt: 'asc' }
      });

      if (existingShares.length > 0) {
        const primaryShare = existingShares[0];
        if (existingShares.length > 1) {
          const duplicateIds = existingShares.slice(1).map((s) => s.id);
          await prisma.share.deleteMany({ where: { id: { in: duplicateIds } } });
        }

        return prisma.share.update({
          where: { id: primaryShare.id },
          data: {
            expireAt,
            passwordHash: dto.password !== undefined && dto.password.trim() !== '' ? passwordHash : (dto.password === '' ? null : primaryShare.passwordHash),
            maxDownloads: dto.maxDownloads !== undefined ? dto.maxDownloads : primaryShare.maxDownloads,
            isEnabled: true
          },
          include: { folder: true }
        });
      }

      let shareCode = generateShareCode(10);
      while (await prisma.share.findUnique({ where: { shareCode } })) {
        shareCode = generateShareCode(10);
      }

      return prisma.share.create({
        data: {
          shareCode,
          folderId: dto.folderId,
          expireAt,
          passwordHash,
          maxDownloads: dto.maxDownloads || 0,
          currentDownloads: 0,
          isEnabled: true
        },
        include: { folder: true }
      });
    }

    // 2. Handling Single File Sharing
    if (dto.fileId) {
      const file = await prisma.file.findUnique({ where: { id: dto.fileId } });
      if (!file) throw new Error('指定的文件不存在');

      const existingShares = await prisma.share.findMany({
        where: { fileId: dto.fileId },
        orderBy: { createdAt: 'asc' }
      });

      if (existingShares.length > 0) {
        const primaryShare = existingShares[0];
        if (existingShares.length > 1) {
          const duplicateIds = existingShares.slice(1).map((s) => s.id);
          await prisma.share.deleteMany({ where: { id: { in: duplicateIds } } });
        }

        return prisma.share.update({
          where: { id: primaryShare.id },
          data: {
            expireAt,
            passwordHash: dto.password !== undefined && dto.password.trim() !== '' ? passwordHash : (dto.password === '' ? null : primaryShare.passwordHash),
            maxDownloads: dto.maxDownloads !== undefined ? dto.maxDownloads : primaryShare.maxDownloads,
            isEnabled: true
          },
          include: { file: true }
        });
      }

      let shareCode = generateShareCode(10);
      while (await prisma.share.findUnique({ where: { shareCode } })) {
        shareCode = generateShareCode(10);
      }

      return prisma.share.create({
        data: {
          shareCode,
          fileId: dto.fileId,
          expireAt,
          passwordHash,
          maxDownloads: dto.maxDownloads || 0,
          currentDownloads: 0,
          isEnabled: true
        },
        include: { file: true }
      });
    }

    throw new Error('未提供有效分享目标');
  }

  /**
   * Get public share details by shareCode (supports both single file and folder shares)
   */
  static async getPublicShare(shareCode: string, currentFolderId?: string) {
    const share = await prisma.share.findUnique({
      where: { shareCode },
      include: {
        file: true,
        folder: true
      }
    });

    if (!share) {
      throw new Error('分享链接不存在或已被删除');
    }

    if (!share.isEnabled) {
      throw new Error('该分享已被创建者禁用');
    }

    if (share.expireAt && new Date() > new Date(share.expireAt)) {
      throw new Error('该分享链接已过期');
    }

    if (share.maxDownloads > 0 && share.currentDownloads >= share.maxDownloads) {
      throw new Error('该分享已达到最大下载次数限制');
    }

    // 1. Folder Share
    if (share.folderId && share.folder) {
      // Determine active directory within shared folder hierarchy
      const activeFolderId = currentFolderId || share.folderId;

      // Find files in active folder
      const files = await prisma.file.findMany({
        where: { folderId: activeFolderId },
        orderBy: { originalName: 'asc' }
      });

      // Find subfolders in active folder
      const subfolders = await prisma.folder.findMany({
        where: { parentId: activeFolderId },
        orderBy: { name: 'asc' },
        include: {
          _count: { select: { files: true } }
        }
      });

      // Calculate total files and total size for whole shared folder
      const allFiles = await prisma.file.findMany({
        where: { folderId: share.folderId }
      });
      const totalSize = allFiles.reduce((acc, curr) => acc + Number(curr.size), 0);

      return {
        type: 'folder' as const,
        shareCode: share.shareCode,
        hasPassword: !!share.passwordHash,
        expireAt: share.expireAt,
        maxDownloads: share.maxDownloads,
        currentDownloads: share.currentDownloads,
        folder: {
          id: share.folder.id,
          name: share.folder.name,
          totalFiles: allFiles.length,
          totalSize,
          createdAt: share.folder.createdAt
        },
        files: files.map((f) => ({
          id: f.id,
          originalName: f.originalName,
          extension: f.extension,
          size: Number(f.size),
          sha256: f.sha256,
          isApk: f.isApk,
          apkPackageName: f.apkPackageName,
          apkVersionName: f.apkVersionName,
          apkVersionCode: f.apkVersionCode,
          apkMinSdk: f.apkMinSdk,
          apkTargetSdk: f.apkTargetSdk,
          createdAt: f.createdAt
        })),
        subfolders: subfolders.map((s) => ({
          id: s.id,
          name: s.name,
          fileCount: s._count.files
        }))
      };
    }

    // 2. Single File Share
    if (share.fileId && share.file) {
      return {
        type: 'file' as const,
        shareCode: share.shareCode,
        hasPassword: !!share.passwordHash,
        expireAt: share.expireAt,
        maxDownloads: share.maxDownloads,
        currentDownloads: share.currentDownloads,
        file: {
          id: share.file.id,
          originalName: share.file.originalName,
          extension: share.file.extension,
          size: Number(share.file.size),
          sha256: share.file.sha256,
          isApk: share.file.isApk,
          apkPackageName: share.file.apkPackageName,
          apkVersionName: share.file.apkVersionName,
          apkVersionCode: share.file.apkVersionCode,
          apkMinSdk: share.file.apkMinSdk,
          apkTargetSdk: share.file.apkTargetSdk,
          createdAt: share.file.createdAt
        }
      };
    }

    throw new Error('分享关联的资源已不存在');
  }

  /**
   * Validate password for a protected share
   */
  static async verifyPassword(shareCode: string, password?: string): Promise<boolean> {
    const share = await prisma.share.findUnique({
      where: { shareCode }
    });

    if (!share) {
      throw new Error('分享不存在');
    }

    if (!share.passwordHash) {
      return true; // No password required
    }

    if (!password) {
      return false;
    }

    return verifyPassword(password, share.passwordHash);
  }

  /**
   * Admin: List all shares with search and pagination
   */
  static async listShares(page = 1, pageSize = 20, keyword = '') {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (keyword) {
      where.OR = [
        { shareCode: { contains: keyword } },
        { file: { originalName: { contains: keyword } } },
        { folder: { name: { contains: keyword } } }
      ];
    }

    const [total, list] = await Promise.all([
      prisma.share.count({ where }),
      prisma.share.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          file: true,
          folder: true
        }
      })
    ]);

    return {
      total,
      page,
      pageSize,
      list: list.map((item) => ({
        id: item.id,
        shareCode: item.shareCode,
        type: item.folderId ? 'folder' : 'file',
        targetName: item.folderId ? item.folder?.name : item.file?.originalName,
        fileSize: item.file ? Number(item.file.size) : 0,
        extension: item.file ? item.file.extension : 'folder',
        hasPassword: !!item.passwordHash,
        maxDownloads: item.maxDownloads,
        currentDownloads: item.currentDownloads,
        expireAt: item.expireAt,
        isEnabled: item.isEnabled,
        createdAt: item.createdAt
      }))
    };
  }

  /**
   * Admin: Update share settings
   */
  static async updateShare(id: string, updates: {
    isEnabled?: boolean;
    expireAt?: Date | null;
    password?: string | null;
    maxDownloads?: number;
  }) {
    const data: any = {};

    if (updates.isEnabled !== undefined) data.isEnabled = updates.isEnabled;
    if (updates.expireAt !== undefined) data.expireAt = updates.expireAt;
    if (updates.maxDownloads !== undefined) data.maxDownloads = updates.maxDownloads;
    if (updates.password !== undefined) {
      if (updates.password === null || updates.password === '') {
        data.passwordHash = null;
      } else {
        data.passwordHash = await hashPassword(updates.password);
      }
    }

    return prisma.share.update({
      where: { id },
      data,
      include: { file: true, folder: true }
    });
  }

  /**
   * Admin: Delete share
   */
  static async deleteShare(id: string) {
    return prisma.share.delete({
      where: { id }
    });
  }
}
