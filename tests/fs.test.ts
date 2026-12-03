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
const fsTest = ccAvailable && process.platform !== "win32" ? test : test.skip;

function runSource(source: string, environment: Record<string, string> = {}) {
  const root = mkdtempSync(join(tmpdir(), "copl-fs-"));
  const outDir = mkdtempSync(join(tmpdir(), "copl-fs-build-"));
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
      env: { ...process.env, ...environment },
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
}

describe("filesystem modules", () => {
  fsTest("computes paths and standard directories", () => {
    const run = runSource(
      [
        "import copl.io.fs;",
        "import copl.string;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      if(!Path.join(new String(\"/a\"), new String(\"b\")).equals(\"/a/b\")) { return 1; }",
        "      if(!Path.join(new String(\"/a\"), new String(\"/b\")).equals(\"/b\")) { return 2; }",
        "      if(!Path.baseName(new String(\"/a/b.txt\")).equals(\"b.txt\")) { return 3; }",
        "      if(!Path.dirName(new String(\"/a/b.txt\")).equals(\"/a\")) { return 4; }",
        "      if(!Path.extension(new String(\"/a/b.txt\")).equals(\".txt\")) { return 5; }",
        "      if(!Path.stem(new String(\"/a/b.txt\")).equals(\"b\")) { return 6; }",
        "      if(!Path.normalize(new String(\"/a//b/../c/.\")).equals(\"/a/c/\")) { return 7; }",
        "      if(!Path.isAbsolute(new String(\"/a/b\"))) { return 8; }",
        "      if(Path.isAbsolute(new String(\"a/b\"))) { return 9; }",
        "      if(Path.home().getLength() == 0) { return 10; }",
        "      if(Path.tempDirectory().getLength() == 0) { return 11; }",
        "      if(Path.configHome().getLength() == 0) { return 12; }",
        "      if(Path.dataHome().getLength() == 0) { return 13; }",
        "      if(Path.cacheHome().getLength() == 0) { return 14; }",
        "      if(Path.stateHome().getLength() == 0) { return 15; }",
        "      if(Path.runtimeDirectory().getLength() == 0) { return 16; }",
        "      if(Path.documents().getLength() == 0) { return 17; }",
        "      if(Path.downloads().getLength() == 0) { return 18; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  fsTest("honors standard path environment overrides", () => {
    const run = runSource(
      [
        "import copl.io.fs;",
        "import copl.string;",
        "",
        "namespace app {",
        "  public class Main {",
        "    public Main() { }",
        "    public int main(int[] args) {",
        "      if(!Path.home().equals(\"/tmp/copl-fs-home\")) { return 1; }",
        "      if(!Path.configHome().equals(\"/tmp/copl-fs-config\")) { return 2; }",
        "      if(!Path.documents().equals(\"/tmp/copl-fs-docs\")) { return 3; }",
        "      if(!Path.tempDirectory().equals(\"/tmp/copl-fs-temp\")) { return 4; }",
        "      if(!Path.downloads().equals(\"/tmp/copl-fs-home/Downloads\")) { return 5; }",
        "      return 0;",
        "    }",
        "  }",
        "}",
      ].join("\n"),
      {
        HOME: "/tmp/copl-fs-home",
        XDG_CONFIG_HOME: "/tmp/copl-fs-config",
        XDG_DOCUMENTS_DIR: "/tmp/copl-fs-docs",
        TMPDIR: "/tmp/copl-fs-temp",
      },
    );

    expect(run.stderr).toBe("");
    expect(run.status).toBe(0);
  });

  fsTest("writes, reads, stats, and lists files", () => {
    const work = mkdtempSync(join(tmpdir(), "copl-fs-work-"));
    try {
      const directory = JSON.stringify(work);
      const run = runSource(
        [
          "import copl.io.fs;",
          "import copl.string;",
          "import copl.vector;",
          "",
          "namespace app {",
          "  public class Main {",
          "    public Main() { }",
          "    public int main(int[] args) {",
          "      String dir = new String(" + directory + ");",
          "      if(!Fs.createDir(Path.join(dir, new String(\"sub\")))) { return 1; }",
          "      String file = Path.join(dir, new String(\"hello.txt\"));",
          "      if(!Fs.writeFileText(file, new String(\"hello\\nworld\"))) { return 2; }",
          "      String? maybeText = Fs.readFileText(file, 1024);",
          "      if(maybeText != null) {",
          "        String text = maybeText;",
          "        if(!text.equals(\"hello\\nworld\")) { return 4; }",
          "      } else { return 3; }",
          "      Metadata? maybeInfo = Fs.stat(file);",
          "      if(maybeInfo != null) {",
          "        Metadata info = maybeInfo;",
          "        if(!info.isFile()) { return 6; }",
          "        if(info.size != 11) { return 7; }",
          "      } else { return 5; }",
          "      if(!Fs.writeFileText(Path.join(dir, new String(\"sub/one.txt\")), new String(\"one\"))) { return 8; }",
          "      if(!Fs.writeFileText(Path.join(dir, new String(\"sub/two.txt\")), new String(\"two\"))) { return 9; }",
          "      Vector<DirEntry>? maybeEntries = Fs.readDir(Path.join(dir, new String(\"sub\")));",
          "      if(maybeEntries != null) {",
          "        Vector<DirEntry> entries = maybeEntries;",
          "        if(entries.getLength() != 2) { return 11; }",
          "      } else { return 10; }",
          "      return 0;",
          "    }",
          "  }",
          "}",
        ].join("\n"),
      );

      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  fsTest("round trips binary data and supports seek and append", () => {
    const work = mkdtempSync(join(tmpdir(), "copl-fs-work-"));
    try {
      const directory = JSON.stringify(work);
      const run = runSource(
        [
          "import copl.io.fs;",
          "import copl.string;",
          "",
          "namespace app {",
          "  public class Main {",
          "    public Main() { }",
          "    public int main(int[] args) {",
          "      String dir = new String(" + directory + ");",
          "      String file = Path.join(dir, new String(\"bytes.bin\"));",
          "      byte[256] data = [...0];",
          "      for(int i = 0; i < 256; i++) { data[i] = byte(i); }",
          "      if(!Fs.writeFile(file, data, data.len)) { return 1; }",
          "      FileData? maybeData = Fs.readFile(file, 1024);",
          "      if(maybeData != null) {",
          "        FileData loaded = maybeData;",
          "        if(loaded.length != 256) { return 3; }",
          "        for(int i = 0; i < 256; i++) {",
          "          if(int(loaded.data[i]) != i) { return 4; }",
          "        }",
          "      } else { return 2; }",
          "      File? maybeFile = File.openAppend(file);",
          "      if(maybeFile != null) {",
          "        File appendFile = maybeFile;",
          "        if(!appendFile.writeAll(data, 4)) { appendFile.close(); return 6; }",
          "        appendFile.close();",
          "      } else { return 5; }",
          "      File? maybeRead = File.openRead(file);",
          "      if(maybeRead != null) {",
          "        File reader = maybeRead;",
          "        if(!reader.seek(1, SeekOrigin.Start)) { reader.close(); return 8; }",
          "        byte[1] one = [...0];",
          "        if(reader.read(one, 1) != 1) { reader.close(); return 9; }",
          "        if(int(one[0]) != 1) { reader.close(); return 10; }",
          "        reader.close();",
          "      } else { return 7; }",
          "      return 0;",
          "    }",
          "  }",
          "}",
        ].join("\n"),
      );

      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  fsTest("reports filesystem errors", () => {
    const work = mkdtempSync(join(tmpdir(), "copl-fs-work-"));
    try {
      const directory = JSON.stringify(work);
      const run = runSource(
        [
          "import copl.io.fs;",
          "import copl.string;",
          "",
          "namespace app {",
          "  public class Main {",
          "    public Main() { }",
          "    public int main(int[] args) {",
          "      String dir = new String(" + directory + ");",
          "      String missing = Path.join(dir, new String(\"missing.txt\"));",
          "      FileData? absent = Fs.readFile(missing, 16);",
          "      if(absent != null) { return 1; }",
          "      FsError? missingError = Fs.lastError();",
          "      if(missingError != null) {",
          "        FsError error = missingError;",
          "        if(error.kind != FsErrorKind.NotFound) { return 3; }",
          "      } else { return 2; }",
          "",
          "      String sub = Path.join(dir, new String(\"nonempty\"));",
          "      if(!Fs.createDir(sub)) { return 4; }",
          "      if(Fs.createDir(sub)) { return 5; }",
          "      FsError? existsError = Fs.lastError();",
          "      if(existsError != null) {",
          "        FsError exists = existsError;",
          "        if(exists.kind != FsErrorKind.AlreadyExists) { return 7; }",
          "      } else { return 6; }",
          "      if(!Fs.writeFileText(Path.join(sub, new String(\"a.txt\")), new String(\"a\"))) { return 8; }",
          "      if(Fs.removeDir(sub)) { return 9; }",
          "      FsError? notEmptyError = Fs.lastError();",
          "      if(notEmptyError != null) {",
          "        FsError notEmpty = notEmptyError;",
          "        if(notEmpty.kind != FsErrorKind.NotEmpty) { return 11; }",
          "      } else { return 10; }",
          "      if(!Fs.removeDirAll(sub)) { return 12; }",
          "      if(Fs.exists(sub)) { return 13; }",
          "      return 0;",
          "    }",
          "  }",
          "}",
        ].join("\n"),
      );

      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  fsTest("supports rename, copy, and temp paths", () => {
    const work = mkdtempSync(join(tmpdir(), "copl-fs-work-"));
    try {
      const directory = JSON.stringify(work);
      const run = runSource(
        [
          "import copl.io.fs;",
          "import copl.string;",
          "",
          "namespace app {",
          "  public class Main {",
          "    public Main() { }",
          "    public int main(int[] args) {",
          "      String dir = new String(" + directory + ");",
          "      String first = Path.join(dir, new String(\"first.txt\"));",
          "      String second = Path.join(dir, new String(\"second.txt\"));",
          "      String copied = Path.join(dir, new String(\"copy.txt\"));",
          "      if(!Fs.writeFileText(first, new String(\"payload\"))) { return 1; }",
          "      if(!Fs.rename(first, second)) { return 2; }",
          "      if(Fs.exists(first)) { return 3; }",
          "      if(!Fs.copyFile(second, copied)) { return 4; }",
          "      String? maybeText = Fs.readFileText(copied, 64);",
          "      if(maybeText != null) {",
          "        String text = maybeText;",
          "        if(!text.equals(\"payload\")) { return 6; }",
          "      } else { return 5; }",
          "      File? maybeTemp = Fs.createTempFile(new String(\"copl-fs-test\"));",
          "      if(maybeTemp != null) {",
          "        File temp = maybeTemp;",
          "        temp.close();",
          "        if(!Fs.removeFile(temp.path)) { return 8; }",
          "      } else { return 7; }",
          "      Directory? maybeTempDir = Fs.createTempDir(new String(\"copl-fs-test\"));",
          "      if(maybeTempDir != null) {",
          "        Directory tempDir = maybeTempDir;",
          "        tempDir.close();",
          "        if(!Fs.removeDir(tempDir.path)) { return 10; }",
          "      } else { return 9; }",
          "      return 0;",
          "    }",
          "  }",
          "}",
        ].join("\n"),
      );

      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  fsTest("enforces read limits and closed handles", () => {
    const work = mkdtempSync(join(tmpdir(), "copl-fs-work-"));
    try {
      const directory = JSON.stringify(work);
      const run = runSource(
        [
          "import copl.io.fs;",
          "import copl.string;",
          "",
          "namespace app {",
          "  public class Main {",
          "    public Main() { }",
          "    public int main(int[] args) {",
          "      String dir = new String(" + directory + ");",
          "      String file = Path.join(dir, new String(\"limit.txt\"));",
          "      if(!Fs.writeFileText(file, new String(\"abcdef\"))) { return 1; }",
          "      File? maybeReader = File.openRead(file);",
          "      if(maybeReader != null) {",
          "        File reader = maybeReader;",
          "        FileData? limited = reader.readAll(3);",
          "        if(limited != null) { reader.close(); return 2; }",
          "        FsError? maybeLimit = Fs.lastError();",
          "        if(maybeLimit != null) {",
          "          FsError limit = maybeLimit;",
          "          if(limit.kind != FsErrorKind.FileTooLarge) { reader.close(); return 3; }",
          "        } else { reader.close(); return 4; }",
          "        reader.close();",
          "        byte[1] one = [...0];",
          "        if(reader.read(one, 1) != -1) { return 5; }",
          "        FsError? maybeClosed = Fs.lastError();",
          "        if(maybeClosed != null) {",
          "          FsError closed = maybeClosed;",
          "          if(closed.kind != FsErrorKind.Closed) { return 6; }",
          "        } else { return 7; }",
          "      } else { return 8; }",
          "      return 0;",
          "    }",
          "  }",
          "}",
        ].join("\n"),
      );

      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
});