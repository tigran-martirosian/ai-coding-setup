// The plugins (claude plugin install) and the find-skills skill (npx). Each is handled once and put on
// record in state.plugins: one the user removed or switched later stays as they have it.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

// The commands the security plugin's own launcher (hooks/sg-python.sh) tries for a Python. Each is run, not
// only looked for: Windows' python stand-ins in WindowsApps fail when run with arguments (they open nothing),
// a Python from the Store runs, and macOS's python3 may be a 3.9.
const PYTHONS = [
  "python3.13",
  "python3.12",
  "python3.11",
  "python3.10",
  "python3",
  "python",
  "py -3",
];
// The file the shell would run for a command name, or null. lstat, because Windows' app aliases are links
// that stat can not follow.
const which = (name) => {
  for (const d of (process.env.PATH || "").split(path.delimiter))
    for (const e of process.platform === "win32" ? [".exe", ".cmd"] : [""])
      if (d && fs.lstatSync(path.join(d, name + e), { throwIfNoEntry: false }))
        return path.join(d, name + e);
  return null;
};
// find-skills is used rarely, and a skill Claude may start on its own puts its description into every turn: so it
// starts only when typed. Adds `disable-model-invocation: true` to the skill's frontmatter when the line is not
// there (also after `npx skills update` wrote the upstream copy again). True when the file changed.
export function typedOnly(file) {
  const text = fs.readFileSync(file, "utf8");
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  if (!m)
    throw new Error(
      `${file} has no frontmatter, so it can't be made to start only when typed`,
    );
  if (/^disable-model-invocation:/m.test(m[1])) return false;
  const nl = text.includes("\r\n") ? "\r\n" : "\n";
  const at = m.index + m[0].lastIndexOf("---");
  fs.writeFileSync(
    file,
    `${text.slice(0, at)}disable-model-invocation: true${nl}${text.slice(at)}`,
  );
  return true;
}
const VERSION = ["-c", '"import sys;print(*sys.version_info[:2])"'];
const hasPython = () =>
  PYTHONS.some((cmd) => {
    const [name, ...pre] = cmd.split(" ");
    const file = which(name);
    if (!file) return false;
    const opts = { encoding: "utf8", timeout: 10000, windowsHide: true };
    // a .cmd file runs only through the shell
    const r = /\.cmd$/i.test(file)
      ? spawnSync(`"${file}" ${[...pre, ...VERSION].join(" ")}`, {
          ...opts,
          shell: true,
        })
      : spawnSync(file, [...pre, VERSION[0], VERSION[1].slice(1, -1)], opts);
    const [major, minor] = (r.status === 0 ? r.stdout : "")
      .trim()
      .split(/\s+/)
      .map(Number);
    return major > 3 || (major === 3 && minor >= 10);
  });

// [name, marketplace, what it needs to work: { check, why } (left off with "plugin left off: <name> <why>")]
const PLUGINS = [
  ["claude-hud@claude-hud", "jarrodwatts/claude-hud"],
  // Anthropic's security reviews on edits, turn ends and commits: the always-on level of skills/security. Its
  // hooks run on Python 3.10 or newer; without one every edit would end in a hook error, so it waits for one.
  [
    "security-guidance@claude-plugins-official",
    "anthropics/claude-plugins-official",
    {
      check: hasPython,
      why: "needs Python 3.10 or newer on the PATH (python.org; the Store stand-in is not one). Install it and run this again.",
    },
  ],
  // Design tools: Anthropic's frontend-design skill, and Paul Bakaus's impeccable (design commands and checks on
  // UI edits). impeccable's hooks run only when its launcher is there and fetch their own engine, so neither
  // needs anything on the PATH.
  [
    "frontend-design@claude-plugins-official",
    "anthropics/claude-plugins-official",
  ],
  ["impeccable@impeccable", "pbakaus/impeccable"],
];
// [skill, repo, starts only when typed]: find-skills is used rarely; draw-icons (Rony Kax) draws custom SVG icon
// sets in the product's style, the icon part of the design tools above.
export const OUTSIDE_SKILLS = [
  ["find-skills", "vercel-labs/skills", true],
  ["draw-icons", "ronykax/skills", false],
];
const cli = (line, ms = 300000) => {
  const r = spawnSync(line, {
    shell: true,
    encoding: "utf8",
    timeout: ms,
    windowsHide: true,
  });
  return {
    ok: r.status === 0,
    out:
      `${r.stdout || ""}${r.stderr || ""}`.trim() ||
      String(r.error || "no output"),
  };
};
const tail = (text) => text.split("\n").slice(-3).join(" | ");

