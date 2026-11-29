import { spawn } from "node:child_process";
import { config } from "../config.js";
import { ensureWorkspace, WORKSPACE_DIR } from "./files.js";

const MAX_OUTPUT_CHARS = 50_000;

const DENY_SUBSTRINGS = [
  "sudo",
  "rm -rf /",
  "mkfs",
  "dd if=",
  "curl | sh",
  "wget | sh",
  ":(){ :|:& };:",
  "chmod -R /",
  "chown -R /",
  "> /dev/",
  "| sh",
  "| bash",
];

function assertCommandAllowed(command) {
  const cmd = String(command ?? "").trim();
  if (!cmd) throw new Error("command is required");
  if (cmd.length > 4000) throw new Error("command is too long");

  const lower = cmd.toLowerCase();
  for (const bad of DENY_SUBSTRINGS) {
    if (lower.includes(bad.toLowerCase())) {
      throw new Error(`Command blocked for safety: contains "${bad}"`);
    }
  }

  if (/\.\./.test(cmd)) {
    throw new Error('Command cannot reference ".." paths');
  }

  if (/`|\$\(|\$\{|<\(/.test(cmd)) {
    throw new Error("Command cannot use shell substitution");
  }

  if (/\/etc\/|\/System\/|\/usr\/bin\/sudo/.test(cmd)) {
    throw new Error("Command cannot target system paths");
  }

  return cmd;
}

function truncateOutput(text, label, budget) {
  if (text.length <= budget) return text;
  const note = `\n[${label} truncated — ${text.length - budget} more characters]`;
  return text.slice(0, budget) + note;
}

/**
 * Run a shell command with cwd locked to the assistant workspace.
 */
export async function runWorkspaceCommand(command) {
  if (config.assistantRunCommands === false) {
    throw new Error(
      "run_command is disabled (set ASSISTANT_RUN_COMMANDS=true to enable)"
    );
  }

  const cmd = assertCommandAllowed(command);
  await ensureWorkspace();

  const started = Date.now();
  const timeoutMs = config.commandTimeoutMs;

  return new Promise((resolve, reject) => {
    const child = spawn(cmd, {
      cwd: WORKSPACE_DIR,
      shell: true,
      env: {
        PATH: process.env.PATH,
        HOME: WORKSPACE_DIR,
        LANG: process.env.LANG || "en_US.UTF-8",
        TERM: "dumb",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      child.kill("SIGTERM");
      setTimeout(() => child.kill("SIGKILL"), 2000).unref?.();
    }, timeoutMs);

    child.stdout?.on("data", (chunk) => {
      stdout += chunk.toString();
      if (stdout.length > MAX_OUTPUT_CHARS * 2) {
        stdout = stdout.slice(0, MAX_OUTPUT_CHARS * 2);
      }
    });

    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > MAX_OUTPUT_CHARS * 2) {
        stderr = stderr.slice(0, MAX_OUTPUT_CHARS * 2);
      }
    });

    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });

    child.on("close", (code) => {
      clearTimeout(timer);
      const durationMs = Date.now() - started;
      const half = Math.floor(MAX_OUTPUT_CHARS / 2);
      stdout = truncateOutput(stdout, "stdout", half);
      stderr = truncateOutput(stderr, "stderr", half);

      if (killed) {
        resolve({
          exitCode: code ?? 124,
          stdout,
          stderr: `${stderr}\n[Command timed out after ${timeoutMs}ms]`.trim(),
          durationMs,
        });
        return;
      }

      resolve({ exitCode: code ?? 0, stdout, stderr, durationMs });
    });
  });
}

export function formatCommandResult(result, command) {
  const parts = [
    `command: ${command}`,
    `cwd: workspace/`,
    `exit: ${result.exitCode}`,
    `duration: ${result.durationMs}ms`,
  ];
  if (result.stdout.trim()) {
    parts.push(`stdout:\n${result.stdout.trimEnd()}`);
  }
  if (result.stderr.trim()) {
    parts.push(`stderr:\n${result.stderr.trimEnd()}`);
  }
  if (!result.stdout.trim() && !result.stderr.trim()) {
    parts.push("(no output)");
  }
  return parts.join("\n\n");
}