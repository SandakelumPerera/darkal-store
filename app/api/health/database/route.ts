// src/app/api/health/database/route.ts
import { connection, NextResponse } from 'next/server';
import connectDB from '@/lib/mongodb';

export async function GET() {
  await connection();
  try {
    const mongoose = await connectDB();
    const db = mongoose.connection.db;

    if (!db) {
      throw new Error('Database connection is unavailable');
    }

    await db.command({ ping: 1 });

    return NextResponse.json(
      { ok: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('Database health check failed:', error);

    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
