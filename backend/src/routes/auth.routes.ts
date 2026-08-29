import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { AuthService } from '../services/auth.service.js';

export async function authRoutes(fastify: FastifyInstance, options: FastifyPluginOptions) {
  // Login
  fastify.post('/login', async (request, reply) => {
    const { username, password } = (request.body as any) || {};
    if (!username || !password) {
      return reply.status(400).send({ error: '请输入用户名和密码' });
    }

    try {
      const clientIp = (request.headers['x-forwarded-for'] as string) || request.ip || '';
      const admin = await AuthService.login(username, password, clientIp);

      // Generate JWT token
      const token = fastify.jwt.sign(
        { id: admin.id, username: admin.username },
        { expiresIn: '7d' }
      );

      // Set HttpOnly Cookie
      reply.setCookie('token', token, {
        path: '/',
        httpOnly: true,
        secure: false, // will work behind reverse proxy
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60
      });

      return {
        success: true,
        token,
        admin: {
          id: admin.id,
          username: admin.username
        }
      };
    } catch (err) {
      return reply.status(401).send({ error: (err as Error).message });
    }
  });

  // Logout
  fastify.post('/logout', async (request, reply) => {
    reply.clearCookie('token', { path: '/' });
    return { success: true, message: '已安全退出' };
  });

  // Get current user info
  fastify.get('/me', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    return { user: (request as any).user };
  });

  // Change password
  fastify.post('/change-password', {
    preHandler: [fastify.authenticate]
  }, async (request, reply) => {
    const { oldPassword, newPassword } = (request.body as any) || {};
    const userId = (request as any).user.id;

    try {
      await AuthService.changePassword(userId, oldPassword, newPassword);
      return { success: true, message: '密码修改成功，请重新登录' };
    } catch (err) {
      return reply.status(400).send({ error: (err as Error).message });
    }
  });
}
