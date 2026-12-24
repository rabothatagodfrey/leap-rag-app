"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { LoaderCircle, LogOut, Plus, Settings } from "lucide-react";
import { SWRConfig } from "swr";
import { signOut, useSession } from "@/lib/auth-client";
import { fetcher } from "@/lib/api";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/resumes", label: "Resumes" },
];

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "?"
  );
}

function UserMenu({ name, email }: { name: string; email: string }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function logOut() {
    setLeaving(true);
    sessionStorage.setItem("leap-logging-out", "1");
    await signOut();
    // A full page load, not a client-side move: it wipes every form, cached page and piece of
    // account data held in memory, so the log-in boxes start empty for the next person.
    window.location.replace("/sign-in");
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Account menu"
        className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground transition-transform hover:scale-105"
      >
        {initials(name)}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 z-50 w-60 origin-top-right rounded-2xl border border-border bg-white p-2 shadow-[0_20px_50px_-20px_rgba(27,29,36,0.35)]"
          >
            <div className="px-3 py-2">
              <p className="truncate font-semibold">{name}</p>
              <p className="truncate text-sm text-muted-foreground">{email}</p>
            </div>
            <div className="my-1 h-px bg-border" />
            <Link
              href="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[15px] font-medium hover:bg-cloud"
            >
              <Settings className="size-4 text-muted-foreground" /> Settings
            </Link>
            <button
              type="button"
              onClick={logOut}
              disabled={leaving}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[15px] font-medium hover:bg-cloud disabled:opacity-60"
            >
              {leaving ? <LoaderCircle className="size-4 animate-spin" /> : <LogOut className="size-4 text-muted-foreground" />}
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending || session) return;
    const leaving = sessionStorage.getItem("leap-logging-out");
    sessionStorage.removeItem("leap-logging-out");
    if (!leaving) router.replace("/sign-in");
  }, [isPending, session, router]);

  if (isPending || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cloud">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  return (
    <SWRConfig value={{ fetcher, revalidateOnFocus: true }}>
      <div className="min-h-screen bg-cloud">
        <header className="sticky top-0 z-40 border-b border-border bg-white/85 backdrop-blur-xl">
          <div className="mx-auto flex h-18 max-w-5xl items-center justify-between gap-4 px-5 py-3.5">
            <div className="flex items-center gap-8">
              <Link href="/dashboard" aria-label="Leap dashboard">
                <Logo />
              </Link>
              <nav className="hidden items-center gap-1 sm:flex">
                {nav.map((n) => {
                  const active = pathname.startsWith(n.href);
                  return (
                    <Link
                      key={n.href}
                      href={n.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-full px-4 py-2 text-[15px] font-semibold transition-colors",
                        active ? "bg-cloud text-foreground" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {n.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/check/new"
                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-[15px] font-bold text-primary-foreground transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Plus className="size-4" strokeWidth={2.5} />
                <span>Check a job</span>
              </Link>
              <UserMenu name={session.user.name} email={session.user.email} />
            </div>
          </div>
          <nav className="flex gap-1 px-5 pb-2 sm:hidden">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "rounded-full px-4 py-1.5 text-sm font-semibold",
                  pathname.startsWith(n.href) ? "bg-cloud" : "text-muted-foreground",
                )}
              >
                {n.label}
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-5 py-10 sm:py-12">{children}</main>
      </div>
    </SWRConfig>
  );
}
