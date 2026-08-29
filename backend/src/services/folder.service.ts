import fs from 'fs';
import path from 'path';
import { prisma } from './db.service.js';
import { config } from '../config/index.js';
import { isSafePath } from '../utils/sanitize.js';

export interface BreadcrumbItem {
  id: string | null;
  name: string;
}

export class FolderService {
  /**
   * Create a new folder
   */
  static async createFolder(name: string, parentId?: string | null) {
    const cleanName = name.trim();
    if (!cleanName) {
      throw new Error('文件夹名称不能为空');
    }

    if (parentId) {
      const parent = await prisma.folder.findUnique({ where: { id: parentId } });
      if (!parent) throw new Error('父级文件夹不存在');
    }

    return prisma.folder.create({
      data: {
        name: cleanName,
        parentId: parentId || null
      },
      include: {
        shares: true
      }
    });
  }

  /**
   * Rename a folder
   */
  static async renameFolder(id: string, newName: string) {
    const cleanName = newName.trim();
    if (!cleanName) {
      throw new Error('文件夹名称不能为空');
    }

    return prisma.folder.update({
      where: { id },
      data: { name: cleanName }
    });
  }

  /**
   * Delete folder recursively (deletes subfolders, files, physical storage files, and shares)
   */
  static async deleteFolder(id: string) {
    const folder = await prisma.folder.findUnique({
      where: { id },
      include: {
        children: true,
        files: true
      }
    });

    if (!folder) {
      throw new Error('文件夹不存在');
    }

    // Recursively collect all descendant folder IDs
    const allFolderIds: string[] = [id];
    async function collectDescendants(currentId: string) {
      const children = await prisma.folder.findMany({ where: { parentId: currentId } });
      for (const child of children) {
        allFolderIds.push(child.id);
        await collectDescendants(child.id);
      }
    }
    await collectDescendants(id);

    // Find all files in all these folders to delete physical files
    const filesToDelete = await prisma.file.findMany({
      where: { folderId: { in: allFolderIds } }
    });

    for (const f of filesToDelete) {
      const physicalPath = path.resolve(config.filesDir, f.storagePath);
      if (isSafePath(config.filesDir, physicalPath) && fs.existsSync(physicalPath)) {
        try {
          await fs.promises.unlink(physicalPath);
        } catch (e) {
          console.warn('[Folder Delete] Failed to unlink physical file:', physicalPath);
        }
      }
    }

    // Delete DB records (Prisma cascade on FolderHierarchy and File onDelete: Cascade will clean children, files, and shares)
    await prisma.folder.delete({
      where: { id }
    });

    return { success: true, deletedFolderIds: allFolderIds };
  }

  /**
   * Move files into target folder
   */
  static async moveFiles(fileIds: string[], targetFolderId: string | null) {
    if (!fileIds || fileIds.length === 0) {
      throw new Error('请选择要移动的文件');
    }

    if (targetFolderId) {
      const target = await prisma.folder.findUnique({ where: { id: targetFolderId } });
      if (!target) throw new Error('目标文件夹不存在');
    }

    await prisma.file.updateMany({
      where: { id: { in: fileIds } },
      data: { folderId: targetFolderId || null }
    });

    return { success: true, count: fileIds.length };
  }

  /**
   * List contents of a folder (folders, files, breadcrumbs)
   */
  static async listFolderContents(params: {
    folderId?: string | null;
    keyword?: string;
    page?: number;
    pageSize?: number;
  }) {
    const folderId = params.folderId || null;
    const keyword = params.keyword ? params.keyword.trim() : '';

    // 1. Build Breadcrumbs
    const breadcrumbs: BreadcrumbItem[] = [{ id: null, name: '全部文件' }];
    if (folderId) {
      const pathChain: BreadcrumbItem[] = [];
      let currentId: string | null = folderId;

      while (currentId) {
        const f: { id: string; name: string; parentId: string | null } | null = await prisma.folder.findUnique({
          where: { id: currentId },
          select: { id: true, name: true, parentId: true }
        });
        if (!f) break;
        pathChain.unshift({ id: f.id, name: f.name });
        currentId = f.parentId;
      }

      breadcrumbs.push(...pathChain);
    }

    // 2. Query Subfolders in current folder
    const folderWhere: any = {};
    if (keyword) {
      folderWhere.name = { contains: keyword };
      if (folderId) folderWhere.parentId = folderId;
    } else {
      folderWhere.parentId = folderId;
    }

    const folders = await prisma.folder.findMany({
      where: folderWhere,
      orderBy: { name: 'asc' },
      include: {
        shares: {
          select: {
            id: true,
            shareCode: true,
            isEnabled: true,
            expireAt: true
          }
        },
        _count: {
          select: {
            files: true,
            children: true
          }
        }
      }
    });

    // 3. Query Files in current folder
    const fileWhere: any = {};
    if (keyword) {
      fileWhere.originalName = { contains: keyword };
      if (folderId) fileWhere.folderId = folderId;
    } else {
      fileWhere.folderId = folderId;
    }

    const files = await prisma.file.findMany({
      where: fileWhere,
      orderBy: { createdAt: 'desc' },
      include: {
        shares: {
          select: {
            id: true,
            shareCode: true,
            isEnabled: true,
            expireAt: true
          }
        },
        _count: {
          select: {
            downloadLogs: true
          }
        }
      }
    });

    // Current Folder Info (if any)
    let currentFolderInfo: any = null;
    if (folderId) {
      currentFolderInfo = await prisma.folder.findUnique({
        where: { id: folderId },
        include: {
          shares: true
        }
      });
    }

    return {
      currentFolder: currentFolderInfo,
      breadcrumbs,
      folders: folders.map((f) => ({
        id: f.id,
        name: f.name,
        parentId: f.parentId,
        fileCount: f._count.files,
        subfolderCount: f._count.children,
        shares: f.shares,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt
      })),
      files: files.map((f) => ({
        id: f.id,
        originalName: f.originalName,
        extension: f.extension,
        mimeType: f.mimeType,
        size: Number(f.size),
        sha256: f.sha256,
        isApk: f.isApk,
        apkPackageName: f.apkPackageName,
        apkVersionName: f.apkVersionName,
        apkVersionCode: f.apkVersionCode,
        apkMinSdk: f.apkMinSdk,
        apkTargetSdk: f.apkTargetSdk,
        folderId: f.folderId,
        createdAt: f.createdAt,
        shares: f.shares,
        totalDownloads: f._count.downloadLogs
      }))
    };
  }

  /**
   * Get all folders flat list for directory picker
   */
  static async getAllFolders() {
    return prisma.folder.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        parentId: true
      }
    });
  }
}
