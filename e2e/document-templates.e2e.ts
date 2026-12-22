import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, test } from "./fixtures.ts";
import { type Api, pick } from "./helpers.ts";

/** Opens a collapsible block by its title (the settings fold into blocks, 6.6.0 Step 5). */
const openBlock = (page: Page, title: string) =>
  page
    .getByRole("region", { name: title, exact: true })
    .getByRole("button", { name: title, exact: true })
    .click();

type Section = {
  id: string;
  type: string;
  content?: unknown;
  source?: string;
  place?: { x: number; y: number; width: number };
};
type Template = {
  id: string;
  name: string;
  format: string;
  layout: string;
  isDefault: boolean;
  content: {
    page: { accent: string };
    header: { sections: Section[] };
    body: { sections: Section[] };
    options: { genericClient: string };
  };
};
/** The stored templates (6.5.0 Step 2: their own API). */
const templates = (api: Api) => api<Template[]>("GET", "/api/document-templates");
const nameAndDefault = async (api: Api) => (await templates(api)).map((x) => [x.name, x.isDefault]);

/** The words of a PDF's pages, spaces left out. */
const pdfText = async (data: Uint8Array) => {
  const doc = await getDocument({ data }).promise;
  let text = "";
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    text += content.items.map((it) => ("str" in it ? it.str : "")).join("");
  }
  return text.replace(/\s+/g, "");
};

/** The first page's size in points, rounded. */
const pageSize = async (file: string) => {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(file)) }).promise;
  const [, , w, h] = (await doc.getPage(1)).view as number[];
  return [Math.round(w ?? 0), Math.round(h ?? 0)];
};

