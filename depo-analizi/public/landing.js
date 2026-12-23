// The landing page shown before the tool. The header title brings it back.
const behindLanding = [document.querySelector("header"), document.querySelector(".app")];

function showLanding() {
    $("landing").classList.remove("leaving");
    $("landing").hidden = false;
    $("landing").scrollTop = 0;
    for (const part of behindLanding) part.inert = true;
    $("landTitle").focus({ preventScroll: true });
}

// Calls `then` once the tool is in view.
function leaveLanding(then) {
    const done = () => {
        $("landing").hidden = true;
        for (const part of behindLanding) part.inert = false;
        then();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    $("landing").classList.add("leaving");
    setTimeout(done, 400);
}

for (const id of ["enter", "navStart", "endStart"]) $(id).addEventListener("click", () => leaveLanding(() => $("url").focus()));
$("howto").addEventListener("click", () => leaveLanding(startTour));
$("home").addEventListener("click", showLanding);
showLanding();
