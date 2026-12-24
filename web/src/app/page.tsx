import { Nav } from "@/components/landing/nav";
import { Hero } from "@/components/landing/hero";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Paths } from "@/components/landing/paths";
import { Details } from "@/components/landing/details";
import { Faq } from "@/components/landing/faq";
import { Cta } from "@/components/landing/cta";
import { Footer } from "@/components/landing/footer";
import { AccountDeletedNotice } from "@/components/landing/account-deleted-notice";

export default function Home() {
  return (
    <>
      <AccountDeletedNotice />
      <Nav />
      <main className="flex-1">
        <Hero />
        <HowItWorks />
        <Paths />
        <Details />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}
