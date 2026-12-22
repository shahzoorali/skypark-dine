export default function Loading() {
  return (
    <div className="a-page" role="status" aria-label="Loading">
      <div className="a-skel" style={{ height: 34, width: 220 }} />
      <div className="a-skel" style={{ height: 96 }} />
      <div className="a-skel" style={{ height: 320 }} />
    </div>
  );
}
