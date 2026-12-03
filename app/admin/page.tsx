import type { Metadata } from 'next';
import StreamsAdmin from './StreamsAdmin';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <StreamsAdmin />;
}
