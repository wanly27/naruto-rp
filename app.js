(() => {
  const cfg = window.NARUTO_RP_CONFIG || {};
  const statusEl = document.querySelector("[data-status]");
  const supabaseReady = Boolean(window.supabase && cfg.supabaseUrl && cfg.supabaseAnonKey &&
    !cfg.supabaseUrl.includes("YOUR-PROJECT") && !cfg.supabaseAnonKey.includes("YOUR_"));
  const client = supabaseReady
    ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      })
    : null;

  const say = (message, isError = false) => {
    if (statusEl) {
      statusEl.textContent = message;
      statusEl.dataset.error = isError ? "true" : "false";
    }
  };
  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
  const requireClient = () => {
    if (!client) throw new Error("Supabase не настроен. Создайте config.js по примеру config.example.js.");
    return client;
  };

  async function refreshHeader() {
    if (!client) return;
    const { data: { session } } = await client.auth.getSession();
    const label = document.querySelector("[data-user]");
    const logout = document.querySelector("[data-logout]");
    if (label) label.textContent = session?.user?.email || "Гость";
    if (logout) logout.hidden = !session;
  }

  document.querySelectorAll("[data-auth-form]").forEach(form => {
    form.addEventListener("submit", async event => {
      event.preventDefault();
      try {
        const db = requireClient();
        const email = form.querySelector('[name="email"]').value.trim();
        const password = form.querySelector('[name="password"]').value;
        const mode = form.dataset.authForm;
        if (mode === "signup") {
          const username = form.querySelector('[name="username"]')?.value.trim();
          if (!username || username.length < 3) throw new Error("Ник должен содержать минимум 3 символа.");
          const { error } = await db.auth.signUp({
            email, password, options: { data: { username }, emailRedirectTo: location.origin + location.pathname }
          });
          if (error) throw error;
          say("Регистрация отправлена. Подтвердите email по ссылке из письма.");
        } else {
          const { error } = await db.auth.signInWithPassword({ email, password });
          if (error) throw error;
          say("Вы вошли в аккаунт.");
          await refreshHeader();
        }
      } catch (error) { say(error.message || "Не удалось выполнить запрос.", true); }
    });
  });

  document.querySelector("[data-logout]")?.addEventListener("click", async () => {
    try {
      const { error } = await requireClient().auth.signOut();
      if (error) throw error;
      say("Вы вышли из аккаунта.");
      await refreshHeader();
    } catch (error) { say(error.message, true); }
  });

  async function loadRules() {
    const root = document.querySelector("[data-rules]");
    if (!root || !client) return;
    const { data, error } = await client.from("rules_categories")
      .select("id,title,sort_order,rules(id,code,title,body,sort_order)")
      .order("sort_order");
    if (error) { say(error.message, true); return; }
    root.innerHTML = (data || []).map(category => `
      <section class="rule-group"><p class="eyebrow">ПРАВИЛА // ${escapeHtml(category.sort_order)}</p>
      <h2>${escapeHtml(category.title)}</h2>
      ${(category.rules || []).sort((a,b)=>a.sort_order-b.sort_order).map(rule =>
        `<article class="rule"><b>${escapeHtml(rule.code)} — ${escapeHtml(rule.title)}</b><p>${escapeHtml(rule.body)}</p></article>`
      ).join("")}</section>`).join("") || "<p>Правила пока не опубликованы.</p>";
  }

  document.querySelector("[data-ticket-form]")?.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      const db = requireClient();
      const { data: { user } } = await db.auth.getUser();
      if (!user) throw new Error("Для создания тикета сначала войдите в аккаунт.");
      const form = event.currentTarget;
      const payload = {
        user_id: user.id,
        subject: form.elements.subject.value.trim(),
        category: form.elements.category.value,
        description: form.elements.description.value.trim(),
        evidence_url: form.elements.evidence_url.value.trim() || null
      };
      const { error } = await db.from("tickets").insert(payload);
      if (error) throw error;
      form.reset();
      say("Тикет создан. Сотрудники увидят его в панели тикетов.");
    } catch (error) { say(error.message || "Не удалось создать тикет.", true); }
  });

  document.querySelectorAll("[data-mobile-menu]").forEach(button => {
    button.addEventListener("click", () => {
      const nav = document.querySelector(".nav-links");
      nav?.classList.toggle("is-open");
      button.setAttribute("aria-expanded", nav?.classList.contains("is-open") ? "true" : "false");
    });
  });

  if (!supabaseReady) say("Нужно подключить Supabase: скопируйте config.example.js в config.js и заполните ключи.", true);
  refreshHeader();
  loadRules();
  client?.auth.onAuthStateChange(() => refreshHeader());
})();