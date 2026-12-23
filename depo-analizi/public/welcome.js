// The introduction shown before the tool. The header title brings it back.
const behindWelcome = [document.querySelector("header"), document.querySelector(".app")];

function seenWelcome() {
    try {
        return localStorage.getItem("welcomed") === "1";
    } catch {
        return false;
    }
}

function showWelcome() {
    $("welcome").classList.remove("leaving");
    $("welcome").hidden = false;
    for (const part of behindWelcome) part.inert = true;
    $("welcomeTitle").focus();
}

// Calls `then` once the tool is in view.
function leaveWelcome(then) {
    try {
        localStorage.setItem("welcomed", "1");
    } catch {
        // Without storage the introduction simply shows again next time.
    }
    const done = () => {
        $("welcome").hidden = true;
        for (const part of behindWelcome) part.inert = false;
        then();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return done();
    $("welcome").classList.add("leaving");
    setTimeout(done, 400);
}

$("enter").addEventListener("click", () => leaveWelcome(() => $("url").focus()));
$("howto").addEventListener("click", () => leaveWelcome(startTour));
$("home").addEventListener("click", showWelcome);
if (!seenWelcome()) showWelcome();
