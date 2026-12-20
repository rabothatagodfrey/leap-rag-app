import Link from "next/link";
import { MatchDemo } from "./match-demo";
import { Ink, InkHeadline } from "@/components/ink-headline";

export function Hero() {
  return (
    <section className="relative overflow-hidden px-5 pb-16 pt-20 sm:pb-20 sm:pt-28">
      {/* soft background blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-24 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#e4e9ff,transparent)]" />
        <div className="absolute right-[8%] top-[45%] h-64 w-64 rounded-full bg-[radial-gradient(closest-side,#fff1d6,transparent)]" />
      </div>

      <div className="mx-auto max-w-3xl text-center">
        <InkHeadline className="text-[44px] font-black leading-[1.08] tracking-[-0.035em] sm:text-7xl">
          See if you <Ink mark="circle">fit</Ink> the role{" "}
          <Ink mark="underline">before you apply</Ink>.
        </InkHeadline>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl">
          Add your resume and a job link. Leap checks every requirement against
          your experience, shows what&apos;s missing, and helps you close the
          gap or get ready for the interview.
        </p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/sign-up"
            className="w-full rounded-full bg-primary px-8 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-10px_var(--primary)] transition-transform hover:scale-[1.03] active:scale-[0.98] sm:w-auto"
          >
            Check my resume for free
          </Link>
          <a
            href="#how-it-works"
            className="w-full rounded-full px-6 py-4 text-[17px] font-semibold transition-colors hover:bg-cloud sm:w-auto"
          >
            See how it works
          </a>
        </div>
      </div>

      <div className="mt-16">
        <MatchDemo />
      </div>
    </section>
  );
}
