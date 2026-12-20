import type { Metadata } from "next";
import { NewCheck } from "@/components/app/new-check";

// Rendered on the client behind the session check, so navigation here may block briefly
export const instant = false;

export const metadata: Metadata = { title: "Check a job on Leap" };

export default function NewCheckPage() {
  return <NewCheck />;
}
