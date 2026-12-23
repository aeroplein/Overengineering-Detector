const $ = id => document.getElementById(id);
const LABELS = { removable: "Çıkarılabilir", review: "İncele", required: "Gerekli" };
let report = null;
let filter = "all";
let selected = null;
let view = "overview";

function el(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}
const chip = verdict => el("span", LABELS[verdict], `chip ${verdict}`);

const megabytes = bytes => `${(bytes / 1048576).toLocaleString("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} MB`;
const plus = weight => (weight.complete ? "" : "+");

function setView(next) {
    view = next;
    $("overview").hidden = view !== "overview";
    $("report").hidden = view !== "report";
    $("tools").hidden = view !== "report";
    $("detail").hidden = view !== "report" || !selected;
    for (const button of $("views").children) button.setAttribute("aria-pressed", String(button.dataset.view === view));
}

function open(name) {
    filter = "all";
    $("search").value = "";
    selected = report.items.find(i => i.name === name) ?? null;
    setView("report");
    renderFilters();
    renderList();
    $("items").querySelector('[aria-pressed="true"]')?.focus();
}

function tile(label, value, note) {
    const box = el("div", "", "card tile");
    box.append(el("span", label), el("b", value), el("small", note));
    return box;
}

function svg(tag, attributes, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
}

// Size (log scale) against the number of places the package is used.
function drawChart() {
    const points = report.items.filter(i => i.weight && i.weight.bytes > 0).sort((a, b) => b.weight.bytes - a.weight.bytes);
    const missing = report.items.length - points.length;
    $("chartNote").textContent = missing ? `${missing} paketin boyutu bilinmediği için grafikte yok.` : "";
    if (!points.length) return $("chart").replaceChildren(el("p", "Grafik için boyut verisi alınamadı.", "muted"));

    const W = 640, H = 300, L = 62, R = 20, T = 12, B = 40;
    const mb = item => item.weight.bytes / 1048576;
    const low = Math.floor(Math.log10(Math.min(...points.map(mb))));
    const high = Math.max(low + 1, Math.ceil(Math.log10(Math.max(...points.map(mb)) * 1.3)));
    const most = Math.max(10, Math.ceil(Math.max(...points.map(i => i.uses)) * 1.05));
    const x = uses => L + uses / most * (W - L - R);
    const y = size => T + (1 - (Math.log10(size) - low) / (high - low)) * (H - T - B);

    const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, width: "100%", role: "group", "aria-label": "Paketlerin boyutu ve koddaki kullanım sayısı" });
    for (let p = low; p <= high; p++) {
        root.append(svg("line", { x1: L, x2: W - R, y1: y(10 ** p), y2: y(10 ** p), class: "grid" }),
            svg("text", { x: L - 8, y: y(10 ** p) + 4, "text-anchor": "end" }, `${(10 ** p).toLocaleString("tr-TR", { maximumFractionDigits: 3 })} MB`));
    }
    for (let i = 0; i <= 5; i++) {
        const uses = Math.round(most * i / 5);
        root.append(svg("text", { x: x(uses), y: H - 22, "text-anchor": "middle" }, String(uses)));
    }
    root.append(svg("text", { x: (L + W - R) / 2, y: H - 4, "text-anchor": "middle" }, "Koddaki kullanım sayısı"));

    // Name the heaviest points, skipping any label that would collide.
    const taken = points.map(i => [x(i.uses) - 7, y(mb(i)) - 7, x(i.uses) + 7, y(mb(i)) + 7]);
    const labels = [];
    for (const item of points.slice(0, 8)) {
        const width = item.name.length * 7, cx = x(item.uses), cy = y(mb(item));
        const end = cx + 10 + width > W - R;
        const box = [end ? cx - 10 - width : cx + 10, cy - 8, end ? cx - 10 : cx + 10 + width, cy + 8];
        if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
        taken.push(box);
        labels.push(svg("text", { x: end ? cx - 10 : cx + 10, y: cy + 4, "text-anchor": end ? "end" : "start", class: "name-label" }, item.name));
    }
    root.append(...labels);

    for (const item of points) {
        const summary = `${item.name}: ${megabytes(item.weight.bytes)}${plus(item.weight)}, ${item.weight.packages} paket, ${item.uses} kullanım`;
        const dot = svg("g", { tabindex: "0", role: "button", "aria-label": summary, class: "dot" });
        dot.append(svg("circle", { cx: x(item.uses), cy: y(mb(item)), r: 12, class: "hit-area" }),
            svg("circle", { cx: x(item.uses), cy: y(mb(item)), r: 6, class: "mark" }), svg("title", {}, summary));
        dot.addEventListener("pointerenter", () => { $("tip").textContent = summary; });
        dot.addEventListener("focus", () => { $("tip").textContent = summary; });
        dot.addEventListener("click", () => open(item.name));
        dot.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                open(item.name);
            }
        });
        root.append(dot);
    }
    $("chart").replaceChildren(root);
}

