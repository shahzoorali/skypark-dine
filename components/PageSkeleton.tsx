/** Shown straight away while a page loads (loading.tsx files). */
export function PageSkeleton({ kind = 'list' }: { kind?: 'list' | 'dish' }) {
  return (
    <main className="app skel" aria-busy="true" aria-label="Loading">
      <div className="skel__bar"><span className="skel__line skel__line--crumb" /></div>
      {kind === 'dish' ? (
        <>
          <div className="skel__hero" />
          <div className="skel__pad">
            <span className="skel__line skel__line--title" />
            <span className="skel__line" />
            <span className="skel__line skel__line--short" />
          </div>
        </>
      ) : (
        <div className="skel__pad">
          <div className="skel__pills">{Array.from({ length: 5 }, (_, i) => <span key={i} className="skel__pill" />)}</div>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skel__row">
              <span className="skel__thumb" />
              <div className="skel__rowtext">
                <span className="skel__line skel__line--title" />
                <span className="skel__line skel__line--short" />
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
