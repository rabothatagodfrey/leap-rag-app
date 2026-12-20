// Entry point for Vercel: it detects a Hono app exported from src/index.ts.
import type { Hono } from "hono";
import app from "./app.js";

export default app satisfies Hono;
