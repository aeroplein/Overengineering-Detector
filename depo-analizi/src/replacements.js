const all = (usages, test) => usages.every(test);
const isMain = (usage, names) => !usage.subpath && (usage.kind === "default" || (usage.kind === "named" && names.includes(usage.name)));
const refs = usages => usages.flatMap(u => u.refs);

export const replacements = {
    "uuid": {
        text: "crypto.randomUUID()",
        minNode: "14.17.0",
        matches: usages => all(usages, u => !u.subpath && u.kind === "named" && u.name === "v4")
            && refs(usages).length > 0 && refs(usages).every(r => r.call && r.args.length === 0)
    },
    "node-fetch": {
        text: "yerleşik fetch",
        minNode: "18.0.0",
        matches: (usages, textByFile) => all(usages, u => !u.subpath && u.kind === "default")
            && usages.every(u => !/\.buffer\(|\.body\.(pipe|on)\b|\bagent\s*:/.test(textByFile.get(u.file) ?? ""))
    },
    "mkdirp": {
        text: "fs.mkdir(path, { recursive: true })",
        minNode: "10.12.0",
        matches: usages => all(usages, u => isMain(u, ["mkdirp", "mkdirpSync"]))
            && refs(usages).length > 0 && refs(usages).every(r => r.call && r.args.length === 1)
    },
    "rimraf": {
        text: "fs.rm(path, { recursive: true, force: true })",
        minNode: "14.14.0",
        matches: usages => all(usages, u => isMain(u, ["rimraf", "rimrafSync"]))
            && refs(usages).length > 0
            && refs(usages).every(r => r.call && r.args.length === 1 && r.args[0] !== null && !/[*?[{]/.test(r.args[0]))
    }
};
