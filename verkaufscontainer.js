(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const chosen = name => document.querySelector('input[name="' + name + '"]:checked');
  const clean = value => String(value || "").replace(/[\x00-\x1f]/g, " ").trim();
  const layouts = [...document.querySelectorAll('input[name="layout"]')];
  const requested = new URLSearchParams(location.search).get("variante");
  const requestedLayout = layouts.find(input => input.dataset.wide === requested);
  if (requestedLayout) requestedLayout.checked = true;

  function state() {
    const layout = chosen("layout");
    const machines = {
      "photo-source": ["stx", "locker"],
      "photo-ksx": ["stx", "ksx"],
      "photo-20-3": ["stx", "ksx", "ds9"],
      "photo-20-4": ["stx", "ksx", "ksx", "ds9"]
    }[layout.dataset.photo];
    return {
      machines,
      layout: layout.value,
      size: byId("container-size").value,
      wall: chosen("wall").dataset.color,
      accent: chosen("accent").dataset.color,
      wallName: chosen("wall").value,
      accentName: chosen("accent").value,
      sign: clean(byId("container-sign").value),
      light: byId("container-light").checked
    };
  }
  function sizeLabel(config) {
    return config.size === "20" ? "20 Fuß · ca. 6,06 × 2,44 × 2,59 m" : "Kompakt · ca. 3 × 2,44 × 2,59 m";
  }
  function summary() {
    const config = state();
    if (window.containerDetailedPlan?.active()) return ["Verkaufscontainer – Projektanfrage", window.containerDetailedPlan.summary(), "Nutzung: " + byId("use").value, "Zahlung: " + byId("payment").value, "Standort: " + (clean(byId("location").value) || "Noch offen"), "Zeitraum: " + byId("timing").value, "Weitere Wünsche: " + (clean(byId("requirements").value) || "Keine")].join("\n");
    return [
      "Verkaufscontainer – Projektanfrage",
      "Nutzung: " + byId("use").value,
      "Automatenkombination: " + config.layout,
      "Stellfläche: " + byId("space").value,
      "Containerformat: " + sizeLabel(config),
      "Ausführung: Profilierte Stahlwände, originale Containertüren, eingerahmte Verkaufsöffnung",
      "Rahmenfarbe: " + config.accentName,
      "Außenwandfarbe: " + config.wallName,
      "Beschriftung: " + (config.sign || "Ohne Beschriftung"),
      "LED-Beleuchtung: " + (config.light ? "Ja" : "Nein"),
      "Zahlung: " + byId("payment").value,
      "Standort: " + (clean(byId("location").value) || "Noch offen"),
      "Zeitraum: " + byId("timing").value,
      "Weitere Wünsche: " + (clean(byId("requirements").value) || "Keine Angaben"),
      "Konzeptwunsch. Maße, Einbau und Leistungsumfang werden im Angebot abgestimmt."
    ].join("\n");
  }
  function update() {
    const needsLarge = Boolean(chosen("layout").dataset.wide);
    byId("container-size").querySelector('[value="10"]').disabled = needsLarge;
    if (needsLarge) byId("container-size").value = "20";
    byId("size-note").textContent = needsLarge
      ? "Für diese Automatenkombination ist der 20-Fuß-Container vorgesehen."
      : "Wähle die kompakte oder die großzügige Ausführung.";
    const config = state();
    byId("preview").textContent = summary();
    byId("visual-note").textContent = sizeLabel(config) + " · " + config.layout +
      ". Konzeptvorschau. Maße, Öffnung und Einbau werden im Angebot abgestimmt.";
    document.dispatchEvent(new CustomEvent("container-change", { detail: config }));
  }
  document.querySelectorAll('#cp-classic input, #cp-classic select, #container-config input, #container-config select, #container-config textarea').forEach(input => {
    input.addEventListener(input.type === "text" || input.tagName === "TEXTAREA" ? "input" : "change", update);
  });
  document.querySelectorAll('.swatch input').forEach(input => input.setAttribute("aria-label", input.value));
  byId("container-config").addEventListener("submit", event => {
    event.preventDefault();
    if (window.containerDetailedPlan?.active() && !window.containerDetailedPlan.valid()) { document.getElementById("cp-warnings").scrollIntoView({block:"center"}); return; }
    const config = state();
    const target = new URL("kontakt.html?projektcheck=1&quelle=verkaufscontainer&thema=24%2F7-Kiosk", location.href);
    target.searchParams.set("paket", window.containerDetailedPlan?.active() ? "Individueller 3D-Container · " + window.containerDetailedPlan.label() : config.layout + " · " + sizeLabel(config));
    try {
      sessionStorage.setItem("dein-snackautomat.projektcheck-kontext", JSON.stringify({
        source: "container", summary: summary(), model: target.searchParams.get("paket"),
        location: clean(byId("location").value), timing: byId("timing").value
      }));
    } catch {
      target.searchParams.set("beratung", summary());
    }
    location.assign(target);
  });
  window.containerConfiguration = { state, sizeLabel, refresh: update };
  update();
})();
