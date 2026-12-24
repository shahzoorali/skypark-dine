/** Home delivery through Ownly. Only for people who aren't at a table. */
export function OwnlyLink() {
  return (
    <a className="ownly" href="https://ownly.food/app/brand/BR441812" target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/ownly.svg" alt="Ownly" width={90} height={24} />
      <span>For Home Deliveries, click here</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}