test("document templates: a template built from empty in the editor, and a quote uses it", async ({
  page,
  app,
}) => {
  await page.goto("/settings/documents");
  const table = page.getByRole("region", { name: "Document templates" });
  const quoteRow = table.getByRole("row").filter({ hasText: "Built-in" });
  await expect(quoteRow).toHaveCount(1);
  await expect(quoteRow).toContainText(/Quote.*Quote.*A4.*EU envelope \(DL\).*Default/);

  // New template asks where to start (6.5.0 Step 8).
  await page.getByRole("button", { name: "New template" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Start empty").check();
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/settings\/documents\/new\?/);
  await expect(page.getByRole("heading", { name: "New template" })).toBeVisible();

  // Empty: the window its layout needs, the lines table and the totals.
  const zone = (name: string) => page.getByRole("region", { name, exact: true });
  const rows = (name: string) => zone(name).getByRole("listitem");
  await expect(rows("Header")).toHaveText([/Envelope window/]);
  await expect(rows("Body")).toHaveText([/Lines table/, /Totals/]);
  await expect(rows("Footer")).toHaveCount(0);

  await page.getByLabel("Name", { exact: true }).fill("US letter");
  await pick(page.getByLabel("Paper"), "Letter");
  // The page's settings fold into blocks (6.6.0 Step 5): open the Page one for the accent.
  await openBlock(page, "Page");
  await page.getByLabel("Accent color", { exact: true }).fill("#aa3300");

  // A text section with a variable, added to the body: it comes last and opens its settings.
  await zone("Body").getByLabel("Add a section to Body").click();
  await zone("Body").getByRole("button", { name: "Text", exact: true }).click();
  await expect(rows("Body")).toHaveText([/Lines table/, /Totals/, /Text/]);
  const text = page.getByRole("textbox", { name: "Text of Text" });
  await text.click();
  await page.keyboard.type("Dear ");
  await page.keyboard.type("{{client.name");
  await page.keyboard.press("Enter");
  await expect(text.locator("[data-variable]")).toHaveCount(1);

  // Ordered with the buttons, then with the keyboard on its handle: Space, an arrow, Space.
  await zone("Body").getByRole("button", { name: "Move Text up" }).click();
  await expect(rows("Body")).toHaveText([/Lines table/, /Text/, /Totals/]);
  await zone("Body").getByRole("button", { name: "Move Text", exact: true }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Space");
  await expect(rows("Body")).toHaveText([/Text/, /Lines table/, /Totals/]);

  // The preview: the server's PDF, drawn page by page, and its page count.
  const preview = page.getByRole("region", { name: "Preview" });
  await expect(
    preview.getByRole("img", { name: /^Preview of US letter, page 1 of \d$/ }),
  ).toBeVisible();
  await expect(preview.getByTestId("preview-pages")).toHaveText("1 page");
  // A click on the lines table in the preview selects it.
  await preview.locator('[data-box="lines"]').first().click();
  const linesPanel = page.getByRole("region", { name: "Lines table" });
  await expect(linesPanel).toBeVisible();

  // A column added in the lines table's settings shows in the preview (6.5.0 Step 9). Each
  // column folds, the first open, the rest when opened (6.6.0 Step 5).
  await linesPanel.getByRole("button", { name: "Add column" }).click();
  const added = linesPanel.getByRole("region", { name: "Column 6: Tax name", exact: true });
  await added.getByRole("button", { name: "Column 6: Tax name", exact: true }).click();
  const previewed = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/costs/document-templates/preview") &&
      (r.request().postData() ?? "").includes('"key":"printTime"'),
  );
  await pick(added.getByLabel("Shows"), "Print time");
  await expect(
    linesPanel.getByRole("region", { name: "Column 6: Print time", exact: true }),
  ).toBeVisible();
  const { pdf } = (await (await previewed).json()) as { pdf: string };
  expect(await pdfText(new Uint8Array(Buffer.from(pdf, "base64")))).toContain("Printtime");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page).toHaveURL(/\/settings\/documents\/(?!new)[\w-]+$/);
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  const all = await templates(app.api);
  const own = all.find((x) => x.name === "US letter");
  expect(own).toMatchObject({ format: "LETTER", isDefault: false, layout: "euEnvelope" });
  expect(own?.content.page.accent).toBe("#aa3300");
  const body = own?.content.body.sections ?? [];
  expect(body.map((s) => s.type)).toEqual(["text", "linesTable", "totals"]);
  expect(JSON.stringify(body[1])).toContain('"key":"printTime"');
  expect(JSON.stringify(body[0]?.content)).toContain('"name":"client.name"');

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
  const doc = page.getByRole("region", { name: "Quote document", exact: true });
  const made = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate" }).click();
  expect(await pageSize((await (await made).path()) as string)).toEqual([595, 842]);

  const picker = page.getByLabel("Document template");
  await expect(picker).toHaveValue("Default (Quote)");
  await pick(picker, "US letter");
  await expect(doc.getByRole("button", { name: "Generate again" })).toBeDisabled();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved.")).toBeVisible();
  await expect(doc).toContainText("The quote changed since its document was made");
  const again = page.waitForEvent("download");
  await doc.getByRole("button", { name: "Generate again" }).click();
  expect(await pageSize((await (await again).path()) as string)).toEqual([612, 792]);
  await page.reload();
  await expect(page.getByLabel("Document template")).toHaveValue(own?.name ?? "");

  // Edit template opens the template the quote picked in the editor.
  await page.getByRole("link", { name: "Edit template" }).click();
  await expect(page).toHaveURL(new RegExp(`/settings/documents/${own?.id}$`));
  await expect(page.getByRole("heading", { name: "US letter" })).toBeVisible();
});

