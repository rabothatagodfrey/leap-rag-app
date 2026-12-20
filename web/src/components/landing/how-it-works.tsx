const steps = [
  {
    emoji: "📄",
    title: "Add your resume",
    body: "Upload a PDF or Word file. Leap reads your experience, skills and qualifications.",
  },
  {
    emoji: "🔗",
    title: "Paste a job link",
    body: "Any job post works. If a site won't load, paste the job text instead.",
  },
  {
    emoji: "✅",
    title: "Get your answer",
    body: "Every requirement is checked against your resume, with a fit score and a clear verdict.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 px-5 py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-2xl text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">
          Three steps. About a minute.
        </h2>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="relative rounded-[28px] bg-cloud p-7">
              <div className="flex items-center justify-between">
                <span className="text-4xl" aria-hidden>
                  {s.emoji}
                </span>
                <span className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-muted-foreground">
                  {i + 1}
                </span>
              </div>
              <h3 className="mt-8 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
