/* Naruto RP — Supabase client. No localStorage database or client-side role grants. */
(() => {
  const loadScript = src => new Promise((resolve, reject) => {
    const s = document.createElement("script"); s.src = src; s.onload = resolve; s.onerror = reject; document.head.appendChild(s);
  });
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let supabase = null, currentUser = null, currentRole = "player";
  const notify = (message, error = false) => {
    const node = $("ticketCreatedNotice") || $("authNotice") || $("headerAccountChip");
    if (node) { node.textContent = message; if (error) node.style.color = "#b42318"; }
    const global = document.querySelector("[data-site-notice]");
    if (global) global.textContent = message;
  };
  async function init() {
    try {
      if (!document.querySelector('link[href="theme-overrides.css"]')) {
        const theme = document.createElement("link");
        theme.rel = "stylesheet";
        theme.href = "theme-overrides.css";
        document.head.appendChild(theme);
      }
      if (!window.supabase) await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
      if (!window.NARUTO_RP_CONFIG) {
        await new Promise((resolve, reject) => {
          const s = document.createElement("script"); s.src = "config.js"; s.onload = resolve; s.onerror = () => reject(new Error("config.js не найден")); document.head.appendChild(s);
        });
      }
      const cfg = window.NARUTO_RP_CONFIG || {};
      if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || cfg.supabaseUrl.includes("YOUR-PROJECT") || cfg.supabaseAnonKey.includes("YOUR_")) {
        throw new Error("Supabase не настроен: скопируйте config.example.js в config.js и заполните URL и publishable/anon key.");
      }
      supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      const { data: { session } } = await supabase.auth.getSession();
      await refreshUser(session?.user || null);
      supabase.auth.onAuthStateChange((_event, session) => { setTimeout(() => refreshUser(session?.user || null), 0); });
      setupAuthForms();
      setupTicketForm();
      await loadRules();
      await loadTickets();
      setupAccountAdmin();
    } catch (e) {
      notify(e.message || "Ошибка подключения к Supabase.", true);
      const chip = $("headerAccountChip"); if (chip) chip.textContent = "Supabase не подключён";
    }
  }
  async function refreshUser(user) {
    currentUser = user;
    currentRole = "player";
    if (user && supabase) {
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
      currentRole = data?.role || "player";
    }
    const chip = $("headerAccountChip");
    if (chip) chip.textContent = user ? (user.email + " · " + currentRole) : "Гость · войдите";
    const logout = $("headerLogoutBtn"); if (logout) { logout.hidden = !user; logout.onclick = async () => { const {error}=await supabase.auth.signOut(); if(error) notify(error.message,true); }; }
    const canEdit = ["moderator","admin","developer","owner"].includes(currentRole);
    const canManageTickets = canEdit;
    const canManageRoles = currentRole === "owner";
    const lock = $("roleManageLocked"); if (lock) lock.style.display = canManageRoles ? "none" : "block";
    const create = $("createAccountForm"); if (create) create.style.display = "none";
    const quick = $("quickSwitchAccounts"); if (quick) quick.innerHTML = "<p>Демо-аккаунты отключены. Используйте регистрацию и подтверждение email.</p>";
    const editor = $("rulesEditorPanel"); if (editor) editor.style.display = canEdit ? "" : "none";
    const locked = $("rulesEditorLocked"); if (locked) locked.style.display = canEdit ? "none" : "";
    const exportBtn = $("exportDbBtn"), importBtn = $("importDbBtn"), dump = $("dbJsonDump");
    if (exportBtn) exportBtn.disabled = true;
    if (importBtn) importBtn.disabled = true;
    if (dump) { dump.readOnly = true; dump.placeholder = "Экспорт/импорт локальной базы отключён. Данные хранятся в Supabase."; }
    if (canManageTickets) await loadTickets();
  }
  function setupAuthForms() {
    const form = $("loginByNameForm");
    if (!form || form.dataset.supabaseReady) return;
    form.dataset.supabaseReady = "true";
    const name = $("loginUsername");
    if (name) { name.type = "email"; name.autocomplete = "email"; name.placeholder = "name@example.com"; name.required = true; name.previousElementSibling && (name.previousElementSibling.textContent = "Email"); }
    const passWrap = document.createElement("div"); passWrap.className = "m-field";
    passWrap.innerHTML = '<label for="loginPassword">Пароль</label><input id="loginPassword" class="m-input" type="password" minlength="8" autocomplete="current-password" required>';
    form.insertBefore(passWrap, form.querySelector('button[type="submit"]'));
    const submit = form.querySelector('button[type="submit"]'); if (submit) submit.textContent = "Войти";
    const signup = document.createElement("button"); signup.type = "button"; signup.className = "m-btn m-btn-white"; signup.textContent = "Создать аккаунт";
    submit?.after(signup);
    signup.addEventListener("click", async () => {
      try {
        const email = name.value.trim(), password = $("loginPassword").value;
        if (!email || password.length < 8) throw new Error("Укажите email и пароль минимум из 8 символов.");
        const {error} = await supabase.auth.signUp({email,password,options:{emailRedirectTo:location.origin + location.pathname}});
        if(error) throw error;
        notify("Регистрация отправлена. Подтвердите email по ссылке из письма.");
      } catch(e) { notify(e.message,true); }
    });
    form.addEventListener("submit", async e => {
      e.preventDefault();
      try {
        const {error} = await supabase.auth.signInWithPassword({email:name.value.trim(),password:$("loginPassword").value});
        if(error) throw error;
        notify("Вход выполнен.");
      } catch(err) { notify(err.message,true); }
    });
  }
  function setupTicketForm() {
    const form = $("siteTicketForm"); if (!form || form.dataset.supabaseReady) return;
    form.dataset.supabaseReady = "true";
    form.addEventListener("submit", async e => {
      e.preventDefault();
      try {
        if (!currentUser) throw new Error("Для создания тикета войдите в аккаунт.");
        const subject = $("tNick").value.trim() + " — " + $("tType").value;
        const payload = {user_id:currentUser.id,subject,category:$("tType").value,description:$("tDesc").value.trim(),evidence_url:$("tProof").value.trim() || null};
        const {error} = await supabase.from("tickets").insert(payload);
        if(error) throw error;
        form.reset(); notify("Тикет создан. Администрация увидит его в панели.");
        await loadTickets();
      } catch(err) { notify(err.message,true); }
    });
  }
  async function loadRules() {
    const root = $("dynamicRulesContainer"); if (!root || !supabase) return;
    const {data,error} = await supabase.from("rules_categories").select("id,title,sort_order,rules(id,code,title,body,sort_order)").order("sort_order");
    if(error) { notify(error.message,true); return; }
    root.innerHTML = (data || []).map(cat => '<section class="chapter-panel"><h2>'+esc(cat.title)+'</h2>'+
      (cat.rules || []).sort((a,b)=>a.sort_order-b.sort_order).map(rule=>'<article class="rule-item"><h3>'+esc(rule.code)+' · '+esc(rule.title)+'</h3><p>'+esc(rule.body)+'</p></article>').join("")+'</section>').join("") || "<p>Правила пока не опубликованы.</p>";
  }
  async function loadTickets() {
    const root = $("siteTicketsList"); if (!root || !supabase || !currentUser) return;
    const query = supabase.from("tickets").select("id,subject,category,description,status,created_at,user_id").order("created_at",{ascending:false}).limit(50);
    const {data,error}=await query;
    if(error) { notify(error.message,true); return; }
    root.innerHTML = (data || []).map(t=>'<article class="chapter-panel"><h3>'+esc(t.subject)+'</h3><p>'+esc(t.description)+'</p><small>'+esc(t.status)+' · '+new Date(t.created_at).toLocaleString("ru-RU")+'</small></article>').join("") || "<p>Тикетов пока нет.</p>";
  }
  function setupAccountAdmin() {
    const tbody = $("usersPermissionsBody"); if (!tbody || !supabase) return;
    if (currentRole !== "owner") { tbody.innerHTML = '<tr><td colspan="6">Список ролей доступен только владельцу проекта. Назначение ролей выполняется через защищённую RPC-функцию.</td></tr>'; return; }
    supabase.from("profiles").select("id,username").then(({data,error}) => {
      if(error) { notify(error.message,true); return; }
      tbody.innerHTML = (data||[]).map(p=>'<tr><td>'+esc(p.username)+'</td><td>'+esc(p.id)+'</td><td colspan="4">Роль назначается через SQL / защищённую процедуру владельца.</td></tr>').join("");
    });
  }
  const menu = $("burgerBtn"), nav = $("mangaNav");
  if(menu && nav) menu.addEventListener("click",()=>{const open=nav.classList.toggle("open");menu.setAttribute("aria-expanded",String(open));});
  init();
})();