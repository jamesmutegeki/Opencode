import { StoneHouseScrollHero } from "@/components/residence/stone-house-scroll-hero";
import { PropertyIntro } from "@/components/residence/property-intro";
import { ResidenceGallery } from "@/components/residence/residence-gallery";
import { InquiryDialog } from "@/components/residence/inquiry-dialog";
import { CLOSING_LINE, CLOSING_STATEMENT } from "@/lib/residence-data";

export function HomePage() {
  return (
    <>
      <StoneHouseScrollHero />
      <main>
        <PropertyIntro />
        <ResidenceGallery />
      </main>
      <footer className="relative py-20 md:py-32 px-6 bg-background">
        <div className="max-w-4xl mx-auto text-center">
          <p className="font-heading text-3xl md:text-4xl lg:text-5xl font-medium tracking-tight">
            {CLOSING_LINE}
          </p>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground leading-relaxed">
            {CLOSING_STATEMENT}
          </p>
          <div className="mt-12">
            <InquiryDialog />
          </div>
        </div>
      </footer>
    </>
  );
}