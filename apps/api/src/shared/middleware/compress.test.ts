/**
 * What must hold: ordinary answers shrink, and the four kinds that must keep their
 * exact bytes or timing do not (auth secrets, streams, partial answers, downloads).
 */
import { describe, expect, it } from "vitest";
import express from "express";
import request from "supertest";
import { compressResponses } from "./compress.js";

const BIG = { text: "x".repeat(5000) };

function app() {
  const a = express();
  a.use(compressResponses);
  a.get("/api/articles", (_req, res) => { res.json(BIG); });
  a.get("/api/auth/refresh", (_req, res) => { res.json(BIG); });
  a.get("/api/account/two-factor", (_req, res) => { res.json(BIG); });
  a.get("/uploads/a.txt", (_req, res) => { res.type("text/plain").send(BIG.text); });
  a.get("/api/stream", (_req, res) => { res.type("text/event-stream").send(BIG.text); });
  a.get("/api/range", (_req, res) => { res.type("text/plain").send(BIG.text); });
  a.get("/api/download", (_req, res) => { res.attachment("a.txt").type("text/plain").send(BIG.text); });
  return a;
}
const get = (path: string) => request(app()).get(path).set("Accept-Encoding", "gzip");

describe("compressResponses", () => {
  it("compresses an ordinary API answer", async () => {
    const res = await get("/api/articles");
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.body).toEqual(BIG);
  });

  it.each(["/api/auth/refresh", "/api/account/two-factor", "/uploads/a.txt", "/api/stream", "/api/download"])(
    "leaves %s alone", async (path) => {
      expect((await get(path)).headers["content-encoding"]).toBeUndefined();
    },
  );

  it("leaves a range request alone", async () => {
    const res = await get("/api/range").set("Range", "bytes=0-10");
    expect(res.headers["content-encoding"]).toBeUndefined();
  });
});
