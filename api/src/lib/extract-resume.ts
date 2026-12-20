import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";

export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export class ResumeError extends Error {}

/** Pulls plain text out of a PDF, Word (.docx) or text file. */
export async function extractResumeText(file: File): Promise<string> {
  if (file.size > MAX_RESUME_BYTES) throw new ResumeError("That file is over 5 MB. Upload a smaller PDF or Word file.");
  const name = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());

  let text: string;
  if (name.endsWith(".pdf") || file.type === "application/pdf") {
    const pdf = await getDocumentProxy(buf);
    const { text: pages } = await extractText(pdf, { mergePages: true });
    text = Array.isArray(pages) ? pages.join("\n") : pages;
  } else if (name.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
    text = value;
  } else if (name.endsWith(".txt") || name.endsWith(".md")) {
    text = new TextDecoder().decode(buf);
  } else if (name.endsWith(".doc")) {
    throw new ResumeError("Old .doc files aren't supported. Save it as .docx or PDF and try again.");
  } else {
    throw new ResumeError("Upload a PDF or Word (.docx) file.");
  }

  text = text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 150) {
    throw new ResumeError(
      "We couldn't read much text from that file. If it's a scanned image, export it from Word or Google Docs as a PDF instead.",
    );
  }
  return text.slice(0, 30_000);
}
