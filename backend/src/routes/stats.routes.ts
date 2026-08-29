import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { StatsService } from '../services/stats.service.js';

export async function statsRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Admin: Get dashboard overview statistics
  fastify.get('/dashboard', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      const stats = await StatsService.getDashboardStats();
      return stats;
    } catch (err) {
      return reply.status(500).send({ error: (err as Error).message });
    }
  });

  // Admin: Get download logs with search and pagination
  fastify.get('/logs', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const query = request.query as {
      page?: string;
      pageSize?: string;
      keyword?: string;
    };

    try {
      const logs = await StatsService.getDownloadLogs(
        query.page ? parseInt(query.page, 10) : 1,
        query.pageSize ? parseInt(query.pageSize, 10) : 20,
        query.keyword
      );
      return logs;
    } catch (err) {
      return reply.status(500).send({ error: (err as Error).message });
    }
  });
}
