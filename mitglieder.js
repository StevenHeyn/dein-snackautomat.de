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
    // Read the recovery fragment before Supabase consumes it.
    const fragment = new URLSearchParams(location.hash.slice(1));
    const recoveryToken = fragment.get("type") === "recovery" ? fragment.get("access_token") : null;
    const expiredLink = fragment.has("error_code");
    const client = createClient(config.supabaseUrl, config.supabasePublishableKey);
    const { data: { session }, error } = await client.auth.getSession();
    if (error && !expiredLink) throw error;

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
    const repeatPassword = byId("repeat-password");
    const forgotPassword = byId("forgot-password");
    const backToLogin = byId("back-to-login");
    let mode;
    let loggedIn = Boolean(session);

    function setMode(next) {
      mode = next;
      const needsEmail = ["login", "register", "request-reset"].includes(next);
      const needsPassword = ["login", "register", "set-password"].includes(next);
      const needsCode = ["register", "redeem"].includes(next);
      const newPassword = next === "register" || next === "set-password";
      modes.hidden = next !== "login" && next !== "register";
      byId("email-field").hidden = !needsEmail;
      byId("password-field").hidden = !needsPassword;
      byId("password-label").textContent = next === "set-password" ? "Neues Passwort" : "Passwort";
      email.required = needsEmail;
      password.required = needsPassword;
      password.autocomplete = newPassword ? "new-password" : "current-password";
      password.minLength = newPassword ? 8 : 0;
      byId("invite-field").hidden = !needsCode;
      invite.required = needsCode;
      byId("repeat-password-field").hidden = next !== "set-password";
      repeatPassword.required = next === "set-password";
      forgotPassword.hidden = next !== "login";
      backToLogin.hidden = next !== "request-reset";
      submit.textContent = {
        login: "Anmelden",
        register: "Konto erstellen",
        redeem: "Einladung einlösen",
        "request-reset": "Link zum Zurücksetzen anfordern",
        "set-password": "Neues Passwort speichern"
      }[next];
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

    function requestReset() {
      password.value = "";
      setMode("request-reset");
      status.textContent = "Gib die E-Mail-Adresse deines Mitgliedskontos ein.";
      email.focus();
    }

    forgotPassword.addEventListener("click", requestReset);
    backToLogin.addEventListener("click", () => {
      setMode("login");
      status.textContent = "Melde dich an oder registriere dich mit einem Einladungscode.";
      email.focus();
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      try {
        if (mode === "request-reset") {
          const { error: resetError } = await client.auth.resetPasswordForEmail(email.value.trim(), {
            redirectTo: location.origin + "/mitglieder.html"
          });
          if (resetError?.status === 429) {
            status.textContent = "Zu viele Anfragen. Prüfe dein Postfach auf einen bereits angeforderten Link. Warte mindestens eine Minute, bevor du es erneut versuchst.";
            return;
          }
          if (resetError && resetError.code !== "user_not_found") {
            status.textContent = "Der Link konnte gerade nicht angefordert werden. Bitte warte kurz und versuche es erneut.";
            return;
          }
          status.textContent = "Wenn zu dieser Adresse ein Konto besteht, erhältst du einen Link zum Zurücksetzen deines Passworts.";
          return;
        }
        if (mode === "set-password") {
          if (password.value !== repeatPassword.value) {
            status.textContent = "Die Passwörter stimmen nicht überein.";
            repeatPassword.focus();
            return;
          }
          const { error: updateError } = await client.auth.updateUser({ password: password.value });
          if (updateError) {
            status.textContent = updateError.code === "same_password"
              ? "Wähle ein Passwort, das sich von deinem bisherigen unterscheidet."
              : "Das neue Passwort konnte nicht gespeichert werden. Prüfe das Passwort oder fordere einen neuen Link an.";
            return;
          }
          password.value = "";
          repeatPassword.value = "";
          await showAccount();
          status.textContent = "Dein Passwort wurde geändert. " + status.textContent;
          return;
        }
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
    if (recoveryToken && session?.access_token === recoveryToken) {
      setMode("set-password");
      byId("account").hidden = false;
      status.textContent = "Vergib ein neues Passwort mit mindestens acht Zeichen.";
      password.focus();
      return;
    }
    if ((recoveryToken || expiredLink) && !session) {
      byId("account").hidden = false;
      requestReset();
      status.textContent = "Dieser Link ist ungültig oder abgelaufen. Fordere einen neuen Link an.";
      return;
    }
    await showAccount();
  }

  start().catch(() => {
    status.textContent = "Der Mitgliederbereich ist gerade nicht erreichbar. Bitte lade die Seite erneut.";
  });
})();
