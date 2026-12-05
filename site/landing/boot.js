// Runs before first paint (CSP forbids inline script): lets the CSS know JavaScript is on, for the orchestrated load.
document.documentElement.classList.add("js")
