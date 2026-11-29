/** Identical reads in the air at once share a request; writes tell the app. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, onApiWrite } from "./api";

const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

describe("api", () => {
  beforeEach(() => { vi.stubGlobal("fetch", vi.fn(async () => ok({ n: 1 }))); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("sends one request for the same read at the same moment", async () => {
    const [a, b] = await Promise.all([api.get("/online"), api.get("/online")]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(a).toEqual(b);
  });

  it("asks again once the first answer has arrived", async () => {
    await api.get("/online");
    await api.get("/online");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not share different reads", async () => {
    await Promise.all([api.get("/online"), api.get("/legal")]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("forgets a failed read", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 404 })));
    await expect(api.get("/x")).rejects.toThrow();
    await expect(api.get("/x")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("never shares writes", async () => {
    await Promise.all([api.post("/a", {}), api.post("/a", {})]);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("reports a successful write, but not a read, a failure or a counted view", async () => {
    const heard = vi.fn();
    const off = onApiWrite(heard);
    await api.get("/a");
    await api.post("/articles/1/view", {});
    await api.post("/activity/visit", {});
    expect(heard).not.toHaveBeenCalled();
    await api.patch("/a", {});
    expect(heard).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 422 })));
    await expect(api.post("/a", {})).rejects.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
    off();
  });
});
