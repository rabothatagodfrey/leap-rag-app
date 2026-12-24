import { describe, expect, it } from "vitest";
import { fetchJobPost, htmlToText, isPrivateAddress, jobFromJsonLd, readCapped, safeFetch, workdayJsonUrl } from "../src/lib/fetch-job.js";
import { parseHTML } from "linkedom";

describe("blocked addresses", () => {
  it.each(["127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "198.18.0.1", "0.0.0.0", "224.0.0.1",
    "::1", "::ffff:127.0.0.1", "::ffff:a9fe:a9fe", "::ffff:169.254.169.254", "64:ff9b::a9fe:a9fe", "fd00::1", "fe80::1", "not-an-ip"])(
    "blocks %s",
    (ip) => expect(isPrivateAddress(ip)).toBe(true),
  );
  it.each(["8.8.8.8", "1.1.1.1", "2606:4700::1111", "::ffff:808:808"])("allows %s", (ip) => expect(isPrivateAddress(ip)).toBe(false));
});

describe("job links that must be refused", () => {
  it.each([
    ["http://[::ffff:a9fe:a9fe]/latest/meta-data", /private address/],
    ["http://2130706433/", /private address/],
    ["http://0x7f.1/", /private address/],
    ["http://localhost/", /private address/],
    ["http://printer.local/", /private address/],
    ["http://user:pw@example.com/job", /username or password/],
    ["http://example.com:6379/", /unusual port/],
    ["file:///etc/passwd", /Only http and https/],
    ["not a link", /doesn't look like a link/],
  ])("%s", async (url, message) => {
    await expect(fetchJobPost(url)).rejects.toThrow(message);
  });

  it("refuses private addresses at connection time too (stops DNS rebinding)", async () => {
    await expect(safeFetch(new URL("http://localhost/"))).rejects.toMatchObject({ cause: { code: "EPRIVATE" } });
  });
});

describe("reading pages", () => {
  it("stops reading an endless page at the cap", async () => {
    const endless = new ReadableStream<Uint8Array>({ pull: (c) => c.enqueue(new Uint8Array(64 * 1024).fill(65)) });
    expect((await readCapped(endless, 1_000_000)).length).toBe(1_000_000);
  });
  it("keeps list items and line breaks", () => {
    expect(htmlToText("<ul><li>A</li><li>B</li></ul><p>C<br>D</p>").trim()).toBe("- A\n\n- B\n\nC\nD");
  });
  it("reads Google Jobs data (schema.org JobPosting), including @graph", () => {
    const { document } = parseHTML(`<html><head><script type="application/ld+json">{"@graph":[{"@type":"Organization"},{"@type":"JobPosting","title":"Data Analyst","hiringOrganization":{"name":"Bluegum"},"description":"<p>Own reporting.</p><ul><li>SQL</li></ul>"}]}</script></head><body></body></html>`);
    const job = jobFromJsonLd(document as unknown as Document);
    expect(job?.title).toBe("Data Analyst, Bluegum");
    expect(job?.text).toContain("- SQL");
  });
  it("finds the JSON address of a Workday job", () => {
    const url = workdayJsonUrl(new URL("https://acme.wd3.myworkdayjobs.com/en-US/Careers/job/Joburg/Analyst_R123"));
    expect(url?.toString()).toBe("https://acme.wd3.myworkdayjobs.com/wday/cxs/acme/Careers/job/Joburg/Analyst_R123");
    expect(workdayJsonUrl(new URL("https://example.com/job/1"))).toBeNull();
  });
});
