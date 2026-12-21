import { z } from "zod";

/** Phase 1: what the job asks for, and how the candidate measures up. */
export const matchSchema = z.object({
  jobTitle: z.string().describe("The job title from the post"),
  company: z.string().describe("The hiring company, or an empty string if not stated"),
  summary: z.string().describe("Two short sentences on how well the candidate fits this job"),
  outlook: z
    .string()
    .describe(
      "One or two sentences: would a recruiter shortlist this candidate, and what most affects that? Mention any deal-breaker such as location or right to work, a required licence, or a required degree.",
    ),
  requirements: z
    .array(
      z.object({
        requirement: z.string().describe("One requirement from the job post, short, e.g. 'SQL, 2+ years'"),
        kind: z
          .enum(["skill", "experience", "qualification", "other"])
          .describe(
            "skill = a skill, tool or ability (SQL, Excel, presenting, sales); experience = years or a type of role; qualification = degree, diploma, certificate, licence; other = location, right to work, travel, etc.",
          ),
        importance: z.enum(["must", "nice"]).describe("must = required, nice = advantageous / nice to have"),
        status: z.enum(["match", "partial", "gap"]),
        proof: z
          .enum(["proven", "used", "listed", "missing"])
          .describe(
            "How strong the resume's proof is. proven = used at work with a stated result; used = used at work or in real projects, no result given; listed = only named in a skills list, a course or a summary; missing = not there.",
          ),
        evidence: z
          .string()
          .describe("What in the resume shows this, in a few words. For a gap, say what is missing."),
        dealBreaker: z
          .boolean()
          .describe(
            "true only if NOT meeting this would usually get an application rejected at screening: location or right to work, a legally required licence or registration, an explicitly required degree, or experience far below the minimum. Learnable skills and tools are false.",
          ),
      }),
    )
    .min(1)
    .max(12),
  experience: z
    .object({
      level: z
        .number()
        .int()
        .min(0)
        .max(4)
        .describe(
          "0 = no relevant work; 1 = little, only loosely related; 2 = related work but below the level or years asked; 3 = similar work at the level asked; 4 = the same kind of work above the level asked",
        ),
      reason: z.string().describe("One sentence explaining the level"),
      carriesOver: z
        .array(
          z.object({
            fromWork: z.string().describe("Something the candidate actually did, in a few words"),
            forJob: z.string().describe("The part of the new job it prepares them for, in a few words"),
          }),
        )
        .max(4)
        .describe("Work that adapts to this job, even where the post uses different words or tools"),
    })
    .describe("Relevant roles, years, level and industry"),
  impact: z
    .object({
      level: z
        .number()
        .int()
        .min(0)
        .max(4)
        .describe(
          "0 = no results at all, only duties; 1 = vague claims ('improved efficiency'); 2 = a few concrete outcomes; 3 = several measurable results; 4 = strong measurable results that matter for this job",
        ),
      reason: z.string().describe("One sentence explaining the level"),
      examples: z.array(z.string()).max(3).describe("The strongest results in the resume, a few words each. Empty if none."),
    })
    .describe("Results the candidate achieved: numbers, outcomes, improvements, awards"),
});

/** Phase 2: what to do next. */
export const extrasSchema = z.object({
  resume: z
    .object({
      summary: z
        .string()
        .describe("A 2 to 3 line profile for the top of the resume, aimed at this job, using only facts from the resume"),
      bullets: z
        .array(
          z.object({
            before: z.string().describe("A line from the resume, as written (shortened if long)"),
            after: z
              .string()
              .describe("A stronger version that leads with the skill and the result. Only facts from the resume; never invent numbers."),
            addNumber: z
              .string()
              .describe("If a number would make it stronger but the resume has none, what to add, e.g. 'how many stores' or 'hours saved per week'. Empty string if not needed."),
          }),
        )
        .max(5),
      keywords: z
        .array(
          z.object({
            word: z.string().describe("A word or phrase from the job post"),
            youHave: z.string().describe("Where the resume shows this under a different name, a few words"),
          }),
        )
        .max(8)
        .describe("Words from the post for skills the candidate really has but describes differently. Never list skills they lack."),
      layout: z
        .array(z.string())
        .max(4)
        .describe("Changes to order, length or sections for this job, one short sentence each"),
      local: z
        .array(z.string())
        .max(3)
        .describe("South African resume tips that apply to this resume, e.g. remove the ID number, add a driver's licence, state the NQF level. Empty if none apply."),
    })
    .describe("How to make the resume stand out for this job"),
  studyPlan: z
    .array(
      z.object({
        skill: z.string().describe("The missing or partial requirement"),
        why: z.string().describe("Why it matters for this job, one sentence"),
        weeks: z.number().int().min(1).max(12).describe("Realistic weeks to get job-ready"),
        steps: z
          .array(
            z.object({
              title: z.string(),
              type: z.enum(["course", "project", "certificate", "reading", "practice"]),
              resource: z.string().describe("Name of a well-known free resource. No URLs."),
            }),
          )
          .min(1)
          .max(3),
      }),
    )
    .max(6),
  interviewQuestions: z
    .array(
      z.object({
        question: z.string(),
        why: z.string().describe("Why they would ask it, one sentence"),
        answerHint: z.string().describe("How to answer using the candidate's own experience"),
      }),
    )
    .min(3)
    .max(8),
  askThem: z.array(z.string()).min(2).max(4).describe("Good questions to ask the interviewer"),
});

export type Match = z.infer<typeof matchSchema>;
export type Extras = z.infer<typeof extrasSchema>;
/** Chance breakdown, each 0 to 100. Worked out by the app from the match, not by the AI. */
export type Breakdown = { skills: number; experience: number; impact: number };
export type AnalysisResult = { match?: Match; extras?: Extras; breakdown?: Breakdown };
export type Verdict = "apply" | "apply_with_gaps" | "worth_a_try" | "not_yet";
