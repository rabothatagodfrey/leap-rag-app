import Link from "next/link";
import { Logo } from "@/components/logo";

export function Footer() {
  return (
    <footer className="border-t border-border px-5 py-12">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo />
          <p className="mt-3 text-sm text-muted-foreground">Made in South Africa.</p>
        </div>
        <ul className="flex flex-wrap gap-x-8 gap-y-3 text-[15px] font-medium text-muted-foreground">
          <li><a href="#how-it-works" className="hover:text-foreground">How it works</a></li>
          <li><a href="#faq" className="hover:text-foreground">FAQ</a></li>
          <li><Link href="/sign-in" className="hover:text-foreground">Log in</Link></li>
          <li><Link href="/sign-up" className="hover:text-foreground">Get started</Link></li>
        </ul>
      </div>
      <p className="mx-auto mt-10 max-w-6xl text-sm text-muted-foreground">
        © {new Date().getFullYear()} Leap
      </p>
    </footer>
  );
}
