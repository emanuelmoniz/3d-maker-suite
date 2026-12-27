// @vitest-environment jsdom
import type { ImageRole, ProjectDetail, Publication } from "@3d-maker-suite/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, expect, test } from "vitest";
import { loadNamespace } from "../../i18n.ts";
import { ListingImages } from "./ListingImages.tsx";

type ImageRow = Publication["images"][number];

beforeAll(async () => {
  await loadNamespace("publishing");
});

/** A project listing these files; anything not listed is gone from disk. */
const projectOf = (paths: string[]) =>
  ({
    id: "p1",
    meta: { files: paths.map((path) => ({ path, kind: "image", size: 1 })) },
    folderState: "ok",
  }) as unknown as ProjectDetail;

const img = (path: string, role: ImageRole): ImageRow => ({
  path,
  role,
  width: null,
  height: null,
  sort: 0,
});

const render = (images: ImageRow[], project: ProjectDetail) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <ListingImages
        project={project}
        images={images}
        onChange={() => {}}
        platform={undefined}
        withProfile
        readOnly={false}
      />
    </QueryClientProvider>,
  );

test("the same file can be a real photo and the profile photo at once", () => {
  const html = render([img("a.png", "photo"), img("a.png", "profilePhoto")], projectOf(["a.png"]));
  // Both groups name it, and each shows its own tile.
  expect(html).toContain("Real photos");
  expect(html).toContain("Profile photos");
  expect(html.match(/<img/g)).toHaveLength(2);
});

test("an image whose file is gone shows a placeholder and its name, with remove", () => {
  const html = render([img("gone.png", "photo")], projectOf([]));
  expect(html).toContain("The image file is gone.");
  expect(html).toContain("gone.png");
  expect(html).toContain("Remove gone.png");
  expect(html).not.toContain("<img");
});
