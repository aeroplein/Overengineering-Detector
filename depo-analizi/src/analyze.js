import { AppError } from "./errors.js";
import { scanImports } from "./scanImports.js";
import { buildReport } from "./rules.js";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const badPackage = () => new AppError("BAD_PACKAGE_JSON", 422, "package.json okunamadı. Geçerli JSON olduğundan emin olun.");

export function analyze(allFiles, dir = "") {
    // A folder link narrows the report to that folder.
    const files = dir ? allFiles.filter(f => f.path.startsWith(`${dir}/`)).map(f => ({ ...f, path: f.path.slice(dir.length + 1) })) : allFiles;
    const manifest = files.find(f => f.path === "package.json");
    if (!manifest) throw new AppError("NO_PACKAGE_JSON", 422, "Bu klasörde package.json yok. Alt klasör için .../tree/dal/klasör biçiminde link verin.");
    let pkg;
    try {
        pkg = JSON.parse(manifest.text.replace(/^\uFEFF/, ""));
    } catch {
        throw badPackage();
    }
    if (!isObject(pkg) || [pkg.dependencies, pkg.scripts].some(v => v !== undefined && !isObject(v))) throw badPackage();
    if (pkg.workspaces) throw new AppError("MONOREPO", 422, "Çalışma alanlı (monorepo) depolar henüz desteklenmiyor.");

    const sources = files.filter(f => f !== manifest && !/(^|\/)package\.json$/.test(f.path));
    const skippedPackages = files.filter(f => f !== manifest && /(^|\/)package\.json$/.test(f.path)).map(f => f.path);
    const { usages, unparsed } = scanImports(sources);
    const textByFile = new Map(sources.map(f => [f.path, f.text]));
    const report = buildReport(pkg, usages, unparsed, textByFile);

    const lines = new Map();
    const linesOf = file => {
        if (!lines.has(file)) lines.set(file, (textByFile.get(file) ?? "").split(/\r?\n/));
        return lines.get(file);
    };
    const cut = text => (text.length > 160 ? `${text.slice(0, 160)}…` : text);
    const codeAt = (file, line) => cut((linesOf(file)[line - 1] ?? "").trim());
    // Two lines either side of the evidence line.
    const contextAt = (file, line) => {
        const start = Math.max(0, line - 3);
        return linesOf(file).slice(start, line + 2).map((text, i) => ({ n: start + i + 1, text: cut(text) }));
    };
    const items = report.items.map(item => {
        const own = usages.filter(u => u.pkg === item.name);
        return {
            ...item,
            version: String(pkg.dependencies[item.name]),
            files: new Set(own.map(u => u.file)).size,
            fileList: [...new Set(own.map(u => u.file))].slice(0, 30),
            uses: own.reduce((sum, u) => sum + u.refs.length, 0),
            evidence: item.evidence.map(e => ({ ...e, code: codeAt(e.file, e.line), context: contextAt(e.file, e.line) }))
        };
    });
    const stats = {
        files: sources.length,
        devDependencies: Object.keys(isObject(pkg.devDependencies) ? pkg.devDependencies : {}).length,
        node: typeof pkg.engines?.node === "string" ? pkg.engines.node : null
    };
    return { ...report, items, stats, skippedPackages, dependencies: pkg.dependencies ?? {} };
}
