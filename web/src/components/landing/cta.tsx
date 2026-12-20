import Link from "next/link";
import { LogoMark } from "@/components/logo";

export function Cta() {
  return (
    <section className="px-5 pb-20 pt-4">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-primary px-6 py-16 text-center text-primary-foreground sm:py-20">
        <LogoMark className="mx-auto size-14 [&_rect]:fill-white/15" />
        <h2 className="mx-auto mt-6 max-w-2xl text-4xl font-black tracking-[-0.03em] sm:text-6xl">
          Your next job is closer than you think.
        </h2>
        <p className="mx-auto mt-5 max-w-md text-lg text-white/80">
          Check your first job post in about a minute.
        </p>
        <Link
          href="/sign-up"
          className="mt-9 inline-block rounded-full bg-white px-8 py-4 text-[17px] font-bold text-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
        >
          Check my resume for free
        </Link>
      </div>
    </section>
  );
}
