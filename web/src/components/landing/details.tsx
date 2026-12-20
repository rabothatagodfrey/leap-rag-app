import {
  BadgeCheck,
  FileSearch,
  GraduationCap,
  type LucideIcon,
  MessagesSquare,
  PenLine,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";
import { ArrivingList } from "@/components/arriving-list";
import { cn } from "@/lib/utils";

type Tone = "plain" | "soft" | "solid";

const events: {
  icon: LucideIcon;
  tone: Tone;
  title: string;
  label: string;
  body: string;
}[] = [
  { icon: FileSearch, tone: "plain", title: "Job checked", label: "History", body: "Junior Data Analyst at Bluegum Retail saved with a 74% fit" },
  { icon: TrendingUp, tone: "solid", title: "Fit score went up", label: "Progress", body: "74% to 86% after you finished Python with pandas" },
  { icon: PenLine, tone: "soft", title: "Resume tip", label: "Resume", body: "Say you built the sales dashboard used by 12 stores" },
  { icon: GraduationCap, tone: "plain", title: "Qualification matched", label: "NQF", body: "Your diploma (NQF 6) meets the 'relevant diploma' requirement" },
  { icon: MessagesSquare, tone: "soft", title: "Interview prep ready", label: "Interview", body: "8 likely questions for Bluegum Retail, answered from your experience" },
  { icon: BadgeCheck, tone: "plain", title: "Gap closed", label: "Study plan", body: "AWS Cloud Practitioner marked as done" },
  { icon: ShieldCheck, tone: "plain", title: "Your data, your call", label: "Privacy", body: "Old resume deleted. Wipe everything any time in Settings" },
];

const toneClass: Record<Tone, string> = {
  plain: "bg-cloud text-foreground",
  soft: "bg-accent text-accent-foreground",
  solid: "bg-gradient-to-b from-[#5b74ff] to-primary text-white shadow-[0_6px_14px_-6px_var(--primary)]",
};

function EventRow({ icon: Icon, tone, title, label, body }: (typeof events)[number]) {
  return (
    <div className="flex items-center gap-3.5 rounded-2xl border border-border bg-white px-4 py-3.5 shadow-[0_10px_30px_-18px_rgba(27,29,36,0.35)]">
      <span aria-hidden className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl", toneClass[tone])}>
        <Icon className="size-[18px]" strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="truncate text-[15px] font-bold">{title}</h3>
          <span className="shrink-0 text-xs font-medium text-muted-foreground">{label}</span>
        </div>
        <p className="truncate text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export function Details() {
  return (
    <section className="px-5 py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="min-w-0">
          <p className="text-[15px] font-medium text-muted-foreground">Leap, working for you</p>
          <h2 className="mt-3 max-w-md text-4xl font-extrabold tracking-[-0.03em] lg:text-5xl">
            Details that make it easier.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            The small things that save you time on every application, and keep
            your information safe. Point at the list to hold it still.
          </p>
        </div>

        {/* Fixed height so the page doesn't shift while items arrive. The padding gives the
            spring overshoot, highlight ring and shadows room so the edges don't clip them. */}
        <div className="-mx-2 h-[420px] min-w-0 overflow-hidden px-3 pb-6 pt-10 [mask-image:linear-gradient(to_bottom,transparent,black_14%,black_80%,transparent)] sm:-mx-4 sm:px-6">
          <ArrivingList items={events.map((e) => <EventRow key={e.title} {...e} />)} visible={5} interval={1.8} />
        </div>
      </div>
    </section>
  );
}
