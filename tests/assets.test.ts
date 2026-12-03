import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { buildProject } from "../src/codegen";
import { resolveProjectFromRoot } from "../src/resolver";
import { analyzeProject } from "../src/sema/checker";

const repoRoot = join(import.meta.dir, "..");
const modulesRoot = join(repoRoot, "modules");
const ccAvailable = spawnSync("cc", ["--version"]).status === 0;
const assetTest = ccAvailable ? test : test.skip;

function buildAndRun(
  manifest: unknown,
  source: string,
  files: Readonly<Record<string, string | Uint8Array>> = {},
) {
  const root = mkdtempSync(join(tmpdir(), "copl-assets-"));
  const outDir = mkdtempSync(join(tmpdir(), "copl-assets-build-"));
  try {
    mkdirSync(join(root, "src"), { recursive: true });
    writeFileSync(join(root, "manifest.json"), JSON.stringify(manifest));
    writeFileSync(join(root, "src", "main.copl"), source);
    for (const [path, contents] of Object.entries(files)) {
      const absolute = join(root, path);
      mkdirSync(dirname(absolute), { recursive: true });
      writeFileSync(absolute, contents);
    }
    const project = resolveProjectFromRoot(root, {
      env: {},
      coplPath: [modulesRoot],
    });
    const model = analyzeProject(project);
    const result = buildProject(project, model, {
      outDir,
      executableName: "app",
    });
    const run = spawnSync(result.executablePath, [], {
      encoding: "utf8",
      timeout: 10_000,
    });
    return { run, code: result.generated.code };
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
}

function project(assets?: unknown) {
  return {
    defaultEntry: "app",
    entries: { app: "src/main.copl" },
    ...(assets === undefined ? {} : { assets }),
  };
}

describe("embedded assets", () => {
  assetTest("builds projects without assets", () => {
    const result = buildAndRun(
      project(),
      [
        "import copl.assets;",
        "import copl.string;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      if(Assets.count() != 0) { return 1; }",
        "      if(Assets.get(new String(\"missing\")) != null) { return 2; }",
        "      if(Assets.at(0) != null) { return 3; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(result.run.stderr).toBe("");
    expect(result.run.status).toBe(0);
    expect(result.code).toContain("copl_embedded_asset_count_value = 0");
  });

  assetTest("embeds text, binary, and empty assets", () => {
    const binary = new Uint8Array(256);
    for (let index = 0; index < 256; index += 1) {
      binary[index] = index;
    }
    const result = buildAndRun(
      project({
        hello: "assets/hello.txt",
        binary: "assets/binary.bin",
        empty: "assets/empty.bin",
      }),
      [
        "import copl.assets;",
        "import copl.string;",
        "import copl.vector;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      if(Assets.count() != 3) { return 1; }",
        "      Asset? maybeHello = Assets.get(new String(\"hello\"));",
        "      if(maybeHello != null) {",
        "        Asset hello = maybeHello;",
        "        if(hello.size != 12) { return 2; }",
        "        if(!hello.text().equals(\"hello asset\\n\")) { return 3; }",
        "      } else { return 4; }",
        "      if(!Assets.contains(new String(\"binary\"))) { return 5; }",
        "      Asset? maybeBinary = Assets.get(new String(\"binary\"));",
        "      if(maybeBinary != null) {",
        "        Asset binaryAsset = maybeBinary;",
        "        if(binaryAsset.size != 256) { return 6; }",
        "        byte[] bytes = binaryAsset.bytes();",
        "        if(bytes.len != 256) { return 7; }",
        "        for(int i = 0; i < 256; i++) {",
        "          if(int(bytes[i]) != i) { return 8; }",
        "        }",
        "      } else { return 9; }",
        "      Asset? maybeEmpty = Assets.get(new String(\"empty\"));",
        "      if(maybeEmpty != null) {",
        "        Asset empty = maybeEmpty;",
        "        if(!empty.isEmpty()) { return 10; }",
        "        if(empty.bytes().len != 0) { return 11; }",
        "      } else { return 12; }",
        "      Vector<String>? maybeNames = Assets.names();",
        "      if(maybeNames != null) {",
        "        Vector<String> names = maybeNames;",
        "        if(names.getLength() != 3) { return 13; }",
        "        if(!names.get(0).equals(\"binary\")) { return 14; }",
        "        if(!names.get(2).equals(\"hello\")) { return 15; }",
        "      } else { return 16; }",
        "      if(Assets.at(-1) != null) { return 17; }",
        "      if(Assets.at(3) != null) { return 18; }",
        "      if(Assets.get(new String(\"missing\")) != null) { return 19; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
      {
        "assets/hello.txt": "hello asset\n",
        "assets/binary.bin": binary,
        "assets/empty.bin": "",
      },
    );

    expect(result.run.stderr).toBe("");
    expect(result.run.status).toBe(0);
    expect(result.code).toContain("copl_embedded_asset");
    expect(result.code).toContain("0x00, 0x01, 0x02, 0x03");
  });

  assetTest("reports unreadable assets during code generation", () => {
    const root = mkdtempSync(join(tmpdir(), "copl-assets-"));
    const outDir = mkdtempSync(join(tmpdir(), "copl-assets-build-"));
    try {
      mkdirSync(join(root, "src"), { recursive: true });
      writeFileSync(
        join(root, "manifest.json"),
        JSON.stringify(project({ missing: "assets/missing.bin" })),
      );
      writeFileSync(
        join(root, "src", "main.copl"),
        "namespace app { public class Main { public Main() { } public int main(int[] args) { return 0; } } }\n",
      );
      mkdirSync(join(root, "assets"), { recursive: true });
      writeFileSync(join(root, "assets", "missing.bin"), "present");
      const manifestProject = resolveProjectFromRoot(root, {
        env: {},
        coplPath: [modulesRoot],
      });
      const model = analyzeProject(manifestProject);
      rmSync(join(root, "assets", "missing.bin"));
      expect(() =>
        buildProject(manifestProject, model, {
          outDir,
          executableName: "app",
        }),
      ).toThrow(/cannot read asset 'missing'/);
    } finally {
      rmSync(root, { recursive: true, force: true });
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