function renderOverview() {
    const { totals, items, stats } = report;
    const known = items.filter(i => i.weight);
    const top = [...known].sort((a, b) => b.weight.bytes - a.weight.bytes)[0];
    $("tiles").replaceChildren(
        tile("Sizin yazdığınız paket", String(items.length), `${stats.devDependencies} geliştirme paketi hariç`),
        tile("Kurulan toplam paket", known.length ? `${totals.packages}${plus(totals)}` : "bilinmiyor", "dolaylı bağımlılıklar dahil"),
        tile("Kurulum boyutu", known.length ? `${megabytes(totals.bytes)}${plus(totals)}` : "bilinmiyor", "açılmış hali, yaklaşık"),
        tile("En ağır paketin payı", top && totals.bytes ? `%${Math.round(top.weight.bytes / totals.bytes * 100)}` : "bilinmiyor", top?.name ?? "")
    );

    $("insights").replaceChildren(...report.insights.map(insight => {
        const li = el("li");
        const button = el("button", "Kanıtı aç", "link");
        button.type = "button";
        button.addEventListener("click", () => open(insight.name));
        li.append(el("b", insight.title), el("p", insight.text), button);
        return li;
    }));
    if (!report.insights.length) $("insights").append(el("li", "Kurallara takılan bir paket yok."));

    const widest = Math.max(1, ...known.map(i => i.weight.packages));
    $("costs").replaceChildren(...[...items].sort((a, b) => (b.weight?.bytes ?? -1) - (a.weight?.bytes ?? -1)).map(item => {
        const tr = el("tr");
        const name = el("td");
        const button = el("button", item.name, "pick");
        button.type = "button";
        button.addEventListener("click", () => open(item.name));
        name.append(button);
        const count = el("td");
        if (item.weight) {
            const bar = el("i");
            bar.style.width = `${Math.max(2, item.weight.packages / widest * 120)}px`;
            count.append(bar, el("span", `${item.weight.packages}${plus(item.weight)}`));
            count.className = "bar-cell";
        } else count.textContent = "bilinmiyor";
        tr.append(name, count, el("td", item.weight ? `${megabytes(item.weight.bytes)}${plus(item.weight)}` : "bilinmiyor", "num"),
            el("td", String(item.files), "num"), el("td", String(item.uses), "num"));
        return tr;
    }));
    drawChart();
}

function renderDetail(item) {
    const detail = $("detail");
    detail.replaceChildren();
    detail.hidden = !item || view !== "report";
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
    ["sindresorhus/np/tree/5ca53e9", "Çıkarılabilir, incelenecek ve gerekli paketler bir arada"],
    ["expressjs/express", "Çok bağımlılıklı, olgun bir kütüphane"],
    ["expressjs/morgan", "Küçük bir ara katman paketi"],
    ["expressjs/cors", "Az bağımlılıklı küçük depo"],
    ["chalk/chalk", "Bağımlılığı olmayan paket"],
    ["aeroplein/Overengineering-Detector/tree/depo-analizi/legacy/backend", "Bu projenin eski sürümü"]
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
    const link = $("url").value.trim().replace(/^https:\/\/github\.com\//, "");
    const note = `${data.items.length} bağımlılık, ${count("removable")} çıkarılabilir, ${count("review")} incele`;
    try {
        localStorage.setItem("recent", JSON.stringify([{ repo: link, note }, ...recent().filter(r => r.repo !== link)].slice(0, 5)));
    } catch {
        return;
    }
    renderRecent();
}

// The dashboard shows the latest analysis, without its code evidence.
function keepForDashboard({ repo, totals, insights, items }) {
    const slim = items.map(({ name, verdict, uses, weight }) => ({ name, verdict, uses, weight }));
    try {
        localStorage.setItem("lastReport", JSON.stringify({ repo, totals, insights, items: slim }));
    } catch {
        // Without storage the dashboard keeps showing the sample.
    }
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
    renderList();
    renderOverview();
    setView("overview");
}

// Rejects with a message that can be shown to the visitor as it is.
async function requestReport(url) {
    try {
        const response = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error.message);
        return data;
    } catch (error) {
        if (error instanceof TypeError || error instanceof SyntaxError) throw new Error("Sunucuya ulaşılamadı. Tekrar deneyin.");
        throw error;
    }
}

$("form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const status = $("status");
    const url = $("url").value.trim();
    $("overview").hidden = true;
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
    status.textContent = "Depo inceleniyor, paket boyutları hesaplanıyor…";
    try {
        const data = await requestReport(url);
        status.textContent = "";
        show(data);
        remember(data);
        keepForDashboard(data);
    } catch (error) {
        status.className = "error";
        status.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

$("search").addEventListener("input", renderList);
for (const button of $("views").children) button.addEventListener("click", () => setView(button.dataset.view));
$("samples").replaceChildren(...SAMPLES.map(([name, note]) => repoRow(name, note)));
renderRecent();

function cells(values) {
    const tr = el("tr");
    tr.append(...values.map(([text, className]) => el("td", text, className)));
    return tr;
}

fetch("/api/rules").then(response => response.json()).then(rules => {
    $("exact").replaceChildren(...rules.exact.map(r => cells([[r.name, "mono"], [r.before, "mono"], [r.after, "mono"], [r.minNode]])));
    $("similar").replaceChildren(...rules.similar.map(r => cells([[r.name, "mono"], [r.text, "mono"], [r.note, "reason"]])));
}).catch(() => {});
