import * as fs from "fs";
import { Vault, TFile } from "obsidian";
import { VAULT_FOLDER_ACTION } from "./constants";
import { getVaultFolderPath } from "./VaultFolderOpener";

// Links in angle brackets may contain spaces
const FILE_URI_REGEX = /<(file:\/\/[^>\n]+)>|file:\/\/[^\s)>"]+/g;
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
      const uri = match[1] ?? match[0];
      try {
        const url = new URL(uri);
        const pathname = decodeURIComponent(url.pathname);
        // A host means a UNC path: file://server/share -> \\server\share
        // A drive letter loses its leading slash: /C:/Users -> C:/Users
        const filePath = url.host
          ? `\\\\${url.host}${pathname.replace(/\//g, "\\")}`
          : pathname.replace(/^\/([A-Za-z]:)/, "$1");
        if (!fs.existsSync(filePath)) {
          broken.push(uri);
        }
      } catch (error) {
        // A link that is no valid URI cannot be opened either
        if (!(error instanceof TypeError || error instanceof URIError)) {
          throw error;
        }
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
