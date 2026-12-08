import { randomUUID } from 'node:crypto';
import { readDoc, updateDoc } from '@/lib/docStore';
import type { NewReview, Review, ReviewStore } from './index';

/** Reviews in one document (DynamoDB on Amplify, ./data locally). */
const DOC = 'reviews.json';
const readAll = () => readDoc<Review[]>(DOC, () => []);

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
    return updateDoc<Review[], boolean>(DOC, () => [], all => {
      const review = all.find(r => r.id === id);
      if (!review) return false;
      review.status = status;
      return true;
    });
  },

  add(input: NewReview) {
    const review: Review = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      status: process.env.REVIEWS_AUTO_APPROVE === 'true' ? 'approved' : 'pending',
    };
    return updateDoc<Review[], Review>(DOC, () => [], all => {
      all.push(review);
      return review;
    });
  },
};
