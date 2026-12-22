# Content

How the app words itself.

- **Plain, short, sentence case.** "Unsaved changes", "No results", "Leave without saving?".
  Labels are nouns ("Filament type"), buttons are verbs ("Archive", "Restore", "Save first").
- **Name the thing.** A confirm says what it acts on: "Archive {{name}}?", "Delete {{name}}".
- **Say what happens.** "Your changes on this page aren't saved. Leave and lose them, or stay and press
  Save." No "Are you sure?".
- **No changed labels while busy** ("Deleting…"): the button's spinner says it.
- **Hints are one sentence** behind the (i) icon, never a muted paragraph.
- No exclamation marks, no emoji, no jokes in errors.
- The product name is never hard-coded: `t("common:appName")`.

Every user-facing string goes through i18next keys (`apps/web/src/locales/en/*.json`): a sentence is
one key with variables (`"Archive {{name}}?"` → `t("ns:archiveConfirm", { name })`), never pieces
joined. Plurals are two keys, `key_one` and `key_other`.