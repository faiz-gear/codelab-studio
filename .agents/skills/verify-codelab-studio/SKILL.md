---
name: verify-codelab-studio
description: Run CodeLab Studio acceptance checks in the Tauri desktop window for Camp Home, Three-Column Workshop layout, Course Packs, Workspace editing and resume, inline Reference Solutions diff, commands and Managed Daemons, Checks and learning activity, language servers, ACP Tutor, Settings, Git import, and authored Trial Workspaces.
---

# Verify CodeLab Studio

Run the [feature map](features/README.md) from the repo root. Use the Tauri window (at least `1024×720`) and the operating system's folder picker for UI actions. The [Playwright browser fixture](../../../src/__tests__/browser/README.md) runs Vite on port 1421 with `FakeCoreClient`. Its selectors and keyboard actions can guide desktop interaction. Desktop evidence comes from the native window and the Workspace on disk.

## Launch

Use an unlocked macOS graphical session with pnpm, Rust and the Tauri build prerequisites. Install missing frontend dependencies with `pnpm install --frozen-lockfile`. Use a desktop driver with window capture and input access (such as `orca computer` on macOS), or operate the window directly. On macOS, an automated driver needs Accessibility access for interaction and Screen Recording access for capture. Keep the driver focused on the window owned by this run.

Create the evidence directory before checking the console. Run the setup in a shell that you can reuse for the second launch.

```sh
mkdir -p test-results
VERIFY_EVIDENCE=$(mktemp -d "$PWD/test-results/verify-codelab-studio.XXXXXX") &&
printf 'checkout=%s\nstarted=%s\nevidence=%s\n' \
  "$(git rev-parse HEAD)" "$(date -u +%FT%TZ)" "$VERIFY_EVIDENCE" \
  > "$VERIFY_EVIDENCE/run.txt"
```

Check the macOS console lock before each launch. If the lock flag appears, report the run as blocked until the console is unlocked. The command appends the flag to `console-preflight.log`.

```sh
ioreg -n Root -d1 | grep -oE '\{[^{}]*"kCGSSessionOnConsoleKey"=Yes[^{}]*\}' |
  grep -oF '"CGSSessionScreenIsLocked"=Yes' | tee -a "$VERIFY_EVIDENCE/console-preflight.log"
```

Before launching, check `lsof -nP -iTCP:1420 -sTCP:LISTEN`. Proceed when there is no listener. The configured dev URL is fixed at `http://localhost:1420/`, so use the port for one verification run at a time.

Once the console is unlocked and the port is free, create the scratch directories in the launch shell. The launch command runs in the foreground.

```sh
VERIFY_TMP=$(mktemp -d /tmp/codelab-studio-verify.XXXXXX) &&
mkdir "$VERIFY_TMP/data" "$VERIFY_TMP/workspace" &&
test -z "$(ls -A "$VERIFY_TMP/workspace")" &&
printf 'scratch=%s\n' "$VERIFY_TMP" >> "$VERIFY_EVIDENCE/run.txt" &&
cat "$VERIFY_EVIDENCE/run.txt"
```

```sh
launch_verify() {
  CODELAB_DATA_DIR="$VERIFY_TMP/data" pnpm tauri dev --no-watch \
    > "$VERIFY_EVIDENCE/launch-$1.log" 2>&1
}
launch_verify 1
```

Tauri starts Vite through `beforeDevCommand` and builds the native shell. The launch log shows Vite and the `Running` line for the checkout's `codelab-studio` binary. Wait for its **CodeLab Studio** window to show **Camp Home** (**学习概览** / **Overview**) in the default warm-paper light theme, with the procedural mountain landscape resume hero card (**开始练习** / **Start**), the **我的课程** (**My Courses**) list, and the empty **学习记录** (**Learning Activity**) card. On the second launch, expect **Camp Home** with **继续练习** (**Continue**) on the hero card and the temporary Workspace listed under sidebar **最近打开** (**Recent**) and the **工作区** (**Workspaces**) view. [Tauri config](../../../src-tauri/tauri.conf.json) · [Tauri entry point](../../../src-tauri/src/lib.rs)

