// node tests/test-tests-touching.mjs
// Builds a repository under the system temp folder with test files of every kind the lead's
// skills/lead/scripts/tests-touching.mjs looks for, plus files it must leave out, runs the script on strings a
// slice would change, and checks which files it names, its count line, and that a failed search exits 1 with no
// result. Real git; its own identity and no machine git settings. Removes its folder at the end.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const SCRIPT = path.join(
  import.meta.dirname,
  "..",
  "skills",
  "lead",
  "scripts",
  "tests-touching.mjs",
);
const T = fs.realpathSync.native(
  fs.mkdtempSync(path.join(os.tmpdir(), "tests-touching-test-")),
);
let failed = 0,
  passed = 0;
function check(name, ok, detail = "") {
  ok ? passed++ : failed++;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : `\n     ${String(detail).slice(0, 800)}`}`,
  );
}
const GITCONFIG = path.join(T, "gitconfig");
fs.writeFileSync(GITCONFIG, "");
const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: "t",
  GIT_AUTHOR_EMAIL: "t@example.com",
  GIT_COMMITTER_NAME: "t",
  GIT_COMMITTER_EMAIL: "t@example.com",
  GIT_CONFIG_GLOBAL: GITCONFIG,
  GIT_CONFIG_NOSYSTEM: "1",
};
function git(cwd, ...a) {
  const r = spawnSync("git", ["-C", cwd, ...a], { encoding: "utf8", env: ENV });
  if (r.status !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}
function run(...a) {
  const r = spawnSync(process.execPath, [SCRIPT, ...a], {
    encoding: "utf8",
    env: ENV,
  });
  return { code: r.status, out: r.stdout, err: r.stderr };
}
function put(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
// the file paths of the result lines (the "#" count line left out)
const files = (out) =>
  out
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => l.split("\t")[0]);

try {
  const REPO = path.join(T, "repo");
  fs.mkdirSync(REPO);
  git(REPO, "init", "-q");
  const OLD = "Old heading";
  // test files, each holding the old text
  put(path.join(REPO, "tests", "test-page.mjs"), `assert("${OLD}")`);
  put(path.join(REPO, "test", "page.js"), `expect("${OLD}")`);
  put(path.join(REPO, "src", "__tests__", "card.js"), `"${OLD}"`);
  put(path.join(REPO, "src", "card.test.ts"), `"${OLD}"`);
  put(path.join(REPO, "web", "card.spec.js"), `"${OLD}"`);
  put(path.join(REPO, "tools", "test_card.py"), `"${OLD}"`);
  put(path.join(REPO, "tests", "fixtures", "page.html"), `<h1>${OLD}</h1>`);
  // a test file without it, and a test file that is binary
  put(path.join(REPO, "tests", "test-other.mjs"), "other");
  put(path.join(REPO, "tests", "logo.png"), `\0PNG ${OLD}`);
  // not tests: the code itself, a doc, a file whose name only contains "test"
  put(path.join(REPO, "src", "page.js"), `"${OLD}"`);
  put(path.join(REPO, "README.md"), OLD);
  put(path.join(REPO, "src", "latest.js"), `"${OLD}"`);
  // a test git ignores, and a tracked test deleted from the work tree
  put(path.join(REPO, ".gitignore"), "tests/out/\n");
  put(path.join(REPO, "tests", "out", "test-copy.mjs"), `"${OLD}"`);
  put(path.join(REPO, "tests", "test-gone.mjs"), `"${OLD}"`);
  git(REPO, "add", "-A");
  git(REPO, "commit", "-q", "-m", "base");
  fs.rmSync(path.join(REPO, "tests", "test-gone.mjs"));
  // a new test not committed yet
  put(path.join(REPO, "tests", "test-new.mjs"), `"${OLD}"`);

  let r = run(REPO, OLD);
  const want = [
    "src/__tests__/card.js",
    "src/card.test.ts",
    "test/page.js",
    "tests/fixtures/page.html",
    "tests/test-new.mjs",
    "tests/test-page.mjs",
    "tools/test_card.py",
    "web/card.spec.js",
  ];
  check(
    "names every test file holding the changed text: tests/, test/, __tests__, *.test.*, *.spec.*, test_*, fixtures, new files",
    r.code === 0 && JSON.stringify(files(r.out)) === JSON.stringify(want),
    `${r.code}\n${r.out}${r.err}`,
  );
  check(
    "leaves out code, docs, binary files, ignored and deleted tests",
    !/src\/page\.js|README|latest|logo|out\/|test-gone/.test(r.out),
    r.out,
  );
  check(
    "ends with a count line of the files searched",
    r.out.trim().split("\n").pop() ===
      "# 8 of 10 test files contain any of the 1 string",
    r.out,
  );

  r = run(REPO, "nowhere at all", "other");
  check(
    "each line names the strings that file contains; several strings are searched at once",
    r.code === 0 && r.out.split("\n")[0] === 'tests/test-other.mjs\t"other"',
    r.out + r.err,
  );
  r = run(REPO, "old heading");
  check(
    "the match is case-sensitive",
    r.code === 0 && files(r.out).length === 0 && /^# 0 of 10/.test(r.out),
    r.out + r.err,
  );

  // a failed search: exit 1, a reason on stderr, and no result that reads as "nothing matched"
  const failedRun = (name, res, reason) =>
    check(
      `${name}: exit 1 with a reason and no result`,
      res.code === 1 && res.out === "" && reason.test(res.err),
      `${res.code}\n${res.out}${res.err}`,
    );
  failedRun("no strings", run(REPO), /usage/);
  failedRun("an empty string", run(REPO, ""), /empty string/);
  failedRun(
    "a missing folder",
    run(path.join(T, "nope"), OLD),
    /no such folder/,
  );
  const plain = path.join(T, "plain");
  fs.mkdirSync(plain);
  failedRun("a folder that is not a git repository", run(plain, OLD), /git/);
  // a test file that cannot be read: a link to a file that is gone
  fs.symlinkSync(
    path.join(REPO, "gone.mjs"),
    path.join(REPO, "tests", "test-link.mjs"),
    "file",
  );
  failedRun(
    "a test file that cannot be read",
    run(REPO, OLD),
    /could not read tests\/test-link\.mjs/,
  );
} finally {
  fs.rmSync(T, { recursive: true, force: true });
}
console.log(`${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
