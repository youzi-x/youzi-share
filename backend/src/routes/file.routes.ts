import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { FileService } from '../services/file.service.js';

export async function fileRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Admin: List files with pagination & search
  fastify.get('/', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const query = request.query as {
      page?: string;
      pageSize?: string;
      keyword?: string;
      extension?: string;
      sha256?: string;
    };

    const result = await FileService.listFiles({
      page: query.page ? parseInt(query.page, 10) : 1,
      pageSize: query.pageSize ? parseInt(query.pageSize, 10) : 20,
      keyword: query.keyword,
      extension: query.extension,
      sha256: query.sha256
    });

    return result;
  });

  // Admin: Delete a file
  fastify.delete('/:id', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const result = await FileService.deleteFile(id);
      return result;
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
