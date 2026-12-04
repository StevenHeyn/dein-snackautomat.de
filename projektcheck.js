(() => {
  const query = new URLSearchParams(location.search);
  const attributionKey = "dein-snackautomat.projektkanal";
  const allowed = () => window.snackStatisticsAllowed?.() === true;
  function captureChannel() {
    if (!allowed()) return;
    const medium = (query.get("utm_medium") || "").toLowerCase();
    const channel = ["cpc", "ppc", "paidsearch"].includes(medium) ? "paid-search"
      : ["email", "newsletter"].includes(medium) ? "email"
      : ["social", "organic_social", "paid_social"].includes(medium) ? "social" : null;
    try {
      if (channel) sessionStorage.setItem(attributionKey, channel);
      else if (document.referrer && !sessionStorage.getItem(attributionKey)) {
        const host = new URL(document.referrer).hostname;
        if (/(^|\.)(google\.(de|com)|bing\.com|duckduckgo\.com)$/.test(host)) {
          sessionStorage.setItem(attributionKey, "organic-search");
        }
      }
    } catch { /* Attribution is optional. */ }
  }
  captureChannel();
  document.addEventListener("snack:statistik-auswahl", captureChannel);
  function currentChannel() {
    try { return sessionStorage.getItem(attributionKey) || "unknown"; }
    catch { return "unknown"; }
  }
  const sources = {
    startseite: "home", outdoor: "outdoor", verkaufscontainer: "container",
    kiosk: "kiosk", berater: "advisor", wirtschaftlichkeit: "calculator",
    produkte: "product", referenz: "reference", verkaufsautomaten: "catalog"
  };
  const entry = query.get("quelle");
  const source = Object.hasOwn(sources, entry) ? sources[entry] : "direct";

  function track(reference, eventName, entrySource, category) {
    const config = window.SNACK_MEMBERS_CONFIG;
    if (!allowed() || !reference || !config?.supabaseUrl || !config?.supabasePublishableKey) return;
    void fetch(config.supabaseUrl + "/rest/v1/rpc/record_project_event", {
      method: "POST",
      headers: { apikey: config.supabasePublishableKey, "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({ reference, event_name: eventName, entry_source: entrySource, channel: currentChannel(), category })
    }).catch(() => { /* An inquiry can be submitted independently of measurement. */ });
  }

  if (document.getElementById("auth-form")) {
    let academyReference;
    document.addEventListener("snack:statistik-auswahl", () => { if (!allowed()) academyReference = null; });
    document.addEventListener("snack:academy-started", () => {
      academyReference = allowed() ? globalThis.crypto?.randomUUID?.() : null;
      track(academyReference, "started", "academy", "academy");
    });
    document.addEventListener("snack:academy-sent", () => {
      track(academyReference, "sent", "academy", "academy");
    });
  }

  const form = document.getElementById("anfrage");
  if (!form) return;

  const byId = (id) => document.getElementById(id);
  const field = (name) => form.elements.namedItem(name);
  const topic = () => {
    const value = field("thema").value;
    if (!value) return "unspecified";
    if (value === "24/7-Kiosk") return "kiosk";
    if (value === "Full-Service") return "service";
    if (["Zubehör", "Notfallhilfe"].includes(value)) return "support";
    return "purchase";
  };
  let reference = null;

  document.addEventListener("snack:statistik-auswahl", () => { if (!allowed()) reference = null; });

  function startInquiry() {
    if (!allowed() || reference || !globalThis.crypto?.randomUUID) return;
    reference = crypto.randomUUID();
    track(reference, "started", source, topic());
  }

  form.addEventListener("submit", startInquiry, true);
  document.addEventListener("snack:anfrage-gesendet", () => {
    track(reference, "sent", source, topic());
    reference = null;
  });
  window.snackRequestReference = () => allowed() ? reference : null;

  if (query.get("projektcheck") !== "1") {
    form.addEventListener("input", startInquiry);
    return;
  }

  const stages = [...form.querySelectorAll("[data-project-step]")];
  const progress = byId("project-progress");
  const back = byId("project-back");
  const next = byId("project-next");
  const submit = byId("absenden");
  const planField = byId("project-plan-field");
  const planInput = byId("project-plan");
  const planStatus = byId("project-plan-status");
  const site = field("projekt_standort");
  const modelCatalog = [
    ...["G-Snack SM6", "G-Snack SM8", "G-Snack SMX", "G-Drink DT9", "G-Drink DM9"]
      .flatMap(name => ["Indoor", "Outdoor ohne Dach"].map(variant => "SandenVendo " + name + " " + variant)),
    ...["Melodia", "Swing", "Concerto", "Opera Touch", "Maestro Touch", "Barista 600 Touch", "Canto Touch"]
      .map(name => "Necta " + name)
  ];
  let stage = 0;
  let floorPlan = null;
  let planRead = 0;

  function showStage(value, focus = true) {
    stage = value;
    stages.forEach((panel, index) => { panel.hidden = index !== stage; });
    progress.textContent = "Schritt " + (stage + 1) + " von " + stages.length;
    back.hidden = stage === 0;
    next.hidden = stage === stages.length - 1;
    submit.hidden = !next.hidden;
    if (focus) {
      const element = stages[stage].querySelector("legend");
      element.tabIndex = -1;
      element.focus();
    }
  }

  function updatePlanField() {
    const enabled = field("thema").value === "24/7-Kiosk" && source !== "container";
    planField.hidden = !enabled;
    planInput.disabled = !enabled;
    if (!enabled) {
      ++planRead;
      floorPlan = null;
      planInput.value = "";
      planInput.setCustomValidity("");
      next.disabled = false;
      planStatus.textContent = "";
    }
  }

  function parsePlan(raw) {
    const { version, w, d, items, walls } = JSON.parse(raw);
    const validSize = n => Number.isFinite(n) && n >= 2 && n <= 30;
    const finite = n => Number.isFinite(n) && Math.abs(n) <= 100;
    if (version !== 3 || !validSize(w) || !validSize(d) ||
        !Array.isArray(items) || !Array.isArray(walls) || items.length > 100 || walls.length > 100) {
      throw new Error("Invalid plan");
    }
    const machines = items.map(({ model, x, y, rot }) => {
      if (!Number.isInteger(model) || !modelCatalog[model] || !finite(x) || !finite(y) || ![0, 1, false, true].includes(rot)) {
        throw new Error("Invalid machine");
      }
      return { model, x, y, rot: Number(rot) };
    });
    const partitions = walls.map(({ x1, y1, x2, y2, t, h }) => {
      if (![x1, y1, x2, y2, t, h].every(finite)) throw new Error("Invalid wall");
      return { x1, y1, x2, y2, t, h };
    });
    return { version, w, d, items: machines, walls: partitions };
  }

  planInput.addEventListener("change", async () => {
    const reading = ++planRead;
    floorPlan = null;
    planInput.setCustomValidity("");
    planStatus.textContent = "";
    const file = planInput.files[0];
    if (!file) return;
    next.disabled = true;
    try {
      if (file.size > 65000) throw new Error("Plan too large");
      const loaded = parsePlan(await file.text());
      if (reading !== planRead) return;
      floorPlan = loaded;
      const equipment = loaded.items.length === 1 ? "Gerät" : "Geräte";
      const partitions = loaded.walls.length === 1 ? "Wand" : "Wände";
      planStatus.textContent = loaded.w + " × " + loaded.d + " m, " + loaded.items.length + " " +
        equipment + " und " + loaded.walls.length + " " + partitions + " übernommen.";
    } catch {
      if (reading !== planRead) return;
      planInput.setCustomValidity("Bitte wähle eine gültige JSON-Datei aus dem Kiosk-Planer oder entferne die Datei.");
      planStatus.textContent = planInput.validationMessage;
    } finally {
      if (reading === planRead) next.disabled = false;
    }
  });

  function advance() {
    if (next.disabled || ![...stages[stage].querySelectorAll("input,select,textarea")].every(input => input.reportValidity())) return;
    startInquiry();
    showStage(stage + 1);
  }

  form.classList.add("projectcheck");
  form.querySelectorAll("legend, [data-project-only]").forEach(element => { element.hidden = false; });
  form.querySelectorAll("[data-project-only] [disabled]").forEach(element => { element.disabled = false; });
  byId("contact-title").textContent = "Projektcheck für dein Automatenprojekt";
  byId("contact-form-title").textContent = "Projektcheck anfragen";
  progress.hidden = false;
  submit.textContent = "Projektcheck anfragen";
  field("konfiguration").value = (query.get("paket") || query.get("produkt") || "").slice(0, 180);
  const message = field("nachricht");
  const industries = {
    hotel: { title: "Snackautomaten für Hotels", prompts: ["Zimmerzahl oder Gästezahl", "Aufstellort im Haus", "Gewünschtes Sortiment"] },
    betriebsverpflegung: { title: "Automaten für Betriebsverpflegung", prompts: ["Mitarbeitende je Schicht", "Schichtzeiten und Pausen", "Gewünschtes Sortiment"] }
  };
  if (source === "catalog" && Object.hasOwn(industries, query.get("branche"))) {
    const industry = industries[query.get("branche")];
    field("konfiguration").value = industry.title;
    message.value = ["Branchenanfrage · " + industry.title, "", ...industry.prompts.map(prompt => prompt + ": ")].join("\n");
    byId("contact-title").textContent = "Projektcheck · " + industry.title;
  }
  if (source === "kiosk") message.value = (query.get("planung") || "").slice(0, 3900);
  // Context from existing tools remains editable and is included in the request.
  const note = document.createElement("span");
  note.textContent = "Ergänzungen oder übernommene Planung";
  message.parentElement.firstChild.replaceWith(note);
  message.required = false;
  site.required = true;
  if (source === "kiosk" && /^[0-9]{5}$/.test(query.get("plz") || "")) site.value = query.get("plz");
  try {
    const stored = JSON.parse(sessionStorage.getItem("dein-snackautomat.projektcheck-kontext") || "null");
    if (stored?.source === source) {
      sessionStorage.removeItem("dein-snackautomat.projektcheck-kontext");
      if (typeof stored.summary === "string") message.value = stored.summary.slice(0, 3900);
      if (typeof stored.model === "string") field("konfiguration").value = stored.model.slice(0, 180);
      if (typeof stored.location === "string") site.value = stored.location.slice(0, 120);
      if (["Planung läuft", "In 1–3 Monaten", "In 3–6 Monaten", "Später / zunächst Beratung"].includes(stored.timing)) {
        field("projekt_zeitraum").value = {
          "Planung läuft": "Noch offen", "In 1–3 Monaten": "In 1 bis 3 Monaten",
          "In 3–6 Monaten": "In 3 bis 6 Monaten", "Später / zunächst Beratung": "Später"
        }[stored.timing];
      }
    }
  } catch { /* Manual entry remains available. */ }
  if (source === "kiosk" || source === "container") field("thema").value = "24/7-Kiosk";
  field("thema").addEventListener("change", updatePlanField);
  updatePlanField();

  next.addEventListener("click", advance);
  back.addEventListener("click", () => showStage(stage - 1));
  form.addEventListener("keydown", event => {
    if (event.key === "Enter" && !next.hidden && event.target.matches("input:not([type=file])")) {
      event.preventDefault();
      advance();
    }
  });
  form.addEventListener("submit", event => {
    if (next.hidden) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    advance();
  }, true);

  window.snackProjectRequest = () => {
    const data = { subject: "B2B-Projektcheck: " + field("thema").value };
    if (floorPlan) {
      data.grundriss_json = JSON.stringify(floorPlan);
      data.grundriss_geraete = [...new Set(floorPlan.items.map(item => modelCatalog[item.model]))].join(", ");
    }
    return data;
  };
  document.addEventListener("snack:anfrage-gesendet", () => {
    floorPlan = null;
    planStatus.textContent = "";
    queueMicrotask(() => {
      updatePlanField();
      showStage(0, false);
    });
  });
  showStage(0, false);
})();
