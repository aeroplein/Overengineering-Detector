import { AppError } from "./errors.js";
import { scanImports } from "./scanImports.js";
import { buildReport } from "./rules.js";

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const badPackage = () => new AppError("BAD_PACKAGE_JSON", 422, "package.json okunamadı. Geçerli JSON olduğundan emin olun.");

export function analyze(files) {
    const manifest = files.find(f => f.path === "package.json");
    if (!manifest) throw new AppError("NO_PACKAGE_JSON", 422, "Deponun kökünde package.json yok. Bu sürüm yalnızca Node projelerini inceler.");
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
    const codeAt = (file, line) => {
        if (!lines.has(file)) lines.set(file, (textByFile.get(file) ?? "").split("\n"));
        const code = (lines.get(file)[line - 1] ?? "").trim();
        return code.length > 160 ? `${code.slice(0, 160)}…` : code;
    };
    const items = report.items.map(item => {
        const own = usages.filter(u => u.pkg === item.name);
        return {
            ...item,
            version: String(pkg.dependencies[item.name]),
            files: new Set(own.map(u => u.file)).size,
            uses: own.reduce((sum, u) => sum + u.refs.length, 0),
            evidence: item.evidence.map(e => ({ ...e, code: codeAt(e.file, e.line) }))
        };
    });
    const stats = {
        files: sources.length,
        devDependencies: Object.keys(isObject(pkg.devDependencies) ? pkg.devDependencies : {}).length,
        node: typeof pkg.engines?.node === "string" ? pkg.engines.node : null
    };
    return { ...report, items, stats, skippedPackages };
}
