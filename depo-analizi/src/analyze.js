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
    return { ...buildReport(pkg, usages, unparsed, new Map(sources.map(f => [f.path, f.text]))), skippedPackages };
}
