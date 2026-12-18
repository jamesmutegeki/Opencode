import { InquiryDialog } from "@/components/residence/inquiry-dialog";
import { PropertyIntro } from "@/components/residence/property-intro";
import { ResidenceGallery } from "@/components/residence/residence-gallery";
import { StoneHouseScrollHero } from "@/components/residence/stone-house-scroll-hero";
import { CLOSING_LINE, CLOSING_STATEMENT } from "@/lib/residence-data";
import styles from "./home-page.module.css";

export function HomePage() {
  return (
    <>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <StoneHouseScrollHero />
      <main id="main-content">
        <PropertyIntro />
        <ResidenceGallery />
      </main>
      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <h2 className={styles.footerHeading}>{CLOSING_LINE}</h2>
          <p className={styles.footerStatement}>{CLOSING_STATEMENT}</p>
          <div className={styles.action}>
            <InquiryDialog />
          </div>
        </div>
      </footer>
    </>
  );
}
