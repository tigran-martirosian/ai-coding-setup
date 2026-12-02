// Tests for hooks/agent-run-log.mjs: one line per Agent call with the helper's model and effort, and its result (success, partial
// or fail) written onto it when the call ends. Run: node tests/test-agent-run-log.mjs
process.env.HOOK_ERRORS_LOG = "off"; // junk input must not leave lines in the hooks' crash log

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HOOK = fileURLToPath(
  new URL("../hooks/agent-run-log.mjs", import.meta.url),
);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agent-run-log-test-"));
let pass = 0,
  fail = 0;
const check = (name, ok, extra = "") => {
  ok ? pass++ : fail++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : extra ? `\n     ${extra}` : ""}`,
  );
};

// Home agents folder with a worker (sonnet/medium), a planner with only a model and a reviewer at high.
const agents = path.join(tmp, "agents");
fs.mkdirSync(agents);
fs.writeFileSync(
  path.join(agents, "worker.md"),
  "---\nname: worker\nmodel: sonnet\neffort: medium\n---\nbody\n",
);
fs.writeFileSync(
  path.join(agents, "reviewer.md"),
  "---\nmodel: fable\neffort: high\n---\n",
);
fs.writeFileSync(
  path.join(agents, "planner.md"),
  "﻿---\r\nname: planner\r\nmodel: fable\r\n---\r\nbody\r\n",
);
// A project that overrides the worker.
const project = path.join(tmp, "proj");
fs.mkdirSync(path.join(project, ".claude", "agents"), { recursive: true });
fs.writeFileSync(
  path.join(project, ".claude", "agents", "worker.md"),
  "---\nmodel: haiku\neffort: low\n---\n",
);
const bare = path.join(tmp, "bare");
fs.mkdirSync(bare);
// A transcript whose last assistant entry is Opus at high; a cut line first and a later user line.
const transcript = path.join(tmp, "t.jsonl");
fs.writeFileSync(
  transcript,
  [
    '{"cut line',
    JSON.stringify({
      type: "assistant",
      message: { model: "claude-sonnet-5-5" },
      effort: "low",
    }),
    JSON.stringify({
      type: "assistant",
      message: { model: "claude-opus-5-5" },
      effort: "high",
    }),
    JSON.stringify({ type: "user", message: { content: "assistant said" } }),
  ].join("\n") + "\n",
);

const run = (event, env = {}, log = path.join(tmp, "log.jsonl")) => {
  const r = spawnSync(process.execPath, [HOOK], {
    input: typeof event === "string" ? event : JSON.stringify(event),
    encoding: "utf8",
    env: {
      ...process.env,
      AGENT_RUN_LOG_FILE: log,
      AGENT_RUN_LOG_AGENTS: agents,
      CLAUDE_PROJECT_DIR: "",
      CLAUDE_CODE_EFFORT_LEVEL: "",
      ...env,
    },
  });
  return r;
};
const last = (log = path.join(tmp, "log.jsonl")) => {
  const l = fs.readFileSync(log, "utf8").trim().split("\n");
  return JSON.parse(l[l.length - 1]);
};
const ev = (input, extra = {}) => ({
  tool_name: "Agent",
  session_id: "s1",
  cwd: bare,
  transcript_path: transcript,
  tool_input: { description: "Read files: x", prompt: "p", ...input },
  ...extra,
});

let r = run(ev({ subagent_type: "worker" }));
let l = last();
check(
  "worker: home frontmatter model and effort",
  l.model === "sonnet" && l.effort === "medium",
  JSON.stringify(l),
);
check(
  "no stdout (never rewrites the input)",
  r.stdout === "" && r.status === 0,
  r.stdout + r.stderr,
);
check(
  "fields: session, cwd, description, type, ts",
  l.session === "s1" &&
    l.cwd === bare &&
    l.description === "Read files: x" &&
    l.type === "worker" &&
    !Number.isNaN(Date.parse(l.ts)),
);

run(ev({ subagent_type: "worker", model: "opus" }));
l = last();
check(
  "override model wins, effort from the file",
  l.model === "opus" && l.effort === "medium",
  JSON.stringify(l),
);

run(ev({ subagent_type: "worker" }), { CLAUDE_PROJECT_DIR: project });
l = last();
check(
  "project agent file wins over home",
  l.model === "haiku" && l.effort === "low",
  JSON.stringify(l),
);

run(ev({ subagent_type: "planner" }));
l = last();
check(
  "BOM + CRLF frontmatter; missing effort from the session",
  l.model === "fable" && l.effort === "high",
  JSON.stringify(l),
);

run(ev({ subagent_type: "Explore" }));
l = last();
check(
  "unknown type: session model and effort from the transcript",
  l.model === "claude-opus-5-5" && l.effort === "high" && l.type === "Explore",
  JSON.stringify(l),
);

run(ev({}));
l = last();
check(
  "no subagent_type counts as general-purpose",
  l.type === "general-purpose" && l.model === "claude-opus-5-5",
);

run(ev({ subagent_type: "fork" }, { transcript_path: undefined }), {});
l = last();
check(
  "no transcript: model and effort null",
  l.model === null && l.effort === null,
  JSON.stringify(l),
);

run(
  ev(
    { subagent_type: "fork", description: "Gone transcript" },
    { transcript_path: path.join(tmp, "gone.jsonl") },
  ),
  {},
);
l = last();
check(
  "missing transcript file: line still written, model null",
  l.description === "Gone transcript" && l.model === null,
  JSON.stringify(l),
);

// CLAUDE_CODE_EFFORT_LEVEL in the hook's environment beats the file and the call's own effort; empty falls through
run(ev({ subagent_type: "reviewer" }), { CLAUDE_CODE_EFFORT_LEVEL: "medium" });
l = last();
check(
  "variable medium, file high: logs medium",
  l.model === "fable" && l.effort === "medium",
  JSON.stringify(l),
);
run(ev({ subagent_type: "reviewer", effort: "low" }), {
  CLAUDE_CODE_EFFORT_LEVEL: "medium",
});
check(
  "variable medium beats the call's effort",
  last().effort === "medium",
  JSON.stringify(last()),
);
run(ev({ subagent_type: "reviewer" }));
check(
  "variable empty, file high: logs high",
  last().effort === "high",
  JSON.stringify(last()),
);
run(ev({ subagent_type: "reviewer", effort: "low" }));
check(
  "variable empty: the call's effort beats the file",
  last().effort === "low",
  JSON.stringify(last()),
);
run(ev({ subagent_type: "reviewer" }), { CLAUDE_CODE_EFFORT_LEVEL: "auto" });
check(
  "variable auto sends no level: effort null",
  last().effort === null,
  JSON.stringify(last()),
);
run(ev({ subagent_type: "Explore" }), { CLAUDE_CODE_EFFORT_LEVEL: "unset" });
check(
  "variable unset: no level from the session either",
  last().effort === null && last().model === "claude-opus-5-5",
  JSON.stringify(last()),
);

const offLog = path.join(tmp, "off.jsonl");
run(ev({ subagent_type: "worker" }), { AGENT_RUN_LOG: "off" }, offLog);
check("AGENT_RUN_LOG=off writes nothing", !fs.existsSync(offLog));

const bashLog = path.join(tmp, "bash.jsonl");
run({ tool_name: "Bash", tool_input: { command: "ls" } }, {}, bashLog);
check("other tools ignored", !fs.existsSync(bashLog));

const junkLog = path.join(tmp, "junk.jsonl");
r = run("not json", {}, junkLog);
check(
  "junk input fails open (exit 0, nothing written)",
  r.status === 0 && !fs.existsSync(junkLog),
  r.stderr,
);

const trimLog = path.join(tmp, "trim.jsonl");
fs.writeFileSync(
  trimLog,
  Array.from({ length: 520 }, (_, i) => JSON.stringify({ n: i })).join("\n") +
    "\n",
);
run(ev({ subagent_type: "worker" }), {}, trimLog);
const kept = fs.readFileSync(trimLog, "utf8").trim().split("\n");
check(
  "trim to the last 500 lines",
  kept.length === 500 &&
    JSON.parse(kept[0]).n === 21 &&
    JSON.parse(kept[499]).type === "worker",
  `${kept.length} ${kept[0]}`,
);

// ---- the result: success, partial or fail, written onto the helper's start line
const resLog = path.join(tmp, "result.jsonl");
const lines = (log = resLog) =>
  fs
    .readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x));
const OLD_KEYS = [
  "ts",
  "session",
  "cwd",
  "description",
  "type",
  "model",
  "effort",
];
// A start (PreToolUse) and its end (PostToolUse) with this report; `response` replaces the usual completed one
const helper = (
  id,
  report,
  { response, event = "PostToolUse", extra = {} } = {},
) => {
  const start = ev(
    { subagent_type: "worker", description: `Helper ${id}` },
    { hook_event_name: "PreToolUse", tool_use_id: id },
  );
  run(start, {}, resLog);
  const end = {
    ...start,
    hook_event_name: event,
    tool_response: response ?? {
      status: "completed",
      content: [{ type: "text", text: report }],
    },
    ...extra,
  };
  r = run(end, {}, resLog);
  return lines().find((x) => x.toolUseId === id);
};
l = helper("t1", "Done. Files changed: a.mjs.\nOutside the brief: none");
check(
  "a normal report logs success",
  l.result === "success" &&
    l.why === null &&
    !Number.isNaN(Date.parse(l.endedAt)) &&
    r.stdout === "" &&
    r.status === 0,
  JSON.stringify(l),
);
check(
  "the old fields are unchanged: same keys and values as the start, toolUseId added",
  OLD_KEYS.every((k) => k in l) &&
    l.model === "sonnet" &&
    l.effort === "medium" &&
    l.type === "worker" &&
    l.description === "Helper t1" &&
    l.session === "s1" &&
    l.cwd === bare,
  JSON.stringify(l),
);
check(
  "the result is written onto the start line, not as a second line",
  lines().filter((x) => x.description === "Helper t1").length === 1 &&
    lines().length === 1,
  JSON.stringify(lines()),
);
check(
  "a result with no totals keeps the old line shape (no total keys)",
  !("totalTokens" in l) &&
    !("totalDurationMs" in l) &&
    !("totalToolUseCount" in l),
  JSON.stringify(l),
);
l = helper("t1b", "", {
  response: {
    status: "completed",
    content: [{ type: "text", text: "Card built.\nOutside the brief: none" }],
    totalDurationMs: 308565,
    totalTokens: 125096,
    totalToolUseCount: 51,
    usage: { input_tokens: 3 },
  },
});
check(
  "the helper's tokens, time and steps are kept on its line",
  l.result === "success" &&
    l.totalTokens === 125096 &&
    l.totalDurationMs === 308565 &&
    l.totalToolUseCount === 51 &&
    !("usage" in l) &&
    OLD_KEYS.every((k) => k in l),
  JSON.stringify(l),
);
l = helper("t1c", "", {
  response: {
    status: "completed",
    content: [{ type: "text", text: "Done." }],
    totalTokens: "125k",
    totalDurationMs: 1200,
  },
});
check(
  "a total that is not a number stays off the line",
  !("totalTokens" in l) &&
    l.totalDurationMs === 1200 &&
    !("totalToolUseCount" in l),
  JSON.stringify(l),
);
l = helper(
  "t2",
  "Found the cause.\n\nBLOCKED S3: expected one compare, found two. Checked: hooks. Need: which one.",
);
check(
  "a BLOCKED report logs partial, with the BLOCKED line as why",
  l.result === "partial" && /^BLOCKED S3:/.test(l.why),
  JSON.stringify(l),
);
l = helper("t3", "");
check(
  "an empty report logs fail",
  l.result === "fail" && l.why === "empty report",
  JSON.stringify(l),
);
l = helper("t4", "", {
  response: {
    status: "completed",
    content: [{ type: "text", text: "[harness: agent ended]" }],
  },
});
check(
  "a report of only harness lines counts as empty: fail",
  l.result === "fail",
  JSON.stringify(l),
);
l = helper("t5", "Agent stopped at its 40-turn limit.\nDone so far: a.");
check(
  "the turn-limit note logs partial",
  l.result === "partial" && l.why === "turn limit",
  JSON.stringify(l),
);
l = helper("t6", "Done: the hook.\nWhat is left:\n- the test\n- the docs");
check(
  "a 'what is left' list logs partial",
  l.result === "partial" && /What is left/.test(l.why),
  JSON.stringify(l),
);
l = helper("t7", "Done: all of it.\nWhat is left: nothing.");
check(
  "'what is left: nothing' is success",
  l.result === "success",
  JSON.stringify(l),
);
l = helper(
  "t8",
  "The brief says a report with a `BLOCKED` line is partial; I wrote that rule.",
);
check(
  "BLOCKED in the middle of a line is success",
  l.result === "success",
  JSON.stringify(l),
);
l = helper("t9", "", {
  event: "PostToolUseFailure",
  extra: { error: "Agent crashed: out of memory" },
});
check(
  "a failed call (PostToolUseFailure) logs fail with its error",
  l.result === "fail" && l.why === "error: Agent crashed: out of memory",
  JSON.stringify(l),
);
l = helper("t10", "API Error: 529 overloaded");
check(
  "an API error as the report logs fail",
  l.result === "fail" && /^API Error/.test(l.why),
  JSON.stringify(l),
);
// cause: why a helper stopped, set by the hook only where it can tell
check(
  "cause: an API error that is not billing has cause null (unsorted)",
  l.cause === null,
  JSON.stringify(l),
);
l = helper("c1", "Done. Files changed: a.mjs.");
check("cause: a success has no cause key", !("cause" in l), JSON.stringify(l));
l = helper("c2", "Agent stopped at its 40-turn limit.\nDone so far: a.");
check(
  "cause: the turn-limit note gets cause slicing",
  l.cause === "slicing",
  JSON.stringify(l),
);
const longBlocked = `BLOCKED S2: expected the test to pass, found ${"x".repeat(300)}. Need: an answer.`;
l = helper("c3", `Found it.\n\n**${longBlocked}`);
check(
  "cause: a BLOCKED report keeps the whole line in blocked, with cause null",
  l.blocked === longBlocked && l.cause === null && l.why.length === 200,
  JSON.stringify(l),
);
l = helper("c4", "", {
  event: "PostToolUseFailure",
  extra: {
    error:
      "Agent terminated early due to an API error: Credit balance is too low (error type billing_error, HTTP 400)",
  },
});
check(
  "cause: a failed call on a billing error gets cause environment",
  l.result === "fail" && l.cause === "environment",
  JSON.stringify(l),
);
l = helper(
  "c5",
  'API Error: 400 {"type":"error","error":{"type":"invalid_request_error","message":"Your credit balance is too low to access the Anthropic API."}}',
);
check(
  "cause: an API error report about credit gets cause environment",
  l.result === "fail" && l.cause === "environment",
  JSON.stringify(l),
);
l = helper("c6", "", {
  event: "PostToolUseFailure",
  extra: { error: "Agent crashed: out of memory" },
});
check(
  "cause: a failed call for another reason has cause null",
  l.cause === null,
  JSON.stringify(l),
);
l = helper("c7", "Done: the hook.\nWhat is left:\n- the test");
check(
  "cause: a report with work left has cause null and no blocked",
  l.cause === null && !("blocked" in l),
  JSON.stringify(l),
);
l = helper("t11", "", {
  response: { status: "async_launched", agentId: "a1" },
});
check(
  "a background launch gets no result",
  !("result" in l),
  JSON.stringify(l),
);
// an old start line with no toolUseId: found by session and description
fs.writeFileSync(
  resLog,
  JSON.stringify({
    ts: "2026-11-01T00:00:00.000Z",
    session: "s1",
    cwd: bare,
    description: "Old helper",
    type: "worker",
    model: "sonnet",
    effort: "medium",
  }) + "\n",
);
run(
  {
    ...ev({ description: "Old helper" }),
    hook_event_name: "PostToolUse",
    tool_use_id: "t12",
    tool_response: {
      status: "completed",
      content: [{ type: "text", text: "Done." }],
    },
  },
  {},
  resLog,
);
check(
  "a start line from before toolUseId is found by session and description",
  lines().length === 1 &&
    lines()[0].result === "success" &&
    !("toolUseId" in lines()[0]),
  JSON.stringify(lines()),
);
// no start line at all: a line with no description, which the Agents Panel skips
const loneLog = path.join(tmp, "lone.jsonl");
run(
  {
    ...ev({ description: "Never started" }),
    hook_event_name: "PostToolUse",
    tool_use_id: "t13",
    tool_response: "BLOCKED S1: no.",
  },
  {},
  loneLog,
);
l = last(loneLog);
check(
  "no start line: a result line with no description",
  l.result === "partial" && l.toolUseId === "t13" && !("description" in l),
  JSON.stringify(l),
);

// A one-line foreground reply in the hand-back frame, as a plain string and as bare blocks (no crash, a string read)
for (const [id, response] of [
  ["t14s", "[Subagent hand-back]\nNO SKILL LOADED"],
  ["t14b", [{ type: "text", text: "NO SKILL LOADED" }, { type: "image" }]],
]) {
  const got = helper(id, "", { response });
  check(
    `a one-line reply (${typeof response === "string" ? "string" : "bare blocks"}) is logged, no crash`,
    got?.result === "success" && r.status === 0 && r.stderr === "",
    JSON.stringify(got) + r.stderr,
  );
}

// A background helper's end: its task notification in the session transcript, read at the session's Stop
const note = (id, status, result, usage = true) =>
  [
    "<task-notification>",
    `<task-id>a${id}</task-id>`,
    `<tool-use-id>${id}</tool-use-id>`,
    "<output-file>C:\\t\\x.output</output-file>",
    `<status>${status}</status>`,
    `<summary>Agent "x" ${status === "failed" ? "failed: API error" : status === "killed" ? "was stopped by Claude" : "finished"}</summary>`,
    result === null ? "" : `<result>${result}</result>`,
    usage
      ? "<usage><subagent_tokens>9100</subagent_tokens><tool_uses>42</tool_uses><duration_ms>61000</duration_ms></usage>"
      : "",
    "</task-notification>",
  ].join("\n");
const queued = (content, timestamp = "2026-11-28T03:00:00.000Z") =>
  JSON.stringify({
    type: "queue-operation",
    operation: "enqueue",
    timestamp,
    sessionId: "bg",
    content,
  });
const open = (id, session = "bg", description = `Helper ${id}`) =>
  JSON.stringify({
    ts: "2026-11-28T02:00:00.000Z",
    session,
    cwd: bare,
    description,
    type: "worker-code",
    model: "opus",
    effort: "high",
    toolUseId: id,
  });
const bgLog = path.join(tmp, "bg.jsonl");
const bgTranscript = path.join(tmp, "bg-session.jsonl");
fs.writeFileSync(
  bgLog,
  [
    open("b1"),
    open("b2"),
    open("b3"),
    open("b4"),
    open("b5"),
    open("b6", "other"),
  ].join("\n") + "\n",
);
fs.writeFileSync(
  bgTranscript,
  [
    queued(note("b1", "completed", "Done: all fixes in.\nNothing left.")),
    queued(
      note(
        "b2",
        "completed",
        "Done:\n- a\nWhat is left:\n- fix 4 and its test",
      ),
    ),
    queued(note("b3", "failed", "Breaking the check once.")),
    queued(note("b4", "killed", null, false)),
    // the same helper resumed later: its newest notice wins
    queued(note("b5", "completed", "BLOCKED S1: no access")),
    queued(
      note("b5", "completed", "Finished after the answer."),
      "2026-11-28T04:00:00.000Z",
    ),
    queued(note("b6", "completed", "Other session's helper.")),
    // the same notice as the user turn it became: read once
    JSON.stringify({
      type: "user",
      message: {
        content: note("b1", "completed", "Done: all fixes in.\nNothing left."),
      },
    }),
  ].join("\n") + "\n",
);
const stop = {
  hook_event_name: "Stop",
  session_id: "bg",
  cwd: bare,
  transcript_path: bgTranscript,
};
r = run(stop, {}, bgLog);
const byId = () =>
  Object.fromEntries(
    fs
      .readFileSync(bgLog, "utf8")
      .trim()
      .split("\n")
      .map((x) => JSON.parse(x))
      .map((x) => [x.toolUseId, x]),
  );
let bg = byId();
check(
  "background helper: its task notification fills result and totals at Stop",
  bg.b1?.result === "success" &&
    bg.b1.totalToolUseCount === 42 &&
    bg.b1.totalTokens === 9100 &&
    bg.b1.totalDurationMs === 61000 &&
    bg.b1.endedAt === "2026-11-28T03:00:00.000Z" &&
    r.stdout === "" &&
    r.status === 0,
  JSON.stringify(bg.b1) + r.stdout + r.stderr,
);
check(
  "background helper: a report with work left is partial",
  bg.b2?.result === "partial" && /left/i.test(bg.b2.why || ""),
  JSON.stringify(bg.b2),
);
check(
  "background helper: a failed one is fail with its summary",
  bg.b3?.result === "fail" && /API error/.test(bg.b3.why || ""),
  JSON.stringify(bg.b3),
);
check(
  "background helper: a stopped (killed) one is partial, no totals",
  bg.b4?.result === "partial" &&
    /stopped/i.test(bg.b4.why || "") &&
    !("totalToolUseCount" in bg.b4),
  JSON.stringify(bg.b4),
);
check(
  "background helper resumed: the newest notification wins",
  bg.b5?.result === "success",
  JSON.stringify(bg.b5),
);
check(
  "another session's open line is left open at this Stop",
  !bg.b6?.result,
  JSON.stringify(bg.b6),
);
check(
  "a sweep adds no lines",
  fs.readFileSync(bgLog, "utf8").trim().split("\n").length === 6,
);
check(
  "cause: a background helper that failed or was killed for no known reason has cause null",
  bg.b3?.cause === null && bg.b4?.cause === null && !("cause" in bg.b1),
  JSON.stringify([bg.b1, bg.b3, bg.b4]),
);
// cause: a background helper that failed on billing, in its own log so the counts above stay
const billLog = path.join(tmp, "bill.jsonl");
const billTranscript = path.join(tmp, "bill-session.jsonl");
fs.writeFileSync(billLog, open("c1", "bill") + "\n");
fs.writeFileSync(
  billTranscript,
  queued(
    note(
      "c1",
      "failed",
      "API Error: 400 Credit balance is too low (error type billing_error)",
    ),
  ) + "\n",
);
run(
  { ...stop, session_id: "bill", transcript_path: billTranscript },
  {},
  billLog,
);
const billed = JSON.parse(fs.readFileSync(billLog, "utf8").trim());
check(
  "cause: a background helper that failed on billing gets cause environment",
  billed.result === "fail" && billed.cause === "environment",
  JSON.stringify(billed),
);
// Backfill: every open line, its transcript found under the projects folder by session id
const projects = path.join(tmp, "projects");
fs.mkdirSync(path.join(projects, "C--p"), { recursive: true });
fs.copyFileSync(bgTranscript, path.join(projects, "C--p", "other.jsonl"));
r = spawnSync(process.execPath, [HOOK, "--backfill"], {
  encoding: "utf8",
  env: {
    ...process.env,
    AGENT_RUN_LOG_FILE: bgLog,
    AGENT_RUN_LOG_PROJECTS: projects,
  },
});
bg = byId();
check(
  "--backfill fills open lines from each session's saved transcript",
  bg.b6?.result === "success" && /filled 1 of 1/.test(r.stdout),
  JSON.stringify(bg.b6) + r.stdout + r.stderr,
);
// Older transcripts: totals as "name: N" lines; escaped text; a line with no timestamp
const oldLog = path.join(tmp, "bg-old.jsonl");
const oldTranscript = path.join(tmp, "bg-old-session.jsonl");
fs.writeFileSync(oldLog, `${open("c1")}\n${open("c2")}\n`);
fs.writeFileSync(
  oldTranscript,
  [
    queued(
      [
        "<task-notification>",
        "<tool-use-id>c1</tool-use-id>",
        "<status>completed</status>",
        "<result>BLOCKED S1: a &amp;&amp; b &lt;both&gt; fail</result>",
        "<usage>subagent_tokens: 142693\ntool_uses: 77\nduration_ms: 900000</usage>",
        "</task-notification>",
      ].join("\n"),
    ),
    JSON.stringify({
      type: "queue-operation",
      sessionId: "bg",
      content: note("c2", "failed", "x"),
    }),
  ].join("\n") + "\n",
);
r = run({ ...stop, transcript_path: oldTranscript }, {}, oldLog);
const old = Object.fromEntries(
  fs
    .readFileSync(oldLog, "utf8")
    .trim()
    .split("\n")
    .map((x) => JSON.parse(x))
    .map((x) => [x.toolUseId, x]),
);
check(
  "older transcript: totals read from 'tool_uses: 77' lines",
  old.c1?.totalToolUseCount === 77 &&
    old.c1.totalTokens === 142693 &&
    old.c1.totalDurationMs === 900000,
  JSON.stringify(old.c1) + r.stderr,
);
check(
  "escaped notice text is unescaped (&amp; becomes &, &lt; <)",
  old.c1?.result === "partial" &&
    old.c1.why === "BLOCKED S1: a && b <both> fail",
  JSON.stringify(old.c1),
);
check(
  "a notice line with no timestamp: endedAt is null, not the time of the sweep",
  old.c2?.endedAt === null,
  JSON.stringify(old.c2),
);
const bgOffLog = path.join(tmp, "bg-off.jsonl");
fs.writeFileSync(bgOffLog, open("b1") + "\n");
run(stop, { AGENT_RUN_LOG: "off" }, bgOffLog);
check(
  "AGENT_RUN_LOG=off: Stop fills nothing",
  !JSON.parse(fs.readFileSync(bgOffLog, "utf8")).result,
);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
