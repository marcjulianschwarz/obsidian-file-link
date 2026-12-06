import { describe, it, expect, vi, beforeEach } from "vitest";
import { findBrokenFileLinks } from "../src/BrokenLinksChecker";

vi.mock("obsidian", () => ({}));

vi.mock("@electron/remote", () => ({}));

vi.mock("fs", () => ({
  existsSync: vi.fn(),
}));

import * as fs from "fs";

const makeVault = (
  files: { basename: string; path: string; content: string }[],
) => ({
  getMarkdownFiles: () =>
    files.map(({ basename, path }) => ({ basename, path })),
  read: async (file: { path: string }) =>
    files.find((f) => f.path === file.path)?.content ?? "",
});

beforeEach(() => {
  vi.mocked(fs.existsSync).mockReset();
});

describe("findBrokenFileLinks", () => {
  it("returns empty map when no file URIs exist", async () => {
    const vault = makeVault([
      { basename: "note", path: "note.md", content: "Hello world" },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    expect(result.size).toBe(0);
  });

  it("returns empty map when all linked files exist", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[doc](<file:///home/user/doc.odt>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    expect(result.size).toBe(0);
  });

  it("detects a broken file URI", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[doc](<file:///home/user/missing.odt>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    expect(result.size).toBe(1);
    const links = [...result.values()][0];
    expect(links).toContain("file:///home/user/missing.odt");
  });

  it("detects multiple broken links in the same note", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](<file:///missing1.odt>)\n[b](<file:///missing2.docx>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    const links = [...result.values()][0];
    expect(links).toHaveLength(2);
  });

  it("only reports broken links, not valid ones", async () => {
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => p === "/home/user/exists.odt",
    );
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content:
          "[a](<file:///home/user/exists.odt>) [b](<file:///home/user/missing.odt>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    const links = [...result.values()][0];
    expect(links).toHaveLength(1);
    expect(links[0]).toContain("missing.odt");
  });

  it("handles broken links across multiple notes", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      {
        basename: "note1",
        path: "note1.md",
        content: "[a](<file:///missing1.odt>)",
      },
      {
        basename: "note2",
        path: "note2.md",
        content: "[b](<file:///missing2.odt>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    expect(result.size).toBe(2);
  });

  it("handles percent-encoded paths", async () => {
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => String(p) === "/home/user/my file.odt",
    );
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](<file:///home/user/my%20file.odt>)",
      },
    ]);
    const result = await findBrokenFileLinks(vault as any, "/vault");
    expect(result.size).toBe(0);
  });

  it("checks a UNC link as a UNC path", async () => {
    // given
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => String(p) === "\\\\server1\\public\\demo.docx",
    );
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](<file://server1/public/demo.docx>)",
      },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect(result.size).toBe(0);
  });

  it.each([
    [
      "a Windows drive path",
      "[a](<file:///C:\\Users\\me\\a.pdf>)",
      "C:/Users/me/a.pdf",
    ],
    [
      "a path with spaces in angle brackets",
      "[a](<file:///home/user/My Docs/a.pdf>)",
      "/home/user/My Docs/a.pdf",
    ],
    [
      "a Windows path with spaces",
      "[a](<file:///C:\\My Docs\\a.pdf>)",
      "C:/My Docs/a.pdf",
    ],
  ])("finds the file of %s", async (_case, content, expectedPath) => {
    // given
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => String(p) === expectedPath,
    );
    const vault = makeVault([{ basename: "note", path: "note.md", content }]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect(result.size).toBe(0);
  });

  it("reports the full link with spaces", async () => {
    // given
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](<file:////home/user/My Docs/a.pdf>)",
      },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect([...result.values()][0]).toEqual([
      "file:////home/user/My Docs/a.pdf",
    ]);
  });

  it("reports a link with an invalid percent escape as broken", async () => {
    // given
    vi.mocked(fs.existsSync).mockReturnValue(true);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](<file:////home/user/100%zz.pdf>)",
      },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect([...result.values()][0]).toEqual(["file:////home/user/100%zz.pdf"]);
  });

  it("ends a link without angle brackets at the closing parenthesis", async () => {
    // given
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      {
        basename: "note",
        path: "note.md",
        content: "[a](file:///home/user/missing.odt) more text",
      },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect([...result.values()][0]).toEqual(["file:///home/user/missing.odt"]);
  });

  it("returns the notes with broken links as keys", async () => {
    // given
    vi.mocked(fs.existsSync).mockReturnValue(false);
    const vault = makeVault([
      { basename: "ok", path: "ok.md", content: "no links" },
      { basename: "bad", path: "bad.md", content: "[a](<file:///x.odt>)" },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect([...result.keys()].map((f) => f.path)).toEqual(["bad.md"]);
  });

  it.each([
    ["an existing vault folder", "Documents%2FVault%20Folder", 0],
    ["a missing vault folder", "Documents%2FMissing", 1],
    ["a vault folder link without path", "", 1],
    ["a vault folder link outside of the vault", "..%2Fother", 1],
  ])("checks %s", async (_case, query, brokenCount) => {
    // given
    vi.mocked(fs.existsSync).mockImplementation(
      (p) => String(p) === "/vault/Documents/Vault Folder",
    );
    const uri = query
      ? `obsidian://file-link?folder=${query}`
      : "obsidian://file-link?";
    const vault = makeVault([
      { basename: "note", path: "note.md", content: `[a](<${uri}>)` },
    ]);

    // when
    const result = await findBrokenFileLinks(vault as any, "/vault");

    // then
    expect([...result.values()].flat()).toHaveLength(brokenCount);
  });
});