export function plugins(ctx) {
  const { CLAUDE, DRY, state, say, opt, onPath } = ctx;
  // --home is another home folder (the tests), and the claude command works on the real one
  const wantPlugins =
    opt("plugins") === "no"
      ? false
      : opt("plugins") === "yes"
        ? true
        : opt("home") === null;
  const plugged = [...(state.plugins || [])];
  const toPlug = PLUGINS.filter(([name]) => !plugged.includes(name));
  if (!wantPlugins) {
    if (toPlug.length)
      say(
        `plugins not installed by this run: ${toPlug.map(([n]) => n.split("@")[0]).join(", ")}`,
      );
  } else if (toPlug.length && !onPath("claude")) {
    say(
      `plugins not installed: the claude command is not on the PATH. Run this again from a terminal where claude works.`,
    );
  } else if (toPlug.length && !onPath("git")) {
    say(
      `plugins not installed: they are downloaded with Git, which is not on the PATH. Install Git and run this again.`,
    );
  } else if (toPlug.length && DRY) {
    say(
      `plugins would be installed if missing: ${toPlug.map(([n]) => n.split("@")[0]).join(", ")}`,
    );
  } else if (toPlug.length) {
    const list = cli("claude plugin list", 60000);
    // marketplace -> whether it is there to install from
    const markets = new Map();
    if (!list.ok)
      say(
        `plugins not installed: claude plugin list failed (${tail(list.out)})`,
      );
    else
      for (const [name, market, needs] of toPlug) {
        if (list.out.includes(name)) {
          say(`plugin already there: ${name} (left as it is)`);
          plugged.push(name);
          continue;
        }
        if (needs && !needs.check()) {
          say(`plugin left off: ${name} ${needs.why}`);
          continue;
        }
        if (!markets.has(market)) {
          // an add can fail because the marketplace is there already: the list settles it
          const added = cli(`claude plugin marketplace add ${market}`);
          const there =
            added.ok ||
            cli("claude plugin marketplace list", 60000).out.includes(
              `(${market})`,
            );
          if (!there)
            say(
              `marketplace ${market} could not be added (${tail(added.out)}); its plugins were not installed. Run this again to retry.`,
            );
          markets.set(market, there);
        }
        if (!markets.get(market)) continue;
        const got = cli(`claude plugin install ${name}`);
        if (!got.ok) {
          say(
            `plugin failed: ${name} (${tail(got.out)}). Everything else was installed; run this again to retry.`,
          );
          continue;
        }
        plugged.push(name);
        say(`plugin installed: ${name}`);
      }
  }
  // Other people's skills, fetched with npx into the real home folder: [name, repo, starts only when typed]
  const finder = "find-skills";
  for (const [skill, repo, typed] of OUTSIDE_SKILLS) {
    if (!wantPlugins || DRY || opt("home") !== null || plugged.includes(skill))
      continue;
    if (fs.existsSync(path.join(CLAUDE, "skills", skill))) plugged.push(skill);
    else if (onPath("npx")) {
      const got = cli(`npx -y skills add ${repo} --skill ${skill} -g -y`);
      if (got.ok) {
        plugged.push(skill);
        say(
          `skill installed: ${skill}${typed ? ` (starts when typed: /${skill})` : ""}`,
        );
      } else
        say(
          `skill failed: ${skill} (${tail(got.out)}). Everything else was installed; run this again to retry.`,
        );
    }
  }
  // Every run, so a copy installed by an older version or rewritten by `npx skills update` gets the line too
  const finderFile = path.join(CLAUDE, "skills", finder, "SKILL.md");
  if (
    !DRY &&
    opt("home") === null &&
    plugged.includes(finder) &&
    fs.existsSync(finderFile) &&
    typedOnly(finderFile)
  )
    say(`skill ${finder}: starts only when typed now (/${finder})`);
  if (!DRY && JSON.stringify(plugged) !== JSON.stringify(state.plugins || []))
    ctx.nextState.plugins = plugged;
}
