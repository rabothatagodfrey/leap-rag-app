import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { Agent, fetch as undiciFetch } from "undici";
import { parseHTML } from "linkedom";
import { Readability } from "@mozilla/readability";

export class JobFetchError extends Error {}

const MAX_HTML = 3_000_000;
const MAX_TEXT = 15_000;

// Every address range that isn't the public internet: loopback, private networks, link-local
// (incl. cloud metadata at 169.254.169.254), carrier-grade NAT, test/benchmark ranges, multicast, reserved.
const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(net, bits, "ipv4");
for (const [net, bits] of [
  ["::", 128], ["::1", 128], ["64:ff9b::", 96], ["64:ff9b:1::", 48], ["100::", 64], ["2001:db8::", 32],
  ["2002::", 16], ["fc00::", 7], ["fe80::", 10], ["fec0::", 10], ["ff00::", 8],
] as const) blocked.addSubnet(net, bits, "ipv6");

/** True for any address that isn't safe to fetch from the server. */
export function isPrivateAddress(ip: string) {
  const family = isIP(ip);
  if (family === 4) return blocked.check(ip, "ipv4");
  if (family !== 6) return true; // not an IP at all: refuse
  const v = ip.toLowerCase();
  // IPv4 hidden inside IPv6 (::ffff:1.2.3.4, ::ffff:102:304, ::1.2.3.4): check the IPv4 part
  const mapped = v.match(/^(?:::ffff:(?:0:)?|::)(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateAddress(mapped[1]);
  const hex = v.match(/^::ffff:(?:0:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) {
    const n = (parseInt(hex[1], 16) << 16) | parseInt(hex[2], 16);
    return isPrivateAddress([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join("."));
  }
  return blocked.check(v, "ipv6");
}

/**
 * The address check happens inside the connection itself: whatever address the request
 * actually connects to is the one that was checked. That stops "DNS rebinding", where a
 * site answers a public address to a first lookup and a private one to the next.
 */
const safeAgent = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
        if (err) return callback(err, "", 4);
        const list = addresses as LookupAddress[];
        const bad = list.find((a) => isPrivateAddress(a.address));
        if (!list.length || bad) {
          return callback(Object.assign(new Error("Blocked private address"), { code: "EPRIVATE" }), "", 4);
        }
        if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
        callback(null, list[0].address, list[0].family);
      });
    },
  },
  headersTimeout: 12_000,
  bodyTimeout: 12_000,
});

/** fetch() that can only reach public addresses. */
export function safeFetch(url: URL, init: Parameters<typeof undiciFetch>[1] = {}) {
  return undiciFetch(url, { ...init, dispatcher: safeAgent });
}

/** Reads a response body as text, stopping at maxBytes instead of loading a huge page into memory. */
export async function readCapped(body: ReadableStream<Uint8Array> | null, maxBytes: number) {
  if (!body) return "";
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  const all = new Uint8Array(Math.min(size, maxBytes));
  let at = 0;
  for (const c of chunks) {
    const part = c.subarray(0, Math.min(c.byteLength, all.length - at));
    all.set(part, at);
    at += part.byteLength;
    if (at >= all.length) break;
  }
  return new TextDecoder().decode(all);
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
  if (url.username || url.password) throw new JobFetchError("Links with a username or password in them don't work here.");
  if (url.port && !["80", "443", "8080", "8443"].includes(url.port)) {
    throw new JobFetchError("That link uses an unusual port. Use the job's normal web address.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || /\.(local|internal|localhost|lan|home|corp)$/.test(host)) {
    throw new JobFetchError("That link points to a private address.");
  }
  // A quick early check for a friendly message; the real guard is in the connection (safeAgent)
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
  const res = await safeFetch(api, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(8_000) }).catch(() => null);
  if (!res?.ok) return null;
  const data = (await readCapped(res.body as ReadableStream<Uint8Array> | null, MAX_HTML)
    .then((t) => JSON.parse(t))
    .catch(() => null)) as {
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
  let res: Awaited<ReturnType<typeof safeFetch>> | undefined;
  for (let hop = 0; hop < 5; hop++) {
    res = await safeFetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(12_000),
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 LeapJobReader/1.0",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-ZA,en;q=0.9",
      },
    }).catch((err: Error & { cause?: { code?: string } }) => {
      if (err.cause?.code === "EPRIVATE") throw new JobFetchError("That link points to a private address.");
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

  const length = Number(res.headers.get("content-length") ?? 0);
  if (length > 20 * MAX_HTML) throw new JobFetchError("That page is far too big to be a job post.");
  const html = await readCapped(res.body as ReadableStream<Uint8Array> | null, MAX_HTML);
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
