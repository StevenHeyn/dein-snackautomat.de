(() => {
  const byId = (id) => document.getElementById(id);
  const status = byId("status");
  const protectedPath = /^(?:\/wissen(?:\.html|\/[a-z0-9-]+\.html)|\/fehlerdiagnose\.html|\/spiralkonfigurator\.html|\/24-7-kiosk-planer\/standortcheck\.html)$/;
  const isProtectedPage = document.body.hasAttribute("data-member-page");
  const pendingInvite = "dein-snackautomat.pending-member-invite";

  async function start() {
    const config = window.SNACK_MEMBERS_CONFIG;
    if (!config?.supabaseUrl || !config?.supabasePublishableKey) throw new Error("Member backend is not configured");
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm");
    const client = createClient(config.supabaseUrl, config.supabasePublishableKey);
    const { data: { session }, error } = await client.auth.getSession();
    if (error) throw error;

    if (isProtectedPage) {
      if (session) {
        const path = location.pathname;
        const { data, error: pageError } = await client.from("member_pages")
          .select("html").eq("path", path).maybeSingle();
        if (pageError) throw pageError;
        if (data) {
          document.open();
          document.write(data.html);
          document.close();
          window.addEventListener("pageshow", (event) => {
            if (event.persisted) location.reload();
          });
          return;
        }
      }
      const login = new URL("/mitglieder.html", location.origin);
      login.searchParams.set("weiter", location.pathname + location.search + location.hash);
      location.replace(login);
      return;
    }

    const requested = new URLSearchParams(location.search).get("weiter");
    let destination;
    if (requested) {
      try {
        const url = new URL(requested, location.origin);
        if (url.origin === location.origin && protectedPath.test(url.pathname)) destination = url;
      } catch { /* Ignore malformed return URLs. */ }
    }

    const form = byId("member-form");
    const modes = byId("modes");
    const email = byId("email");
    const password = byId("password");
    const invite = byId("invite");
    const submit = byId("submit");
    const logout = byId("logout");
    let mode;
    let loggedIn = Boolean(session);

    function setMode(next) {
      mode = next;
      const needsLogin = next !== "redeem";
      const needsCode = next !== "login";
      modes.hidden = !needsLogin;
      byId("email-field").hidden = !needsLogin;
      byId("password-field").hidden = !needsLogin;
      email.required = needsLogin;
      password.required = needsLogin;
      password.autocomplete = next === "register" ? "new-password" : "current-password";
      password.minLength = next === "register" ? 8 : 0;
      byId("invite-field").hidden = !needsCode;
      invite.required = needsCode;
      submit.textContent = { login: "Anmelden", register: "Konto erstellen", redeem: "Einladung einlösen" }[next];
      for (const button of modes.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === next));
      }
    }

    async function membership() {
      const { data, error: membershipError } = await client.from("site_members").select("user_id").maybeSingle();
      if (membershipError) throw membershipError;
      return Boolean(data);
    }

    async function redeem(code) {
      const { data, error: redeemError } = await client.rpc("redeem_member_invite", { code });
      if (redeemError) throw redeemError;
      return data === true;
    }

    function showTools() {
      sessionStorage.removeItem(pendingInvite);
      if (destination) {
        location.replace(destination);
        return;
      }
      byId("account").hidden = true;
      byId("tools").hidden = false;
      logout.hidden = false;
      status.textContent = "Wähle ein Werkzeug für dein Automatenprojekt.";
    }

    async function showAccount() {
      logout.hidden = !loggedIn;
      if (loggedIn && await membership()) {
        showTools();
        return;
      }
      const savedCode = sessionStorage.getItem(pendingInvite);
      if (loggedIn && savedCode) {
        sessionStorage.removeItem(pendingInvite);
        if (await redeem(savedCode)) {
          showTools();
          return;
        }
      }
      setMode(loggedIn ? "redeem" : "login");
      byId("account").hidden = false;
      status.textContent = loggedIn
        ? "Gib deinen Einladungscode ein, um den Mitgliederbereich freizuschalten."
        : "Melde dich an oder registriere dich mit einem Einladungscode.";
    }

    modes.addEventListener("click", (event) => {
      const next = event.target.closest("button")?.dataset.mode;
      if (next && !submit.disabled) setMode(next);
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const code = invite.value.trim().toLowerCase();
        if (mode === "redeem") {
          if (await redeem(code)) showTools();
          else status.textContent = "Dieser Einladungscode ist ungültig oder wurde deaktiviert.";
          return;
        }
        const credentials = { email: email.value.trim(), password: password.value };
        if (mode === "register") {
          const { data, error: inviteError } = await client.rpc("member_invite_available", { code });
          if (inviteError) throw inviteError;
          if (!data) {
            status.textContent = "Dieser Einladungscode ist ungültig oder wurde deaktiviert.";
            return;
          }
          const { data: registration, error: registrationError } = await client.auth.signUp({
            ...credentials, options: { emailRedirectTo: location.origin + "/mitglieder.html" }
          });
          if (registrationError) throw registrationError;
          sessionStorage.setItem(pendingInvite, code);
          invite.value = "";
          password.value = "";
          if (registration.session) {
            loggedIn = true;
            await showAccount();
          } else {
            setMode("login");
            status.textContent = "Bestätige deine E-Mail-Adresse über den Link in deinem Postfach. Kehre danach bei Bedarf hierher zurück und melde dich an. Halte deinen Einladungscode bereit.";
          }
          return;
        }
        const { error: loginError } = await client.auth.signInWithPassword(credentials);
        if (loginError) {
          status.textContent = "Die Anmeldung ist fehlgeschlagen. Prüfe E-Mail-Adresse, Passwort und E-Mail-Bestätigung.";
          return;
        }
        password.value = "";
        loggedIn = true;
        await showAccount();
      } catch {
        status.textContent = "Der Vorgang konnte gerade nicht abgeschlossen werden. Bitte versuche es erneut.";
      } finally {
        submit.disabled = false;
      }
    });

    logout.addEventListener("click", async () => {
      const { error: logoutError } = await client.auth.signOut({ scope: "local" });
      if (logoutError) {
        status.textContent = "Abmelden ist gerade fehlgeschlagen. Bitte versuche es erneut.";
        return;
      }
      sessionStorage.removeItem(pendingInvite);
      location.replace("/mitglieder.html");
    });

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) location.reload();
    });
    await showAccount();
  }

  start().catch(() => {
    status.textContent = "Der Mitgliederbereich ist gerade nicht erreichbar. Bitte lade die Seite erneut.";
  });
})();
