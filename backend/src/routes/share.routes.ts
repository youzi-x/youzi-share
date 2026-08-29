import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { ShareService } from '../services/share.service.js';
import { DownloadService } from '../services/download.service.js';

export async function shareRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Public: Get share info
  fastify.get('/:shareCode', async (request, reply) => {
    const { shareCode } = request.params as { shareCode: string };
    const { currentFolderId } = request.query as { currentFolderId?: string };

    try {
      const share = await ShareService.getPublicShare(shareCode, currentFolderId);
      return share;
    } catch (err) {
      return reply.status(404).send({ error: (err as Error).message });
    }
  });

  // Public: Verify password
  fastify.post('/:shareCode/verify', async (request, reply) => {
    const { shareCode } = request.params as { shareCode: string };
    const { password } = (request.body as any) || {};

    try {
      const isValid = await ShareService.verifyPassword(shareCode, password);
      if (!isValid) {
        return reply.status(401).send({ error: '分享密码错误' });
      }
      return { success: true };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  // Public: Download file with HTTP Range support
  fastify.get('/:shareCode/download', async (request, reply) => {
    const { shareCode } = request.params as { shareCode: string };
    const { pwd, fileId } = request.query as { pwd?: string; fileId?: string };

    return DownloadService.handleDownload(shareCode, request, reply, pwd, fileId);
  });

  // Admin: Create share link
  fastify.post('/create', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const body = request.body as {
      fileId?: string;
      folderId?: string;
      expireDays?: number;
      customExpireAt?: string;
      password?: string;
      maxDownloads?: number;
    };

    if (!body.fileId && !body.folderId) {
      return reply.status(400).send({ error: '必须指定 fileId 或 folderId' });
    }

    try {
      const share = await ShareService.createShare(body);
      return { success: true, share };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  // Admin: List all shares
  fastify.get('/admin/list', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const query = request.query as {
      page?: string;
      pageSize?: string;
      keyword?: string;
    };

    const result = await ShareService.listShares(
      query.page ? parseInt(query.page, 10) : 1,
      query.pageSize ? parseInt(query.pageSize, 10) : 20,
      query.keyword
    );

    return result;
  });

  // Admin: Update share
  fastify.put('/admin/:id', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = request.body as any;

    try {
      const share = await ShareService.updateShare(id, body);
      return { success: true, share };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  // Admin: Delete share
  fastify.delete('/admin/:id', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      await ShareService.deleteShare(id);
      return { success: true, id };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
