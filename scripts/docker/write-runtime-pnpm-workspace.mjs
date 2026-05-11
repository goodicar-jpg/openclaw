import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import YAML from "yaml";

const workspacePackageGlobs = [".", "ui", "packages/*"];

export function parseDockerExtensionList(value) {
  if (typeof value !== "string") {
    return [];
  }

  return value
    .split(/[\s,]+/u)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export async function writeRuntimePnpmWorkspace({
  workspacePath = path.join(process.cwd(), "pnpm-workspace.yaml"),
  outputPath = workspacePath,
  bundledPluginDir = "extensions",
  extensions = "",
} = {}) {
  const extensionIds = parseDockerExtensionList(extensions);
  const packages = [
    ...workspacePackageGlobs,
    ...extensionIds.map((extensionId) => `${bundledPluginDir}/${extensionId}`),
  ];
  const workspaceConfig = YAML.parse(await readFile(workspacePath, "utf8"));

  workspaceConfig.packages = packages;

  await writeFile(outputPath, YAML.stringify(workspaceConfig));
}

function readArg(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  await writeRuntimePnpmWorkspace({
    workspacePath: readArg("--workspace") ?? "pnpm-workspace.yaml",
    outputPath: readArg("--output") ?? "pnpm-workspace.yaml",
    bundledPluginDir: readArg("--bundled-plugin-dir") ?? process.env.OPENCLAW_BUNDLED_PLUGIN_DIR,
    extensions: readArg("--extensions") ?? process.env.OPENCLAW_EXTENSIONS,
  });
}
