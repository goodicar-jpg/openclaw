import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import YAML from "yaml";
import {
  parseDockerExtensionList,
  writeRuntimePnpmWorkspace,
} from "../scripts/docker/write-runtime-pnpm-workspace.mjs";

async function writeJson(path: string, value: unknown) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function makeRepo() {
  const repoRoot = await mkdtemp(join(tmpdir(), "openclaw-runtime-workspace-"));
  await mkdir(join(repoRoot, "ui"), { recursive: true });
  await mkdir(join(repoRoot, "packages", "plugin-sdk"), { recursive: true });
  await mkdir(join(repoRoot, "extensions", "acpx"), { recursive: true });
  await mkdir(join(repoRoot, "extensions", "canvas"), { recursive: true });
  await mkdir(join(repoRoot, "extensions", "whatsapp"), { recursive: true });

  await writeFile(
    join(repoRoot, "pnpm-workspace.yaml"),
    YAML.stringify({
      packages: [".", "ui", "packages/*", "extensions/*"],
      minimumReleaseAge: 2880,
      nodeLinker: "hoisted",
      overrides: {
        "node-domexception": "npm:@nolyfill/domexception@1.0.28",
      },
      allowBuilds: {
        "@openclaw/fs-safe": true,
        esbuild: true,
      },
      patchedDependencies: {
        "baileys@7.0.0-rc10": "patches/baileys@7.0.0-rc10.patch",
        "@agentclientprotocol/claude-agent-acp@0.33.1":
          "patches/@agentclientprotocol__claude-agent-acp@0.33.1.patch",
      },
    }),
  );
  await writeJson(join(repoRoot, "package.json"), {
    dependencies: { "@openclaw/fs-safe": "github:openclaw/fs-safe#c7ccb99" },
  });
  await writeJson(join(repoRoot, "ui", "package.json"), { dependencies: {} });
  await writeJson(join(repoRoot, "packages", "plugin-sdk", "package.json"), {
    name: "@openclaw/plugin-sdk",
  });
  await writeJson(join(repoRoot, "extensions", "acpx", "package.json"), {
    dependencies: {
      "@agentclientprotocol/claude-agent-acp": "0.33.1",
      "@openclaw/plugin-sdk": "workspace:*",
    },
  });
  await writeJson(join(repoRoot, "extensions", "canvas", "package.json"), {
    dependencies: { "@openclaw/plugin-sdk": "workspace:*" },
  });
  await writeJson(join(repoRoot, "extensions", "whatsapp", "package.json"), {
    dependencies: { baileys: "7.0.0-rc10" },
  });

  return repoRoot;
}

describe("writeRuntimePnpmWorkspace", () => {
  it("parses comma and space separated Docker extension lists", () => {
    expect(parseDockerExtensionList("acpx,canvas codex")).toEqual(["acpx", "canvas", "codex"]);
  });

  it("preserves pnpm policy while narrowing packages to the runtime workspace graph", async () => {
    const repoRoot = await makeRepo();
    const sourceWorkspace = YAML.parse(
      await readFile(join(repoRoot, "pnpm-workspace.yaml"), "utf8"),
    );
    const outputPath = join(repoRoot, "runtime-workspace.yaml");

    await writeRuntimePnpmWorkspace({
      workspacePath: join(repoRoot, "pnpm-workspace.yaml"),
      outputPath,
      bundledPluginDir: "extensions",
      extensions: "acpx canvas",
    });

    const runtimeWorkspace = YAML.parse(await readFile(outputPath, "utf8"));
    expect(runtimeWorkspace.packages).toEqual([
      ".",
      "ui",
      "packages/*",
      "extensions/acpx",
      "extensions/canvas",
    ]);
    expect({ ...runtimeWorkspace, packages: sourceWorkspace.packages }).toEqual(sourceWorkspace);
  });
});
