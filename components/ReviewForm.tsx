'use client';

import { useState } from 'react';

type State =
  | { kind: 'closed' }
  | { kind: 'open'; error?: string; sending?: boolean }
  | { kind: 'done'; published: boolean };

export function ReviewForm({ dishSlug, dishName }: { dishSlug: string; dishName: string }) {
  const [state, setState] = useState<State>({ kind: 'closed' });
  const [rating, setRating] = useState(0);

  if (state.kind === 'closed') {
    return (
      <button type="button" className="btn-outline" onClick={() => setState({ kind: 'open' })}>
        Write a review
      </button>
    );
  }

  if (state.kind === 'done') {
    return (
      <p className="review-form__done" role="status">
        {state.published
          ? 'Thanks! Your review is up.'
          : 'Thanks! Our team will check your review and it will appear here shortly.'}
      </p>
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (rating === 0) {
      setState({ kind: 'open', error: 'Tap a star to rate the dish.' });
      return;
    }
    const form = new FormData(event.currentTarget);
    setState({ kind: 'open', sending: true });
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dishSlug,
          rating,
          name: form.get('name'),
          text: form.get('text'),
          website: form.get('website'),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setState({ kind: 'open', error: result.error ?? 'Something went wrong. Please try again.' });
        return;
      }
      setState({ kind: 'done', published: result.status === 'approved' });
    } catch {
      setState({ kind: 'open', error: 'No connection. Please try again.' });
    }
  }

  return (
    <form className="review-form" onSubmit={submit} noValidate>
      <fieldset className="review-form__stars">
        <legend>How was the {dishName}?</legend>
        {[1, 2, 3, 4, 5].map(value => (
          <button
            key={value}
            type="button"
            className="star-btn"
            aria-pressed={rating >= value}
            aria-label={`${value} star${value > 1 ? 's' : ''}`}
            onClick={() => setRating(value)}
          >
            ★
          </button>
        ))}
      </fieldset>

      <label className="field">
        <span>Your first name</span>
        <input name="name" maxLength={40} autoComplete="given-name" required />
      </label>

      <label className="field">
        <span>Your review</span>
        <textarea name="text" rows={3} maxLength={600} required placeholder="What did you like? Anything we should know?" />
      </label>

      {/* Honeypot — hidden from people, irresistible to bots. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="sr-only" aria-hidden="true" />

      {state.error ? <p className="review-form__error" role="alert">{state.error}</p> : null}

      <button type="submit" className="btn-primary" disabled={state.sending}>
        {state.sending ? 'Sending…' : 'Post review'}
      </button>
    </form>
  );
}
