import type { Metadata } from "next";
import { SettingsView } from "@/components/app/settings-view";

// Rendered on the client behind the session check, so navigation here may block briefly
export const instant = false;

export const metadata: Metadata = { title: "Settings on Leap" };

export default function SettingsPage() {
  return <SettingsView />;
}
