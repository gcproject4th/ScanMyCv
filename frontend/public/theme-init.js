(function () {
  try {
    var t = localStorage.getItem("arr-theme");
    if (t !== "light" && t !== "dark") {
      t =
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    }
    document.documentElement.setAttribute("data-theme", t);
  } catch {
    // Ignore storage/matchMedia errors in restricted browsers
  }

  var fontLink = document.getElementById("google-fonts-preload");
  if (fontLink) {
    var activate = function () {
      fontLink.rel = "stylesheet";
    };
    if (fontLink.sheet) {
      activate();
    } else {
      fontLink.addEventListener("load", activate, { once: true });
    }
  }
})();
