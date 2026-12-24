"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, X } from "lucide-react";

// Remembered outside React so a second run of the effect (React does this in development) still sees it
let pending: boolean | null = null;

/** Shows a short confirmation after someone deletes their account (they land on /?account=deleted). */
export function AccountDeletedNotice() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (pending === null) pending = url.searchParams.get("account") === "deleted";
    if (!pending) return;
    if (url.searchParams.has("account")) {
      url.searchParams.delete("account");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    const open = setTimeout(() => {
      pending = false;
      setShow(true);
    }, 0);
    const close = setTimeout(() => setShow(false), 8000);
    return () => {
      clearTimeout(open);
      clearTimeout(close);
    };
  }, []);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          className="fixed inset-x-4 top-20 z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-mint/40 bg-white px-4 py-3.5 shadow-[0_20px_50px_-20px_rgba(27,29,36,0.35)]"
        >
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#0f7a4c]" />
          <p className="flex-1 text-sm">
            <span className="font-bold">Your account has been deleted.</span> Everything in it is gone. Thanks for trying
            Leap.
          </p>
          <button
            type="button"
            onClick={() => setShow(false)}
            aria-label="Close"
            className="rounded-full p-1 text-muted-foreground hover:bg-cloud"
          >
            <X className="size-4" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
