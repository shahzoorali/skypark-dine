/** While the sign-in is checked. Without this, the guest app's skeleton (app/loading.tsx) shows first. */
export default function Loading() {
  return <main style={{ minHeight: '100dvh' }} aria-busy="true"><span className="sr-only">Loading</span></main>;
}
