import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildProject } from "../src/codegen";
import { resolveProjectFromRoot } from "../src/resolver";
import { analyzeProject } from "../src/sema/checker";

const repoRoot = join(import.meta.dir, "..");
const modulesRoot = join(repoRoot, "modules");
const ccAvailable = spawnSync("cc", ["--version"]).status === 0;
const buildTest = ccAvailable ? test : test.skip;

function runSource(source: string) {
  const root = mkdtempSync(join(tmpdir(), "copl-data-"));
  const outDir = mkdtempSync(join(tmpdir(), "copl-data-build-"));
  try {
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(
      join(root, "manifest.json"),
      JSON.stringify({
        defaultEntry: "app",
        entries: { app: "src/main.copl" },
      }),
    );
    writeFileSync(join(root, "src", "main.copl"), source);
    const project = resolveProjectFromRoot(root, {
      env: {},
      coplPath: [modulesRoot],
    });
    const model = analyzeProject(project);
    const result = buildProject(project, model, {
      outDir,
      executableName: "app",
    });
    return spawnSync(result.executablePath, [], {
      encoding: "utf8",
      timeout: 10_000,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
}

describe("data modules", () => {
  buildTest("builds the data core", () => {
    const run = runSource(
      [
        "import copl.data;",
        "import copl.string;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      DataValue value = DataValue.ofObject();",
        "      value.set(new std::String(\"name\"), DataValue.ofChars(\"copl\"));",
        "      if(value.length() != 1) { return 1; }",
        "      DataValue? name = value.getChars(\"name\");",
        "      if(name == null) { return 2; }",
        "      DataValue found = name;",
        "      if(!found.asString(new std::String(\"\")).equals(\"copl\")) { return 3; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });
});
