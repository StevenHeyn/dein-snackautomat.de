(() => {
  const name = "snack_statistik_v1";
  const channelKey = "dein-snackautomat.projektkanal";
  let temporary = null;
  let returnFocus = null;
  function choice() {
    if (temporary) return temporary;
    try {
      const match = document.cookie.split(/;\s*/).find(value => value.startsWith(name + "="));
      const value = match?.slice(name.length + 1);
      return value === "ja" || value === "nein" ? value : null;
    } catch { return null; }
  }
  const allowed = () => choice() === "ja";
  window.snackStatisticsAllowed = allowed;
  function clearChannel() {
    try { sessionStorage.removeItem(channelKey); } catch { /* Storage is optional. */ }
  }
  if (!allowed()) clearChannel();
  const panel = document.createElement("aside");
  panel.setAttribute("aria-labelledby", "snack-privacy-heading");
  panel.className = "snack-privacy";
  panel.innerHTML = `<h2 id="snack-privacy-heading" tabindex="-1">Cookies</h2>
    <p>Du entscheidest, ob wir optionale Cookies für die Statistik verwenden dürfen.</p>
    <div><button type="button" value="ja">Cookies akzeptieren</button><button type="button" value="nein">Cookies ablehnen</button><button type="button" value="settings" aria-expanded="false" aria-controls="snack-cookie-details">Einstellungen ändern</button></div>
    <section id="snack-cookie-details" hidden>
      <h3>Cookie-Einstellungen</h3>
      <p>Notwendige Cookies speichern zum Beispiel deine Auswahl. Die optionale Statistik erfasst, wie Besucher zur Anfrage oder Academy-Registrierung gelangen und ob sie diese abschließen. Dazu speichern wir den Herkunftskanal für diesen Besuch im Browser und verwenden eine zufällige Vorgangsnummer. Für die Auswertung nutzen wir Supabase.</p>
      <p><a href="/datenschutz.html#statistik">Mehr im Datenschutz</a></p>
    </section>`;
  const details = panel.querySelector("#snack-cookie-details");
  const preferences = panel.querySelector('button[value="settings"]');
  function showDetails(open) {
    details.hidden = !open;
    preferences.setAttribute("aria-expanded", String(open));
    preferences.textContent = open ? "Einstellungen schließen" : "Einstellungen ändern";
  }
  const css = document.createElement("style");
  css.textContent = `.snack-privacy{position:fixed;z-index:2147483640;bottom:.75rem;left:.75rem;width:min(32rem,calc(100% - 1.5rem));max-height:70vh;overflow:auto;box-sizing:border-box;padding:1.15rem;color:#211916;background:#fff;border:1px solid #73513b;border-radius:.9rem;box-shadow:0 6px 26px #0004;font:1rem/1.45 system-ui,sans-serif;text-align:left}.snack-privacy[hidden]{display:none!important}.snack-privacy h2{margin:0;color:#211916;font:700 1.18rem/1.3 system-ui}.snack-privacy h3{margin:.8rem 0 0;font:700 1rem/1.3 system-ui}.snack-privacy #snack-cookie-details[hidden]{display:none!important}.snack-privacy p{color:#362a24;margin:.55rem 0}.snack-privacy a{color:#633414;text-decoration:underline}.snack-privacy div{display:flex;flex-wrap:wrap;gap:.5rem}.snack-privacy button{flex:1;background:#38271e;color:#fff;border:1px solid #38271e;border-radius:.45rem;padding:.65rem .85rem;font:600 1rem system-ui;cursor:pointer}.snack-privacy button:focus-visible,.snack-choice-button:focus-visible{outline:3px solid #b75a1c;outline-offset:2px}.snack-choice-button{font:inherit;text-decoration:underline;color:inherit;background:transparent;border:0;padding:.3em;cursor:pointer}`;
  document.head.append(css);
  document.body.append(panel);
  const privacyPage = location.pathname.endsWith("/datenschutz.html");
  panel.hidden = privacyPage || choice() !== null;
  const settings = document.querySelector("[data-statistik-einstellungen]") || document.createElement("button");
  settings.type = "button";
  settings.classList.add("snack-choice-button");
  settings.textContent = "Cookie-Einstellungen";
  if (!settings.isConnected) (document.querySelector("footer .site-links, footer") || document.body).append(settings);
  settings.addEventListener("click", () => {
    returnFocus = settings;
    showDetails(true);
    panel.hidden = false;
    panel.querySelector("h2").focus();
  });
  panel.addEventListener("click", event => {
    const value = event.target.closest("button")?.value;
    if (value === "settings") { showDetails(details.hidden); return; }
    if (value !== "ja" && value !== "nein") return;
    temporary = null;
    try {
      document.cookie = name + "=" + value + "; Max-Age=15552000; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    } catch { /* Keep this choice in memory for the current page. */ }
    if (choice() !== value) temporary = value;
    if (!allowed()) clearChannel();
    panel.hidden = true;
    showDetails(false);
    document.dispatchEvent(new Event("snack:statistik-auswahl"));
    if (returnFocus) { returnFocus.focus(); returnFocus = null; }
  });
  window.addEventListener("pageshow", () => { if (!allowed()) clearChannel(); });
})();
