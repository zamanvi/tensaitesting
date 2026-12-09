import { Metadata } from 'next';
import CvPublicClient from './CvPublicClient';
import { loadShareCv } from '@/lib/cvShare';

// A private, unlisted link: never indexed, never followed.
const robots = { index: false, follow: false, nocache: true };
const fallback: Metadata = { title: 'CV — Tensai Consultancy', robots };

// What WhatsApp, Facebook and other apps show when the CV link is shared. The picture comes from
// opengraph-image.tsx next to this file (photo, name, role and bullets in one large card); here
// are the title and the one-line description. If the link is not live the answer stays the
// generic card, so a wrong or switched-off link reveals nothing.
export async function generateMetadata({ params }: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { token } = await params;
  const cv = await loadShareCv(token);
  if (!cv) return fallback;

  const description = (cv.bullets.length
    ? cv.bullets.map(b => `• ${b}`).join('  ')
    : 'Structured CV with practical proof, checked by Tensai.').slice(0, 200);
  const title = `${cv.name}${cv.headline ? ` — ${cv.headline}` : ''} | Tensai`;

  return {
    title,
    description,
    robots,
    openGraph: { type: 'profile', siteName: 'Tensai Mobility', title, description },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function PublicCvPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <CvPublicClient token={token} />;
}
