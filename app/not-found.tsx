import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-title font-semibold tracking-[-0.04em]">Nothing here</h1>
      <p className="mt-2 text-muted">That page doesn’t exist, or it was removed.</p>
      <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-lg bg-accent px-5 text-sm font-semibold text-accent-ink">Back to the streams</Link>
    </main>
  );
}
