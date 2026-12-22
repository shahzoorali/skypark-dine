import Link from 'next/link';

export default function AdminNotFound() {
  return (
    <div className="a-page">
      <div className="a-card a-empty">
        <b>Nothing here</b>
        <p>It may have been deleted, or the link is wrong.</p>
        <p style={{ marginTop: 16 }}><Link className="a-btn" href="/owner">Go to Today</Link></p>
      </div>
    </div>
  );
}
