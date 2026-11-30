(() => {
  const params = new URLSearchParams(location.hash.slice(1));
  const unsubscribe = params.has("abmelden");
  const token = params.get(unsubscribe ? "abmelden" : "bestaetigen");
  if (!token) return;

  const status = document.getElementById("newsletter-status");
  const button = document.getElementById("newsletter-action");
  status.textContent = unsubscribe
    ? "Klicke auf „Newsletter abmelden“, um keine weiteren Newsletter zu erhalten."
    : "Bestätige, dass du den Newsletter erhalten möchtest.";
  button.textContent = unsubscribe ? "Newsletter abmelden" : "Newsletter-Anmeldung bestätigen";
  button.hidden = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    try {
      const { supabaseUrl, supabasePublishableKey } = window.SNACK_MEMBERS_CONFIG;
      const response = await fetch(supabaseUrl + "/functions/v1/member-newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: supabasePublishableKey },
        body: JSON.stringify({ action: unsubscribe ? "unsubscribe" : "confirm", token })
      });
      if (!response.ok) throw new Error("Newsletter request failed");
      const { state } = await response.json();
      status.textContent = {
        confirmed: "Deine Anmeldung ist bestätigt. Du erhältst künftig unseren Newsletter.",
        unsubscribed: "Du bist vom Newsletter abgemeldet.",
        invalid: "Dieser Link ist ungültig, wurde bereits verwendet oder ist abgelaufen. Öffne den Mitgliederbereich, um deinen Status zu prüfen."
      }[state];
      history.replaceState(null, "", location.pathname + location.search);
      button.hidden = true;
    } catch {
      status.textContent = "Der Vorgang konnte gerade nicht abgeschlossen werden. Bitte versuche es erneut.";
    } finally {
      button.disabled = false;
    }
  });
})();
