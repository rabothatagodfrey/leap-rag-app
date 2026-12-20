import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex min-h-screen flex-col items-center px-5 py-8">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[560px] w-[860px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,#e4e9ff,transparent)]" />
      </div>
      <Link href="/" aria-label="Leap home">
        <Logo />
      </Link>
      <main className="flex w-full flex-1 items-center justify-center py-10">{children}</main>
    </div>
  );
}
