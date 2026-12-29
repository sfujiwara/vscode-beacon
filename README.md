# vscode-beacon

A lightweight cursor highlight extension for VS Code inspired by Emacs [`beacon`](https://github.com/Malabarba/beacon).
When switching tabs/split panes or returning to the VS Code window, a fading gradient highlight extends from the cursor so you never lose track of it.

## Commands

| Command | Title | Description |
| --- | --- | --- |
| `beacon.blink` | Beacon: Blink at Cursor | Manually blink at the current cursor position |
| `beacon.toggle` | Beacon: Toggle Enabled | Toggle automatic blinking on or off |

### Blinking when returning from Terminal or Sidebar

VS Code's Extension API does not emit focus events when returning from the terminal or sidebar to the same active editor. To blink immediately on your own shortcut, chain `beacon.blink` with VS Code's built-in `runCommands` in `keybindings.json`:

```json
{
  "key": "ctrl+1",
  "command": "runCommands",
  "args": {
    "commands": [
      "workbench.action.focusFirstEditorGroup",
      "beacon.blink"
    ]
  },
  "when": "terminalFocus || sideBarFocus"
}
```

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `beacon.color` | `"#ffd700"` | Base color of the gradient (`#RGB`, `#RRGGBB`, or `rgb(r, g, b)`) |
| `beacon.duration` | `800` | Fade-out duration in milliseconds (`50`–`5000`) |

## Development

```bash
npm install
npm run build
npm test
```

Open this folder in VS Code and press `F5` to launch the Extension Development Host.

To package a `.vsix` file:

```bash
npx @vscode/vsce package
```
