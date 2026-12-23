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
    const head = el("div", "", "detail-head");
    head.append(el("h3", item.name), chip(item.verdict));
    detail.append(head, el("p", `Sürüm ${item.version}`, "muted"), el("p", item.reason));
    if (item.replacement) {
        detail.append(el("h4", "Yerine"), el("pre", item.replacement.text));
    }
    detail.append(el("h4", item.evidence.length ? "Kanıt" : "Kanıt yok"));
    for (const e of item.evidence) {
        const block = el("div", "", "evidence");
        block.append(el("span", `${e.file}:${e.line}`), el("pre", e.code));
        detail.append(block);
    }
}

function renderList() {
    const shown = report.items.filter(i => filter === "all" || i.verdict === filter);
    if (!shown.includes(selected)) selected = shown[0] ?? null;
    const most = Math.max(1, ...report.items.map(i => i.files));
    $("items").replaceChildren(...shown.map(item => {
        const button = el("button", "", "row");
        button.type = "button";
        button.setAttribute("aria-pressed", String(item === selected));
        const name = el("span", "", "name");
        name.append(el("strong", item.name), el("small", item.version));
        const files = el("span", "", "files");
        const bar = el("i");
        bar.style.width = `${Math.round(item.files / most * 100)}%`;
        files.append(el("b", `${item.files} dosya`), bar);
        button.append(name, files, el("span", `${item.uses} yer`, "uses"), chip(item.verdict));
        button.addEventListener("click", () => {
            selected = item;
            renderList();
            $("items").querySelector('[aria-pressed="true"]').focus();
            if (matchMedia("(max-width: 860px)").matches) $("detail").scrollIntoView();
        });
        const li = el("li");
        li.append(button);
        return li;
    }));
    $("none").hidden = shown.length > 0;
    renderDetail(selected);
}

function renderFilters() {
    const entries = [["all", "Toplam"], ...Object.entries(LABELS)];
    $("filters").replaceChildren(...entries.map(([key, label]) => {
        const button = el("button", "", key);
        button.type = "button";
        button.setAttribute("aria-pressed", String(filter === key));
        button.append(el("b", String(report.items.filter(i => key === "all" || i.verdict === key).length)), el("span", label));
        button.addEventListener("click", () => {
            filter = key;
            renderFilters();
            renderList();
            $("filters").querySelector('[aria-pressed="true"]').focus();
        });
        return button;
    }));
}

function show(data) {
    report = data;
    filter = "all";
    selected = null;
    const { files, devDependencies, node } = data.stats;
    $("repo").textContent = data.repo;
    $("meta").textContent = `${files} kaynak dosya okundu · ${data.items.length} bağımlılık incelendi · ${devDependencies} geliştirme bağımlılığı kapsam dışı · Node ${node ?? "belirtilmemiş"}`;
    const some = list => list.slice(0, 5).join(", ") + (list.length > 5 ? ` ve ${list.length - 5} dosya daha` : "");
    $("warning").hidden = !data.unparsed.length;
    $("warning").textContent = `Okunamayan dosyalar var, sonuçlar eksik olabilir: ${some(data.unparsed)}`;
    $("skipped").hidden = !data.skippedPackages.length;
    $("skipped").textContent = `Yalnızca kökteki package.json incelendi. İncelenmeyenler: ${some(data.skippedPackages)}`;
    renderFilters();
    renderList();
    $("intro").hidden = true;
    $("report").hidden = false;
}

$("form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const status = $("status");
    const url = $("url").value.trim();
    $("report").hidden = true;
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

$("example").addEventListener("click", () => {
    $("url").value = "https://github.com/expressjs/express";
    $("form").requestSubmit();
});
