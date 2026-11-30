const express = require("express");
const multer = require("multer");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const AdmZip = require("adm-zip");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const { spawn } = require("child_process");

const app = express();
const PORT = process.env.PORT || 3000;
const MAX_UPLOAD = 40 * 1024 * 1024;
const JOB_TTL = 30 * 60 * 1000;
const jobs = new Map();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/", rateLimit({ windowMs: 60_000, limit: 12, standardHeaders: true, legacyHeaders: false }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, [".zip", ".java"].includes(ext));
  }
});

function run(command, args, cwd, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, shell: false, env: {
      ...process.env, CI: "true", GRADLE_OPTS: "-Dorg.gradle.daemon=false"
    }});
    let output = "";
    const collect = chunk => {
      const s = chunk.toString();
      output += s;
      if (output.length > 180_000) output = output.slice(-180_000);
      s.split(/\r?\n/).filter(Boolean).forEach(onLine);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    child.on("error", err => reject(new Error(`Could not start ${command}: ${err.message}. Ensure the build tool is installed.`)));
    child.on("close", code => code === 0 ? resolve(output) : reject(new Error(`${command} exited with code ${code}.\n${output.slice(-12000)}`)));
  });
}

function safeExtract(buffer, destination) {
  const zip = new AdmZip(buffer);
  const entries = zip.getEntries();
  if (entries.length > 5000) throw new Error("ZIP contains too many files (maximum 5,000).");
  for (const entry of entries) {
    const name = entry.entryName.replace(/\\/g, "/");
    if (name.startsWith("/") || /^[a-zA-Z]:/.test(name) || name.split("/").includes("..")) {
      throw new Error("ZIP contains an unsafe file path.");
    }
  }
  zip.extractAllTo(destination, true);
}

function walk(dir, predicate, results = []) {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".git", ".gradle", "node_modules", "build", "target"].includes(item.name)) continue;
    const full = path.join(dir, item.name);
    if (item.isDirectory()) walk(full, predicate, results);
    else if (predicate(full)) results.push(full);
  }
  return results;
}

function findProjectRoot(dir) {
  const markers = ["settings.gradle", "settings.gradle.kts", "build.gradle", "build.gradle.kts", "pom.xml"];
  if (markers.some(x => fs.existsSync(path.join(dir, x)))) return dir;
  const children = fs.readdirSync(dir, { withFileTypes: true }).filter(x => x.isDirectory());
  if (children.length === 1) return findProjectRoot(path.join(dir, children[0].name));
  for (const child of children) {
    const found = findProjectRoot(path.join(dir, child.name));
    if (found !== dir) return found;
  }
  return dir;
}

async function buildJavaFile(buffer, originalName, work, log) {
  const source = path.join(work, path.basename(originalName));
  fs.writeFileSync(source, buffer);
  const classes = path.join(work, "classes");
  fs.mkdirSync(classes);
  log("Compiling Java source with javac...");
  await run("javac", ["-encoding", "UTF-8", "-d", classes, source], work, log);
  const classFiles = walk(classes, f => f.endsWith(".class"));
  if (!classFiles.length) throw new Error("Compilation completed but no .class files were produced.");
  const output = path.join(work, path.basename(originalName, ".java") + ".jar");
  log("Packaging compiled classes into JAR...");
  await run("jar", ["--create", "--file", output, "-C", classes, "."], work, log);
  return output;
}

async function buildZip(buffer, work, log) {
  const project = path.join(work, "project");
  fs.mkdirSync(project);
  log("Checking ZIP structure and extracting project...");
  safeExtract(buffer, project);
  const root = findProjectRoot(project);

  let command, args, expectedDir;
  if (fs.existsSync(path.join(root, "gradlew")) || fs.existsSync(path.join(root, "gradlew.bat"))) {
    if (process.platform === "win32") throw new Error("This server runs Linux; upload a project with a Unix gradlew wrapper or use installed Gradle.");
    fs.chmodSync(path.join(root, "gradlew"), 0o755);
    command = "./gradlew"; args = ["--no-daemon", "clean", "build"]; expectedDir = path.join(root, "build", "libs");
  } else if (fs.existsSync(path.join(root, "pom.xml"))) {
    command = "mvn"; args = ["-B", "-DskipTests", "package"]; expectedDir = path.join(root, "target");
  } else if (fs.existsSync(path.join(root, "build.gradle")) || fs.existsSync(path.join(root, "build.gradle.kts"))) {
    command = "gradle"; args = ["--no-daemon", "clean", "build"]; expectedDir = path.join(root, "build", "libs");
  } else {
    throw new Error("No Gradle or Maven project found. Include build.gradle(.kts), settings.gradle(.kts), or pom.xml in the ZIP.");
  }

  log(`Running ${command} ${args.join(" ")}...`);
  await run(command, args, root, log);
  const jars = fs.existsSync(expectedDir) ? walk(expectedDir, f => f.toLowerCase().endsWith(".jar")) : [];
  const usable = jars.filter(f => !/-sources\.jar$|-javadoc\.jar$/.test(f));
  if (!usable.length) throw new Error("Build succeeded, but no JAR was found in the standard output folder.");
  usable.sort((a, b) => fs.statSync(b).size - fs.statSync(a).size);
  return usable[0];
}

app.get("/api/health", (_req, res) => res.json({ ok: true, java: true }));

app.post("/api/build", upload.single("source"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Upload one .zip project or .java file." });
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (![".zip", ".java"].includes(ext)) return res.status(400).json({ error: "Only .zip and .java files are supported." });

  const id = crypto.randomBytes(18).toString("hex");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "zyven-"));
  const job = { status: "building", logs: [], filename: null, output: null, created: Date.now() };
  jobs.set(id, job);
  const log = line => { job.logs.push(String(line).slice(0, 2000)); if (job.logs.length > 600) job.logs.shift(); };

  res.json({ jobId: id });
  try {
    const output = ext === ".java"
      ? await buildJavaFile(req.file.buffer, req.file.originalname, work, log)
      : await buildZip(req.file.buffer, work, log);
    const stored = path.join(work, "download.jar");
    fs.copyFileSync(output, stored);
    job.output = stored;
    job.filename = path.basename(output);
    job.status = "complete";
    log(`Build complete: ${job.filename}`);
  } catch (err) {
    job.status = "failed";
    log(err.message || "Build failed.");
  }
});

app.get("/api/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: "Build job not found or expired." });
  res.json({ status: job.status, logs: job.logs, filename: job.filename });
});

app.get("/api/jobs/:id/download", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job || job.status !== "complete" || !job.output || !fs.existsSync(job.output)) {
    return res.status(404).json({ error: "JAR is not ready or has expired." });
  }
  res.download(job.output, job.filename);
});

setInterval(() => {
  for (const [id, job] of jobs) {
    if (Date.now() - job.created > JOB_TTL) {
      if (job.output) fs.rm(path.dirname(job.output), { recursive: true, force: true }, () => {});
      jobs.delete(id);
    }
  }
}, 60_000).unref();

app.use((err, _req, res, _next) => {
  res.status(400).json({ error: err.message || "Upload failed." });
});

app.listen(PORT, () => console.log(`Zyven JAR Builder listening on ${PORT}`));
