import { describe, it, expect, vi } from "vitest";
import { getVaultFolderPath } from "../src/VaultFolderOpener";

vi.mock("obsidian", () => ({}));
vi.mock("@electron/remote", () => ({}));

describe("getVaultFolderPath", () => {
  it.each([
    ["Documents/Vault Folder", "/vault/Documents/Vault Folder"],
    ["", "/vault"],
    ["..folder", "/vault/..folder"],
  ])("resolves %j inside the vault", (relativePath, expected) => {
    expect(getVaultFolderPath("/vault", relativePath)).toBe(expected);
  });

  it.each(["..", "../other", "Documents/../../other", "/etc"])(
    "rejects %j outside of the vault",
    (relativePath) => {
      expect(() => getVaultFolderPath("/vault", relativePath)).toThrow(
        /outside of the vault/,
      );
    },
  );
});
