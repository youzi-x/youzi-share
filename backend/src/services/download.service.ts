import fs from 'fs';
import path from 'path';
import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from './db.service.js';
import { config } from '../config/index.js';
import { isSafePath } from '../utils/sanitize.js';
import { ShareService } from './share.service.js';

export class DownloadService {
  /**
   * Handle HTTP Range download for a given shareCode (supports single file and folder file downloads)
   */
  static async handleDownload(
    shareCode: string,
    req: FastifyRequest,
    reply: FastifyReply,
    providedPassword?: string,
    targetFileId?: string
  ) {
    const share = await prisma.share.findUnique({
      where: { shareCode },
      include: {
        file: true,
        folder: true
      }
    });

    if (!share) {
      return reply.status(404).send({ error: '分享链接不存在或已被删除' });
    }

    if (!share.isEnabled) {
      return reply.status(403).send({ error: '该分享已被禁用' });
    }

    if (share.expireAt && new Date() > new Date(share.expireAt)) {
      return reply.status(410).send({ error: '该分享链接已过期' });
    }

    if (share.maxDownloads > 0 && share.currentDownloads >= share.maxDownloads) {
      return reply.status(403).send({ error: '该分享已达到最大下载次数限制' });
    }

    if (share.passwordHash) {
      const valid = await ShareService.verifyPassword(shareCode, providedPassword);
      if (!valid) {
        return reply.status(401).send({ error: '分享密码错误或未提供' });
      }
    }

    // Determine target file
    let targetFile: any = null;

    if (share.fileId && share.file) {
      targetFile = share.file;
    } else if (share.folderId && targetFileId) {
      targetFile = await prisma.file.findUnique({
        where: { id: targetFileId }
      });
      if (!targetFile) {
        return reply.status(404).send({ error: '文件夹中未找到指定文件' });
      }
    } else if (share.folderId && !targetFileId) {
      return reply.status(400).send({ error: '文件夹分享必须指定要下载的文件 fileId' });
    }

    if (!targetFile) {
      return reply.status(404).send({ error: '未找到可下载的文件' });
    }

    // Resolve physical file
    const physicalPath = path.resolve(config.filesDir, targetFile.storagePath);
    if (!isSafePath(config.filesDir, physicalPath) || !fs.existsSync(physicalPath)) {
      return reply.status(404).send({ error: '服务器上找不到实际文件' });
    }

    const stat = await fs.promises.stat(physicalPath);
    const totalSize = stat.size;
    const rangeHeader = req.headers.range;

    // Encode Chinese / Unicode filename according to RFC 5987
    const encodedFilename = encodeURIComponent(targetFile.originalName).replace(/['()]/g, escape);
    const contentDisposition = `attachment; filename="${encodedFilename}"; filename*=UTF-8''${encodedFilename}`;

    const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip || '';
    const userAgent = (req.headers['user-agent'] as string) || '';
    const referer = (req.headers['referer'] as string) || '';

    // Handle HTTP Range Request
    if (rangeHeader) {
      const parts = rangeHeader.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;

      if (isNaN(start) || isNaN(end) || start > end || start >= totalSize) {
        reply.header('Content-Range', `bytes */${totalSize}`);
        return reply.status(416).send({ error: 'Requested range not satisfiable' });
      }

      const chunkSize = end - start + 1;
      const fileStream = fs.createReadStream(physicalPath, { start, end });

      reply.status(206);
      reply.headers({
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': targetFile.mimeType || 'application/octet-stream',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-cache'
      });

      // Async record stats and increment download count (only on beginning of download)
      if (start === 0) {
        this.recordDownloadSuccess(share.id, targetFile.id, clientIp, userAgent, referer, chunkSize);
      }

      return reply.send(fileStream);
    } else {
      // Full download (HTTP 200)
      const fileStream = fs.createReadStream(physicalPath);

      reply.status(200);
      reply.headers({
        'Content-Length': totalSize,
        'Accept-Ranges': 'bytes',
        'Content-Type': targetFile.mimeType || 'application/octet-stream',
        'Content-Disposition': contentDisposition,
        'Cache-Control': 'no-cache'
      });

      this.recordDownloadSuccess(share.id, targetFile.id, clientIp, userAgent, referer, totalSize);

      return reply.send(fileStream);
    }
  }

  private static async recordDownloadSuccess(
    shareId: string,
    fileId: string,
    ip: string,
    userAgent: string,
    referer: string,
    bytesTransferred: number
  ) {
    try {
      await prisma.$transaction([
        prisma.share.update({
          where: { id: shareId },
          data: { currentDownloads: { increment: 1 } }
        }),
        prisma.downloadLog.create({
          data: {
            shareId,
            fileId,
            ip,
            userAgent,
            referer,
            isSuccess: true,
            bytesTransferred: BigInt(bytesTransferred)
          }
        })
      ]);
    } catch (err) {
      console.warn('[Download Stats] Failed to log download:', (err as Error).message);
    }
  }
}
