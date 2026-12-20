import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";

export class JobFetchError extends Error {}

const MAX_HTML = 3_000_000;
const MAX_TEXT = 15_000;

function isPrivateAddress(ip: string) {
  if (ip.includes(":")) {
    const v = ip.toLowerCase();
    return v === "::1" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80") || v.startsWith("::ffff:127.") || v === "::";
  }
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 10 || a === 127 || a === 0 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

/** Only public http(s) pages: never the server itself or a private network. */
async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new JobFetchError("That doesn't look like a link. Copy the full address, starting with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new JobFetchError("Only http and https links work.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new JobFetchError("That link points to a private address.");
  }
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addresses.length) throw new JobFetchError("We couldn't find that website. Check the link.");
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new JobFetchError("That link points to a private address.");
  return url;
}

/** Readable text from HTML, keeping line breaks between blocks and list items. */
function htmlToText(html: string) {
  const marked = html
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|section|article|tr|header|footer)>/gi, "\n")
    .replace(/<(h[1-6])[^>]*>/gi, "\n\n");
  const { document } = parseHTML(`<!doctype html><html><body>${marked}</body></html>`);
  return document.body?.textContent ?? "";
}

function tidy(text: string) {
  return text.replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n\s*\n+/g, "\n\n").trim();
}

/** Fetches a job post and returns its readable text. */

/** Job data many sites embed for Google Jobs (schema.org JobPosting), even when the page itself loads with JavaScript. */
export function jobFromJsonLd(document: Document) {
  for (const script of Array.from(document.querySelectorAll('script[type="application/ld+json"]'))) {
    let data: unknown;
    try {
      data = JSON.parse(script.textContent ?? "");
    } catch {
      continue;
    }
    const items: unknown[] = Array.isArray(data) ? data : [data];
    for (const item of items.flatMap((i) => ((i as { "@graph"?: unknown[] })?.["@graph"] ?? [i]))) {
      const job = item as { "@type"?: string | string[]; title?: string; description?: string; hiringOrganization?: { name?: string } };
      const types = Array.isArray(job?.["@type"]) ? job["@type"] : [job?.["@type"]];
      if (types.includes("JobPosting") && job.description) {
        const text = tidy(htmlToText(job.description));
        const company = job.hiringOrganization?.name;
        return { title: [job.title, company].filter(Boolean).join(", "), text: [job.title, company, "", text].filter((x) => x !== undefined).join("\n") };
      }
    }
  }
  return null;
}

/**
 * Workday career sites (used by many large companies) load jobs with JavaScript,
 * but serve the same job as JSON. Page:  https://<co>.wd3.myworkdayjobs.com/<locale?>/<site>/job/<path>
 * JSON: https://<co>.wd3.myworkdayjobs.com/wday/cxs/<co>/<site>/job/<path>
 */
export function workdayJsonUrl(url: URL) {
  if (!url.hostname.endsWith(".myworkdayjobs.com")) return null;
  const tenant = url.hostname.split(".")[0];
  const parts = url.pathname.split("/").filter(Boolean);
  const jobAt = parts.indexOf("job");
  if (jobAt < 1) return null;
  const site = parts[jobAt - 1];
  return new URL(`/wday/cxs/${tenant}/${site}/${parts.slice(jobAt).join("/")}`, url.origin);
}

async function fetchWorkday(url: URL) {
  const api = workdayJsonUrl(url);
  if (!api) return null;
  const res = await fetch(api, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(12_000) }).catch(() => null);
  if (!res?.ok) return null;
  const data = (await res.json().catch(() => null)) as {
    jobPostingInfo?: { title?: string; jobDescription?: string; location?: string };
    hiringOrganization?: { name?: string };
  } | null;
  const info = data?.jobPostingInfo;
  if (!info?.jobDescription) return null;
  const company = data?.hiringOrganization?.name;
  const text = tidy(htmlToText(info.jobDescription));
  return {
    url: url.toString(),
    title: [info.title, company].filter(Boolean).join(", "),
    text: [info.title, company, info.location, "", text].filter((x) => x !== undefined).join("\n").slice(0, MAX_TEXT),
  };
}

export { htmlToText };

export async function fetchJobPost(raw: string) {
  let url = await assertPublicUrl(raw);

  const workday = await fetchWorkday(url);
  if (workday && workday.text.length >= 200) return workday;

  // Follow redirects ourselves so every hop is checked
  let res: Response | undefined;
  for (let hop = 0; hop < 5; hop++) {
    res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 LeapJobReader/1.0",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-ZA,en;q=0.9",
      },
    }).catch((err: Error) => {
      throw new JobFetchError(
        err.name === "TimeoutError" ? "That site took too long to answer." : "We couldn't reach that site.",
      );
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }
    break;
  }
  if (!res) throw new JobFetchError("We couldn't reach that site.");
  if (res.status === 401 || res.status === 403 || res.status === 429 || res.status === 999) {
    throw new JobFetchError("That site blocks automatic reading (sites like LinkedIn do this).");
  }
  if (!res.ok) throw new JobFetchError(`That page answered with an error (${res.status}).`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("html") && !type.includes("text")) throw new JobFetchError("That link isn't a web page.");

  const html = (await res.text()).slice(0, MAX_HTML);
  const { document } = parseHTML(html);
  const pageTitle = document.querySelector("title")?.textContent?.trim() ?? "";

  const structured = jobFromJsonLd(document as unknown as Document);
  if (structured && structured.text.length >= 200) {
    return { url: url.toString(), title: structured.title.slice(0, 200), text: structured.text.slice(0, MAX_TEXT) };
  }

  const article = new Readability(document as unknown as Document).parse();
  const text = tidy(article?.content ? htmlToText(article.content) : (document.body?.textContent ?? ""));

  if (text.length < 200) {
    throw new JobFetchError(
      "That page builds the job with JavaScript or needs a login, so we couldn't read it.",
    );
  }
  return { url: url.toString(), title: (article?.title || pageTitle).slice(0, 200), text: text.slice(0, MAX_TEXT) };
}
