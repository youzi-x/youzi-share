import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

// Handle BigInt serialization in JSON responses
(BigInt.prototype as any).toJSON = function () {
  return Number(this);
};
