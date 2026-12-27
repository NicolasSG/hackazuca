// PostToolUse hook (Edit|Write): lints a backend .js file or a frontend .js/.jsx file right
// after Claude changes it, with that package's own ESLint and config.
// Exit code 2 sends ESLint's report back to Claude, so the problems are fixed in the same turn.
const { execFileSync } = require("node:child_process");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");
const PACKAGES = [
  { name: "backend", extensions: [".js"] },
  { name: "frontend", extensions: [".js", ".jsx"] },
];

let input = "";
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  const { tool_input: toolInput = {}, tool_response: toolResponse = {} } = JSON.parse(input || "{}");
  const file = toolResponse.filePath ?? toolInput.file_path;
  if (!file) return;

  for (const { name, extensions } of PACKAGES) {
    const dir = path.join(root, name);
    const relative = path.relative(dir, path.resolve(file));
    const inside = !relative.startsWith("..") && !path.isAbsolute(relative) && !relative.startsWith("node_modules");
    if (inside && extensions.includes(path.extname(file))) {
      try {
        // ESLint's own script run by this Node: no .cmd shim, no shell, so the spaces in the
        // folder name need no quoting.
        execFileSync(process.execPath, [path.join(dir, "node_modules", "eslint", "bin", "eslint.js"), relative], {
          cwd: dir, encoding: "utf8", stdio: "pipe",
        });
      } catch (err) {
        process.stderr.write(`ESLint found problems in ${name}/${relative.replace(/\\/g, "/")}:\n${err.stdout || err.message}`);
        process.exitCode = 2;
      }
    }
  }
});
