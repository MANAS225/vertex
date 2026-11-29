import { LandingClient } from '@/components/landing-client';
import { Footer } from '@/components/footer';

export default function LandingPage() {
  return (
    <div className="isolate flex flex-col min-h-screen bg-[var(--background)]">
      <LandingClient />
      <Footer />
    </div>
  );
}
