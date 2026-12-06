import { Modal, App, Notice, MarkdownView } from "obsidian";
import { dialog } from "@electron/remote";
import FileLink from "../main";
import { FileEmbeder } from "./FileEmbeder";

export class FileLinkModal extends Modal {
  plugin: FileLink;
  selectedFilesDiv: HTMLDivElement = document.createElement("div");
  filePaths: string[] = [];
  folderPaths: string[] = [];

  constructor(app: App, plugin: FileLink) {
    super(app);
    this.plugin = plugin;
  }

  async onOpen() {
    const { contentEl } = this;

    const mainContainer = contentEl.createEl("div", {
      cls: "bfl-container",
    });

    const fileSelectionSection = mainContainer.createEl("div", {
      cls: "bfl-selection-section",
    });

    const selectButtons = fileSelectionSection.createEl("div", {
      cls: "bfl-select-buttons",
    });

    const fileButton = selectButtons.createEl("button", {
      text: "Select files",
      cls: "mod-cta",
    });

    const folderButton = selectButtons.createEl("button", {
      text: "Select folders",
    });

    this.selectedFilesDiv = fileSelectionSection.createEl("div", {
      cls: "bfl-selected-files",
    });

    this.displaySelectedFiles([]);

    const checkboxContainer = mainContainer.createEl("div", {
      cls: "bfl-checkbox-container",
    });

    const createCheckboxGroup = (
      id: string,
      label: string,
      initialValue: boolean,
    ) => {
      const wrapper = checkboxContainer.createEl("div", {
        cls: "bfl-checkbox-group",
      });

      const checkbox = wrapper.createEl("input", {
        type: "checkbox",
        attr: {
          id: id,
          style: "margin: 0;",
        },
      });

      wrapper.createEl("label", {
        text: label,
        attr: {
          for: id,
          style: "margin: 0; user-select: none;",
        },
      });

      checkbox.checked = initialValue;
      return checkbox;
    };

    const checkboxEmbed = createCheckboxGroup(
      "embed",
      "Embed file",
      this.plugin.settings.embedFile,
    );

    const checkboxFileFolder = createCheckboxGroup(
      "file-folder",
      "Link folder",
      this.plugin.settings.linkFolder,
    );

    const checkboxFolderName = createCheckboxGroup(
      "folder-name",
      "Use folder name",
      this.plugin.settings.useFolderName,
    );

    const checkboxFileEnding = createCheckboxGroup(
      "file-ending",
      "Show file extension",
      this.plugin.settings.showFileEnding,
    );

    const buttonContainer = mainContainer.createEl("div", {
      cls: "button-container",
      attr: {
        style: "margin-top: 5px;",
      },
    });

    const submitButton = buttonContainer.createEl("button", {
      text: "Add file link",
      cls: "mod-cta",
    });

    contentEl.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitButton.click();
      }
    });

    fileButton.addEventListener("click", async () => {
      try {
        const result = await dialog.showOpenDialog({
          properties: ["openFile", "multiSelections"],
          filters: [{ name: "All Files", extensions: ["*"] }],
        });

        if (!result.canceled && result.filePaths.length > 0) {
          this.filePaths = result.filePaths;
          this.displaySelectedFiles([...this.filePaths, ...this.folderPaths]);
        }
      } catch (error) {
        new Notice("Error selecting files: " + (error as Error).message);
      }
    });

    folderButton.addEventListener("click", async () => {
      try {
        const result = await dialog.showOpenDialog({
          properties: ["openDirectory", "multiSelections"],
        });

        if (!result.canceled && result.filePaths.length > 0) {
          this.folderPaths = result.filePaths;
          this.displaySelectedFiles([...this.filePaths, ...this.folderPaths]);
        }
      } catch (error) {
        new Notice("Error selecting folders: " + (error as Error).message);
      }
    });

    submitButton.addEventListener("click", () => {
      const linkCount = this.filePaths.length + this.folderPaths.length;
      if (linkCount > 0) {
        // Update settings
        this.plugin.settings.linkFolder = checkboxFileFolder.checked;
        this.plugin.settings.useFolderName = checkboxFolderName.checked;
        this.plugin.settings.showFileEnding = checkboxFileEnding.checked;
        this.plugin.settings.embedFile = checkboxEmbed.checked;

        const fe = new FileEmbeder(this.plugin.settings);

        let linkString = "";
        if (checkboxEmbed.checked) {
          this.filePaths.forEach((file) => {
            linkString += fe.getEmbedMarkdownLink(file);
          });
        } else {
          this.filePaths.forEach((file) => {
            linkString += fe.getMarkdownLink(file, linkCount > 1);
          });
        }
        // Folders cannot be embedded, so they are always links
        this.folderPaths.forEach((folder) => {
          linkString += fe.getFolderMarkdownLink(
            folder,
            this.plugin.vaultPath,
            linkCount > 1 && !checkboxEmbed.checked,
          );
        });
        this.addAtCursor(linkString);

        this.close();
        new Notice(`Added ${linkCount} link(s)`);
      } else {
        new Notice("No files selected");
      }
    });
  }

  private displaySelectedFiles(files: string[]) {
    this.selectedFilesDiv.empty();

    if (files.length === 0) {
      this.selectedFilesDiv.createEl("p", {
        text: "No files selected",
        cls: "no-files-message",
        attr: {
          style:
            "color: var(--text-muted); font-style: italic; margin: 0; padding: 8px;",
        },
      });
      return;
    }

    const fileList = this.selectedFilesDiv.createEl("ul", {
      cls: "selected-files-list",
      attr: {
        style: "list-style: none; padding: 0; margin: 0;",
      },
    });

    files.forEach((filePath) => {
      const fileName = filePath.split(/[\\/]/).pop() || filePath;
      fileList.createEl("li", {
        text: fileName,
        cls: "selected-file-item",
        attr: {
          style:
            "padding: 4px 8px; border-bottom: 1px solid var(--background-modifier-border);",
        },
      });
    });
  }

  addAtCursor(s: string) {
    const markdownView = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (markdownView) {
      const editor = markdownView.editor;
      const currentLine = editor.getCursor();
      editor.replaceRange(s, currentLine, currentLine);
    }
  }

  onClose() {
    const { contentEl } = this;
    contentEl.empty();
  }
}
