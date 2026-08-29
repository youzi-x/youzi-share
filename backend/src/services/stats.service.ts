import { prisma } from './db.service.js';

export class StatsService {
  /**
   * Get console / dashboard summary statistics
   */
  static async getDashboardStats() {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      totalFiles,
      totalShares,
      totalDownloads,
      todayDownloads,
      yesterdayDownloads,
      monthDownloads,
      todayUploads,
      sizeAggregation,
      recentFiles,
      recentDownloads
    ] = await Promise.all([
      prisma.file.count(),
      prisma.share.count(),
      prisma.downloadLog.count({ where: { isSuccess: true } }),
      prisma.downloadLog.count({
        where: {
          isSuccess: true,
          downloadedAt: { gte: todayStart }
        }
      }),
      prisma.downloadLog.count({
        where: {
          isSuccess: true,
          downloadedAt: { gte: yesterdayStart, lt: todayStart }
        }
      }),
      prisma.downloadLog.count({
        where: {
          isSuccess: true,
          downloadedAt: { gte: monthStart }
        }
      }),
      prisma.file.count({
        where: {
          createdAt: { gte: todayStart }
        }
      }),
      prisma.file.aggregate({
        _sum: {
          size: true
        }
      }),
      prisma.file.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          originalName: true,
          extension: true,
          size: true,
          createdAt: true
        }
      }),
      prisma.downloadLog.findMany({
        take: 10,
        orderBy: { downloadedAt: 'desc' },
        include: {
          file: {
            select: {
              originalName: true,
              extension: true
            }
          },
          share: {
            select: {
              shareCode: true
            }
          }
        }
      })
    ]);

    const totalStorageBytes = Number(sizeAggregation._sum.size || 0);

    return {
      totalFiles,
      totalShares,
      totalDownloads,
      todayDownloads,
      yesterdayDownloads,
      monthDownloads,
      todayUploads,
      totalStorageBytes,
      recentFiles: recentFiles.map((f) => ({
        ...f,
        size: Number(f.size)
      })),
      recentDownloads: recentDownloads.map((d) => ({
        id: d.id,
        fileName: d.file?.originalName || '未知文件',
        extension: d.file?.extension || '',
        shareCode: d.share?.shareCode || '',
        ip: d.ip,
        userAgent: d.userAgent,
        downloadedAt: d.downloadedAt,
        bytesTransferred: Number(d.bytesTransferred)
      }))
    };
  }

  /**
   * Get detailed download logs with pagination
   */
  static async getDownloadLogs(page = 1, pageSize = 20, keyword = '') {
    const skip = (page - 1) * pageSize;
    const where: any = {};

    if (keyword) {
      where.OR = [
        { ip: { contains: keyword } },
        { file: { originalName: { contains: keyword } } },
        { share: { shareCode: { contains: keyword } } }
      ];
    }

    const [total, list] = await Promise.all([
      prisma.downloadLog.count({ where }),
      prisma.downloadLog.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { downloadedAt: 'desc' },
        include: {
          file: {
            select: {
              originalName: true,
              extension: true,
              size: true
            }
          },
          share: {
            select: {
              shareCode: true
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
        fileName: item.file?.originalName || '已删除文件',
        fileSize: Number(item.file?.size || 0),
        extension: item.file?.extension || '',
        shareCode: item.share?.shareCode || '-',
        ip: item.ip,
        userAgent: item.userAgent,
        referer: item.referer,
        isSuccess: item.isSuccess,
        bytesTransferred: Number(item.bytesTransferred),
        downloadedAt: item.downloadedAt
      }))
    };
  }
}
