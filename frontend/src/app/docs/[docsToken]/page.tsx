import { Metadata } from 'next';
import DocumentsClient from './DocumentsClient';

// Private link sent by Tensai staff to one employer: never indexed, never followed.
export const metadata: Metadata = {
  title: 'Documents — Tensai Consultancy',
  robots: { index: false, follow: false, nocache: true },
};

export default async function CvDocumentsPage({ params }: { params: Promise<{ docsToken: string }> }) {
  const { docsToken } = await params;
  return <DocumentsClient token={docsToken} />;
}
