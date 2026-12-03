import assert from "node:assert/strict";
import test from "node:test";
import { entityMatchKey, findMatchingEntity, suggestEntities } from "../lib/entity-matching.ts";

test("card payment and repayment names share an identity", () => {
  assert.equal(entityMatchKey("HDFC Credit Card Repayment"), entityMatchKey("hdfc credit card payment"));
  const existing = [{ id: "1", name: "HDFC Credit Card Repayment", type: "product" }];
  assert.equal(findMatchingEntity({ name: "HDFC credit card payment", type: "product" }, existing)?.id, "1");
});

test("suggests saved entities as distinctive words are typed", () => {
  const entities = [{ name: "HDFC credit card repayment" }, { name: "ICICI credit card" }, { name: "Third Wave" }];
  assert.deepEqual(suggestEntities("spent 4000 on HDF", entities), [entities[0]]);
  assert.deepEqual(suggestEntities("spent 4000 on credit card", entities), []);
  assert.deepEqual(suggestEntities("coffee at Third", entities), [entities[2]]);
});

test("different banks, card variants, and entity types remain separate", () => {
  const existing = [{ id: "1", name: "HDFC Regalia credit card", type: "product" }];
  assert.equal(findMatchingEntity({ name: "ICICI Regalia credit card", type: "product" }, existing), undefined);
  assert.equal(findMatchingEntity({ name: "HDFC Millennia credit card", type: "product" }, existing), undefined);
  assert.equal(findMatchingEntity({ name: "HDFC Regalia credit card", type: "brand" }, existing), undefined);
});

test("ambiguous existing matches are not silently merged", () => {
  const existing = [
    { id: "1", name: "HDFC credit card payment", type: "product" },
    { id: "2", name: "HDFC credit card repayment", type: "product" },
  ];
  assert.equal(findMatchingEntity({ name: "HDFC credit card", type: "product" }, existing), undefined);
});
