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
  const root = mkdtempSync(join(tmpdir(), "copl-list-"));
  const outDir = mkdtempSync(join(tmpdir(), "copl-list-build-"));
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

describe("list modules", () => {
  buildTest("runs LinkedList", () => {
    const run = runSource(
      [
        "import copl.list.linked;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      LinkedList<int> list = new LinkedList<int>();",
        "      if(!list.isEmpty()) { return 1; }",
        "      list.add(10);",
        "      list.add(20);",
        "      list.add(30);",
        "      list.addFirst(5);",
        "      if(list.getLength() != 4) { return 2; }",
        "      if(list.get(0) != 5) { return 3; }",
        "      if(list.get(1) != 10) { return 4; }",
        "      if(list.get(3) != 30) { return 5; }",
        "      if(!list.contains(20)) { return 6; }",
        "      if(!list.remove(20)) { return 7; }",
        "      if(list.contains(20)) { return 8; }",
        "      if(list.getLength() != 3) { return 9; }",
        "      if(!list.removeAt(0)) { return 10; }",
        "      if(list.get(0) != 10) { return 11; }",
        "      int[] values = list.toArray();",
        "      if(values.len != 2) { return 12; }",
        "      if(values[0] != 10 || values[1] != 30) { return 13; }",
        "      LinkedList<int> cloned = new LinkedList<int>(list);",
        "      if(cloned.getLength() != 2) { return 14; }",
        "      list.clear();",
        "      if(!list.isEmpty()) { return 15; }",
        "      if(cloned.get(1) != 30) { return 16; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  buildTest("runs Map", () => {
    const run = runSource(
      [
        "import copl.list.map;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      Map<int, int> map = new Map<int, int>();",
        "      if(!map.isEmpty()) { return 1; }",
        "      if(!map.put(1, 10)) { return 2; }",
        "      if(map.put(1, 11)) { return 3; }",
        "      if(map.getLength() != 1) { return 4; }",
        "      if(map.get(1, -1) != 11) { return 5; }",
        "      if(map.get(2, -1) != -1) { return 6; }",
        "      if(!map.contains(1)) { return 7; }",
        "      if(map.contains(2)) { return 8; }",
        "      map.put(2, 20);",
        "      map.put(3, 30);",
        "      if(map.getLength() != 3) { return 9; }",
        "      int[] keys = map.toKeys();",
        "      int[] values = map.toValues();",
        "      if(keys.len != 3 || values.len != 3) { return 10; }",
        "      if(!map.remove(2)) { return 11; }",
        "      if(map.contains(2)) { return 12; }",
        "      if(map.getLength() != 2) { return 13; }",
        "      if(map.get(2, -1) != -1) { return 14; }",
        "      map.__cleanup();",
        "      if(map.getLength() != 2) { return 15; }",
        "      if(map.get(3, -1) != 30) { return 16; }",
        "      map.clear();",
        "      if(!map.isEmpty()) { return 17; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  buildTest("runs Set", () => {
    const run = runSource(
      [
        "import copl.list.set;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      Set<int> set = new Set<int>();",
        "      if(!set.add(10)) { return 1; }",
        "      if(set.add(10)) { return 2; }",
        "      if(set.getLength() != 1) { return 3; }",
        "      set.add(20);",
        "      set.add(30);",
        "      if(!set.contains(20)) { return 4; }",
        "      if(set.getLength() != 3) { return 5; }",
        "      if(!set.remove(20)) { return 6; }",
        "      if(set.contains(20)) { return 7; }",
        "      if(set.getLength() != 2) { return 8; }",
        "      set.__cleanup();",
        "      if(set.getLength() != 2) { return 9; }",
        "      int[] values = set.toArray();",
        "      if(values.len != 2) { return 10; }",
        "      set.clear();",
        "      if(!set.isEmpty()) { return 11; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  buildTest("keeps Vector queries correct before cleanup", () => {
    const run = runSource(
      [
        "import copl.vector;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      std::Vector<int> values = new std::Vector<int>();",
        "      values.add(10);",
        "      values.add(20);",
        "      values.add(30);",
        "      values.remove(20);",
        "      if(values.getLength() != 2) { return 1; }",
        "      if(values.contains(20)) { return 2; }",
        "      if(values.get(0) != 10) { return 3; }",
        "      if(values.get(1) != 30) { return 4; }",
        "      int[] before = values.toArray();",
        "      if(before.len != 2 || before[0] != 10 || before[1] != 30) { return 5; }",
        "      values.__cleanup();",
        "      if(values.getLength() != 2) { return 6; }",
        "      if(values.get(1) != 30) { return 7; }",
        "      values.add(40);",
        "      if(values.get(2) != 40) { return 8; }",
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
