// Kiro PreToolUse hook: blocks agent writes to private notes and env files.
// Reads the hook event JSON on stdin. Exit code 2 blocks the tool call, and the stderr text is shown to the agent.
let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let text = raw;
  try {
    text = JSON.stringify(JSON.parse(raw).tool_input ?? JSON.parse(raw));
  } catch {
    /* non-JSON input: scan raw text */
  }
  const blocked = [/[\\/]\.private[\\/]/, /(^|[\\/"])\.env(\.[\w-]+)?"/];
  if (blocked.some((re) => re.test(text))) {
    process.stderr.write("Blocked: .private/ and .env files are off-limits to the agent.\n");
    process.exit(2);
  }
  process.exit(0);
});
