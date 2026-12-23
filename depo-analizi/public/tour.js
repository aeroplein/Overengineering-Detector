// A guided walk over the real screen. The result steps need a report, so without one a sample is analysed.
const TOUR_SAMPLE = "https://github.com/sindresorhus/np/tree/5ca53e9";
const STEPS = [
    { page: "keep", target: () => $("form"), text: "İncelemek istediğin GitHub projesinin adresini buraya yapıştır." },
    { page: "intro", target: () => $("samples").closest("table"), text: "Linkin yoksa örnek dene. \"İleri\"ye basınca sonuç ekranlarını göstereceğiz; henüz bir raporun yoksa bir örneği senin için inceleyeceğiz." },
    { page: "overview", target: () => $("tiles"), text: "Projenin paketleri ne kadar yer kaplıyor. Paket, başkasının yazıp projene eklediğin hazır koddur." },
    { page: "overview", target: () => $("insights").closest(".card"), text: "Vaktin azsa buradan başla." },
    { page: "report", target: () => $("deps"), text: "Çıkarılabilir: Node.js bunu zaten yapıyor. İncele: bir bak. Gerekli: çıkarmak için sebep bulunamadı." },
    { page: "report", target: () => $("detail"), text: "Karar tahmin değil: paketin kullanıldığı satır burada." }
];

let step = 0;
let cameFrom = "intro";
let run = 0; // Goes up on close, so a late sample result is dropped.
let busy = false;

function showPage(page) {
    if (page === "keep") return;
    if (page !== "intro") setView(page);
    else for (const id of ["overview", "report", "detail", "summary"]) $(id).hidden = true;
    $("intro").hidden = page !== "intro";
    $("summary").hidden = page === "intro" || !report;
}

// A report with no dependencies has no detail panel to point at.
function currentTarget() {
    const target = STEPS[step].target();
    return target.hidden ? $("deps") : target;
}

function place() {
    const r = currentTarget().getBoundingClientRect();
    const spot = $("spot").style;
    // A tall target is framed only as far as the window goes.
    const top = Math.max(4, r.top - 4), bottom = Math.min(innerHeight - 4, r.bottom + 4);
    Object.assign(spot, { left: `${r.left - 4}px`, top: `${top}px`, width: `${r.width + 8}px`, height: `${Math.max(0, bottom - top)}px` });

    const box = $("tourBox");
    box.style.left = box.style.top = box.style.bottom = "";
    if (innerWidth <= 640) return;
    const { width, height } = box.getBoundingClientRect();
    const clamp = (value, size, limit) => Math.max(12, Math.min(value, limit - size - 12));
    let left = clamp(r.left, width, innerWidth), y = bottom + 12;
    if (y + height > innerHeight - 12) y = top - height - 12;
    if (y < 12) {
        // No room above or below: sit beside the target, or over its lower corner.
        y = clamp(r.top, height, innerHeight);
        left = r.left - width - 16 >= 12 ? r.left - width - 16 : innerWidth - width - 24;
    }
    box.style.left = `${left}px`;
    box.style.top = `${y}px`;
}

function say(text, { next = "İleri", canNext = true } = {}) {
    $("tourCount").textContent = `Adım ${step + 1}/${STEPS.length}`;
    $("tourText").textContent = text;
    $("tourNext").textContent = next;
    $("tourNext").disabled = !canNext;
    $("tourBack").disabled = step === 0 || busy;
    place();
}

function go(to) {
    step = to;
    const { page, text } = STEPS[step];
    showPage(page);
    if (step === STEPS.length - 1) {
        const item = report.items.find(i => i.verdict === "removable" && i.evidence.length) ?? report.items.find(i => i.evidence.length) ?? report.items[0];
        if (item) open(item.name);
    }
    currentTarget().scrollIntoView({ block: innerWidth <= 640 ? "start" : "nearest" });
    say(text, { next: step === STEPS.length - 1 ? "Bitir" : "İleri" });
}

async function sampleThenGo(to) {
    const mine = run;
    busy = true;
    say("Örnek proje inceleniyor. İlk seferinde biraz sürebilir…", { canNext: false });
    try {
        const data = await requestReport(TOUR_SAMPLE);
        if (mine !== run) return;
        busy = false;
        $("url").value = TOUR_SAMPLE;
        show(data);
        go(to);
    } catch (error) {
        if (mine !== run) return;
        busy = false;
        say(`Örnek incelenemedi. ${error.message}`, { next: "Tekrar dene" });
    }
}

function startTour() {
    cameFrom = !report || !$("intro").hidden ? "intro" : view;
    $("tour").showModal();
    go(0);
    $("tourNext").focus();
}

$("guide").addEventListener("click", startTour);
$("tourNext").addEventListener("click", () => {
    if (step === STEPS.length - 1) return $("tour").close();
    if (STEPS[step + 1].page !== "intro" && STEPS[step + 1].page !== "keep" && !report) return sampleThenGo(step + 1);
    go(step + 1);
});
$("tourBack").addEventListener("click", () => go(step - 1));
$("tourClose").addEventListener("click", () => $("tour").close());
// Esc closes a modal dialog by itself and ends up here too.
$("tour").addEventListener("close", () => {
    run++;
    busy = false;
    showPage(cameFrom);
});
addEventListener("resize", () => { if ($("tour").open) place(); });
addEventListener("scroll", () => { if ($("tour").open) place(); }, true);
