import assert from "node:assert/strict";
import test from "node:test";
import { validateContact } from "../lib/contacts.ts";

const base = { name: "Desert camp guide", phone: "", instagram: "", notes: "", tripId: "" };

test("a contact needs a usable way to reach them", () => {
  assert.ok(validateContact(base).error);
  assert.ok(validateContact({ ...base, phone: "call me" }).error);
  assert.ok(validateContact({ ...base, phone: "+91 98765 43210" }).value);
  assert.ok(validateContact({ ...base, instagram: "@desert.guide" }).value);
});

test("Instagram links cannot inject another destination", () => {
  for (const instagram of ["https://evil.example", "guide/../other", "javascript:alert(1)", "guide?next=other"]) {
    assert.ok(validateContact({ ...base, instagram }).error);
  }
  assert.equal(validateContact({ ...base, instagram: " @desert.guide " }).value.instagram, "desert.guide");
});

test("contacts can be saved outside a trip and retain explanatory notes", () => {
  const result = validateContact({ ...base, phone: "0123456789", notes: " Met near the fort " });
  assert.equal(result.value.trip_id, null);
  assert.equal(result.value.notes, "Met near the fort");
});

test("invalid field types, dates as trip IDs and oversized notes are rejected", () => {
  assert.ok(validateContact(null).error);
  assert.ok(validateContact({ ...base, phone: 12345 }).error);
  assert.ok(validateContact({ ...base, phone: "12345678", tripId: "2026-12-07" }).error);
  assert.ok(validateContact({ ...base, phone: "12345678", notes: "x".repeat(2001) }).error);
});
