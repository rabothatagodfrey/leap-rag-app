import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { assertSafeZip, ZipBombError } from "./zip-guard.js";

export const MAX_RESUME_BYTES = 1024 * 1024; // 1 MB: a text resume is usually 50–300 KB
const MAX_PDF_PAGES = 6;

export class ResumeError extends Error {}

type Kind = "pdf" | "docx" | "txt";

/** What the file really is, from its first bytes, not its name. */
function sniff(buf: Uint8Array): Kind | "doc" | "image" | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => buf[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "pdf"; // %PDF-
  if (starts(0x50, 0x4b, 0x03, 0x04)) return "docx"; // zip; mammoth checks it's really Word
  if (starts(0xd0, 0xcf, 0x11, 0xe0)) return "doc"; // old Word
  if (
    starts(0x89, 0x50, 0x4e, 0x47) || // PNG
    starts(0xff, 0xd8, 0xff) || // JPEG
    starts(0x47, 0x49, 0x46) || // GIF
    (starts(0x52, 0x49, 0x46, 0x46) && buf[8] === 0x57) || // WEBP
    (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) // HEIC / MP4-style
  )
    return "image";
  // Plain text: no NUL bytes in the first 4 KB and valid UTF-8
  const head = buf.subarray(0, 4096);
  if (head.includes(0)) return null;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(head);
    return "txt";
  } catch {
    return null;
  }
}

const SECTION_WORDS = [
  // English
  "experience", "work history", "employment", "career", "education", "qualification", "skills", "competenc",
  "projects", "certification", "certificate", "references", "profile", "summary", "objective", "achievements",
  "languages", "training", "internship", "volunteer", "responsibilities", "duties",
  // Afrikaans
  "ervaring", "werkervaring", "opleiding", "kwalifikasie", "vaardighede", "verwysings", "profiel", "tale",
];
// Checked one word at a time (see hasEmail): run over a whole document, a pattern like this
// slows down with the square of the text length and a crafted file could freeze the server.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const PHONE_RE = /(\+?27|0)[\s-]?\(?\d{2}\)?[\s-]?\d{3}[\s-]?\d{4}|\+\d[\d\s-]{8,14}\d/;
const YEAR_RE = /\b(19[6-9]\d|20[0-4]\d)\b/g;
const LINK_RE = /linkedin\.com|github\.com/i;

// Phrases that show up in job posts but hardly ever in a resume
const JOB_AD_PHRASES = [
  "we are looking for", "we're looking for", "the ideal candidate", "how to apply", "apply now", "apply online",
  "closing date", "job description", "about the role", "what you'll do", "what you will do", "we offer",
  "what we offer", "job type", "salary:", "employment type", "minimum requirements", "key responsibilities",
  "about us", "join our team", "successful candidate", "please submit", "send your cv",
];

/**
 * A light check that the text reads like a resume: at least two resume sections,
 * plus contact details or work/study dates. It never sends anything to the AI.
 */
const CHECK_CHARS = 30_000; // the same amount of the resume the AI reads

function hasEmail(text: string) {
  return text.split(/\s+/).some((word) => {
    if (word.length < 6 || word.length > 254 || !word.includes("@")) return false;
    return EMAIL_RE.test(word.replace(/^[(<"'[{]+|[)>"'\]},.;:!?]+$/g, ""));
  });
}

export function looksLikeResume(fullText: string) {
  const text = fullText.slice(0, CHECK_CHARS);
  const lower = text.toLowerCase();
  const sections = new Set(SECTION_WORDS.filter((w) => lower.includes(w)).map((w) => w.slice(0, 6)));
  const contact = hasEmail(text) || PHONE_RE.test(text) || LINK_RE.test(text);
  const years = new Set(text.match(YEAR_RE) ?? []).size;
  const jobAd = JOB_AD_PHRASES.filter((p) => lower.includes(p)).length;
  return {
    ok: sections.size >= 2 && (contact || years >= 2) && jobAd < 3,
    jobAd: jobAd >= 3,
    sections: sections.size,
    contact,
    years,
  };
}

/** Pulls plain text out of a PDF, Word (.docx) or text file, and checks it's a readable resume. */
export async function extractResumeText(file: File): Promise<string> {
  if (file.size === 0) throw new ResumeError("That file is empty. Choose your resume file again.");
  if (file.size > MAX_RESUME_BYTES) {
    throw new ResumeError(
      `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Resumes must be 1 MB or smaller: save it again as a PDF without large photos.`,
    );
  }
  const buf = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(buf);
  const name = file.name.toLowerCase();

  if (kind === "image") {
    throw new ResumeError("That's a picture, not a document. Upload your resume as a PDF or Word (.docx) file.");
  }
  if (kind === "doc") throw new ResumeError("Old .doc files aren't supported. Save it as .docx or PDF and try again.");
  if (!kind) throw new ResumeError("We can't open that file. Upload your resume as a PDF or Word (.docx) file.");
  if (kind === "txt" && !/\.(txt|md)$/.test(name)) {
    throw new ResumeError("That file isn't a real PDF or Word document. Export your resume as a PDF and try again.");
  }

  let text: string;
  let pages = 1;
  try {
    if (kind === "pdf") {
      const pdf = await getDocumentProxy(buf);
      pages = pdf.numPages;
      if (pages > MAX_PDF_PAGES) {
        throw new ResumeError(`That PDF has ${pages} pages. A resume should be ${MAX_PDF_PAGES} pages or fewer.`);
      }
      const { text: parts } = await extractText(pdf, { mergePages: true });
      text = Array.isArray(parts) ? parts.join("\n") : parts;
    } else if (kind === "docx") {
      try {
        assertSafeZip(buf);
      } catch (err) {
        if (err instanceof ZipBombError && err.message === "unpacks too large") {
          throw new ResumeError("That Word file unpacks to far more than a resume should. Save it as a PDF and try again.");
        }
        throw new ResumeError("We couldn't open that Word file. It may be damaged; save it as a PDF and try again.");
      }
      const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
      text = value;
    } else {
      text = new TextDecoder().decode(buf);
    }
  } catch (err) {
    if (err instanceof ResumeError) throw err;
    const msg = err instanceof Error ? err.message : "";
    if (/password/i.test(msg)) throw new ResumeError("That PDF is password-protected. Save a copy without a password and try again.");
    throw new ResumeError("We couldn't open that file. It may be damaged; save it again as a PDF and try again.");
  }

  text = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const words = text.split(/\s+/).filter((w) => /\p{L}{2,}/u.test(w)).length;
  if (text.length < 150 || words < 60 || (kind === "pdf" && text.length / pages < 120)) {
    throw new ResumeError(
      "We couldn't find readable text in that file. It looks like a scanned page or a picture saved as a PDF. Export your resume from Word or Google Docs as a PDF instead.",
    );
  }
  const check = looksLikeResume(text);
  if (check.jobAd) {
    throw new ResumeError(
      "That looks like a job post, not a resume. Upload your own resume here, then paste the job on the Check a job page.",
    );
  }
  if (!check.ok) {
    throw new ResumeError(
      "That doesn't look like a resume. We look for sections like Experience, Education and Skills, plus your contact details or work dates.",
    );
  }
  return text.slice(0, 30_000);
}
