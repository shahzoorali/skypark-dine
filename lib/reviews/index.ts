/**
 * Dish reviews.
 *
 * Storage is behind `ReviewStore` so it can move to a real database without
 * touching the UI. The only implementation today is a JSON file, which is
 * fine on a dev machine but NOT on Amplify, whose filesystem is wiped on
 * every deploy and not shared between instances. Swap in a DynamoDB (or
 * similar) store before reviews go live.
 *
 * Reviews are held as `pending` until staff approve them, unless
 * REVIEWS_AUTO_APPROVE=true (dev only). Guests only ever see approved ones.
 */

import { fileStore } from './file-store';

export interface Review {
  id: string;
  dishSlug: string;
  rating: 1 | 2 | 3 | 4 | 5;
  /** First name or nickname only — never ask guests for full names. */
  name: string;
  text: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export type NewReview = Pick<Review, 'dishSlug' | 'rating' | 'name' | 'text'>;

export interface ReviewStore {
  listApproved(dishSlug: string): Promise<Review[]>;
  add(review: NewReview): Promise<Review>;
  /** Owner dashboard: every review, newest first. */
  listAll(): Promise<Review[]>;
  setStatus(id: string, status: Review['status']): Promise<boolean>;
}

export const reviews: ReviewStore = fileStore;

export interface RatingSummary {
  average: number;
  count: number;
}

export function summarize(list: Review[]): RatingSummary | undefined {
  if (list.length === 0) return undefined;
  const total = list.reduce((sum, review) => sum + review.rating, 0);
  return { average: Math.round((total / list.length) * 10) / 10, count: list.length };
}
