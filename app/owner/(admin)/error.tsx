'use client';

export default function AdminError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="a-page">
      <div className="a-card a-empty" role="alert">
        <b>This page didn’t load</b>
        <p>The database or PetPooja may not be answering. Nothing was changed.</p>
        <div className="a-row" style={{ justifyContent: 'center', marginTop: 16 }}>
          <button className="a-btn a-btn--main" onClick={() => retry()}>Try again</button>
          <a className="a-btn" href="/owner/health">Check system health</a>
        </div>
      </div>
    </div>
  );
}
