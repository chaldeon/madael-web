import TrainingHero from '@/components/training/TrainingHero';
import AudienceStrip from '@/components/training/AudienceStrip';
import ProgramSection from '@/components/training/ProgramSection';
import TrainerSection from '@/components/training/TrainerSection';
import GallerySection from '@/components/training/GallerySection';
import TrainingCTA from '@/components/training/TrainingCTA';

const DESCRIPTION =
  'Training, workshop, seminar, dan webinar HR dari Madael Consult untuk perusahaan, sekolah, kampus, dan individu.';

export const metadata = {
  title: 'Training & Workshop HR',
  description: DESCRIPTION,
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'Madael Consult',
    title: 'Training & Workshop HR | Madael Consult',
    description: DESCRIPTION,
    url: '/training',
    images: [{ url: '/training/og-training.jpg', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Training & Workshop HR | Madael Consult',
    description: DESCRIPTION,
    images: ['/training/og-training.jpg'],
  },
};

export default function TrainingPage() {
  return (
    <>
      <TrainingHero />
      <AudienceStrip />
      <ProgramSection />
      <TrainerSection />
      <GallerySection />
      <TrainingCTA />
    </>
  );
}