test("document templates: edit in the page, duplicate, make default, search, reset and remove", async ({
  page,
  app,
}) => {
  await page.goto("/settings/documents");
  const table = page.getByRole("region", { name: "Document templates" });
  const dialog = page.getByRole("dialog");
  const generic = async () => (await templates(app.api))[0]?.content.options.genericClient;
  const status = page.getByRole("status");

  // Edit the built-in in its page; the table resets it to as shipped.
  await table.getByRole("button", { name: "Edit Quote" }).click();
  await expect(page).toHaveURL(/\/settings\/documents\/builtin-quote$/);
  await expect(page.getByLabel("Type", { exact: true })).toBeDisabled();
  await openBlock(page, "Page");
  const client = page.getByLabel("Generic client name");
  await client.fill(" ");
  await expect(page.getByText("Give the generic client a name.")).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(status.filter({ hasText: "Check the highlighted page settings." })).toBeVisible();
  await client.fill("Walk-in customer");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(status.filter({ hasText: "Saved" })).toBeVisible();
  await expect.poll(generic).toBe("Walk-in customer");

  // The accent left to the default (6.7.0 Step 3c): the switch on, saved, and still on after a reload.
  await page.getByText("Use the default accent color").click();
  await expect(page.getByLabel("Accent color", { exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(status.filter({ hasText: "Saved" })).toBeVisible();
  await page.reload();
  await openBlock(page, "Page");
  await expect(page.getByRole("switch", { name: "Use the default accent color" })).toBeChecked();
  await expect(page.getByLabel("Accent color", { exact: true })).toBeDisabled();

  // Selecting a section opens its settings where the user is: the page doesn't scroll down to the
  // preview, and the details' one-line value editors (no tables) draw without an error.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await expect(
    page.getByRole("region", { name: "Preview" }).getByRole("img", { name: /^Preview of Quote/ }),
  ).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page
    .getByRole("region", { name: "Body", exact: true })
    .getByRole("button", { name: /^Details/ })
    .click();
  const details = page.getByRole("region", { name: "Details", exact: true });
  await expect(details.locator("[contenteditable='true']").first()).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(errors).toEqual([]);
  await page.goto("/settings/documents");
  await table.getByRole("button", { name: "Reset Quote to as shipped" }).click();
  await expect.poll(generic).toBe("Final consumer");

  await table.getByRole("button", { name: "Duplicate Quote" }).click();
  await table.getByRole("button", { name: "Make Quote (copy) the default" }).click();
  await expect
    .poll(() => nameAndDefault(app.api))
    .toEqual([
      ["Quote", false],
      ["Quote (copy)", true],
    ]);
  await expect(table.getByRole("row").filter({ hasText: "Quote (copy)" })).toContainText("Default");

  // The search is the Name column's filter, in its header like every list's.
  await expect(page.getByRole("searchbox", { name: "Search templates" })).toHaveCount(0);
  await table.getByRole("button", { name: "Filter by Name" }).click();
  await page.getByRole("searchbox", { name: "Contains" }).fill("copy");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(1);
  await expect(table.getByRole("button", { name: "Edit Quote (copy)" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(2);
  // The Layout column filters by the layouts ticked.
  await table.getByRole("button", { name: "Filter by Layout" }).click();
  await page.getByRole("checkbox", { name: "Blank" }).check();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(0);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(table.getByRole("button", { name: /^Edit / })).toHaveCount(2);

  // The editor's Default switch: on the built-in it makes it the default again.
  await table.getByRole("button", { name: "Edit Quote", exact: true }).click();
  await page.getByRole("switch", { name: "Default template of its type" }).check({ force: true });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(status.filter({ hasText: "Saved" })).toBeVisible();
  await expect
    .poll(() => nameAndDefault(app.api))
    .toEqual([
      ["Quote", true],
      ["Quote (copy)", false],
    ]);
  await expect(page.getByRole("switch", { name: "Default template of its type" })).toBeDisabled();
  await page.goto("/settings/documents");

  // A built-in can't be removed; removing the default hands it back to the built-in.
  await table.getByRole("button", { name: "Make Quote (copy) the default" }).click();
  await expect(table.getByRole("button", { name: "Remove Quote", exact: true })).toHaveCount(0);
  await table.getByRole("button", { name: "Remove Quote (copy)" }).click();
  await dialog.getByRole("button", { name: "Remove" }).click();
  await expect.poll(() => nameAndDefault(app.api)).toEqual([["Quote", true]]);
});

test("document templates: the layouts, the envelope's window kept or turned into text", async ({
  page,
  app,
}) => {
  const stored = async () => (await templates(app.api))[0];
  const header = async () => (await stored())?.content.header.sections.map((s) => s.type);
  const layout = async (label: string) => {
    await pick(page.getByLabel("Layout"), label);
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  };

  await page.goto("/settings/documents/builtin-quote");
  await expect(page.getByLabel("Layout")).toHaveValue("EU envelope (DL)");
  // The layout hint sits behind the (i) icon next to the Layout label.
  await page
    .locator('label:text-is("Layout") + span')
    .getByRole("button", { name: "Hint" })
    .hover();
  await expect(page.getByText(/the left window of a US #10 envelope/)).toBeVisible();
  // The layout owns the window: it can't be removed or copied.
  const window = page
    .getByRole("region", { name: "Header", exact: true })
    .getByRole("listitem")
    .filter({ hasText: "Envelope window" });
  await expect(window).toHaveCount(1);
  await expect(window.getByRole("button", { name: /^Remove/ })).toHaveCount(0);
  await expect(window.getByRole("button", { name: /^Duplicate/ })).toHaveCount(0);

  // On a phone the list and the settings or the preview show, with a switch between them.
  await page.setViewportSize({ width: 390, height: 800 });
  const preview = page.getByRole("region", { name: "Preview" });
  const sections = page.getByRole("navigation", { name: "Sections" });
  await expect(preview).toBeHidden();
  await expect(sections).toBeVisible();
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(preview).toBeVisible();
  await expect(sections).toBeHidden();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await expect(sections).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });

  // The window is drawn where the layout fixes it (6.5.0 Step 10).
  await expect(preview.locator("[data-window]")).toBeVisible({ timeout: 30_000 });
  const said = page.getByRole("status").filter({ hasText: /^(The window|Blank has no window)/ });
  await layout("US envelope (#10)");
  await expect(said).toHaveText(
    "The window moved to where the US envelope (#10) has it. Its content is kept.",
  );
  expect(await stored()).toMatchObject({ layout: "usEnvelope" });
  expect(await header()).toEqual(["image", "text", "envelopeWindow"]);

  // Blank: the window's text moves to the top of the page.
  await layout("Blank");
  await expect(said).toHaveText(
    "Blank has no window: what it showed is now a Text section at the top of the header.",
  );
  expect(await stored()).toMatchObject({ layout: "blank" });
  expect(await header()).toEqual(["text", "image", "text"]);
  await expect(preview.locator("[data-window]")).toHaveCount(0);

  // A section placed on the first page: drawn where it is put, the body under it.
  await page
    .getByRole("region", { name: "Header", exact: true })
    .getByRole("button", { name: /^Image/ })
    .click();
  const image = page.getByRole("region", { name: "Image", exact: true });
  // The section's settings fold into blocks (6.6.0 Step 5): open Position for the placement.
  await openBlock(page, "Position");
  await image.getByRole("switch", { name: "Place on the first page" }).check({ force: true });
  await image.getByLabel("From the left edge (mm)").fill("150");
  await image.getByLabel("From the top edge (mm)").fill("20");
  await image.getByLabel("Width (mm)").fill("40");
  // A picture uploaded for it: PNG, JPEG or SVG.
  await image.getByLabel("Upload image").setInputFiles({
    name: "stamp.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#aa3300"/></svg>',
    ),
  });
  await expect(image.getByRole("img", { name: "The uploaded image" })).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  const placed = (await stored())?.content.header.sections.find((s) => s.type === "image");
  expect(placed?.place).toEqual({ x: 150, y: 20, width: 40 });
  expect(placed?.source).toMatch(/^image:[a-f0-9]{32}\.svg$/);
  // 150 mm from the left edge: three quarters of the way across the A4 page.
  const box = preview.locator(`[data-box="${placed?.id}"]`).first();
  await expect(box).toHaveAttribute("style", /left: 71\.4\d*%/, { timeout: 30_000 });
  await page.goto("/settings/documents");
  await expect(
    page
      .getByRole("region", { name: "Document templates" })
      .getByRole("row")
      .filter({ hasText: "Built-in" }),
  ).toContainText("Blank");
});
