import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as ingestGET } from "@/app/api/cron/ingest/route";
import * as ingestRoute from "@/app/api/cron/ingest/route";
import { GET as nightlyGET } from "@/app/api/cron/nightly/route";
import * as nightlyRoute from "@/app/api/cron/nightly/route";
import { dispatchWorkflow } from "./dispatch";

const SECRET = "test-cron-secret";
const TOKEN = "test-dispatch-token-do-not-leak";

function req(auth?: string): Request {
  const headers = new Headers();
  if (auth !== undefined) headers.set("authorization", auth);
  return new Request("https://example.test/api/cron/nightly", { headers });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("CRON_SECRET", SECRET);
  vi.stubEnv("GH_DISPATCH_TOKEN", TOKEN);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("cron routes: auth", () => {
  it("wrong secret → 401 and no fetch", async () => {
    const res = await nightlyGET(req("Bearer wrong"));
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("missing Authorization header → 401 and no fetch", async () => {
    const res = await ingestGET(req());
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("empty CRON_SECRET → 401, even for 'Bearer ' and 'Bearer undefined'", async () => {
    vi.stubEnv("CRON_SECRET", "");
    for (const auth of ["Bearer ", "Bearer", "Bearer undefined", ""]) {
      expect((await nightlyGET(req(auth))).status).toBe(401);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("unset CRON_SECRET → 401", async () => {
    vi.stubEnv("CRON_SECRET", undefined);
    expect((await ingestGET(req("Bearer undefined"))).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("cron routes: dispatch", () => {
  it("right secret → one fetch with the exact URL, body and headers", async () => {
    await nightlyGET(req(`Bearer ${SECRET}`));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/warehousegang/factory-dashboard/actions/workflows/nightly.yml/dispatches");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ ref: "main" }));
    expect(init.headers).toEqual({
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    });
  });

  it("GitHub 204 → 200 {dispatched: nightly.yml}", async () => {
    const res = await nightlyGET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ dispatched: "nightly.yml" });
  });

  it("GitHub 204 → 200 {dispatched: ingest.yml} on the ingest route", async () => {
    const res = await ingestGET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ dispatched: "ingest.yml" });
    expect((fetchMock.mock.calls[0] as [string])[0]).toBe(
      "https://api.github.com/repos/warehousegang/factory-dashboard/actions/workflows/ingest.yml/dispatches",
    );
  });

  it("GitHub 403 → 502 with status, and neither body nor logs contain the token", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ message: `bad credentials ${TOKEN}` }), { status: 403 }));
    const logs = (["log", "info", "warn", "error", "debug"] as const).map((m) => vi.spyOn(console, m).mockImplementation(() => {}));
    const res = await nightlyGET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(JSON.parse(text)).toEqual({ error: "dispatch failed", status: 403 });
    expect(text).not.toContain(TOKEN);
    for (const spy of logs) expect(JSON.stringify(spy.mock.calls)).not.toContain(TOKEN);
  });

  it("missing GH_DISPATCH_TOKEN → 502 and no fetch", async () => {
    vi.stubEnv("GH_DISPATCH_TOKEN", "");
    const res = await ingestGET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "dispatch failed", status: null });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads only the Authorization header from the request", async () => {
    const r = req(`Bearer ${SECRET}`);
    const get = vi.spyOn(r.headers, "get");
    const url = vi.spyOn(r, "url", "get");
    const json = vi.spyOn(r, "json");
    const text = vi.spyOn(r, "text");
    await nightlyGET(r);
    expect(get.mock.calls.map((c) => c[0].toLowerCase())).toEqual(["authorization"]);
    expect(url).not.toHaveBeenCalled();
    expect(json).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
  });

  it("routes are force-dynamic on the Node runtime", () => {
    for (const mod of [nightlyRoute, ingestRoute]) {
      expect(mod.dynamic).toBe("force-dynamic");
      expect(mod.runtime).toBe("nodejs");
    }
  });
});

describe("dispatchWorkflow", () => {
  it('throws for "plan.yml" with no fetch', async () => {
    await expect(dispatchWorkflow("plan.yml")).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws for path tricks with no fetch", async () => {
    for (const f of ["../nightly.yml", "nightly.yml/../plan.yml", "NIGHTLY.yml", ""]) {
      await expect(dispatchWorkflow(f)).rejects.toThrow();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a network error is a failed dispatch, not a crash or a token leak", async () => {
    fetchMock.mockRejectedValueOnce(new Error(`boom ${TOKEN}`));
    const res = await nightlyGET(req(`Bearer ${SECRET}`));
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain(TOKEN);
  });
});
