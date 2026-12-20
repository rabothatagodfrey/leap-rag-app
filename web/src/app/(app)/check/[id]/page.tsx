import type { Metadata } from "next";
import { CheckResult } from "@/components/app/check-result";

// Rendered on the client behind the session check, so navigation here may block briefly
export const instant = false;

export const metadata: Metadata = { title: "Your fit on Leap" };

export default function CheckPage() {
  return <CheckResult />;
}
