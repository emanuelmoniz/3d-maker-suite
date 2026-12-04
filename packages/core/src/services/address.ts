/** A postal address as it is stored: the company's (preferences) and a client's (6.4.0 Step 22a). */
export const ADDRESS_FIELDS = [
  "addressLine1",
  "addressLine2",
  "postalCode",
  "city",
  "country",
] as const;
export type AddressField = (typeof ADDRESS_FIELDS)[number];
export type Address = Partial<Record<AddressField, string | null>>;

/** The address a line each, empty ones left out: both street lines, postal code and city, country. */
export const addressLines = (a: Address) =>
  [
    a.addressLine1,
    a.addressLine2,
    `${a.postalCode ?? ""} ${a.city ?? ""}`.trim(),
    a.country,
  ].filter((x): x is string => !!x);

/** The variables `<prefix>.addressLine1` and so on, one per field. */
export const addressVars = (prefix: string, a: Address): Record<string, string> =>
  Object.fromEntries(ADDRESS_FIELDS.map((f) => [`${prefix}.${f}`, a[f] ?? ""]));

export const addressVarNames = (prefix: string) => ADDRESS_FIELDS.map((f) => `${prefix}.${f}`);
