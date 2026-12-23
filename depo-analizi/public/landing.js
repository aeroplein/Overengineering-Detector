// The landing page shown before the tool. The header title brings it back.
const behindLanding = [document.querySelector("header"), document.querySelector(".app")];
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Hero demo: scan each dependency in turn, then show the evidence for the one that goes.
let demoRun = 0;
async function playDemo() {
    const mine = ++demoRun;
    const rows = [...$("demo").querySelectorAll("li")];
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    $("demo").classList.remove("proven");
    for (const row of rows) row.classList.remove("done", "scanning");
    if (still()) {
        for (const row of rows) row.classList.add("done");
        return $("demo").classList.add("proven");
    }
    await wait(700);
    for (const row of rows) {
        if (mine !== demoRun) return;
        row.classList.add("scanning");
        await wait(row.dataset.verdict === "removable" ? 800 : 280);
        if (mine !== demoRun) return;
        row.classList.remove("scanning");
        row.classList.add("done");
        if (row.dataset.verdict === "removable") $("demo").classList.add("proven");
    }
}

// One square per installed package: the direct ones first, then everything they pull in.
const DIRECT = 35, TOTAL = 237;
for (let i = 0; i < TOTAL; i++) {
    const square = document.createElement("i");
    square.className = i < DIRECT ? "own" : "pulled";
    square.style.transitionDelay = `${i < DIRECT ? i * 12 : 700 + (i - DIRECT) * 6}ms`;
    $("field").append(square);
}
new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) $("field").classList.add("grown");
}, { root: $("landing"), threshold: .2 }).observe($("field"));

function showLanding() {
    $("landing").classList.remove("leaving");
    $("landing").hidden = false;
    $("landing").scrollTop = 0;
    $("field").classList.remove("grown");
    for (const part of behindLanding) part.inert = true;
    $("landTitle").focus({ preventScroll: true });
    playDemo();
}

// Calls `then` once the tool is in view.
function leaveLanding(then) {
    demoRun++;
    const done = () => {
        $("landing").hidden = true;
        for (const part of behindLanding) part.inert = false;
        then();
    };
    if (still()) return done();
    $("landing").classList.add("leaving");
    setTimeout(done, 400);
}

for (const id of ["enter", "navStart", "priceStart", "endStart"]) $(id).addEventListener("click", () => leaveLanding(() => $("url").focus()));
$("howto").addEventListener("click", () => leaveLanding(startTour));
$("replay").addEventListener("click", playDemo);
$("home").addEventListener("click", showLanding);
showLanding();
