import "dotenv/config";
import express from "express";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ReviewAnalyzer } from "./analyzer.js";
import { highestRisk, inspectPromiseRisks } from "./promise-guard.js";
import { ReviewStore } from "./store.js";
import { validateManagerUpdate, validateReview } from "./validation.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);
const rootDir = resolve(fileURLToPath(new URL("..", import.meta.url)));
const store = new ReviewStore(process.env.DATA_FILE ?? resolve(rootDir, "data/reviews.json"));
const analyzer = new ReviewAnalyzer({
  apiKey: process.env.OPENAI_API_KEY,
  model: process.env.OPENAI_MODEL ?? "gpt-6-luna"
});

app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use(express.static(resolve(rootDir, "public")));

app.get("/api/health", (_request, response) => {
  response.json({ ok: true, mode: analyzer.mode, model: analyzer.mode === "openai" ? analyzer.model : null, now: new Date().toISOString() });
});

app.get("/api/reviews", async (_request, response, next) => {
  try {
    response.json({ reviews: await store.all() });
  } catch (error) {
    next(error);
  }
});

app.post("/api/reviews", async (request, response, next) => {
  const validation = validateReview(request.body);
  if (!validation.ok) {
    response.status(400).json({ error: "Проверьте поля формы.", details: validation.errors });
    return;
  }

  const now = new Date().toISOString();
  const review = {
    id: randomUUID(),
    ...validation.value,
    status: "processing",
    analysisMode: analyzer.mode,
    createdAt: now,
    updatedAt: now
  };

  try {
    await store.insert(review);
    const analysis = await analyzer.analyze(validation.value);
    const status = analysis.requiresHumanReview ? "needs_review" : "ready";
    const updated = await store.update(review.id, { analysis, status });
    response.status(201).json({ review: updated });
  } catch (error) {
    await store.update(review.id, { status: "failed", error: "Не удалось получить ответ модели. Проверьте настройки API и повторите попытку." });
    next(error);
  }
});

app.patch("/api/reviews/:id", async (request, response, next) => {
  const validation = validateManagerUpdate(request.body);
  if (!validation.ok) {
    response.status(400).json({ error: "Не удалось сохранить ответ.", details: validation.errors });
    return;
  }

  try {
    const promiseRisks = inspectPromiseRisks(validation.value.answer);
    if (validation.value.status === "approved" && highestRisk(promiseRisks) !== "low") {
      response.status(409).json({
        error: "В отредактированном ответе остались рискованные обещания.",
        details: promiseRisks.map((risk) => risk.reason),
        risks: promiseRisks
      });
      return;
    }

    const updated = await store.update(request.params.id, {
      managerAnswer: validation.value.answer,
      status: validation.value.status,
      managerPromiseRisks: promiseRisks
    });
    if (!updated) {
      response.status(404).json({ error: "Отзыв не найден." });
      return;
    }
    response.json({ review: updated });
  } catch (error) {
    next(error);
  }
});

app.use((error, _request, response, _next) => {
  console.error(error);
  const isProduction = process.env.NODE_ENV === "production";
  response.status(500).json({ error: "Внутренняя ошибка сервера.", ...(isProduction ? {} : { debug: error.message }) });
});

await store.init();
app.listen(port, () => {
  console.log(`Hotel Review Agent: http://localhost:${port}`);
  console.log(`Analysis mode: ${analyzer.mode}${analyzer.mode === "openai" ? ` (${analyzer.model})` : ""}`);
});
