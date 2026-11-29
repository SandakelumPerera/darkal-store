import 'server-only';
import type { NextRequest } from 'next/server';
import AdminUser from '@/models/AdminUser';
import { readAdminSession } from '@/lib/admin-auth';
import { hashAdminPassword, verifyAdminPassword } from '@/lib/admin-password';

async function connectAdminDB() {
  const { default: connectDB } = await import('@/lib/mongodb');
  await connectDB();
}

export async function bootstrapAdminOwner() {
  await connectAdminDB();
  await AdminUser.init();
  if (await AdminUser.countDocuments({}) !== 0) return;
  const username = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password) throw new Error('Initial admin owner is not configured.');
  try {
    // A reserved ID makes concurrent first logins create at most one bootstrap owner.
    await AdminUser.create({ _id: '000000000000000000000001', username,
      passwordHash: await hashAdminPassword(password), role: 'OWNER', tokenVersion: 0, isActive: true });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 11000)) throw error;
  }
}

export async function authenticateAdmin(username: string, password: string) {
  if (!username.trim() || username.length > 128 || !password || new TextEncoder().encode(password).byteLength > 1024) return null;
  await bootstrapAdminOwner();
  const user = await AdminUser.findOne({ username: username.trim().toLowerCase(), isActive: true }).select('+passwordHash');
  if (!user || !await verifyAdminPassword(password, user.passwordHash)) return null;
  // Do not issue a stale session if a password change/deactivation raced verification.
  return AdminUser.findOneAndUpdate({ _id: user._id, isActive: true, tokenVersion: user.tokenVersion,
    passwordHash: user.passwordHash }, { $set: { lastLoginAt: new Date() } }, { returnDocument: 'after' });
}

export async function getAdminUser(request: NextRequest) {
  const session = await readAdminSession(request);
  if (!session) return null;
  await connectAdminDB();
  return AdminUser.findOne({ _id: session.id, tokenVersion: session.tokenVersion, isActive: true });
}

export async function isAdminRequest(request: NextRequest) {
  try { return (await getAdminUser(request)) !== null; } catch { return false; }
}
