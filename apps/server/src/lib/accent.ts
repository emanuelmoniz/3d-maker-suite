import { accentHex } from "@3d-maker-suite/core";
import type { Db } from "@3d-maker-suite/db";
import { accountsOn } from "./auth.ts";
import { readPreferences } from "./preferences.ts";

/**
 * The default accent emails and documents use (6.7.0 Step 3). With accounts the accent is each
 * person's own (`user_settings`), so an email or a PDF can't take "the" app's: the admin sets one
 * for the company. Without accounts the app has one accent, and that is the default. Its own file
 * because `lib/auth.ts` imports `lib/preferences.ts`, so putting it there would be a circle.
 */
export function defaultAccent(db: Db): string {
  const p = readPreferences(db);
  return accentHex(accountsOn(db) ? (p.companyAccent ?? p.accent) : p.accent);
}
