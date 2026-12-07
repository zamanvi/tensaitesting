import { Metadata } from 'next';
import MobilityCvList from './MobilityCvList';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.tensaiconsultancy.com';
const title = 'Skilled Worker Mobility — Tensai';
const description = 'Skilled worker profiles with video portfolios and career guidance, by Tensai Consultancy.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE_URL}/mobility` },
};

export default function MobilityPage() {
  return <MobilityCvList />;
}
