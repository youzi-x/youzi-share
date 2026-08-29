import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { SettingsService } from '../services/settings.service.js';

export async function settingsRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Public: Get basic site info
  fastify.get('/public', async (request, reply) => {
    try {
      const settings = await SettingsService.getSettings();
      return {
        site_name: settings.site_name,
        site_description: settings.site_description,
        site_logo: settings.site_logo,
        site_domain: settings.site_domain
      };
    } catch (err) {
      return reply.status(500).send({ error: (err as Error).message });
    }
  });

  // Admin: Get all settings
  fastify.get('/admin', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      const settings = await SettingsService.getSettings();
      return settings;
    } catch (err) {
      return reply.status(500).send({ error: (err as Error).message });
    }
  });

  // Admin: Update settings
  fastify.put('/admin', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const body = request.body as any;
    try {
      await SettingsService.updateSettings(body);
      const updated = await SettingsService.getSettings();
      return { success: true, settings: updated };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
