"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoaderCircle, LogOut } from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";
import { Logo } from "@/components/logo";

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function Dashboard() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    // After logging out we go to the home page instead (see onSignOut)
    if (!isPending && !session && !signingOut) router.replace("/sign-in");
  }, [isPending, session, signingOut, router]);

  if (isPending || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  const { user } = session;
  const firstName = user.name.split(" ")[0];

  async function onSignOut() {
    setSigningOut(true);
    await signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-cloud">
      <header className="border-b border-border bg-white">
        <div className="mx-auto flex h-18 max-w-5xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="Leap home">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground"
            >
              {initials(user.name) || "?"}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-semibold text-muted-foreground transition-colors hover:bg-cloud hover:text-foreground disabled:opacity-60"
            >
              {signingOut ? <LoaderCircle className="size-4 animate-spin" /> : <LogOut className="size-4" />}
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-12">
        <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Hi {firstName}</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Your checked jobs and skill gaps will show up here.
        </p>

        <section className="mt-10 rounded-[32px] border border-dashed border-input bg-white px-6 py-16 text-center">
          <span aria-hidden className="text-5xl">
            🔎
          </span>
          <h2 className="mt-5 text-2xl font-bold">No jobs checked yet</h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            Add your resume and a job link to see how well you match. Checking jobs
            arrives in the next update.
          </p>
          <button
            type="button"
            disabled
            className="mt-8 rounded-full bg-primary px-7 py-3.5 font-bold text-primary-foreground opacity-50"
          >
            Check a job
          </button>
        </section>
      </main>
    </div>
  );
}
