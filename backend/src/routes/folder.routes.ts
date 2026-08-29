import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { FolderService } from '../services/folder.service.js';

export async function folderRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Create folder
  fastify.post('/', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { name, parentId } = (request.body as any) || {};
    try {
      const folder = await FolderService.createFolder(name, parentId);
      return { success: true, folder };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // Get folder contents (breadcrumbs, subfolders, files)
  fastify.get('/contents', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const query = request.query as {
      folderId?: string;
      keyword?: string;
    };

    try {
      const contents = await FolderService.listFolderContents({
        folderId: query.folderId || null,
        keyword: query.keyword
      });
      return contents;
    } catch (err: any) {
      return reply.status(500).send({ error: err.message });
    }
  });

  // Get all folders list (for move modal)
  fastify.get('/tree', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    try {
      const list = await FolderService.getAllFolders();
      return { list };
    } catch (err: any) {
      return reply.status(500).send({ error: err.message });
    }
  });

  // Rename folder
  fastify.put('/:id', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const { name } = (request.body as any) || {};

    try {
      const folder = await FolderService.renameFolder(id, name);
      return { success: true, folder };
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // Delete folder
  fastify.delete('/:id', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const result = await FolderService.deleteFolder(id);
      return result;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // Move files to folder
  fastify.post('/move-files', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { fileIds, targetFolderId } = (request.body as any) || {};

    try {
      const result = await FolderService.moveFiles(fileIds, targetFolderId || null);
      return result;
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });
}
