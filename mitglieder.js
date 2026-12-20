(() => {
  const byId = (id) => document.getElementById(id);
  const status = byId("status");
  const protectedPath = /^(?:\/wissen(?:\.html|\/[a-z0-9-]+\.html)|\/vorlagen\.html|\/fehlerdiagnose\.html|\/spiralkonfigurator\.html|\/24-7-kiosk-planer\/standortcheck\.html|\/renner-penner\.html|\/einkaufskontakte\.html)$/;
  const isProtectedPage = document.body.hasAttribute("data-member-page");
  const pendingInvite = "dein-snackautomat.pending-member-invite";

  // Carry proof of the invitation across devices without putting its shared code in the account.
  async function inviteReceipt(code, email) {
    const encoder = new TextEncoder();
    const digest = await crypto.subtle.digest("SHA-256", encoder.encode(code));
    const key = await crypto.subtle.importKey("raw", digest, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(email.trim().toLowerCase()));
    return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function showNewsletterPrompt(newsletter, userId) {
    const day = 86_400_000;
    const key = "dein-snackautomat.newsletter-reminder." + userId;
    try {
      if (Number(localStorage.getItem(key)) > Date.now()) return;
      const state = await newsletter("status");
      if (state === "registration") {
        await newsletter("registration");
        return;
      }
      if (state !== "off") return;

      const reminder = document.createElement("aside");
      reminder.setAttribute("aria-label", "Newsletter");
      const content = reminder.attachShadow({ mode: "open" });
      content.innerHTML = `
        <style>
          :host { display:block; max-width:68rem; margin:1.75rem auto; padding:0 1rem; }
          .card { padding:1rem 1.25rem; border:1px solid #816249; border-radius:.8rem;
            color:#f5eee8; background:#261b16; font:1rem/1.5 system-ui,sans-serif; }
          h2 { font-size:1.2rem; margin:0; }
          p { margin:.5rem 0; }
          .actions { display:flex; flex-wrap:wrap; align-items:center; gap:.6rem; }
          button { font:inherit; font-weight:650; border:1px solid #df9b54; border-radius:.4rem;
            background:#df9b54; color:#211916; padding:.5rem .75rem; cursor:pointer; }
          button:focus-visible, a:focus-visible { outline:2px solid #fff; outline-offset:3px; }
          .dismiss { color:#f5eee8; background:transparent; }
          a { color:inherit; }
        </style>
        <div class="card">
          <h2>Newsletter für Mitglieder</h2>
          <p>Erhalte Tipps, Neuigkeiten und Angebote rund um Verkaufsautomaten. Jederzeit abmeldbar.</p>
          <div class="actions">
            <button type="button" class="subscribe">Newsletter abonnieren</button>
            <button type="button" class="dismiss">30 Tage ausblenden</button>
            <a href="/datenschutz.html#newsletter">Datenschutz zum Newsletter</a>
          </div>
          <p role="status"></p>
        </div>`;
      const footer = document.querySelector("footer");
      if (footer) footer.before(reminder);
      else document.body.append(reminder);

      const subscribe = content.querySelector(".subscribe");
      const dismiss = content.querySelector(".dismiss");
      const message = content.querySelector('[role="status"]');
      dismiss.addEventListener("click", () => {
        try { localStorage.setItem(key, String(Date.now() + 30 * day)); } catch { /* Hide for this page. */ }
        reminder.remove();
      });
      subscribe.addEventListener("click", async () => {
        subscribe.disabled = true;
        try {
          const result = await newsletter("subscribe");
          if (result === "sent" || result === "confirmed") {
            subscribe.hidden = true;
            message.textContent = result === "sent"
              ? "Bitte bestätige deine Anmeldung über den Link in deinem Postfach."
              : "Du hast den Newsletter bereits abonniert.";
          } else {
            message.textContent = "Bitte warte kurz und versuche es erneut.";
          }
        } catch {
          message.textContent = "Die Bestätigungsmail konnte gerade nicht angefordert werden. Versuche es erneut.";
        } finally {
          subscribe.disabled = false;
        }
      });
    } catch { /* The optional reminder must never affect member access. */ }
  }

  async function start() {
    const config = window.SNACK_MEMBERS_CONFIG;
    if (!config?.supabaseUrl || !config?.supabasePublishableKey) throw new Error("Member backend is not configured");
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/+esm");
    // Read the recovery fragment before Supabase consumes it.
    const fragment = new URLSearchParams(location.hash.slice(1));
    const recoveryToken = fragment.get("type") === "recovery" ? fragment.get("access_token") : null;
    const expiredLink = fragment.has("error_code");
    const client = createClient(config.supabaseUrl, config.supabasePublishableKey);
    async function newsletter(action) {
      const { data, error: newsletterError } = await client.functions.invoke("member-newsletter", {
        body: { action }
      });
      if (newsletterError) throw newsletterError;
      return data.state;
    }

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
          void showNewsletterPrompt(newsletter, session.user.id);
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
    const newsletterOptIn = byId("newsletter-opt-in");
    const newsletterSettings = byId("newsletter-settings");
    const newsletterStatus = byId("newsletter-status");
    const newsletterSubscribe = byId("newsletter-subscribe");
    const newsletterCancel = byId("newsletter-cancel");
    const newsletterVersion = "newsletter-v1";
    let newsletterAvailable = false;
    let mode;
    let currentUser = session?.user;
    const profile = byId("profile");
    const profileForm = byId("profile-form");
    const profileError = byId("profile-error");
    const profileInvite = profileForm.elements.namedItem("invite_code");
    const saveProfile = byId("save-profile");

    function requireProfileInvite(required) {
      byId("profile-invite-field").hidden = !required;
      profileInvite.required = required;
      profileInvite.disabled = !required;
    }

    function setMode(next) {
      mode = next;
      const needsEmail = ["login", "register", "request-reset"].includes(next);
      const needsPassword = ["login", "register", "set-password"].includes(next);
      const needsCode = next === "register";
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
      byId("newsletter-field").hidden = next !== "register" || !newsletterAvailable;
      byId("repeat-password-field").hidden = next !== "set-password";
      repeatPassword.required = next === "set-password";
      forgotPassword.hidden = next !== "login";
      backToLogin.hidden = next !== "request-reset";
      submit.textContent = {
        login: "Anmelden",
        register: "Konto erstellen",
        "request-reset": "Link zum Zurücksetzen anfordern",
        "set-password": "Neues Passwort speichern"
      }[next];
      for (const button of modes.querySelectorAll("button")) {
        button.setAttribute("aria-pressed", String(button.dataset.mode === next));
      }
    }

    void newsletter("availability").then((state) => {
      newsletterAvailable = state === "available";
      byId("newsletter-field").hidden = mode !== "register" || !newsletterAvailable;
    }).catch(() => { /* Keep registration available when the newsletter service is down. */ });

    function renderNewsletter(state) {
      newsletterSettings.hidden = state === "unavailable";
      newsletterSubscribe.hidden = ["confirmed", "unavailable"].includes(state);
      newsletterCancel.hidden = !["confirmed", "sent", "pending", "expired"].includes(state);
      newsletterSubscribe.textContent = ["sent", "pending", "expired"].includes(state)
        ? "Bestätigungsmail erneut anfordern" : "Newsletter abonnieren";
      newsletterCancel.textContent = state === "confirmed" ? "Vom Newsletter abmelden" : "Anmeldung zurückziehen";
      newsletterStatus.textContent = {
        confirmed: "Du hast den Newsletter abonniert.",
        sent: "Die Bestätigungsmail wurde angefordert. Bitte bestätige deine Anmeldung über den Link in deinem Postfach.",
        pending: "Deine Bestätigung steht noch aus. Öffne den Link in deiner Bestätigungsmail.",
        expired: "Fordere eine neue Bestätigungsmail an.",
        off: "Du hast den Newsletter nicht abonniert.",
        registration: "Bestätige deinen Newsletter-Wunsch per E-Mail.",
        unsubscribed: "Du hast den Newsletter abbestellt."
      }[state] || "";
    }

    async function updateNewsletter(action) {
      newsletterSubscribe.disabled = true;
      newsletterCancel.disabled = true;
      try {
        const state = await newsletter(action);
        if (state === "wait") {
          newsletterStatus.textContent = "Bitte warte kurz, bevor du erneut eine Bestätigungsmail anforderst.";
        } else {
          renderNewsletter(state);
        }
      } catch {
        newsletterStatus.textContent = "Der Vorgang konnte gerade nicht abgeschlossen werden. Bitte versuche es erneut.";
      } finally {
        newsletterSubscribe.disabled = false;
        newsletterCancel.disabled = false;
      }
    }

    newsletterSubscribe.addEventListener("click", () => updateNewsletter("subscribe"));
    newsletterCancel.addEventListener("click", () => updateNewsletter("cancel"));

    async function showNewsletter() {
      try {
        const state = await newsletter("status");
        renderNewsletter(state);
        if (state === "registration") await updateNewsletter("registration");
      } catch { /* The newsletter service does not control access to member tools. */ }
    }

    async function membership() {
      const { data, error: membershipError } = await client.from("site_members").select("user_id").maybeSingle();
      if (membershipError) throw membershipError;
      return Boolean(data);
    }

    function showTools() {
      profile.hidden = true;
      profileForm.reset();
      sessionStorage.removeItem(pendingInvite);
      if (destination) {
        location.replace(destination);
        return;
      }
      byId("account").hidden = true;
      byId("tools").hidden = false;
      logout.hidden = false;
      status.textContent = "Wähle ein Werkzeug für dein Automatenprojekt.";
      void showNewsletter();
    }

    async function showAccount() {
      logout.hidden = !currentUser;
      if (currentUser && await membership()) {
        showTools();
        return;
      }
      if (currentUser?.email_confirmed_at) {
        byId("account").hidden = true;
        requireProfileInvite(!currentUser.user_metadata?.member_invite_receipt && !sessionStorage.getItem(pendingInvite));
        profile.hidden = false;
        status.textContent = "Deine E-Mail-Adresse ist bestätigt. Ergänze deine Kontaktdaten, um den Mitgliederbereich zu öffnen.";
        byId("profile-heading").focus();
        return;
      }
      setMode("login");
      byId("account").hidden = false;
      status.textContent = currentUser
        ? "Bestätige deine E-Mail-Adresse über den Link in deinem Postfach."
        : "Melde dich an oder registriere dich mit einem Einladungscode.";
    }

    profileForm.addEventListener("input", (event) => {
      event.target.setCustomValidity("");
      profileError.hidden = true;
    });

    profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (saveProfile.disabled) return;
      for (const input of profileForm.querySelectorAll("input:enabled")) {
        input.value = input.value.trim();
        if (input.name === "phone" && input.value) {
          const digits = input.value.replace(/[^0-9]/g, "");
          if (!/^[+0-9() ./-]+$/.test(input.value) || digits.length < 6 || digits.length > 20) {
            input.setCustomValidity("Gib eine Telefonnummer mit 6 bis 20 Ziffern ein.");
          }
        }
      }
      if (!profileForm.reportValidity()) return;
      saveProfile.disabled = true;
      profileError.hidden = true;
      try {
        const fields = Object.fromEntries(new FormData(profileForm));
        fields.invite_code = fields.invite_code || sessionStorage.getItem(pendingInvite) || null;
        const { data: result, error: profileSaveError } = await client.rpc("complete_member_registration", fields);
        if (profileSaveError) throw profileSaveError;
        if (result === "member") {
          showTools();
          return;
        }
        if (result === "invite_required") {
          sessionStorage.removeItem(pendingInvite);
          requireProfileInvite(true);
          profileError.textContent = "Gib einen gültigen Einladungscode ein. Deine Angaben stehen noch im Formular.";
          profileInvite.focus();
        } else {
          profileError.textContent = "Melde dich erneut mit deiner bestätigten E-Mail-Adresse an.";
        }
      } catch {
        profileError.textContent = "Deine Angaben konnten gerade nicht gespeichert werden. Bitte versuche es erneut.";
      } finally {
        saveProfile.disabled = false;
      }
      profileError.hidden = false;
    });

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
      submit.disabled = true;
      try {
        if (mode === "request-reset") {
          const { error: resetError } = await client.auth.resetPasswordForEmail(email.value.trim(), {
            redirectTo: location.origin + "/mitglieder.html"
          });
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
        const credentials = { email: email.value.trim(), password: password.value };
        if (mode === "register") {
          const { data, error: inviteError } = await client.rpc("member_invite_available", { code });
          if (inviteError) throw inviteError;
          if (!data) {
            status.textContent = "Dieser Einladungscode ist ungültig oder wurde deaktiviert.";
            return;
          }
          const { data: registration, error: registrationError } = await client.auth.signUp({
            ...credentials, options: {
              emailRedirectTo: location.origin + "/mitglieder.html",
              data: {
                member_invite_receipt: await inviteReceipt(code, credentials.email),
                ...(newsletterAvailable && newsletterOptIn.checked ? { newsletter_intent: newsletterVersion } : {})
              }
            }
          });
          if (registrationError) throw registrationError;
          newsletterOptIn.checked = false;
          sessionStorage.removeItem(pendingInvite);
          invite.value = "";
          password.value = "";
          if (registration.session) {
            currentUser = registration.session.user;
            await showAccount();
          } else {
            setMode("login");
            status.textContent = "Öffne den Bestätigungslink in deinem Postfach. Danach ergänzt du dein Geschäftsprofil und erhältst Zugang zu den Werkzeugen.";
          }
          return;
        }
        const { data: login, error: loginError } = await client.auth.signInWithPassword(credentials);
        if (loginError) {
          status.textContent = "Die Anmeldung ist fehlgeschlagen. Prüfe E-Mail-Adresse, Passwort und E-Mail-Bestätigung.";
          return;
        }
        password.value = "";
        currentUser = login.user;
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
