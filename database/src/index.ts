import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
export { PrismaClient, Prisma, Role } from '@prisma/client';
export type { User, Staff, Room, ExamSession } from '@prisma/client';

/** Own lifecycle at the application boundary; tests pass an isolated database URL. */
export function createDatabase(url?: string): PrismaClient {
  const connectionString = url ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  const parsed = new URL(connectionString);
  const schema = parsed.searchParams.get('schema') ?? 'public';
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 10, connectionTimeoutMillis: 15000, enableChannelBinding: parsed.searchParams.get('channel_binding') === 'require' }, { schema }) });
}
