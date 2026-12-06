import { FileLinkSettings } from "./interfaces";

export const DEFAULT_SETTINGS: FileLinkSettings = {
  linkPrefix: "",
  showFileEnding: false,
  linkFolder: false,
  useFolderName: false,
  embedFile: false,
};

export const SUPPORTED_EMBED_FILE_TYPES = [
  ".md",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".bmp",
  ".svg",
  ".mp3",
  ".webm",
  ".wav",
  ".m4a",
  ".ogg",
  ".3gp",
  ".flac",
  ".mp4",
  ".webm",
  ".ogv",
  ".pdf",
];

export const VAULT_FOLDER_ACTION = "file-link";
