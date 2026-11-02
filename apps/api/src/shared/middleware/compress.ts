import compression from "compression";
import type { Request, Response } from "express";

/**
 * Never compressed, whatever the content type says:
 *  - auth and account answers carry secrets (tokens, recovery codes), and compressing
 *    a secret next to anything an attacker can influence is what BREACH reads;
 *  - uploads are mostly images and files already, and are served with range support.
 */
const NEVER = /^\/(api\/auth|api\/account|uploads)(\/|$)/;

/** Whether this answer may be compressed. Exported for its test. */
export function shouldCompress(req: Request, res: Response): boolean {
  if (NEVER.test(req.path)) return false;
  // A stream must reach the client as it is written; compression would hold it back.
  const type = String(res.getHeader("Content-Type") ?? "");
  if (type.startsWith("text/event-stream")) return false;
  // A partial answer or a download keeps its exact bytes and length (resume, progress).
  if (req.headers.range || res.getHeader("Content-Range")) return false;
  if (String(res.getHeader("Content-Disposition") ?? "").startsWith("attachment")) return false;
  return compression.filter(req, res);
}

/**
 * API answers and plugin bundles, compressed as they are sent. The built SPA is
 * compressed at build time instead (serveWeb.ts); an answer that already names its
 * encoding passes through here untouched.
 */
export const compressResponses = compression({ filter: shouldCompress });
