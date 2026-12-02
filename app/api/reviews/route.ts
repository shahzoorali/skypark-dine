import { NextResponse } from 'next/server';
import { reviews } from '@/lib/reviews';
import { findDish } from '@/lib/dish';

const MAX_TEXT = 600;
const MAX_NAME = 40;

// Crude per-IP throttle: enough to stop a stuck button or a casual flood.
// Per-instance memory only — replace with the real store's own limits later.
const recent = new Map<string, number>();
const WINDOW_MS = 30_000;

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
  const last = recent.get(ip);
  if (last && Date.now() - last < WINDOW_MS) {
    return NextResponse.json({ error: 'Please wait a moment before sending another review.' }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  // Honeypot: a hidden field real guests never fill in.
  if (typeof body.website === 'string' && body.website) {
    return NextResponse.json({ ok: true, status: 'pending' });
  }

  const dishSlug = typeof body.dishSlug === 'string' ? body.dishSlug : '';
  const rating = Number(body.rating);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, MAX_NAME) : '';
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, MAX_TEXT) : '';

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Pick a rating from 1 to 5 stars.' }, { status: 400 });
  }
  if (!name) return NextResponse.json({ error: 'Add your first name.' }, { status: 400 });
  if (text.length < 3) return NextResponse.json({ error: 'Write a few words about the dish.' }, { status: 400 });
  if (!(await findDish(dishSlug))) {
    return NextResponse.json({ error: 'That dish is not on the menu.' }, { status: 404 });
  }

  recent.set(ip, Date.now());
  const saved = await reviews.add({ dishSlug, rating: rating as 1 | 2 | 3 | 4 | 5, name, text });
  return NextResponse.json({ ok: true, status: saved.status }, { status: 201 });
}
