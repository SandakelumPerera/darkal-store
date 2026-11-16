import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';

type Context = { params: Promise<{ filename: string }> };

const contentTypes: Record<string, string> = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.avif': 'image/avif',
};

export async function GET(_request: Request, { params }: Context) {
  const { filename } = await params;
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) return new NextResponse(null, { status: 404 });
  const extension = path.extname(filename).toLowerCase();
  if (!contentTypes[extension]) return new NextResponse(null, { status: 404 });
  try {
    const image = await readFile(path.join(process.cwd(), 'app', 'assets', filename));
    return new NextResponse(image, {
      headers: { 'Content-Type': contentTypes[extension], 'Cache-Control': 'public, max-age=31536000, immutable' },
    });
  } catch {
    return new NextResponse(null, { status: 404 });
  }
}
