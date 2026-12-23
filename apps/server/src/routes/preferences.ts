import {
  PREFERENCE_DEFAULTS,
  type Preferences,
  preferencesPatchSchema,
  preferencesResponseSchema,
  USER_PREFERENCE_KEYS,
} from "@3d-maker-suite/core";
import { type Db, schema } from "@3d-maker-suite/db";
import { eq, sql } from "drizzle-orm";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { HttpError } from "../errors.ts";
import { defaultAccent } from "../lib/accent.ts";
import { hasUsers, mayPatchKey } from "../lib/auth.ts";
import { readPreferences as read } from "../lib/preferences.ts";

const { settings, userSettings } = schema;
const OWN: readonly string[] = USER_PREFERENCE_KEYS;
const DEFAULT_ENTRIES: Record<string, unknown> = PREFERENCE_DEFAULTS;

export const preferencesRoutes =
  (
    db: Db,
    dataDir: string,
    onSaved?: (v: Preferences, patch: Partial<Preferences>) => void,
  ): FastifyPluginAsyncZod =>
  async (app) => {
    // With users, display keys are each user's own (ADR-0012); without, everything is global.
    app.get("/", { schema: { response: { 200: preferencesResponseSchema } } }, async (req) => ({
      values: read(db, req.user?.id),
      dataDir,
      defaultAccent: defaultAccent(db),
    }));

    app.patch(
      "/",
      { schema: { body: preferencesPatchSchema, response: { 200: preferencesResponseSchema } } },
      async (req) => {
        const user = req.user;
        // All or nothing: one key the caller may not change rejects the whole patch.
        const denied = Object.keys(req.body).filter((k) => user && !mayPatchKey(user.rights, k));
        if (denied.length)
          throw new HttpError(403, "forbidden", `Not allowed for your role: ${denied.join(", ")}`);
        // Devices act as a user, so the hub needs accounts (ADR-0014), and the switch stays on while
        // the hub is.
        const prev = read(db);
        const next = { ...prev, ...req.body };
        if (
          (req.body.hubEnabled || req.body.accountsEnabled === false) &&
          next.hubEnabled &&
          !(next.accountsEnabled && hasUsers(db))
        )
          throw new HttpError(409, "hub_needs_users", "The hub needs user accounts");
        db.transaction((tx) => {
          // Back on: everyone signs in again, so a cookie from before doesn't skip the password.
          if (next.accountsEnabled && !prev.accountsEnabled) tx.delete(schema.sessions).run();
          for (const [key, value] of Object.entries(req.body)) {
            // Display keys aren't nullable, so they never reach the delete below.
            if (user && OWN.includes(key))
              tx.insert(userSettings)
                .values({ userId: user.id, key, value })
                .onConflictDoUpdate({
                  target: [userSettings.userId, userSettings.key],
                  set: { value },
                })
                .run();
            // null (= unset) is stored as no row, since `settings.value` is NOT NULL; but a key whose
            // default isn't null keeps a row holding JSON null, or the default would come back.
            else if (value === null && DEFAULT_ENTRIES[key] == null)
              tx.delete(settings).where(eq(settings.key, key)).run();
            else {
              // Drizzle would bind a JS null as SQL NULL, so JSON null is written as text.
              const json = value === null ? sql`'null'` : value;
              tx.insert(settings)
                .values({ key, value: json })
                .onConflictDoUpdate({ target: settings.key, set: { value: json } })
                .run();
            }
          }
        });
        onSaved?.(read(db), req.body);
        return { values: read(db, user?.id), dataDir, defaultAccent: defaultAccent(db) };
      },
    );
  };
