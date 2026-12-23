const all = (usages, test) => usages.every(test);
const isMain = (usage, names) => !usage.subpath && (usage.kind === "default" || (usage.kind === "named" && names.includes(usage.name)));
const refs = usages => usages.flatMap(u => u.refs);

const calls = (usages, count) => refs(usages).length > 0 && refs(usages).every(r => r.call && (count === undefined || r.args.length === count));
const single = (text, minNode, count, before, after) => ({
    text, minNode, before, after,
    matches: usages => all(usages, u => isMain(u, [])) && calls(usages, count)
});

// Same behaviour for the matched usage: safe to call removable.
export const replacements = {
    "uuid": {
        text: "crypto.randomUUID()",
        minNode: "14.17.0",
        before: "v4()",
        after: "crypto.randomUUID()",
        matches: usages => all(usages, u => !u.subpath && u.kind === "named" && u.name === "v4")
            && refs(usages).length > 0 && refs(usages).every(r => r.call && r.args.length === 0)
    },
    "node-fetch": {
        text: "yerleşik fetch",
        minNode: "18.0.0",
        before: "fetch(url)",
        after: "fetch(url)",
        matches: (usages, textByFile) => all(usages, u => !u.subpath && u.kind === "default")
            && usages.every(u => !/\.buffer\(|\.body\.(pipe|on)\b|\bagent\s*:/.test(textByFile.get(u.file) ?? ""))
    },
    "mkdirp": {
        text: "fs.mkdir(path, { recursive: true })",
        minNode: "10.12.0",
        before: "mkdirp(dir)",
        after: "fs.mkdir(dir, { recursive: true })",
        matches: usages => all(usages, u => isMain(u, ["mkdirp", "mkdirpSync"]))
            && refs(usages).length > 0 && refs(usages).every(r => r.call && r.args.length === 1)
    },
    "rimraf": {
        text: "fs.rm(path, { recursive: true, force: true })",
        minNode: "14.14.0",
        before: "rimraf(path)",
        after: "fs.rm(path, { recursive: true, force: true })",
        matches: usages => all(usages, u => isMain(u, ["rimraf", "rimrafSync"]))
            && refs(usages).length > 0
            && refs(usages).every(r => r.call && r.args.length === 1 && r.args[0] !== null && !/[*?[{]/.test(r.args[0]))
    },
    "isarray": single("Array.isArray()", "4.0.0", 1, "isArray(value)", "Array.isArray(value)"),
    "object-assign": single("Object.assign()", "4.0.0", undefined, "assign(target, source)", "Object.assign(target, source)"),
    "has": single("Object.hasOwn()", "16.9.0", 2, "has(object, key)", "Object.hasOwn(object, key)"),
    "hasown": single("Object.hasOwn()", "16.9.0", 2, "hasOwn(object, key)", "Object.hasOwn(object, key)"),
    "strip-ansi": single("util.stripVTControlCharacters()", "16.11.0", 1, "stripAnsi(text)", "util.stripVTControlCharacters(text)"),
    "abort-controller": {
        text: "yerleşik AbortController",
        minNode: "15.0.0",
        before: "new AbortController()",
        after: "new AbortController()",
        matches: usages => all(usages, u => isMain(u, ["AbortController"]))
    }
};

// Node or a dependency you already have does a similar job, but not identically:
// these are suggestions to review, never "removable".
export const alternatives = {
    "axios": { text: "fetch", minNode: "18.0.0", note: "fetch, HTTP hata kodlarında hata fırlatmaz; interceptor ve zaman aşımı elle yazılır." },
    "request": { text: "fetch", minNode: "18.0.0", note: "request artık bakım almıyor. fetch'in seçenek ve akış yapısı farklıdır." },
    "dotenv": { text: "node --env-file=.env", minNode: "20.6.0", note: "Değişken genişletme yok ve dosya bulunamazsa Node başlamaz." },
    "nodemon": { text: "node --watch", minNode: "22.0.0", note: "İzlenecek dosya türü ve yok sayma ayarları aynı değildir." },
    "chalk": { text: "util.styleText()", minNode: "20.12.0", note: "Zincirleme yazım ve renk desteği algılaması farklıdır." },
    "glob": { text: "fs.glob()", minNode: "22.0.0", note: "Seçenekler aynı değildir ve eski Node 22 sürümlerinde deneysel uyarı verir." },
    "moment": { text: "Intl ve Date", minNode: "14.0.0", note: "moment bakım modunda. Ayrıştırma ve saat dilimi işleri için küçük bir kütüphane gerekebilir." },
    "lodash.isequal": { text: "util.isDeepStrictEqual()", minNode: "9.0.0", note: "Prototip ve -0 gibi durumları farklı karşılaştırır." },
    "left-pad": { text: "String.prototype.padStart()", minNode: "8.0.0", note: "padStart yalnızca metinde çalışır; sayıları önce String() ile çevirin." },
    "body-parser": { text: "express.json() / express.urlencoded()", requires: ["express", "4.16.0"], note: "Express bu ikisini içeriyor; raw() ve text() sürüme göre değişir, kontrol edin." }
};
