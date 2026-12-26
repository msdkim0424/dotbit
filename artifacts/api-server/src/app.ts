import express, { type ErrorRequestHandler, type Express } from "express";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { Refused } from "./routes/family";
import { sameSiteWrites } from "./lib/auth";
import { logger } from "./lib/logger";

const app: Express = express();

// Replit's proxy sits in front: trust it for the client's address and https.
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// No CORS: the app and the API share one origin, and family data must never be readable cross-site.
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use("/api", (_req, res, next) => {
  // Family data is private: never kept by a browser cache or a proxy.
  res.set("Cache-Control", "no-store");
  next();
});
app.use("/api", sameSiteWrites);

app.use("/api", router);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: { code: "404", message: "Not found." } });
});

const onError: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof Refused) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err?.type === "entity.parse.failed" || err?.type === "entity.too.large") {
    res.status(err.type === "entity.too.large" ? 413 : 400).json({ error: { code: "23514", message: "Couldn't read that request." } });
    return;
  }
  req.log?.error({ err }, "request failed");
  res.status(500).json({ error: { code: "500", message: "Something went wrong on our side." } });
};
app.use(onError);

export default app;
