const canon = (v: unknown): string =>
  v && typeof v === "object"
    ? `{${Object.keys(v)
        .sort()
        .map((k) => `${k}:${canon((v as Record<string, unknown>)[k])}`)
        .join(",")}}`
    : JSON.stringify(v);

/** Whether a form still holds what is stored, whatever order the server keeps the keys in. */
export const same = (a: object, b: object) => canon(a) === canon(b);
