import { ArrivingList } from "@/components/arriving-list";

const details = [
  { emoji: "🗂️", tint: "bg-[#eef1ff]", title: "Every role in one place", body: "Your past checks are saved, so you can compare jobs and come back any time." },
  { emoji: "📈", tint: "bg-[#e6f7ef]", title: "Watch your score grow", body: "Mark gaps as learning or done and see how close you are to each role." },
  { emoji: "✍️", tint: "bg-[#fff4de]", title: "Honest resume tips", body: "Better wording for experience you really have. Leap never invents skills." },
  { emoji: "🇿🇦", tint: "bg-[#e6f7ef]", title: "Made for South Africa", body: "Understands NQF levels, learnerships and local job boards." },
  { emoji: "🔒", tint: "bg-[#ffecea]", title: "Your resume stays yours", body: "Never sold or used to train AI. Delete everything with one click." },
  { emoji: "⚡", tint: "bg-[#fff4de]", title: "Answers in about a minute", body: "No forms to fill in. Upload, paste, done." },
];

function DetailCard({ emoji, tint, title, body }: (typeof details)[number]) {
  return (
    <div className="flex items-center gap-4 rounded-3xl border border-border bg-white p-4 pr-6 shadow-[0_8px_24px_-16px_rgba(27,29,36,0.25)] sm:p-5">
      <span
        aria-hidden
        className={`flex size-14 shrink-0 items-center justify-center rounded-2xl text-[28px] ${tint}`}
      >
        {emoji}
      </span>
      <div className="min-w-0">
        <h3 className="text-lg font-bold leading-snug">{title}</h3>
        <p className="mt-0.5 leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

export function Details() {
  return (
    <section className="px-5 py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <h2 className="max-w-md text-4xl font-extrabold tracking-[-0.03em] lg:text-5xl">
            Details that make it easier.
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            The small things that save you time on every application, and keep
            your information safe.
          </p>
        </div>
        {/* Fixed height so the page doesn't shift as cards of different heights arrive */}
        <div className="h-[470px] overflow-hidden rounded-[36px] bg-cloud p-3 sm:h-[450px] sm:p-5">
          <div className="h-full [mask-image:linear-gradient(to_bottom,black_78%,transparent)]">
            <ArrivingList
              items={details.map((d) => <DetailCard key={d.title} {...d} />)}
              visible={5}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
