import { describe, expect, it } from "vitest";
import app from "../src/app.js";

// These run through the real app, but every request is stopped before it needs the database.
const local = { Origin: "http://localhost:3000", "Content-Type": "application/json" };

describe("API protections", () => {
  it("refuses changes sent from another website", async () => {
    for (const [method, path] of [["POST", "/api/analyses"], ["DELETE", "/api/me/data"], ["PATCH", "/api/gaps/x"]] as const) {
      const res = await app.request(path, { method, headers: { Origin: "https://evil.example", "Content-Type": "application/json" }, body: "{}" });
      expect(res.status, `${method} ${path}`).toBe(403);
    }
    const viaFetchMetadata = await app.request("/api/analyses", { method: "POST", headers: { "Sec-Fetch-Site": "cross-site" }, body: "{}" });
    expect(viaFetchMetadata.status).toBe(403);
  });

  it("refuses oversized requests", async () => {
    const res = await app.request("/api/analyses", { method: "POST", headers: local, body: JSON.stringify({ jobText: "x".repeat(300 * 1024) }) });
    expect(res.status).toBe(413);
  });

  it("asks to log in for private routes", async () => {
    const res = await app.request("/api/analyses", { method: "POST", headers: local, body: "{}" });
    expect(res.status).toBe(401);
  });

  it("answers unknown addresses with a clean 404", async () => {
    const res = await app.request("/api/nothing-here");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Not found." });
  });

  it("sends security headers", async () => {
    const res = await app.request("/health");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("doesn't call the AI from the public health page", async () => {
    const res = await app.request("/health/ai");
    expect(await res.json()).toMatchObject({ status: "ok", live: false });
  });
});
