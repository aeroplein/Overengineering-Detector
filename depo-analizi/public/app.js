const $ = id => document.getElementById(id);
const LABELS = { removable: "Çıkarılabilir", review: "İncele", required: "Gerekli" };
let report = null;
let filter = "all";
let selected = null;

function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}
const chip = verdict => el("span", LABELS[verdict], `chip ${verdict}`);

function renderDetail(item) {
    const detail = $("detail");
    detail.replaceChildren();
    detail.hidden = !item;
    if (!item) return;
    const head = el("div", "", "bar");
    head.append(el("h2", item.name), chip(item.verdict));
    const body = el("div", "", "body");
    body.append(el("p", item.reason));
    if (item.replacement) body.append(el("h3", "Yerine"), el("pre", item.replacement.text));
    body.append(el("h3", item.evidence.length ? `Kanıt (${item.evidence.length} satır)` : "Kodda kanıt satırı yok"));
    for (const e of item.evidence) {
        const code = el("pre", "", "code");
        for (const line of e.context) {
            const row = el("span", "", line.n === e.line ? "hit" : "");
            row.append(el("i", String(line.n)), el("span", line.text));
            code.append(row);
        }
        body.append(el("p", `${e.file}:${e.line}`, "path"), code);
    }
    if (item.fileList.length) {
        const list = el("ul");
        list.append(...item.fileList.map(file => el("li", file, "path")));
        body.append(el("h3", `İçe aktaran dosyalar (${item.files})`), list);
    }
    detail.append(head, body);
    detail.scrollTop = 0;
}

// "Required" rows show where the package lives; the file count already has its own column.
function where(item) {
    if (item.verdict !== "required" || !item.fileList.length) return item.reason;
    return item.files > 1 ? `${item.fileList[0]} ve ${item.files - 1} dosya daha` : item.fileList[0];
}

function renderList() {
    const query = $("search").value.trim().toLowerCase();
    const shown = report.items.filter(i => (filter === "all" || i.verdict === filter) && i.name.toLowerCase().includes(query));
    if (!shown.includes(selected)) selected = shown[0] ?? null;
    $("items").replaceChildren(...shown.map(item => {
        const tr = el("tr", "", item === selected ? "selected" : "");
        const button = el("button", item.name, "pick");
        button.type = "button";
        button.setAttribute("aria-pressed", String(item === selected));
        const name = el("td");
        name.append(button);
        const verdict = el("td");
        verdict.append(chip(item.verdict));
        tr.append(name, el("td", item.version, "mono"), el("td", String(item.files), "num"), el("td", String(item.uses), "num"), el("td", where(item), "reason"), verdict);
        tr.addEventListener("click", () => {
            selected = item;
            renderList();
            $("items").querySelector('[aria-pressed="true"]').focus();
            if (matchMedia("(max-width: 1100px)").matches) $("detail").scrollIntoView();
        });
        return tr;
    }));
    $("none").hidden = shown.length > 0;
    renderDetail(selected);
}

function renderFilters() {
    const entries = [["all", "Tümü"], ...Object.entries(LABELS)];
    $("filters").replaceChildren(...entries.map(([key, label]) => {
        const button = el("button", "", "filter");
        button.type = "button";
        button.setAttribute("aria-pressed", String(filter === key));
        button.append(el("span", label), el("b", String(report.items.filter(i => key === "all" || i.verdict === key).length)));
        button.addEventListener("click", () => {
            filter = key;
            renderFilters();
            renderList();
            $("filters").querySelector('[aria-pressed="true"]').focus();
        });
        return button;
    }));
}

const SAMPLES = [
    ["expressjs/express", "Çok bağımlılıklı, olgun bir kütüphane"],
    ["expressjs/morgan", "Küçük bir ara katman paketi"],
    ["expressjs/cors", "Az bağımlılıklı küçük depo"],
    ["chalk/chalk", "Bağımlılığı olmayan paket"],
    ["aeroplein/Overengineering-Detector", "Bu projenin GitHub'daki hali"]
];

function analyzeRepo(name) {
    $("url").value = `https://github.com/${name}`;
    $("form").requestSubmit();
}

function repoRow(name, note) {
    const tr = el("tr");
    const button = el("button", "Analiz et", "link");
    button.type = "button";
    button.addEventListener("click", () => analyzeRepo(name));
    const action = el("td", "", "num");
    action.append(button);
    tr.append(el("td", name, "mono"), el("td", note), action);
    return tr;
}

// Recent results live only in this browser.
function recent() {
    try {
        const list = JSON.parse(localStorage.getItem("recent") ?? "[]");
        return Array.isArray(list) ? list.filter(r => typeof r?.repo === "string") : [];
    } catch {
        return [];
    }
}

function renderRecent() {
    const list = recent();
    $("recentBox").hidden = !list.length;
    $("recent").replaceChildren(...list.map(r => repoRow(r.repo, String(r.note))));
}

function remember(data) {
    const count = verdict => data.items.filter(i => i.verdict === verdict).length;
    const note = `${data.items.length} bağımlılık, ${count("removable")} çıkarılabilir, ${count("review")} incele`;
    try {
        localStorage.setItem("recent", JSON.stringify([{ repo: data.repo, note }, ...recent().filter(r => r.repo !== data.repo)].slice(0, 5)));
    } catch {
        return;
    }
    renderRecent();
}

function show(data) {
    report = data;
    filter = "all";
    selected = null;
    $("search").value = "";
    const { files, devDependencies, node } = data.stats;
    $("repo").textContent = data.repo;
    $("meta").replaceChildren(...[["Kaynak dosya", files], ["Bağımlılık", data.items.length], ["Geliştirme (kapsam dışı)", devDependencies], ["Node", node ?? "belirtilmemiş"]]
        .flatMap(([term, value]) => [el("dt", term), el("dd", String(value))]));
    const some = list => list.slice(0, 5).join(", ") + (list.length > 5 ? ` ve ${list.length - 5} dosya daha` : "");
    $("warning").hidden = !data.unparsed.length;
    $("warning").textContent = `Okunamayan dosyalar var, sonuçlar eksik olabilir: ${some(data.unparsed)}`;
    $("skipped").hidden = !data.skippedPackages.length;
    $("skipped").textContent = `Yalnızca kökteki package.json incelendi. İncelenmeyenler: ${some(data.skippedPackages)}`;
    renderFilters();
    $("summary").hidden = false;
    $("intro").hidden = true;
    $("report").hidden = false;
    renderList();
    remember(data);
}

$("form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const status = $("status");
    const url = $("url").value.trim();
    $("report").hidden = true;
    $("detail").hidden = true;
    $("summary").hidden = true;
    $("intro").hidden = false;
    status.className = "";
    if (!url) {
        status.className = "error";
        status.textContent = "Bir GitHub depo linki yazın.";
        return $("url").focus();
    }
    button.disabled = true;
    status.textContent = "Depo indiriliyor ve inceleniyor…";
    try {
        const response = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error.message);
        status.textContent = "";
        show(data);
    } catch (error) {
        status.className = "error";
        status.textContent = error instanceof TypeError || error instanceof SyntaxError ? "Sunucuya ulaşılamadı. Tekrar deneyin." : error.message;
    } finally {
        button.disabled = false;
    }
});

$("search").addEventListener("input", renderList);
$("samples").replaceChildren(...SAMPLES.map(([name, note]) => repoRow(name, note)));
renderRecent();
