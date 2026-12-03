import { expect, test } from "vitest";
import { changedKeys } from "./draft.ts";

// What `usePrefsDraft` and `useDraft` send on Save (6.4.0 Step 18b).
const saved = { currency: "EUR", markupPct: 20, printerStates: ["ok", "broken"], hub: false };

test("only the keys that differ from what is saved are sent", () => {
  expect(changedKeys(saved, { currency: "USD", markupPct: 20 })).toEqual({ currency: "USD" });
});

test("a value typed back to the saved one is no change", () => {
  expect(changedKeys(saved, { currency: "EUR", hub: false })).toEqual({});
});

test("lists compare by content and order", () => {
  expect(changedKeys(saved, { printerStates: ["ok", "broken"] })).toEqual({});
  expect(changedKeys(saved, { printerStates: ["broken", "ok"] })).toEqual({
    printerStates: ["broken", "ok"],
  });
});

test("an emptied number field (NaN) counts as a change, so Save's field check stops it", () => {
  expect(changedKeys(saved, { markupPct: Number.NaN })).toEqual({ markupPct: Number.NaN });
});
