import { describe, expect, it } from "vitest";
import { extractResumeText, looksLikeResume, MAX_RESUME_BYTES } from "../src/lib/extract-resume.js";
import { assertSafeZip, ZipBombError } from "../src/lib/zip-guard.js";
import { cleanFileName } from "../src/routes/resumes.js";
import { asFile, fixture, makeZip } from "./helpers.js";

const refuse = (file: File, message: RegExp) => expect(extractResumeText(file)).rejects.toThrow(message);

describe("resume uploads", () => {
  it("accepts a real PDF and Word resume", async () => {
    await expect(extractResumeText(asFile(fixture("resume.pdf"), "cv.pdf"))).resolves.toMatch(/experience/i);
    await expect(extractResumeText(asFile(fixture("resume.docx"), "cv.docx"))).resolves.toMatch(/experience/i);
  });

  it("refuses files over 1 MB and empty files", async () => {
    await refuse(asFile(new Uint8Array(MAX_RESUME_BYTES + 1), "big.pdf"), /1 MB or smaller/);
    await refuse(asFile(new Uint8Array(0), "empty.pdf"), /empty/);
  });

  it("checks what a file really is, not its name", async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(200).fill(1)]);
    await refuse(asFile(png, "photo-renamed.pdf"), /picture, not a document/);
    await refuse(asFile(new TextEncoder().encode("Just text pretending to be a PDF. ".repeat(20)), "fake.pdf"), /isn't a real PDF/);
    await refuse(asFile(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 1, 2, 3]), "old.doc"), /Old \.doc/);
  });

  it("refuses scanned pages and documents that aren't resumes", async () => {
    await refuse(asFile(fixture("scanned.pdf"), "scan.pdf"), /readable text/);
    await refuse(asFile(fixture("article.pdf"), "article.pdf"), /doesn't look like a resume/);
  });

  it("refuses a Word zip bomb", async () => {
    const bomb = makeZip([{ name: "word/document.xml", data: Buffer.alloc(40 * 1024 * 1024, 65) }]);
    expect(bomb.length).toBeLessThan(MAX_RESUME_BYTES);
    await refuse(asFile(bomb, "bomb.docx"), /unpacks to far more/);
  });
});

describe("zip guard", () => {
  it("passes a normal archive", () => {
    expect(() => assertSafeZip(makeZip([{ name: "a.xml", data: Buffer.from("<a/>".repeat(100)) }]))).not.toThrow();
  });
  it("stops at the budget even when a part lies about its size", () => {
    const liar = makeZip([{ name: "a.xml", data: Buffer.alloc(5 * 1024 * 1024, 65), claimedSize: 10 }]);
    expect(() => assertSafeZip(liar, 1024 * 1024)).toThrow(ZipBombError);
  });
  it("refuses something that isn't a zip", () => {
    expect(() => assertSafeZip(new Uint8Array(100))).toThrow(ZipBombError);
  });
});

describe("does it look like a resume?", () => {
  it("recognises short, all-caps, Afrikaans and developer resumes", () => {
    expect(looksLikeResume("Lerato\nlerato@gmail.com\nEducation\nBCom 2021 - 2024\nSkills\nExcel").ok).toBe(true);
    expect(looksLikeResume("THABO\nPROFILE\nWORK EXPERIENCE\nImperial 2019 - present\nQUALIFICATIONS\nMatric 2016").ok).toBe(true);
    expect(looksLikeResume("Johan\njohan@outlook.co.za\nWerkervaring\n2015 - 2025\nOpleiding\nVaardighede").ok).toBe(true);
    expect(looksLikeResume("Sipho\ngithub.com/sipho\nSummary\nProjects\nSkills\nTypeScript").ok).toBe(true);
  });
  it("spots a job post uploaded by mistake", () => {
    const post =
      "About the role\nWe are looking for an analyst.\nKey responsibilities\nThe ideal candidate\nHow to apply before the closing date. Skills: SQL. Experience.";
    expect(looksLikeResume(post)).toMatchObject({ ok: false, jobAd: true });
  });
  it("stays fast on text crafted to slow it down", () => {
    const start = performance.now();
    looksLikeResume("a@" + "a.".repeat(500_000));
    looksLikeResume("1".repeat(500_000) + "@" + "1".repeat(500_000));
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe("file names", () => {
  it("keeps normal names", () => expect(cleanFileName("Thandi CV 2026.pdf")).toBe("Thandi CV 2026.pdf"));
  it("drops folders", () => {
    expect(cleanFileName("C:\\Users\\me\\Desktop\\cv.pdf")).toBe("cv.pdf");
    expect(cleanFileName("../../etc/passwd.pdf")).toBe("passwd.pdf");
  });
  it("removes hidden direction characters (fake .pdf on an .exe)", () => expect(cleanFileName("cv\u202Efdp.exe")).toBe("cvfdp.exe"));
  it("caps the length and keeps the extension", () => {
    const n = cleanFileName("a".repeat(300) + ".docx");
    expect(n).toHaveLength(120);
    expect(n.endsWith(".docx")).toBe(true);
  });
  it("names a blank file 'Resume'", () => expect(cleanFileName("  \n ")).toBe("Resume"));
});
