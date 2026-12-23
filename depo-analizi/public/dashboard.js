// The landing dashboard: the visitor's latest analysis, or a labelled sample until there is one.
const behindDashboard = [document.querySelector("header"), document.querySelector(".app")];

function lastReport() {
    try {
        const data = JSON.parse(localStorage.getItem("lastReport"));
        return Array.isArray(data?.items) && Array.isArray(data.insights) && data.totals ? data : null;
    } catch {
        return null;
    }
}

function renderDashboard(data, isSample) {
    const { items, totals } = data;
    const known = items.filter(i => i.weight);
    const heaviest = [...known].sort((a, b) => b.weight.bytes - a.weight.bytes).slice(0, 6);
    const count = verdict => items.filter(i => i.verdict === verdict).length;
    $("dashSource").textContent = isSample ? `Örnek veri: ${data.repo}. Kendi projeni analiz edince burası seninkiyle dolar.` : `Son analizin: ${data.repo}`;
    $("kpis").replaceChildren(
        tile("Doğrudan bağımlılık", String(items.length), "package.json içinde"),
        tile("Kurulan toplam paket", known.length ? `${totals.packages}${plus(totals)}` : "bilinmiyor", "dolaylı olanlar dahil"),
        tile("Kurulum boyutu", known.length ? `${megabytes(totals.bytes)}${plus(totals)}` : "bilinmiyor", "açılmış hali, yaklaşık"),
        tile("Aksiyon bekleyen", String(count("removable") + count("review")), `${count("removable")} çıkarılabilir, ${count("review")} incele`)
    );

    const bar = el("div", "", "split-bar");
    bar.setAttribute("aria-hidden", "true"); // The legend below carries the same numbers.
    const legend = el("ul", "", "legend");
    for (const [verdict, label] of Object.entries(LABELS)) {
        const part = el("i", "", `${verdict}-fill`);
        part.style.flex = String(count(verdict));
        part.title = `${label}: ${count(verdict)}`;
        if (count(verdict)) bar.append(part);
        const li = el("li");
        li.append(el("i", "", `${verdict}-fill`), el("span", label), el("b", String(count(verdict))));
        legend.append(li);
    }
    $("split").replaceChildren(bar, legend);

    $("heavy").replaceChildren(...heaviest.map(item => {
        const row = el("div", "", "meter");
        const track = el("span");
        const fill = el("i");
        fill.style.width = `${Math.max(2, item.weight.bytes / (heaviest[0].weight.bytes || 1) * 100)}%`;
        track.append(fill);
        row.title = `${item.name}: ${item.weight.packages} paket, ${item.uses} kullanım`;
        row.append(el("span", item.name), track, el("b", `${megabytes(item.weight.bytes)}${plus(item.weight)}`));
        return row;
    }));
    if (!heaviest.length) $("heavy").append(el("p", "Boyut verisi yok.", "muted"));

    $("actions").replaceChildren(...data.insights.map(i => cells([[i.title], [i.text, "reason"]])));
    if (!data.insights.length) $("actions").append(cells([["Kurallara takılan bir paket yok."], [""]]));

    const history = recent();
    $("history").replaceChildren(...history.map(r => {
        const row = repoRow(r.repo, String(r.note));
        row.querySelector("button").addEventListener("click", () => leaveDashboard(() => {}));
        return row;
    }));
    $("history").closest("table").hidden = !history.length;
    $("noHistory").hidden = history.length > 0;
}

async function showDashboard() {
    $("dashboard").classList.remove("leaving");
    $("dashboard").hidden = false;
    for (const part of behindDashboard) part.inert = true;
    $("dashTitle").focus();
    const own = lastReport();
    if (own) return renderDashboard(own, false);
    try {
        renderDashboard(await (await fetch("/sample.json")).json(), true);
    } catch {
        $("dashSource").textContent = "Örnek veri yüklenemedi. Projeni analiz ederek devam edebilirsin.";
    }
}

// Calls `then` once the tool is in view.
function leaveDashboard(then) {
    const done = () => {
        $("dashboard").hidden = true;
        for (const part of behindDashboard) part.inert = false;
        then();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    $("dashboard").classList.add("leaving");
    setTimeout(done, 400);
}

for (const id of ["enter", "dashNew"]) $(id).addEventListener("click", () => leaveDashboard(() => $("url").focus()));
$("howto").addEventListener("click", () => leaveDashboard(startTour));
$("home").addEventListener("click", showDashboard);
showDashboard();
