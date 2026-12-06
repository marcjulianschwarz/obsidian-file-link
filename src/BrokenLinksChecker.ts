import * as fs from "fs";
import { Vault, TFile } from "obsidian";
import { VAULT_FOLDER_ACTION } from "./constants";
import { getVaultFolderPath } from "./VaultFolderOpener";

const FILE_URI_REGEX = /file:\/\/[^\s)>"]+/g;
const VAULT_FOLDER_URI_REGEX = new RegExp(
  `obsidian://${VAULT_FOLDER_ACTION}\\?[^\\s)>"]*`,
  "g",
);

export async function findBrokenFileLinks(
  vault: Vault,
  vaultPath: string,
): Promise<Map<TFile, string[]>> {
  const results = new Map<TFile, string[]>();

  const files = vault.getMarkdownFiles();

  for (const file of files) {
    const content = await vault.read(file);
    const broken: string[] = [];

    let match;
    FILE_URI_REGEX.lastIndex = 0;
    while ((match = FILE_URI_REGEX.exec(content)) !== null) {
      const uri = match[0];
      const url = new URL(uri);
      const pathname = decodeURIComponent(url.pathname);
      // A host means a UNC path: file://server/share -> \\server\share
      const filePath = url.host
        ? `\\\\${url.host}${pathname.replace(/\//g, "\\")}`
        : pathname;
      if (!fs.existsSync(filePath)) {
        broken.push(uri);
      }
    }

    VAULT_FOLDER_URI_REGEX.lastIndex = 0;
    while ((match = VAULT_FOLDER_URI_REGEX.exec(content)) !== null) {
      const uri = match[0];
      const relativePath = new URL(uri).searchParams.get("folder");
      try {
        if (
          relativePath === null ||
          !fs.existsSync(getVaultFolderPath(vaultPath, relativePath))
        ) {
          broken.push(uri);
        }
      } catch {
        // The path points outside of the vault
        broken.push(uri);
      }
    }

    if (broken.length > 0) {
      results.set(file, broken);
    }
  }

  return results;
}
