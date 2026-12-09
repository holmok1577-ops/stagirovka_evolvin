import test from "node:test";
import assert from "node:assert/strict";
import { highestRisk, inspectPromiseRisks } from "../src/promise-guard.js";

test("detects unapproved refund promises", () => {
  const risks = inspectPromiseRisks("Мы вернём вам стоимость проживания в течение недели.");
  assert.equal(risks.length, 1);
  assert.equal(risks[0].id, "refund");
  assert.equal(highestRisk(risks), "high");
});

test("detects staffing and free-service promises", () => {
  const risks = inspectPromiseRisks("Мы накажем администратора и предоставим бесплатный завтрак.");
  assert.deepEqual(risks.map((risk) => risk.id).sort(), ["free_service", "staff_action"]);
});

test("allows safe investigation wording", () => {
  const risks = inspectPromiseRisks("Передадим замечание ответственным сотрудникам и проведём проверку.");
  assert.deepEqual(risks, []);
  assert.equal(highestRisk(risks), "low");
});

test("does not flag an explicitly negated guarantee", () => {
  const risks = inspectPromiseRisks("Мы не можем гарантировать возврат до завершения проверки.");
  assert.deepEqual(risks, []);
});
