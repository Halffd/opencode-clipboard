# opencode-clipboard

Provides clipboard integration for OpenCode, allowing the AI agent to copy text to and read from the system clipboard, plus a TUI plugin that intercepts large pastes and provides keyboard shortcuts for clipboard operations.

## Features

- **Cross-platform clipboard support** — xclip, xsel, wl-copy (Wayland), pbcopy/pbpaste (macOS), auto-detection
- **Server-side tool** for the AI — copy text to clipboard, read from clipboard, toggle big-paste hiding, show status
- **TUI keyboard shortcuts:**
  - **Ctrl+C** (with text in input) — copies current textbox content to clipboard (instead of interrupt)
  - **Ctrl+X** leader key — P = toggle big paste hiding, Q = copy input to clipboard
- **Big paste interception** — when a paste exceeds the threshold, it is blocked from the input and copied to clipboard instead, with a warning toast
- **Slash commands** — `/clipboard:toggle-hide`, `/clipboard:copy-input`

## Installation

Add the plugin to your `opencode.json`:

**From GitHub:**

```json
{
  "plugin": [
    "github:Halffd/opencode-clipboard"
  ]
}
```

**From local path:**

```json
{
  "plugin": [
    "file:///absolute/path/to/opencode-clipboard"
  ]
}
```

## Tool

The `clipboard` tool is exposed with the following actions:

| Action | Description |
|--------|-------------|
| `copy` | Copy text to the system clipboard |
| `read` | Read text from the system clipboard |
| `toggle-hide` | Toggle big paste hiding |
| `status` | Show current clipboard configuration |

## Configuration

Options can be set in `opencode.json` under the plugin config key:

| Option | Default | Description |
|--------|---------|-------------|
| `bigPasteThreshold` | `2000` | Size in bytes above which pastes are blocked/summarized |
| `hideBigPaste` | `true` | Whether big paste hiding is enabled by default |
| `clipboardCommand` | `"auto"` | Clipboard command: "xclip", "xsel", "pbcopy", "wl-copy", or "auto" |
