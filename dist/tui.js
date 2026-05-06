import { createSignal, onCleanup } from "solid-js";
import { useKeyboard, usePaste } from "@opentui/solid";
async function clipWrite(text) {
    const cmds = [
        ["xclip", "-selection", "clipboard"],
        ["xsel", "--clipboard", "--input"],
        ["wl-copy"],
        ["pbcopy"],
    ];
    for (const cmd of cmds) {
        try {
            const r = Bun.spawnSync(cmd, { stdin: text, stderr: "pipe" });
            if (r.exitCode === 0)
                return true;
        }
        catch { }
    }
    return false;
}
export default function ClipboardTuiPlugin(api) {
    const opts = api.tuiConfig?.plugins?.["opencode-clipboard"] || {};
    const threshold = opts.bigPasteThreshold ?? 2000;
    const [hideEnabled, setHideEnabled] = createSignal(opts.hideBigPaste ?? true);
    const [leaderActive, setLeaderActive] = createSignal(false);
    const [leaderTimeout, setLeaderTimeout] = createSignal(null);
    let promptRef = null;
    let lastInputText = "";
    function toast(msg, variant = "info") {
        api.ui.toast({ message: msg, variant, duration: 3000 });
    }
    function clearLeader() {
        setLeaderActive(false);
        if (leaderTimeout())
            clearTimeout(leaderTimeout());
        setLeaderTimeout(null);
    }
    function activateLeader() {
        clearLeader();
        setLeaderActive(true);
        const t = setTimeout(() => {
            setLeaderActive(false);
            setLeaderTimeout(null);
        }, 5000);
        setLeaderTimeout(t);
    }
    function getCurrentInput() {
        if (promptRef?.current?.input)
            return promptRef.current.input;
        try {
            const p = api.state?.prompt;
            if (p?.current?.input)
                return p.current.input;
        }
        catch { }
        return lastInputText;
    }
    async function copyToClipboard(text) {
        const ok = await clipWrite(text);
        if (ok) {
            const lines = text.split("\n").length;
            const chars = text.length;
            toast(`Copied ${chars} chars (${lines} lines)`, "success");
        }
        else {
            toast("Clipboard write failed", "error");
        }
        return ok;
    }
    const inputPoll = setInterval(() => {
        try {
            const p = api.state?.prompt;
            if (p?.current?.input)
                lastInputText = p.current.input;
        }
        catch { }
    }, 200);
    onCleanup(() => clearInterval(inputPoll));
    try {
        const ref = api.state?.prompt;
        if (ref)
            promptRef = ref;
    }
    catch { }
    useKeyboard((evt) => {
        if (evt.eventType !== "keydown")
            return;
        if (evt.ctrl && evt.name === "c" && !evt.shift && !evt.meta) {
            const input = getCurrentInput();
            if (input && input.length > 0) {
                copyToClipboard(input);
                lastInputText = "";
                return;
            }
        }
        if (evt.ctrl && evt.name === "x" && !evt.shift && !evt.meta) {
            evt.preventDefault();
            evt.stopPropagation();
            activateLeader();
            toast("Ctrl+X: P=toggle hide, Q=copy input", "info");
            return;
        }
        if (leaderActive()) {
            if (evt.name === "p") {
                evt.preventDefault();
                evt.stopPropagation();
                const next = !hideEnabled();
                setHideEnabled(next);
                clearLeader();
                toast(`Big paste hiding: ${next ? "ON" : "OFF"}`, next ? "success" : "warning");
                return;
            }
            if (evt.name === "q") {
                evt.preventDefault();
                evt.stopPropagation();
                clearLeader();
                const text = getCurrentInput();
                if (text) {
                    copyToClipboard(text);
                }
                else {
                    toast("Textbox is empty", "warning");
                }
                return;
            }
            clearLeader();
        }
    }, { target: "app" });
    usePaste((evt) => {
        if (!hideEnabled())
            return;
        const bytes = evt.bytes;
        if (!bytes || bytes.length <= threshold)
            return;
        const text = new TextDecoder().decode(bytes);
        const lineCount = text.split("\n").length;
        if (lineCount > threshold / 20 || bytes.length > threshold) {
            evt.preventDefault();
            evt.stopPropagation();
            clipWrite(text);
            toast(`Big paste blocked (${bytes.length}B, ${lineCount}L). Full content copied to clipboard. Ctrl+X P to allow.`, "warning");
        }
    });
    const disposeCommands = api.command.register(() => [
        {
            title: "Toggle Big Paste Hiding",
            value: "clipboard:toggle-hide",
            description: "Toggle hiding of large pastes (Ctrl+X P)",
            category: "clipboard",
            slash: true,
            onSelect: () => {
                const next = !hideEnabled();
                setHideEnabled(next);
                toast(`Big paste hiding: ${next ? "ON" : "OFF"}`, next ? "success" : "warning");
            },
        },
        {
            title: "Copy Textbox to Clipboard",
            value: "clipboard:copy-input",
            description: "Copy current textbox content to clipboard (Ctrl+X Q)",
            category: "clipboard",
            slash: true,
            onSelect: () => {
                const text = getCurrentInput();
                if (text) {
                    copyToClipboard(text);
                }
                else {
                    toast("Textbox is empty", "warning");
                }
            },
        },
    ]);
    onCleanup(() => {
        disposeCommands();
        clearLeader();
    });
}
