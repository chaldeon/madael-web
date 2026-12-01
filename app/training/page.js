import TrainingHero from '@/components/training/TrainingHero';
import AudienceStrip from '@/components/training/AudienceStrip';
import ProgramSection from '@/components/training/ProgramSection';
import TrainerSection from '@/components/training/TrainerSection';
import GallerySection from '@/components/training/GallerySection';
import TrainingCTA from '@/components/training/TrainingCTA';

// Metadata, OG image, Navbar & sitemap menyusul di Task 4.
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
