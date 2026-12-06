import * as fs from "fs";
import * as path from "path";
import { Notice, ObsidianProtocolData } from "obsidian";
import { shell } from "@electron/remote";

export function getVaultFolderPath(vaultPath: string, relativePath: string) {
  const folderPath = path.resolve(vaultPath, relativePath);
  const relativeToVault = path.relative(vaultPath, folderPath);
  if (
    relativeToVault === ".." ||
    relativeToVault.startsWith(".." + path.sep) ||
    path.isAbsolute(relativeToVault)
  ) {
    throw new Error(`Folder is outside of the vault: ${relativePath}`);
  }
  return folderPath;
}

export async function openVaultFolder(
  vaultPath: string,
  params: ObsidianProtocolData,
) {
  try {
    const folderPath = getVaultFolderPath(vaultPath, params.folder ?? "");
    if (!fs.existsSync(folderPath)) {
      throw new Error(`Folder does not exist: ${params.folder}`);
    }
    const error: string = await shell.openPath(folderPath);
    if (error) {
      throw new Error(error);
    }
  } catch (error) {
    new Notice("Could not open folder. " + (error as Error).message);
  }
}
