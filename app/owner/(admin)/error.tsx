'use client';

import { useEffect } from 'react';

export default function AdminError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  // Screens left on (live tables) must come back without a tap.
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) retry(); }, 10_000); return () => clearInterval(t); }, [retry]);
  return (
    <div className="a-page">
      <div className="a-card a-empty" role="alert">
        <b>This page didn’t load</b>
        <p>The database or PetPooja may not be answering. It tries again by itself every 10 seconds.</p>
        <div className="a-row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="a-btn a-btn--main" onClick={() => retry()}>Try again</button>
          <a className="a-btn" href="/owner/health">Check system health</a>
        </div>
      </div>
    </div>
  );
}
