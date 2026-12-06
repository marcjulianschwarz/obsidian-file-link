import * as fs from "fs";
import * as path from "path";
import { FileLinkSettings, PathInfo } from "./interfaces";
import { SUPPORTED_EMBED_FILE_TYPES, VAULT_FOLDER_ACTION } from "./constants";
import { Notice } from "obsidian";

export class FileEmbeder {
  settings: FileLinkSettings;

  constructor(settings: FileLinkSettings) {
    this.settings = settings;
  }

  getEmbedMarkdownLink(filePath: string) {
    const { ext } = this.getPathInformation(filePath);
    if (!SUPPORTED_EMBED_FILE_TYPES.includes(ext)) {
      new Notice(
        `Files of this type are not supported for embedding in Obsidian.`,
      );
    }
    return "!" + this.getMarkdownLink(filePath, false);
  }

  copyFile(sourcePath: string, targetDir: string) {
    try {
      fs.mkdirSync(targetDir, { recursive: true });

      const filename = path.basename(sourcePath);
      const destPath = path.join(targetDir, filename);

      fs.copyFileSync(sourcePath, destPath);
      return destPath;
    } catch (err) {
      console.error("Copy failed:", err);
      throw new Error(`File copy failed: ${(err as Error).message}`);
    }
  }

  getPathInformation(filePath: string): PathInfo {
    const normalizedPath = path.normalize(filePath);
    const parsedPath = path.parse(normalizedPath);

    return {
      fullPath: normalizedPath,
      dir: parsedPath.dir,
      filename: parsedPath.base,
      name: parsedPath.name,
      ext: parsedPath.ext,
    };
  }

  getMarkdownLink(filePath: string, printPrefix: boolean): string {
    const pathInfo = this.getPathInformation(filePath);
    const prefix = printPrefix ? this.settings.linkPrefix : "";
    let linkText = pathInfo.name;
    if (this.settings.linkFolder) {
      linkText = this.settings.useFolderName
        ? path.basename(pathInfo.dir)
        : pathInfo.dir;
    }
    if (this.settings.showFileEnding) {
      linkText = pathInfo.filename;
    }

    const linkPath = this.settings.linkFolder
      ? pathInfo.dir
      : pathInfo.fullPath;

    return this.formatMarkdownLink(prefix, linkText, this.getFileUri(linkPath));
  }

  getFolderMarkdownLink(
    folderPath: string,
    vaultPath: string,
    printPrefix: boolean,
  ): string {
    const pathInfo = this.getPathInformation(folderPath);
    const prefix = printPrefix ? this.settings.linkPrefix : "";
    const relativePath = path.relative(vaultPath, pathInfo.fullPath);
    const isInVault =
      relativePath !== ".." &&
      !relativePath.startsWith(".." + path.sep) &&
      !path.isAbsolute(relativePath);

    // Vault folders get a relative link that the plugin opens
    const uri = isInVault
      ? `obsidian://${VAULT_FOLDER_ACTION}?folder=${encodeURIComponent(
          relativePath.split(path.sep).join("/"),
        )}`
      : this.getFileUri(pathInfo.fullPath);

    return this.formatMarkdownLink(prefix, pathInfo.filename, uri);
  }

  private getFileUri(filePath: string): string {
    // UNC paths (\\server\share) put the server into the host part of the URI
    return filePath.startsWith("\\\\")
      ? `file:${filePath.replace(/\\/g, "/")}`
      : `file:///${filePath}`;
  }

  private formatMarkdownLink(
    prefix: string,
    text: string,
    uri: string,
  ): string {
    const space = prefix && prefix !== "!" ? " " : "";
    return `${prefix}${space}[${text}](<${uri}>)\n`;
  }
}
