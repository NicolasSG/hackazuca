// PostToolUse hook (Edit|Write): lints a backend .js file right after Claude changes it.
// Exit code 2 sends ESLint's report back to Claude, so the problems are fixed in the same turn.
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const backend = path.join(__dirname, "..", "..", "backend");

let input = "";
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  const { tool_input: toolInput = {}, tool_response: toolResponse = {} } = JSON.parse(input || "{}");
  const file = toolResponse.filePath ?? toolInput.file_path;
  if (!file || !file.endsWith(".js")) return;

  const relative = path.relative(backend, path.resolve(file));
  if (relative.startsWith("..") || path.isAbsolute(relative) || relative.startsWith("node_modules")) return;

  try {
    // ESLint's own script run by this Node: no .cmd shim, no shell, so the spaces in the
    // folder name need no quoting.
    execFileSync(process.execPath, [path.join(backend, "node_modules", "eslint", "bin", "eslint.js"), relative], {
      cwd: backend, encoding: "utf8", stdio: "pipe",
    });
  } catch (err) {
    process.stderr.write(`ESLint found problems in backend/${relative.replace(/\\/g, "/")}:\n${err.stdout || err.message}`);
    process.exitCode = 2;
  }
});
