import test from "node:test";
import assert from "node:assert/strict";
import { validateManagerUpdate, validateReview } from "../src/validation.js";

test("normalizes a valid review", () => {
  const result = validateReview({
    source: "yandex",
    hotel: "  Отель Север  ",
    author: "",
    rating: "2",
    text: "  В номере было очень холодно.  ",
    hotelContext: ""
  });

  assert.equal(result.ok, true);
  assert.equal(result.value.hotel, "Отель Север");
  assert.equal(result.value.author, "Гость");
  assert.equal(result.value.rating, 2);
});

test("rejects malformed or oversized review fields", () => {
  const result = validateReview({ source: "unknown", hotel: "A", rating: 7, text: "мало" });
  assert.equal(result.ok, false);
  assert.ok(result.errors.length >= 3);
});

test("accepts a manager-approved answer", () => {
  const result = validateManagerUpdate({
    answer: "Спасибо за отзыв. Мы передали информацию ответственным сотрудникам.",
    status: "approved"
  });
  assert.equal(result.ok, true);
});
