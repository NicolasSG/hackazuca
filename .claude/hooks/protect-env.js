// PreToolUse hook (Bash|PowerShell): blocks shell commands that touch the .env file, which holds
// the OpenRouter key. The Read/Edit deny rules in settings.json cover the file tools; this covers
// cat, type, Get-Content, copies and the like. Still allowed: .env.example and node's
// --env-file=.env (it loads the key into the process without printing it).
let input = "";
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  const { tool_input: toolInput = {} } = JSON.parse(input || "{}");
  const command = String(toolInput.command ?? "").replace(/--env-file[= ]+\S*\.env\b/g, "");

  // ".env" as a file name: not part of a longer name (.env.example, .envrc, process.env).
  if (/(^|[\s"'`/\\=:(])\.env(?![\w.-])/.test(command)) {
    process.stderr.write("Blocked: this command touches the .env file, which holds the API key. Do not read, print, copy or change it; ask Nicolas instead.");
    process.exitCode = 2;
  }
});
