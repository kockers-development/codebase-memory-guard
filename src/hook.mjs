import fs from "node:fs";
import { evaluateWorkspace } from "./checker.mjs";

function readStdin() {
  try {
    return JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    return {};
  }
}

function runPreInvocation() {
  const payload = readStdin();
  const cwd =
    payload.cwd ||
    payload.workspacePath ||
    (Array.isArray(payload.workspacePaths) ? payload.workspacePaths[0] : "") ||
    process.cwd();

  const notice = evaluateWorkspace(cwd);
  if (!notice) {
    process.stdout.write("{}");
    return;
  }

  process.stdout.write(
    JSON.stringify({
      injectSteps: [{ systemMessage: { systemMessage: notice } }],
    }),
  );
}

function runCliCheck(targetDir) {
  const cwd = targetDir || process.cwd();
  const notice = evaluateWorkspace(cwd);
  if (!notice) {
    console.log(`OK: индексация не требуется (${cwd})`);
    return;
  }
  console.log(notice);
  process.exitCode = 2;
}

const cmd = process.argv[2];
if (cmd === "pre-invocation") {
  runPreInvocation();
} else if (cmd === "--check" || cmd === "check") {
  runCliCheck(process.argv[3]);
}
