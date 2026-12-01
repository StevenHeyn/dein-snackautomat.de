(() => {
  const form = document.getElementById("module-form");
  const byId = id => document.getElementById(id);
  const pictures = "../assets/kiosk/";
  const limit = 5;
  const terminal = { name: "MMV-Terminal", image: "mmv", width: 400, power: 50 };
  // Width (mm) and maximum input power (W) from the linked SandenVendo data sheets.
  const catalog = [
    { name: "Snacks", sheet: "datenblatt_g-snack_slave.pdf", initial: 1, variants: [
      { name: "G-Snack KSX · mit Lift", image: "ksx", width: 980, power: 350 },
      { name: "G-Snack KS8 · mit Lift", image: "ks8", width: 830, power: 350 },
      { name: "G-Snack KS6 · mit Lift", image: "ks6", width: 685, power: 350 }
    ] },
    { name: "Getränke", sheet: "datenblatt_g-drink_slave.pdf", initial: 1, variants: [
      { name: "G-Drink DS6-B", image: "ds6", width: 940, power: 370 },
      { name: "G-Drink DS9-B", image: "ds9", width: 1215, power: 370 }
    ] },
    { name: "Tiefkühlprodukte", sheet: "datenblatt_g-frozen_slave_kf8.pdf", initial: 0, variants: [
      { name: "G-Frozen KF8", image: "kf8", width: 880, power: 750 }
    ] },
    { name: "Schließfächer", sheet: "Datenblatt-Locker-18.pdf", initial: 0, variants: [
      { name: "G-Locker 18", image: "locker", width: 925, power: 50 }
    ] }
  ];
  const cards = catalog.map(({ name, sheet, initial, variants }) => {
    const card = document.createElement("div");
    card.className = "module-card";
    card.innerHTML = `
      <img alt="" width="42" height="61">
      <div><strong>${name}</strong><select aria-label="${name}: Modell"></select>
      <a href="../${sheet}" aria-label="Datenblatt für ${name} (PDF)">Datenblatt</a></div>
      <div class="module-quantity">
        <button type="button" aria-label="${name}: ein Modul entfernen">−</button>
        <output aria-label="Anzahl ${name}"></output>
        <button type="button" aria-label="${name}: ein Modul hinzufügen">+</button>
      </div>`;
    const select = card.querySelector("select");
    variants.forEach(device => select.add(new Option(device.name, device.image)));
    const [minus, plus] = card.querySelectorAll("button");
    const state = { initial, count: initial, select, minus, plus, variants, image: card.querySelector("img"), output: card.querySelector("output") };
    minus.addEventListener("click", () => { state.count--; render(); });
    plus.addEventListener("click", () => { state.count++; render(); });
    byId("module-catalog").append(card);
    return state;
  });
  const panels = [...form.querySelectorAll("[data-panel]")];
  const steps = [...form.querySelectorAll("nav [data-step]")];
  const capacity = byId("module-capacity");
  const front = byId("module-front");
  const formatMeters = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  let summary = "";
  let model = "";

  function render() {
    const count = cards.reduce((sum, card) => sum + card.count, 0);
    const groups = cards.map(card => {
      const device = card.variants[card.select.selectedIndex];
      card.image.src = pictures + device.image + ".webp";
      card.output.value = card.count;
      card.minus.disabled = card.count === 0;
      card.plus.disabled = count >= limit;
      return { device, count: card.count };
    }).filter(group => group.count > 0);
    const modules = groups.flatMap(group => Array(group.count).fill(group.device));
    const ordered = [terminal, ...modules];
    const totalWidth = ordered.reduce((sum, device) => sum + device.width, 0);
    const totalPower = ordered.reduce((sum, device) => sum + device.power, 0);
    const meters = formatMeters.format(totalWidth / 1000) + " m";
    const countText = count ? count + " von " + limit : "0 von " + limit;
    byId("module-width").textContent = meters;
    byId("module-count").textContent = countText;
    byId("module-power").textContent = totalPower + " W";
    capacity.textContent = count === limit ? "Alle fünf Modulplätze sind belegt." : `Noch ${limit - count} von ${limit} Modulplätzen frei.`;
    front.replaceChildren(...ordered.map(device => {
      const item = document.createElement("div");
      item.className = "module-device";
      item.style.setProperty("--width", Math.min(42, 100 * device.width / Math.max(totalWidth, 2450)) + "%");
      item.style.setProperty("--ratio", `${device.width}/1830`);
      const image = new Image();
      image.src = pictures + device.image + ".webp";
      image.alt = "";
      const label = document.createElement("span");
      label.textContent = device.image.toUpperCase().replace("LOCKER", "Locker 18");
      item.append(image, label);
      return item;
    }));
    const data = new FormData(form);
    const extras = data.getAll("extra");
    model = ordered[0].name + (groups.length ? " + " + groups.map(group => `${group.count} × ${group.device.name.split(" · ")[0]}`).join(" + ") : "");
    summary = [
      "24/7-Kiosk · Modulare Automatenanlage",
      "1 × SandenVendo MMV-Terminal",
      ...groups.map(group => `${group.count} × ${group.device.name}`),
      "",
      "Gerätebreite: " + meters,
      "Maximale Leistungsaufnahme laut Gerätedaten: " + totalPower + " W",
      "Kartenzahlung & Telemetrie: " + data.get("terminal"),
      "Weitere Ausstattung: " + (extras.join(", ") || "Noch offen"),
      "Gerätekombination, Abstände und Ausstattung bitte prüfen."
    ].join("\n");
    byId("module-summary").textContent = summary;
    byId("module-submit").disabled = count === 0;
    byId("module-request-note").textContent = count === 0 ? "Wähle mindestens ein Verkaufsmodul." : "";
  }

  function showStep(index) {
    panels.forEach((panel, position) => { panel.hidden = index !== position; });
    steps.forEach((button, position) => {
      if (index === position) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    panels[index].querySelector("h3").focus();
  }

  form.querySelectorAll("[data-step]").forEach(button => {
    button.addEventListener("click", () => showStep(Number(button.dataset.step)));
  });
  const theme = byId("module-theme");
  theme.addEventListener("click", () => {
    const dark = byId("module-canvas").classList.toggle("dark");
    theme.setAttribute("aria-pressed", String(dark));
    theme.textContent = dark ? "Helle Vorschau" : "Dunkle Vorschau";
  });
  form.addEventListener("change", render);
  form.addEventListener("reset", () => {
    cards.forEach(card => { card.count = card.initial; });
    queueMicrotask(render);
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (byId("module-submit").disabled || panels[2].hidden) return;
    const postcode = new FormData(form).get("plz").trim();
    const target = new URL("../kontakt.html?projektcheck=1&quelle=kiosk", location.href);
    target.searchParams.set("paket", model);
    if (postcode) target.searchParams.set("plz", postcode);
    try {
      sessionStorage.setItem("dein-snackautomat.projektcheck-kontext", JSON.stringify({ source: "kiosk", summary, model }));
    } catch {
      target.searchParams.set("planung", summary);
    }
    location.assign(target);
  });
  render();
  byId("module").hidden = false;
})();
