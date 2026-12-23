import { describe, expect, it } from "vitest";
import { folderName } from "./newFolder.ts";

describe("folderName", () => {
  it("keeps three digits on disk, while the project is named without zeros", () => {
    expect(folderName(1, "Dragon")).toBe("001_Dragon");
    expect(folderName(42, "Benchy")).toBe("042_Benchy");
  });
});
