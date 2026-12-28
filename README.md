# Utility Belt

JavaScript Utilities Collection

## Agent Skill

The package ships an [Agent Skill](./skills/utility-belt/SKILL.md) that teaches coding agents how to use the library. Install it in a project that depends on Utility Belt:

```bash
npm install @ludekarts/utility-belt
npx skills sync -y
```

[`skills sync`](https://github.com/vercel-labs/skills) (Node.js 22.20 or newer) links skills bundled with your dependencies into the agent directories, such as `.agents/skills/`, so the skill follows the installed package version. You can also copy `node_modules/@ludekarts/utility-belt/skills/utility-belt` into your agent's skills directory, e.g. `.github/skills/` or `.claude/skills/`.

## Error Handling

Utility Belt uses the following error and result conventions:

- Synchronous utilities throw `Error` when their input is invalid or a required browser API is unavailable.
- Promise-based utilities, including requests made with `createClient`, `compressJson`, and `decompressJson`, resolve with a value or reject with the underlying failure. Callers should use `await`/`try...catch` or `.catch()`. Requests reject with `HttpError` for non-2xx responses, `TimeoutError` on timeout and `AbortError` when aborted.
- Callback-based DOM loading through `importHtml` renders its failure state and then invokes its completion callback so subsequent imports can continue.
- `copyToClipboard` is a legacy helper built on `document.execCommand`. It returns the string when the copy succeeded and `undefined` when the browser refused to copy or an exception was thrown.
