/**
 * What the email and document templates share: ids, a type, one default per type (6.4.0 Step 22a).
 * Since 6.5.0 Step 2 they are rows of their own tables; the server keeps the rules.
 */
interface Template {
  id: string;
  type: string;
  isDefault: boolean;
}

/** A shipped template: its id is fixed (`builtin-<type>`), so a list without it gets it back. */
export const isBuiltInTemplate = (id: string) => id.startsWith("builtin-");

/** The stored list plus any built-in it lacks; a type with no default gets its built-in as default. */
export function withBuiltInsFrom<T extends Template>(list: T[], builtIns: readonly T[]): T[] {
  const out = [...list];
  for (const b of builtIns)
    if (!out.some((x) => x.id === b.id)) out.push({ ...b, isDefault: false });
  return out.map((x) =>
    isBuiltInTemplate(x.id) && !out.some((y) => y.type === x.type && y.isDefault)
      ? { ...x, isDefault: true }
      : x,
  );
}

/** How many templates of one kind (document or email) the server keeps (6.5.0 Step 2). */
export const TEMPLATES_MAX = 100;