## Doctor

Run from a second shell if the window is missing or before driving either launch. Use the scratch and evidence paths printed by setup in that shell. Use the app PID reported by your desktop driver, or find it from the binary path printed in the launch log. Record the output in `doctor-1.log` or `doctor-2.log`.

```sh
ps -p "$VERIFY_PID" -o pid=,ppid=,pgid=,command=
ps eww -p "$VERIFY_PID" | grep -oF -- "CODELAB_DATA_DIR=$VERIFY_TMP/data"
lsof -nP -iTCP:1420 -sTCP:LISTEN
curl -fsS -o /dev/null -w 'HTTP %{http_code}\n' http://localhost:1420/
```

Confirm the app executable is the one in the launch log. Use the listener PID reported by `lsof` in `ps -p PID -o pid=,ppid=,pgid=,command=` and match it to the same launch process tree or group. Record both PIDs for teardown. Confirm the expected **Camp Home** controls (**学习概览**, **课程库**, **工作区**, **导入课程**, hero CTA) in the native window before reporting readiness. Keep the launch log and report the last observed step if boot, desktop input or capture is blocked.

If input or capture fails while the app and listener checks pass, repeat the [console lock check](#launch) and append its output to the Doctor log.

## Drive and evidence

For a full pass, start with [Camp Home](features/camp-home.md) and the [save and restart journey](features/workspace-save.md), then follow the remaining recipes in the [feature map](features/README.md). Save screenshots, file assertions, process details and launch logs to the per-run directory printed as `evidence`. Record the chosen entry point, visible outcome, and each failed or blocked assertion in `run.txt`. Each screenshot must show this run's app window or the native picker it opened. For macOS window capture, use `screencapture -x -l "$VERIFY_WINDOW_ID" "$VERIFY_EVIDENCE/01-camp-home.png"` or `orca computer screenshot`. For the picker, use its window ID or capture the app window with the attached picker visible.

For Git import, run `.agents/skills/verify-codelab-studio/scripts/serve-git-fixture.py "$VERIFY_TMP/git"` with the [Git fixture setup](features/git-course-pack.md#loopback-fixture).

## Cleanup

After each launch, quit the verified app through the OS (on macOS, `⌘Q` with its window active). Wait for the launch command to return. If it remains active, use Ctrl+C in its launch terminal. Check that the recorded app and Vite PIDs are gone and that this run no longer owns port 1420. For a surviving process, verify its recorded PID, executable and launch ownership before sending `kill -TERM PID`.

Keep the scratch directory across the two launches. After the last launch or a blocked attempt, use this block if setup recorded a scratch directory. Git import can leave read-only cache directories, so restore owner write access inside that scratch cache before removal.

```sh
case "${VERIFY_TMP:-}" in
  /tmp/codelab-studio-verify.??????)
    if [ -d "$VERIFY_TMP" ] && [ ! -L "$VERIFY_TMP" ] &&
      grep -qxF -- "scratch=$VERIFY_TMP" "$VERIFY_EVIDENCE/run.txt"
    then
      if [ -d "$VERIFY_TMP/data/git-courses" ]; then
        find "$VERIFY_TMP/data/git-courses" -type d -exec chmod u+w {} +
      fi
      find "$VERIFY_TMP" -depth -delete
    fi
    ;;
  *) printf 'Unexpected scratch path: %s\n' "${VERIFY_TMP:-}" >&2 ;;
esac
test ! -e "$VERIFY_TMP"
```

After cleanup, open `run.txt` and the retained screenshots, assertion log, and launch logs. For a prelaunch block, open `run.txt` and the recorded blocker diagnostics. Use [`$maintain-verification-skill`](../maintain-verification-skill/SKILL.md) to audit and refresh this skill and its feature map.
