"use client";

import { useRef, useState } from "react";
import { FileUp, LoaderCircle } from "lucide-react";
import { apiUpload, ApiError } from "@/lib/api";
import type { Resume } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Drag-and-drop or click to upload a resume. Calls onUploaded with the saved resume. */
export function ResumeDropzone({ onUploaded, compact }: { onUploaded: (r: Resume) => void; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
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
            {!compact && <span className="text-sm text-muted-foreground">PDF or Word (.docx), up to 5 MB</span>}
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
