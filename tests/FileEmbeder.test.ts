import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { Notice } from "obsidian";
import { FileEmbeder } from "../src/FileEmbeder";
import { DEFAULT_SETTINGS, SUPPORTED_EMBED_FILE_TYPES } from "../src/constants";

vi.mock("obsidian", () => ({
  Notice: vi.fn(),
}));

vi.mock("@electron/remote", () => ({}));

const defaultEmbeder = () => new FileEmbeder({ ...DEFAULT_SETTINGS });

beforeEach(() => {
  vi.mocked(Notice).mockClear();
});

describe("getPathInformation", () => {
  it("parses a standard file path", () => {
    const info = defaultEmbeder().getPathInformation(
      "/home/user/docs/report.pdf",
    );
    expect(info.filename).toBe("report.pdf");
    expect(info.name).toBe("report");
    expect(info.ext).toBe(".pdf");
    expect(info.dir).toBe("/home/user/docs");
  });

  it("handles a file with no extension", () => {
    const info = defaultEmbeder().getPathInformation("/home/user/README");
    expect(info.filename).toBe("README");
    expect(info.name).toBe("README");
    expect(info.ext).toBe("");
  });
});

describe("getMarkdownLink", () => {
  it("uses filename without extension by default", () => {
    const link = defaultEmbeder().getMarkdownLink(
      "/home/user/docs/report.pdf",
      false,
    );
    expect(link).toBe("[report](<file:////home/user/docs/report.pdf>)\n");
  });

  it("includes extension when showFileEnding is true", () => {
    const embeder = new FileEmbeder({
      ...DEFAULT_SETTINGS,
      showFileEnding: true,
    });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", false);
    expect(link).toBe("[report.pdf](<file:////home/user/docs/report.pdf>)\n");
  });

  it("links to folder when linkFolder is true", () => {
    const embeder = new FileEmbeder({ ...DEFAULT_SETTINGS, linkFolder: true });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", false);
    expect(link).toBe("[/home/user/docs](<file:////home/user/docs>)\n");
  });

  it("uses folder name when useFolderName is true", () => {
    const embeder = new FileEmbeder({
      ...DEFAULT_SETTINGS,
      linkFolder: true,
      useFolderName: true,
    });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", false);
    expect(link).toBe("[docs](<file:////home/user/docs>)\n");
  });

  it("prepends prefix when printPrefix is true", () => {
    const embeder = new FileEmbeder({ ...DEFAULT_SETTINGS, linkPrefix: "-" });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", true);
    expect(link).toBe("- [report](<file:////home/user/docs/report.pdf>)\n");
  });

  it("does not prepend prefix when printPrefix is false", () => {
    const embeder = new FileEmbeder({ ...DEFAULT_SETTINGS, linkPrefix: "-" });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", false);
    expect(link).toBe("[report](<file:////home/user/docs/report.pdf>)\n");
  });

  it("shows the file name when showFileEnding and linkFolder are true", () => {
    const embeder = new FileEmbeder({
      ...DEFAULT_SETTINGS,
      linkFolder: true,
      showFileEnding: true,
    });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", false);
    expect(link).toBe("[report.pdf](<file:////home/user/docs>)\n");
  });

  it("puts no space after a ! prefix", () => {
    const embeder = new FileEmbeder({ ...DEFAULT_SETTINGS, linkPrefix: "!" });
    const link = embeder.getMarkdownLink("/home/user/docs/report.pdf", true);
    expect(link).toBe("![report](<file:////home/user/docs/report.pdf>)\n");
  });

  it("puts the server of a UNC path into the host of the URI", () => {
    const link = defaultEmbeder().getMarkdownLink(
      "\\\\server1\\public\\demo.docx",
      false,
    );
    expect(link).toMatch(/\(<file:\/\/server1\/public\/demo\.docx>\)\n$/);
  });

  it("normalizes the path", () => {
    const link = defaultEmbeder().getMarkdownLink(
      "/home/user/../user/docs//report.pdf",
      false,
    );
    expect(link).toBe("[report](<file:////home/user/docs/report.pdf>)\n");
  });
});

describe("getFolderMarkdownLink", () => {
  it("links a vault folder with a relative obsidian link", () => {
    const link = defaultEmbeder().getFolderMarkdownLink(
      "/vault/Documents/Vault Folder",
      "/vault",
      false,
    );
    expect(link).toBe(
      "[Vault Folder](<obsidian://file-link?folder=Documents%2FVault%20Folder>)\n",
    );
  });

  it("links an external folder with a file URI", () => {
    const link = defaultEmbeder().getFolderMarkdownLink(
      "/home/user/External Folder",
      "/vault",
      false,
    );
    expect(link).toBe(
      "[External Folder](<file:////home/user/External Folder>)\n",
    );
  });

  it("links a folder next to the vault with a file URI", () => {
    const link = defaultEmbeder().getFolderMarkdownLink(
      "/vault-other/Docs",
      "/vault",
      false,
    );
    expect(link).toBe("[Docs](<file:////vault-other/Docs>)\n");
  });

  it("prepends the prefix when printPrefix is true", () => {
    const embeder = new FileEmbeder({ ...DEFAULT_SETTINGS, linkPrefix: "-" });
    const link = embeder.getFolderMarkdownLink("/home/user/docs", "/vault", true);
    expect(link).toBe("- [docs](<file:////home/user/docs>)\n");
  });
});

describe("getEmbedMarkdownLink", () => {
  it("prepends ! for supported embed types", () => {
    const link = defaultEmbeder().getEmbedMarkdownLink("/home/user/image.png");
    expect(link).toBe("![image](<file:////home/user/image.png>)\n");
  });

  it("still returns a link for unsupported embed types", () => {
    const link = defaultEmbeder().getEmbedMarkdownLink(
      "/home/user/archive.zip",
    );
    expect(link).toBe("![archive](<file:////home/user/archive.zip>)\n");
  });
});

describe("getEmbedMarkdownLink notice", () => {
  it.each(SUPPORTED_EMBED_FILE_TYPES)("shows no notice for %s files", (ext) => {
    defaultEmbeder().getEmbedMarkdownLink(`/home/user/file${ext}`);

    expect(Notice).not.toHaveBeenCalled();
  });

  it("shows a notice for unsupported file types", () => {
    defaultEmbeder().getEmbedMarkdownLink("/home/user/archive.zip");

    expect(Notice).toHaveBeenCalledOnce();
  });
});

describe("copyFile", () => {
  let root: string;

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "file-link-"));
  });

  afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("copies the file into a new target folder", () => {
    // given
    const source = path.join(root, "source.txt");
    fs.writeFileSync(source, "content");
    const targetDir = path.join(root, "nested", "target");

    // when
    const destPath = defaultEmbeder().copyFile(source, targetDir);

    // then
    expect(destPath).toBe(path.join(targetDir, "source.txt"));
    expect(fs.readFileSync(destPath, "utf8")).toBe("content");
  });

  it("throws when the source file does not exist", () => {
    // when / then
    expect(() =>
      defaultEmbeder().copyFile(path.join(root, "missing.txt"), root),
    ).toThrow(/^File copy failed: /);
  });
});
