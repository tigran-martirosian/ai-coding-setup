// tests-touching: names the test files of a repository that contain any of the given strings, so a slice that
// changes those strings lists the tests it would break among its files.
//
//   node tests-touching.mjs <repo> <string>...
//
// Pass each literal the slice changes: old text it replaces or removes, a function or flag name it renames.
// The match is plain text and case-sensitive. A test file is one git knows in <repo> (tracked, or new and not
// ignored; deleted ones are left out) that sits in a folder named tests, test or __tests__, or whose name is
// *.test.*, *.spec.* or starts with test- or test_. Fixtures in those folders count: a changed text breaks them too.
// Files with a NUL byte in them (images, archives) are skipped.
//
// One stdout line per matching file, tab-separated: its path from <repo> (forward slashes), then each string it
// contains, as JSON. The last line starts with "#" and counts what was searched, also when nothing matched:
//   # 3 of 412 test files contain any of the 2 strings
// Exit 0 when the search ran, matches or not. Exit 1 with a message on stderr for a bad argument, a folder that
// is not a git repository, a git call that failed, or a test file that could not be read: a failed search never
// prints a result. Needs Node and git.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const USAGE = "usage: node tests-touching.mjs <repo> <string>...";
const TEST_DIRS = new Set(["tests", "test", "__tests__"]);
const TEST_NAME_RE = /\.(test|spec)\.[^./]+$|^test[-_]/;

function die(msg) {
  process.stderr.write(`tests-touching: ${msg}\n`);
  process.exit(1);
}

// the paths git -C <repo> ls-files prints for these arguments, NUL-separated
function gitFiles(repo, ...args) {
  const r = spawnSync("git", ["-C", repo, "ls-files", "-z", ...args], {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (r.error) die(`git could not run: ${r.error.message}`);
  if (r.status !== 0)
    die(`git ls-files ${args.join(" ")} failed in ${repo}: ${r.stderr.trim()}`);
  return r.stdout.split("\0").filter(Boolean);
}

const isTestFile = (file) => {
  const parts = file.split("/");
  return (
    parts.slice(0, -1).some((dir) => TEST_DIRS.has(dir)) ||
    TEST_NAME_RE.test(parts[parts.length - 1])
  );
};

const [repo, ...strings] = process.argv.slice(2);
if (!repo || strings.length === 0) die(USAGE);
if (strings.some((s) => s === "")) die("an empty string matches every file");
if (!fs.existsSync(repo)) die(`no such folder: ${repo}`);

const deleted = new Set(gitFiles(repo, "--deleted"));
const tests = [
  ...new Set(gitFiles(repo, "--cached", "--others", "--exclude-standard")),
]
  .filter((file) => !deleted.has(file) && isTestFile(file))
  .sort();

const hits = [];
for (const file of tests) {
  const full = path.join(repo, file);
  let text;
  try {
    if (fs.statSync(full).isDirectory()) continue; // a submodule
    text = fs.readFileSync(full, "utf8");
  } catch (e) {
    die(`could not read ${file}: ${e.message}`);
  }
  if (text.includes("\0")) continue;
  const found = strings.filter((s) => text.includes(s));
  if (found.length) hits.push([file, ...found.map((s) => JSON.stringify(s))]);
}

for (const hit of hits) console.log(hit.join("\t"));
console.log(
  `# ${hits.length} of ${tests.length} test files contain any of the ${strings.length} string${strings.length === 1 ? "" : "s"}`,
);
