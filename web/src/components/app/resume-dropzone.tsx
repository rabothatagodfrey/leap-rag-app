"use client";

import { useRef, useState } from "react";
import { FileUp, LoaderCircle } from "lucide-react";
import { apiUpload, ApiError } from "@/lib/api";
import type { Resume } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_BYTES = 1024 * 1024; // same 1 MB limit as the API
const ALLOWED = /\.(pdf|docx|txt)$/i;

/** A quick check before uploading, so people don't wait for an upload that will be refused. */
function preCheck(file: File): string | null {
  if (/\.(png|jpe?g|gif|webp|heic|bmp|tiff?)$/i.test(file.name) || file.type.startsWith("image/")) {
    return "That's a picture, not a document. Upload your resume as a PDF or Word (.docx) file.";
  }
  if (/\.doc$/i.test(file.name)) return "Old .doc files aren't supported. Save it as .docx or PDF and try again.";
  if (!ALLOWED.test(file.name)) return "Upload your resume as a PDF or Word (.docx) file.";
  if (file.size === 0) return "That file is empty. Choose your resume file again.";
  if (file.size > MAX_BYTES) {
    return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Resumes must be 1 MB or smaller: save it again as a PDF without large photos.`;
  }
  return null;
}

/** Drag-and-drop or click to upload a resume. Calls onUploaded with the saved resume. */
export function ResumeDropzone({ onUploaded, compact }: { onUploaded: (r: Resume) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    const problem = preCheck(file);
    if (problem) {
      setError(problem);
      if (input.current) input.current.value = "";
      return;
    }
    setUploading(file.name);
    try {
      const { resume } = await apiUpload<{ resume: Resume }>("/resumes", file);
      onUploaded(resume);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed. Try again.");
    } finally {
      setUploading(null);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          upload(e.dataTransfer.files[0]);
        }}
        disabled={uploading !== null}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed text-center transition-colors",
          compact ? "px-5 py-5" : "px-6 py-10",
          over ? "border-primary bg-accent" : "border-input bg-cloud/60 hover:border-primary/50 hover:bg-accent/60",
        )}
      >
        {uploading ? (
          <>
            <LoaderCircle className="size-6 animate-spin text-primary" />
            <span className="font-semibold">Reading {uploading}…</span>
          </>
        ) : (
          <>
            <FileUp className="size-6 text-primary" />
            <span className="font-semibold">{compact ? "Upload another resume" : "Drop your resume here, or click to choose"}</span>
            {!compact && <span className="text-sm text-muted-foreground">PDF or Word (.docx), up to 1 MB</span>}
          </>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        className="sr-only"
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-coral/10 px-4 py-3 text-sm font-medium text-[#c42d27]">
          {error}
        </p>
      )}
    </div>
  );
}
