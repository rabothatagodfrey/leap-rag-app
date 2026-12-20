const details = [
  { emoji: "🗂️", title: "Every role in one place", body: "Your past checks are saved, so you can compare jobs and come back any time." },
  { emoji: "📈", title: "Watch your score grow", body: "Mark gaps as learning or done and see how close you are to each role." },
  { emoji: "✍️", title: "Honest CV tips", body: "Better wording for experience you really have. Leap never invents skills." },
  { emoji: "🇿🇦", title: "Made for South Africa", body: "Understands NQF levels, learnerships and local job boards." },
  { emoji: "🔒", title: "Your CV stays yours", body: "Never sold or used to train AI. Delete everything with one click." },
  { emoji: "⚡", title: "Answers in about a minute", body: "No forms to fill in. Upload, paste, done." },
];

export function Details() {
  return (
    <section className="px-5 py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
          Details that make it easier.
        </h2>
        <div className="mt-12 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {details.map((d) => (
            <div key={d.title}>
              <span
                aria-hidden
                className="flex size-14 items-center justify-center rounded-2xl bg-cloud text-[28px]"
              >
                {d.emoji}
              </span>
              <h3 className="mt-5 text-xl font-bold">{d.title}</h3>
              <p className="mt-2 max-w-sm leading-relaxed text-muted-foreground">{d.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
