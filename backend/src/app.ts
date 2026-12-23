import express, { type Express, type NextFunction, type Request, type Response } from "express";
import type { ApiErrorBody, ApiErrorCode } from "./api-types.js";
import { generatePairings } from "./pairing/generate.js";
import type { Repository } from "./repository.js";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: ApiErrorCode, message: string) {
    super(message);
  }
}

export interface AppDeps {
  repo: Repository;
}

function parseMonth(req: Request): string {
  const raw = req.params.month;
  const month = typeof raw === "string" ? raw : "";
  if (!MONTH_RE.test(month)) throw new HttpError(400, "invalid_month", `Month must look like YYYY-MM, got "${month}"`);
  return month;
}

export function createApp({ repo }: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/regions", async (_req, res) => {
    res.json({ regions: await repo.listRegions() });
  });

  app.get("/api/members", async (_req, res) => {
    res.json({ members: await repo.listMembers() });
  });

  app.get("/api/pairings/:month", async (req, res) => {
    const month = parseMonth(req);
    const run = await repo.getLiveRun(month);
    if (!run) throw new HttpError(404, "not_found", `No pairings generated for ${month} yet`);
    res.json(run);
  });

  app.post("/api/pairings/:month", async (req, res) => {
    const month = parseMonth(req);
    const [members, regions] = await Promise.all([repo.listMembers(), repo.listRegions()]);
    const run = await repo.saveRun(month, generatePairings(members, regions));
    res.status(201).json(run);
  });

  app.get("/api/pairings/:month/history", async (req, res) => {
    res.json({ runs: await repo.listRuns(parseMonth(req)) });
  });

  app.use("/api", (_req, _res, next) => next(new HttpError(404, "not_found", "No such endpoint")));

  // Express 5 forwards errors thrown in async handlers here.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } } satisfies ApiErrorBody);
      return;
    }
    console.error(err);
    res.status(500).json({ error: { code: "internal", message: "Something went wrong" } } satisfies ApiErrorBody);
  });

  return app;
}
