import assert from "node:assert/strict";
import test from "node:test";
import { guessCategories, isDailyReflection } from "../lib/capture-categories.ts";

test("a daily reflection stays journal even when it mentions several activities", () => {
  assert.deepEqual(guessCategories("feeling productive, read book 20 mins and gym in the morning and build a journal project"), ["Journal"]);
});

test("expense matching uses whole words and recognises currency", () => {
  assert.equal(guessCategories("coffee with Sara").includes("Expenses"), false);
  assert.equal(guessCategories("paid a fee of 200").includes("Expenses"), true);
  assert.equal(guessCategories("₹240 for lunch").includes("Expenses"), true);
});

test("a journal project alone is not automatically a journal reflection", () => {
  assert.equal(isDailyReflection("build a journal project"), false);
  assert.deepEqual(guessCategories("read a book"), ["Reading"]);
  assert.equal(guessCategories("gym workout").includes("Health"), true);
});
