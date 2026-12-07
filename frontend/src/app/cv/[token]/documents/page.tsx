import { Metadata } from 'next';
import DocumentsClient from './DocumentsClient';

// Same private, unlisted rule as the CV page: never indexed, never followed.
export const metadata: Metadata = {
  title: 'Documents — Tensai Consultancy',
  robots: { index: false, follow: false, nocache: true },
};

export default async function CvDocumentsPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <DocumentsClient token={token} />;
}
