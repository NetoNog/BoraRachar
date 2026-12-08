// Runs Vitest from the real-cased project path.
//
// On Windows, a working directory with a lowercase drive letter ("c:\...", as the
// VS Code terminal and Git Bash open it) makes the Vitest CLI load from "c:\..."
// while Vitest normalizes the project root to "C:\...". Test files then import a
// second copy of `vitest` and every suite fails with
// "Cannot read properties of undefined (reading 'config')".
import { realpathSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const cwd = realpathSync.native(process.cwd());
const cli = join(cwd, "node_modules", "vitest", "vitest.mjs");
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { cwd, stdio: "inherit" });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
