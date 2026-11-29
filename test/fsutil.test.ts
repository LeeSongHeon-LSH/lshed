import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { copyTree } from "../src/fsutil.js";

let tmp: string;
const w = (p: string, c = "") => fs.mkdir(path.dirname(p), { recursive: true }).then(() => fs.writeFile(p, c));
const r = (p: string) => fs.readFile(p, "utf8");

beforeEach(async () => { tmp = await fs.mkdtemp(path.join(os.tmpdir(), "lshed-fsutil-")); });
afterEach(() => fs.rm(tmp, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }));

describe("copyTree", () => {
  it("src 가 링크로 dst 자신을 가리키면 아무것도 지우지 않는다 (#2)", async () => {
    const dst = path.join(tmp, "shed/skills/bar");
    await w(path.join(dst, "SKILL.md"), "bar");
    const src = path.join(tmp, "root/skills/bar");
    await fs.mkdir(path.dirname(src), { recursive: true });
    await fs.symlink(dst, src, "junction");
    await copyTree(src, dst);
    expect(await r(path.join(dst, "SKILL.md"))).toBe("bar");
    expect(await r(path.join(src, "SKILL.md"))).toBe("bar");
  });

  it("src 가 dst 안에 있으면 지우기 전에 멈춘다", async () => {
    const dst = path.join(tmp, "a");
    await w(path.join(dst, "b/SKILL.md"), "inner");
    await expect(copyTree(path.join(dst, "b"), dst)).rejects.toThrow(/one is inside the other/);
    expect(await r(path.join(dst, "b/SKILL.md"))).toBe("inner");
  });

  it("dst 가 src 를 가리키는 링크면 링크를 복사본으로 바꾼다 (--no-link)", async () => {
    const src = path.join(tmp, "shed/skills/foo");
    await w(path.join(src, "SKILL.md"), "foo");
    const dst = path.join(tmp, "root/skills/foo");
    await fs.mkdir(path.dirname(dst), { recursive: true });
    await fs.symlink(src, dst, "junction");
    await copyTree(src, dst);
    expect((await fs.lstat(dst)).isSymbolicLink()).toBe(false);
    expect(await r(path.join(dst, "SKILL.md"))).toBe("foo");
    expect(await r(path.join(src, "SKILL.md"))).toBe("foo");
  });

  it("평소처럼 다른 곳으로는 덮어써서 복사한다", async () => {
    const src = path.join(tmp, "s"), dst = path.join(tmp, "d");
    await w(path.join(src, "x"), "new");
    await w(path.join(dst, "old"), "old");
    await copyTree(src, dst);
    expect(await r(path.join(dst, "x"))).toBe("new");
    expect(await fs.access(path.join(dst, "old")).catch(() => "none")).toBe("none");
  });
});
