import { tool } from "@opencode-ai/plugin";

export interface ClipboardConfig {
  /** Size threshold (bytes) above which big pastes are hidden/summarized. Default: 2000 */
  bigPasteThreshold: number;
  /** Whether big paste hiding is enabled by default. Default: true */
  hideBigPaste: boolean;
  /** Clipboard command to use: "xclip", "xsel", "pbcopy", "wl-copy", or "auto". Default: "auto" */
  clipboardCommand: string;
}

const DEFAULT_CONFIG: ClipboardConfig = {
  bigPasteThreshold: 2000,
  hideBigPaste: true,
  clipboardCommand: "auto",
};

function resolveClipboardCmd(configured: string): string {
  if (configured !== "auto") return configured;
  if (process.platform === "darwin") return "pbcopy";
  try {
    Bun.spawnSync(["which", "wl-copy"]);
    return "wl-copy";
  } catch {}
  try {
    Bun.spawnSync(["which", "xclip"]);
    return "xclip";
  } catch {}
  try {
    Bun.spawnSync(["which", "xsel"]);
    return "xsel";
  } catch {}
  return "xclip";
}

export async function writeToClipboard(text: string, cmd?: string): Promise<boolean> {
  const command = cmd || resolveClipboardCmd("auto");
  try {
    switch (command) {
      case "pbcopy":
        Bun.spawnSync(["pbcopy"], { stdin: text, stderr: "pipe" });
        return true;
      case "wl-copy":
        Bun.spawnSync(["wl-copy"], { stdin: text, stderr: "pipe" });
        return true;
      case "xclip":
        Bun.spawnSync(["xclip", "-selection", "clipboard"], { stdin: text, stderr: "pipe" });
        return true;
      case "xsel":
        Bun.spawnSync(["xsel", "--clipboard", "--input"], { stdin: text, stderr: "pipe" });
        return true;
      default:
        Bun.spawnSync([command], { stdin: text, stderr: "pipe" });
        return true;
    }
  } catch (e) {
    return false;
  }
}

export async function readFromClipboard(cmd?: string): Promise<string> {
  const command = cmd || resolveClipboardCmd("auto");
  try {
    switch (command) {
      case "pbcopy": {
        const r = Bun.spawnSync(["pbpaste"], { stdout: "pipe" });
        return r.stdout?.toString() || "";
      }
      case "wl-copy": {
        const r = Bun.spawnSync(["wl-paste"], { stdout: "pipe" });
        return r.stdout?.toString() || "";
      }
      case "xclip": {
        const r = Bun.spawnSync(["xclip", "-selection", "clipboard", "-o"], { stdout: "pipe" });
        return r.stdout?.toString() || "";
      }
      case "xsel": {
        const r = Bun.spawnSync(["xsel", "--clipboard", "--output"], { stdout: "pipe" });
        return r.stdout?.toString() || "";
      }
      default:
        return "";
    }
  } catch (e) {
    return "";
  }
}

export default async function clipboardPlugin(input: any, options?: any) {
  const config: ClipboardConfig = { ...DEFAULT_CONFIG, ...(options || {}) };
  const clipCmd = resolveClipboardCmd(config.clipboardCommand);

  const state = {
    hideBigPaste: config.hideBigPaste,
    bigPasteThreshold: config.bigPasteThreshold,
  };

  return {
    id: "opencode-clipboard",
    config(cfg: any) {},

    tool: {
      clipboard: tool({
        description: "Copy text to system clipboard or read from it. Actions: copy, read, toggle-hide, status",
        args: {
          action: tool.schema.string().describe("Action: copy, read, toggle-hide, or status"),
          text: tool.schema.string().optional().describe("Text to copy (for 'copy' action)"),
        },
        async execute(args: { action: string; text?: string }, ctx: any) {
          switch (args.action) {
            case "copy": {
              if (!args.text) return "Error: no text provided for copy action";
              const ok = await writeToClipboard(args.text, clipCmd);
              return ok ? "Copied to clipboard" : `Failed to copy (command: ${clipCmd})`;
            }
            case "read": {
              const text = await readFromClipboard(clipCmd);
              return text || "(clipboard empty or unreadable)";
            }
            case "toggle-hide": {
              state.hideBigPaste = !state.hideBigPaste;
              const status = state.hideBigPaste ? "ON" : "OFF";
              return `Big paste hiding: ${status} (threshold: ${state.bigPasteThreshold} bytes)`;
            }
            case "status": {
              return [
                `Big paste hiding: ${state.hideBigPaste ? "ON" : "OFF"}`,
                `Threshold: ${state.bigPasteThreshold} bytes`,
                `Clipboard command: ${clipCmd}`,
              ].join("\n");
            }
            default:
              return `Unknown action: ${args.action}. Use: copy, read, toggle-hide, status`;
          }
        },
      }),
    },
  };
}
