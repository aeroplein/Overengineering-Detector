const $ = id => document.getElementById(id);
const LABELS = { removable: "Çıkarılabilir", review: "İncele", required: "Gerekli" };

function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
}

function row(item) {
    const li = document.createElement("li");
    const body = document.createElement("div");
    body.append(element("p", item.reason));
    if (item.replacement) body.append(element("p", `Yerine: ${item.replacement.text}`, "replacement"));
    if (item.evidence.length) body.append(element("p", item.evidence.map(e => `${e.file}:${e.line}`).join("   "), "evidence"));
    li.append(element("h3", item.name), body, element("span", LABELS[item.verdict], `chip ${item.verdict}`));
    return li;
}

function show(report) {
    $("repo").textContent = report.repo;
    const count = verdict => report.items.filter(i => i.verdict === verdict).length;
    $("summary").textContent = report.items.length
        ? Object.entries(LABELS).map(([key, label]) => `${label}: ${count(key)}`).join(" · ")
        : "Değerlendirilecek bağımlılık yok.";
    $("warning").hidden = !report.unparsed.length;
    $("warning").textContent = `Okunamayan dosyalar var, sonuçlar eksik olabilir: ${report.unparsed.slice(0, 5).join(", ")}`
        + (report.unparsed.length > 5 ? ` ve ${report.unparsed.length - 5} dosya daha` : "");
    $("skipped").hidden = !report.skippedPackages.length;
    $("skipped").textContent = `Yalnızca kökteki package.json incelendi. İncelenmeyenler: ${report.skippedPackages.slice(0, 5).join(", ")}`;
    $("items").replaceChildren(...report.items.map(row));
    $("report").hidden = false;
}

$("form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    const status = $("status");
    const url = $("url").value.trim();
    $("report").hidden = true;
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
