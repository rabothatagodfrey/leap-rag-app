import { Suspense } from "react";
import { LoaderCircle } from "lucide-react";
import { AppShell } from "@/components/app/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    // The shell reads the URL (active nav, page params), which needs a Suspense boundary
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-cloud">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      }
    >
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
