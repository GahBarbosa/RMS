import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const target = mkdtempSync(join(tmpdir(), "rms-vercel-check-"));
const config = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean);
for (const file of files) {
  const source = join(root, file);
  if (!existsSync(source) || /(^|\/)\.env(?:$|\.(?!example$))/.test(file)) continue;
  const destination = join(target, file);
  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination);
}
console.log(`Cópia isolada: ${target}\nNode ${process.version}; não copia .env, bancos ou node_modules ignorados pelo Git.`);
const env = { ...process.env, CI: "1", VERCEL: "1", NEXT_TELEMETRY_DISABLED: "1", RMS_DEMO_MODE: "true" };
delete env.NODE_ENV;
for (const [name, service] of Object.entries(config.services)) {
  const cwd = resolve(target, service.root);
  console.log(`\n[${name}] ${service.installCommand}`);
  const install = spawnSync(service.installCommand, { cwd, env, shell: true, stdio: "inherit" });
  if (install.error) throw install.error;
  if (install.status !== 0) process.exit(install.status ?? 1);
}
if (!process.argv.includes("--install-only")) {
  for (const [name, service] of Object.entries(config.services)) {
    console.log(`\n[${name}] ${service.buildCommand}`);
    const build = spawnSync(service.buildCommand, { cwd: resolve(target, service.root), env: { ...env, NODE_ENV: "production" }, shell: true, stdio: "inherit" });
    if (build.error) throw build.error;
    if (build.status !== 0) process.exit(build.status ?? 1);
  }
}
console.log(`\nValidação local concluída. Artefatos preservados em ${target}. Não executa deploy, migrations nem simula a infraestrutura de bindings da Vercel.`);
