import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { UploadService } from '../services/upload.service.js';

export async function uploadRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Check uploaded chunks for an uploadId (to support breakpoint resume)
  fastify.get('/chunks/:uploadId', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { uploadId } = request.params as { uploadId: string };
    if (!uploadId) {
      return reply.status(400).send({ error: '缺少 uploadId' });
    }

    try {
      const uploadedChunks = await UploadService.getUploadedChunks(uploadId);
      return { uploadId, uploadedChunks };
    } catch (err) {
      return reply.status(500).send({ error: (err as Error).message });
    }
  });

  // Upload single chunk
  fastify.post('/chunk', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: '没有接收到文件分片数据' });
    }

    const fields = data.fields as Record<string, any>;
    const uploadId = fields.uploadId?.value || fields.uploadId;
    const chunkIndex = parseInt(fields.chunkIndex?.value || fields.chunkIndex || '0', 10);
    const totalChunks = parseInt(fields.totalChunks?.value || fields.totalChunks || '1', 10);
    const fileName = fields.fileName?.value || fields.fileName || data.filename;

    if (!uploadId || !fileName) {
      return reply.status(400).send({ error: '缺少必要的上传参数 (uploadId, fileName)' });
    }

    try {
      const chunkBuffer = await data.toBuffer();
      const result = await UploadService.saveChunk({
        uploadId,
        chunkIndex,
        totalChunks,
        fileName,
        chunkBuffer
      });

      return { success: true, ...result };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  // Merge chunks after all chunks uploaded
  fastify.post('/merge', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const body = request.body as {
      uploadId: string;
      fileName: string;
      totalChunks: number;
      totalSize: number;
      expectedSha256?: string;
      folderId?: string | null;
    };

    if (!body.uploadId || !body.fileName || !body.totalChunks) {
      return reply.status(400).send({ error: '缺少必要的合并参数' });
    }

    try {
      const fileRecord = await UploadService.mergeChunks({
        uploadId: body.uploadId,
        fileName: body.fileName,
        totalChunks: body.totalChunks,
        totalSize: body.totalSize,
        expectedSha256: body.expectedSha256,
        folderId: body.folderId || null
      });

      return {
        success: true,
        file: fileRecord
      };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });

  // Direct single upload for small files
  fastify.post('/direct', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: '没有接收到文件' });
    }

    try {
      const fields = data.fields as Record<string, any>;
      const folderId = fields?.folderId?.value || fields?.folderId || null;
      const fileBuffer = await data.toBuffer();
      const fileRecord = await UploadService.directUpload(data.filename, fileBuffer, folderId);
      return { success: true, file: fileRecord };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
