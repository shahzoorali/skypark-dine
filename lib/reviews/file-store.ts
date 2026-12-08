import { dataFile } from '@/lib/dataDir';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { NewReview, Review, ReviewStore } from './index';

/** Dev-only store. data/ is gitignored; see the note in ./index.ts. */
const FILE = dataFile('reviews.json');

async function readAll(): Promise<Review[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, 'utf8')) as Review[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

// Serialise writes so two submissions at once cannot clobber each other.
let queue: Promise<unknown> = Promise.resolve();

export const fileStore: ReviewStore = {
  async listApproved(dishSlug) {
    const all = await readAll();
    return all
      .filter(review => review.dishSlug === dishSlug && review.status === 'approved')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async listAll() {
    return (await readAll()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  setStatus(id, status) {
    const write = queue.then(async () => {
      const all = await readAll();
      const review = all.find(r => r.id === id);
      if (!review) return false;
      review.status = status;
      await fs.writeFile(FILE, JSON.stringify(all, null, 2));
      return true;
    });
    queue = write.catch(() => undefined);
    return write;
  },

  add(input: NewReview) {
    const review: Review = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      status: process.env.REVIEWS_AUTO_APPROVE === 'true' ? 'approved' : 'pending',
    };
    const write = queue.then(async () => {
      const all = await readAll();
      all.push(review);
      await fs.mkdir(path.dirname(FILE), { recursive: true });
      await fs.writeFile(FILE, JSON.stringify(all, null, 2));
      return review;
    });
    queue = write.catch(() => undefined);
    return write;
  },
};
