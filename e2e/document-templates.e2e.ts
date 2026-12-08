import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, test } from "./fixtures.ts";
import type { Api } from "./helpers.ts";

type Template = {
  id: string;
  name: string;
  format: string;
  layout: string;
  title: string;
  isDefault: boolean;
  logoSize: object | null;
};
/** The stored templates (6.5.0 Step 2: their own API; every change in the table saves at once). */
const templates = (api: Api) => api<Template[]>("GET", "/api/document-templates");
const nameAndDefault = async (api: Api) => (await templates(api)).map((x) => [x.name, x.isDefault]);

/** The first page's size in points, rounded. */
const pageSize = async (file: string) => {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)) }).promise;
  const [, , w, h] = (await doc.getPage(1)).view as number[];
  return [Math.round(w ?? 0), Math.round(h ?? 0)];
};

test("document templates: a Letter template is made with variables and a preview, and a quote picks it", async ({
  page,
  app,
}) => {
  await page.goto("/settings/documents");
  const table = page.getByRole("region", { name: "Document templates" });
  const quoteRow = table.getByRole("row").filter({ hasText: "Built-in" });
  await expect(quoteRow).toHaveCount(1);
  await expect(quoteRow).toContainText(/Quote.*Quote.*A4.*Branding on the left.*Default/);

  await page.getByRole("button", { name: "New template" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name", { exact: true }).fill("US letter");
  await dialog.getByLabel("Paper").selectOption("LETTER");
  await dialog.getByLabel("Title", { exact: true }).fill("Offer ");
  await dialog.getByRole("button", { name: "Insert quote.number" }).click();
  await expect(dialog.getByLabel("Title", { exact: true })).toHaveValue("Offer {{quote.number}}");
  const intro = dialog.getByLabel("Text above the lines");
  await intro.fill("Dear ");
  await dialog.getByRole("button", { name: "Insert client.name" }).click();
  await expect(intro).toHaveValue("Dear {{client.name}}");
  await dialog.getByLabel("Footer", { exact: true }).fill("Thanks {{nope}}");
  await expect(dialog.getByRole("status")).toContainText("Unknown variable: nope");
  await dialog.getByLabel("Footer", { exact: true }).fill("**Thanks**");
  await expect(dialog.getByRole("status")).toHaveCount(0);

  // The server's PDF, drawn on the page: one canvas per page.
  const preview = dialog.getByRole("region", { name: "Preview" });
  await expect(
    preview.getByRole("img", { name: /^Preview of US letter, page 1 of \d$/ }),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Save" }).click();
  // Saved at once: there is no page Save for templates.
  await expect(dialog).toHaveCount(0);
  await expect(table.getByRole("row").filter({ hasText: "US letter" })).toContainText("Letter");
  const own = (await templates(app.api)).find((x) => x.name === "US letter");
  expect(own).toMatchObject({
    format: "LETTER",
    title: "Offer {{quote.number}}",
    isDefault: false,
  });

  // A quote picks it; its document is on Letter paper.
  const q = await app.api<{ id: string }>("POST", "/api/costs/quotes", {
    form: { minutes: 60, filaments: [], quantity: 1 },
    cost: { material: 0, energy: 0, wear: 0, maintenance: 0, total: 0, unpricedGrams: 0 },
    quote: {
      unitCost: 0,
      labor: 0,
      failureMargin: 0,
      subtotal: 0,
      markup: 0,
      unitPrice: 12345,
      quantity: 1,
      total: 12345,
    },
  });
  await page.goto(`/quotes/${q.id}`);
  const doc = page.getByRole("region", { name: "Quote document" });
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate document" }).click();
  expect(await pageSize((await (await made).path()) as string)).toEqual([595, 842]);

  const picker = page.getByLabel("Document template");
  await expect(picker).toHaveValue("");
  await expect(picker.getByRole("option", { name: "Default (Quote)" })).toHaveCount(1);
  await picker.selectOption({ label: "US letter" });
  await expect(doc.getByRole("button", { name: "Generate again" })).toBeDisabled();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(doc).toContainText("The quote changed since its document was made");
  const again = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate again" }).click();
  expect(await pageSize((await (await again).path()) as string)).toEqual([612, 792]);
  await page.reload();
  await expect(page.getByLabel("Document template")).toHaveValue(own?.id ?? "");
});

test("document templates: duplicate, make default, search, reset and remove", async ({
  page,
  app,
}) => {
  await page.goto("/settings/documents");
  const table = page.getByRole("region", { name: "Document templates" });
  const dialog = page.getByRole("dialog");
  const title = async () => (await templates(app.api))[0]?.title;

  // Edit the built-in, then reset it to as shipped. Each change saves at once.
  await table.getByRole("button", { name: "Edit Quote" }).click();
  await expect(dialog.getByLabel("Type")).toBeDisabled();
  await dialog.getByLabel("Title", { exact: true }).fill("Changed");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(title).toBe("Changed");
  await table.getByRole("button", { name: "Reset Quote to as shipped" }).click();
  await expect.poll(title).toBe("Quote");

  await table.getByRole("button", { name: "Duplicate Quote" }).click();
  await table.getByRole("button", { name: "Make Quote (copy) the default" }).click();
  await expect
    .poll(() => nameAndDefault(app.api))
    .toEqual([
      ["Quote", false],
      ["Quote (copy)", true],
    ]);
  await expect(table.getByRole("row").filter({ hasText: "Quote (copy)" })).toContainText("Default");

  // The search leaves only what matches.
  const search = page.getByRole("searchbox", { name: "Search templates" });
  await search.fill("copy");
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(1);
  await expect(table.getByRole("button", { name: "Edit Quote (copy)" })).toBeVisible();
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(2);

  // A built-in can't be removed; removing the default hands it back to the built-in.
  await expect(table.getByRole("button", { name: "Remove Quote", exact: true })).toHaveCount(0);
  await table.getByRole("button", { name: "Remove Quote (copy)" }).click();
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect.poll(() => nameAndDefault(app.api)).toEqual([["Quote", true]]);
});

test("document templates: layout and logo size, in the units of Settings", async ({
  page,
  app,
}) => {
  await page.goto("/settings/documents");
  const table = page.getByRole("region", { name: "Document templates" });
  const dialog = page.getByRole("dialog");
  await table.getByRole("button", { name: "Edit Quote" }).click();
  await expect(dialog.getByLabel("Layout")).toHaveValue("brandingLeft");
  await expect(dialog.getByText(/for the left window of a US #10 envelope/)).toBeVisible();
  await dialog.getByLabel("Layout").selectOption({ label: "Branding on the right" });
  await expect(dialog.getByLabel("Logo size")).toHaveValue("auto");
  await dialog.getByLabel("Logo size").selectOption({ label: "Width" });
  await dialog.getByLabel("Size (mm)").fill("30");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  const stored = async () => (await templates(app.api))[0];
  expect(await stored()).toMatchObject({
    layout: "brandingRight",
    logoSize: { by: "width", mm: 30 },
  });
  await expect(table.getByRole("row").filter({ hasText: "Built-in" })).toContainText(
    "Branding on the right",
  );

  // Imperial: the same size in inches; a typed size is kept in millimetres.
  await app.api("PATCH", "/api/preferences", { units: "imperial" });
  await page.reload();
  await table.getByRole("button", { name: "Edit Quote" }).click();
  await expect(dialog.getByLabel("Size (in)")).toHaveValue("1.18");
  await dialog.getByLabel("Size (in)").fill("2");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toHaveCount(0);
  expect(await stored()).toMatchObject({ logoSize: { by: "width", mm: 50.8 } });
});
