/* ==========================================================================
   KONOHA YUGEN / NARUTO RP — CLIENT STORAGE & PERMISSIONS ENGINE
   - Accounts & login/register/logout
   - Granular permissions: can_edit_rules, can_manage_tickets, can_manage_roles
   - Live Rules editing & new rule creation (persisted in localStorage)
   - On-site Ticket creation, status updates, and staff replies (no Discord required)
   - Export/Import JSON snapshot for backup or GitHub/DB sync
   ========================================================================== */

(function () {
  const STORAGE_KEY = 'konoha_yugen_portal_db_v1';

  const DEFAULT_RULES = [
    {
      id: 'r-general',
      num: '1.0',
      jp: '基本',
      title: 'Общие правила',
      items: [
        { code: '1.1', name: 'Принятие регламента', desc: 'Подключаясь к серверу, игрок принимает действующие правила. Незнание правил не освобождает от ответственности. [ЧЕРНОВИК]' },
        { code: '1.2', name: 'Запрет читов и багоюза', desc: 'Запрещено использование стороннего ПО, скриптов и намеренная эксплуатация багов карты или аддонов. [ЧЕРНОВИК]' },
        { code: '1.3', name: 'Никнеймы и оформление персонажа', desc: 'Имя персонажа должно соответствовать миру Naruto и не содержать оскорблений или запрещённой символики. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-behavior',
      num: '2.0',
      jp: '礼儀',
      title: 'Правила поведения',
      items: [
        { code: '2.1', name: 'Уважение в общении', desc: 'Запрещены оскорбления, травля, дискриминация и провокации конфликтов в чатах и голосе. [ЧЕРНОВИК]' },
        { code: '2.2', name: 'Флуд и посторонние звуки', desc: 'Запрещён спам, включение посторонних звуков без RP-причины и реклама сторонних ресурсов. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-rp',
      num: '3.0',
      jp: '役割',
      title: 'Правила RolePlay',
      items: [
        { code: '3.1', name: 'Роль и субординация', desc: 'Персонаж отыгрывает характер, ранг и устав своей деревни. Младшие по званию подчиняются старшим в рамках RP. [ЧЕРНОВИК]' },
        { code: '3.2', name: 'FearRP', desc: 'Игрок обязан ценить жизнь персонажа и отыгрывать страх при явной угрозе или превосходстве противника. [ЧЕРНОВИК]' },
        { code: '3.3', name: 'NLR (Правило новой жизни)', desc: 'После смерти персонаж забывает обстоятельства гибели и не возвращается на место боя в течение [N минут]. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-mg',
      num: '4.0',
      jp: '情報',
      title: 'MetaGaming (MG)',
      items: [
        { code: '4.1', name: 'Запрет MetaGaming', desc: 'Запрещено использовать в RP информацию из OOC-чата, сторонних бесед, списков игроков или ников над головой. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-pg',
      num: '5.0',
      jp: '力過',
      title: 'PowerGaming (PG)',
      items: [
        { code: '5.1', name: 'Запрет PowerGaming', desc: 'Запрещено приписывать персонажу возможности выше ранга и механик сервера, а также навязывать действия другим игрокам через /me. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-failrp',
      num: '6.0',
      jp: '逸脱',
      title: 'FailRP',
      items: [
        { code: '6.1', name: 'Запрет FailRP', desc: 'Запрещены действия, ломающие атмосферу шиноби: нелепое поведение на построениях, современные мемы в IC и т.д. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-rdm',
      num: '7.0',
      jp: '戦闘',
      title: 'RDM и VDM',
      items: [
        { code: '7.1', name: 'RDM (Random DeathMatch)', desc: 'Запрещено атаковать или убивать игроков без веской ролевой причины или приказа. [ЧЕРНОВИК]' },
        { code: '7.2', name: 'VDM (Vehicle DeathMatch)', desc: 'Если на сервере используется транспорт или призыв с уроном от столкновения — запрещён умышленный наезд без RP-основания. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-admin',
      num: '8.0',
      jp: '審判',
      title: 'Взаимодействие с администрацией',
      items: [
        { code: '8.1', name: 'Поведение на разборах', desc: 'На разборе жалобы нельзя перебивать, обманывать администрацию и выходить с сервера до завершения разбора. [ЧЕРНОВИК]' },
        { code: '8.2', name: 'Обжалование', desc: 'Несогласие с наказанием оформляется через раздел «Тикеты» на сайте с приложением доказательств. [ЧЕРНОВИК]' }
      ]
    },
    {
      id: 'r-punish',
      num: '9.0',
      jp: '罰則',
      title: 'Наказания за нарушения',
      items: [
        { code: '9.1', name: 'Базовая шкала санкций', desc: 'MG / PG / FailRP: [Предупреждение / Jail N мин]. RDM / FearRP: [Jail N мин / Ban N дн]. Читы / багоюз: [Перманентный бан]. [ЧЕРНОВИК]' }
      ]
    }
  ];

  const DEFAULT_DB = {
    sessionUserId: 'usr-admin',
    users: [
      {
        id: 'usr-admin',
        username: 'HokageAdmin',
        roleLabel: 'Главный администратор',
        permissions: {
          can_edit_rules: true,
          can_manage_tickets: true,
          can_manage_roles: true
        }
      },
      {
        id: 'usr-editor',
        username: 'RulesEditor',
        roleLabel: 'Редактор правил',
        permissions: {
          can_edit_rules: true,
          can_manage_tickets: false,
          can_manage_roles: false
        }
      },
      {
        id: 'usr-mod',
        username: 'ShinobiMod',
        roleLabel: 'Модератор тикетов',
        permissions: {
          can_edit_rules: false,
          can_manage_tickets: true,
          can_manage_roles: false
        }
      },
      {
        id: 'usr-player',
        username: 'GeninPlayer',
        roleLabel: 'Игрок',
        permissions: {
          can_edit_rules: false,
          can_manage_tickets: false,
          can_manage_roles: false
        }
      }
    ],
    rules: DEFAULT_RULES,
    tickets: [
      {
        id: 'TCK-101',
        nick: 'Учиха Итачи',
        discord: 'itachi_rp',
        type: 'Вопрос',
        proof: '—',
        desc: 'Подскажите, когда открывается набор на экзамен Чуунина? [Пример обращения]',
        status: 'Открыт',
        createdAt: 'Локальная база',
        replies: [
          { author: 'HokageAdmin', text: 'Расписание экзаменов публикуется в объявлениях на главной странице. [Пример ответа]' }
        ]
      }
    ]
  };

  function loadDB() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_DB));
        return structuredClone(DEFAULT_DB);
      }
      const parsed = JSON.parse(raw);
      return {
        sessionUserId: parsed.sessionUserId || null,
        users: Array.isArray(parsed.users) && parsed.users.length ? parsed.users : structuredClone(DEFAULT_DB.users),
        rules: Array.isArray(parsed.rules) && parsed.rules.length ? parsed.rules : structuredClone(DEFAULT_RULES),
        tickets: Array.isArray(parsed.tickets) ? parsed.tickets : structuredClone(DEFAULT_DB.tickets)
      };
    } catch (e) {
      return structuredClone(DEFAULT_DB);
    }
  }

  function saveDB(db) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }

  let db = loadDB();

  function getCurrentUser() {
    if (!db.sessionUserId) return null;
    return db.users.find((u) => u.id === db.sessionUserId) || null;
  }

  function hasPerm(permKey) {
    const user = getCurrentUser();
    return Boolean(user && user.permissions && user.permissions[permKey]);
  }

  // Mobile burger menu
  const menuBtn = document.getElementById('menuToggle') || document.getElementById('burgerBtn');
  const navLinks = document.getElementById('navLinks') || document.getElementById('mangaNav');
  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      const open = navLinks.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  // Header account status bar
  function renderHeaderAccountBar() {
    const user = getCurrentUser();
    const chip = document.getElementById('headerAccountChip');
    const logoutBtn = document.getElementById('headerLogoutBtn');
    if (chip) {
      if (user) {
        const perms = [];
        if (user.permissions.can_edit_rules) perms.push('правила');
        if (user.permissions.can_manage_tickets) perms.push('тикеты');
        if (user.permissions.can_manage_roles) perms.push('права');
        const permStr = perms.length ? perms.join(', ') : 'только чтение/тикеты';
        chip.innerHTML = `<strong>${escapeHtml(user.username)}</strong> · ${escapeHtml(user.roleLabel)} (${escapeHtml(permStr)})`;
      } else {
        chip.innerHTML = `Гость · <a href="account.html" style="text-decoration:underline;">Войти</a>`;
      }
    }
    if (logoutBtn) {
      logoutBtn.style.display = user ? 'inline-flex' : 'none';
      logoutBtn.onclick = () => {
        db.sessionUserId = null;
        saveDB(db);
        refreshAllViews();
      };
    }
  }

  // FAQ Accordions
  document.querySelectorAll('.faq-question, .m-faq-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.parentElement;
      const wasOpen = item.classList.contains('open');
      const icon = btn.querySelector('.faq-icon, .m-faq-mark');
      if (wasOpen) {
        item.classList.remove('open');
        if (icon) icon.textContent = '+';
      } else {
        item.classList.add('open');
        if (icon) icon.textContent = '−';
      }
    });
  });

  // ==========================================================================
  // RULES RENDERING & PERMISSION-PROTECTED EDITOR
  // ==========================================================================
  function renderRulesPage() {
    const tocEl = document.getElementById('dynamicRulesToc');
    const containerEl = document.getElementById('dynamicRulesContainer');
    const editorPanel = document.getElementById('rulesEditorPanel');
    const lockedNote = document.getElementById('rulesEditorLocked');

    if (!tocEl || !containerEl) return;

    const canEdit = hasPerm('can_edit_rules');
    if (editorPanel) editorPanel.style.display = canEdit ? 'block' : 'none';
    if (lockedNote) lockedNote.style.display = canEdit ? 'none' : 'block';

    // Populate category select in editor
    const catSelect = document.getElementById('ruleCategorySelect');
    if (catSelect) {
      catSelect.innerHTML = db.rules
        .map((sec) => `<option value="${escapeAttr(sec.id)}">${escapeHtml(sec.num)} ${escapeHtml(sec.title)}</option>`)
        .join('');
    }

    // Render TOC
    tocEl.innerHTML = db.rules
      .map((sec) => `<li><a href="#${escapeAttr(sec.id)}">${escapeHtml(sec.num)} ${escapeHtml(sec.title)}</a></li>`)
      .join('');

    // Render Rule Sections
    const isManga = document.body.innerHTML.includes('chapter-panel');
    containerEl.innerHTML = db.rules
      .map((sec) => {
        const itemsHtml = sec.items
          .map((it, idx) => {
            const delBtn = canEdit
              ? `<button type="button" class="btn btn-sm btn-outline m-btn-sm m-btn-white" data-del-sec="${escapeAttr(sec.id)}" data-del-idx="${idx}" style="margin-top:8px;">Удалить пункт</button>`
              : '';
            if (isManga) {
              return `
                <div class="manga-rule-row">
                  <div class="r-id">${escapeHtml(it.code)}</div>
                  <div class="r-content">
                    <strong>${escapeHtml(it.name)}</strong>
                    <span>${escapeHtml(it.desc)}</span>
                    ${delBtn ? `<div>${delBtn}</div>` : ''}
                  </div>
                </div>`;
            }
            return `
              <li class="rule-item">
                <div class="rule-code">${escapeHtml(it.code)}</div>
                <div class="rule-body">
                  <strong>${escapeHtml(it.name)}</strong>
                  <span>${escapeHtml(it.desc)}</span>
                  ${delBtn ? `<div>${delBtn}</div>` : ''}
                </div>
              </li>`;
          })
          .join('');

        if (isManga) {
          return `
            <section class="chapter-panel" id="${escapeAttr(sec.id)}">
              <h2><span class="chapter-num">${escapeHtml(sec.num)}</span> ${escapeHtml(sec.title)}</h2>
              ${itemsHtml}
            </section>`;
        }
        return `
          <section id="${escapeAttr(sec.id)}">
            <h2><span>${escapeHtml(sec.num)}</span> ${escapeHtml(sec.title)}</h2>
            <ul class="rule-list">${itemsHtml}</ul>
          </section>`;
      })
      .join('');

    // Delete handlers
    containerEl.querySelectorAll('[data-del-sec]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!hasPerm('can_edit_rules')) return;
        const secId = btn.getAttribute('data-del-sec');
        const idx = Number(btn.getAttribute('data-del-idx'));
        const sec = db.rules.find((s) => s.id === secId);
        if (sec && sec.items[idx]) {
          sec.items.splice(idx, 1);
          saveDB(db);
          renderRulesPage();
        }
      });
    });
  }

  const addRuleForm = document.getElementById('addRuleForm');
  if (addRuleForm) {
    addRuleForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!hasPerm('can_edit_rules')) {
        alert('Недостаточно прав (требуется право can_edit_rules). Войдите в аккаунт с правом редактирования правил.');
        return;
      }
      const secId = document.getElementById('ruleCategorySelect').value;
      const code = document.getElementById('ruleCodeInput').value.trim();
      const name = document.getElementById('ruleNameInput').value.trim();
      const desc = document.getElementById('ruleDescInput').value.trim();
      const sec = db.rules.find((s) => s.id === secId);
      if (sec && code && name && desc) {
        sec.items.push({ code, name, desc });
        saveDB(db);
        addRuleForm.reset();
        renderRulesPage();
      }
    });
  }

  const resetRulesBtn = document.getElementById('resetRulesBtn');
  if (resetRulesBtn) {
    resetRulesBtn.addEventListener('click', () => {
      if (!hasPerm('can_edit_rules')) return;
      db.rules = structuredClone(DEFAULT_RULES);
      saveDB(db);
      renderRulesPage();
    });
  }

  // ==========================================================================
  // ON-SITE TICKET SYSTEM (NO DISCORD REQUIRED, PERSISTED IN LOCALSTORAGE)
  // ==========================================================================
  function renderTicketsList() {
    const listEl = document.getElementById('siteTicketsList');
    if (!listEl) return;

    const canManage = hasPerm('can_manage_tickets');
    if (!db.tickets.length) {
      listEl.innerHTML = '<p>Обращений пока нет. Создайте первый тикет с помощью формы слева.</p>';
      return;
    }

    listEl.innerHTML = db.tickets
      .slice()
      .reverse()
      .map((t) => {
        const repliesHtml = (t.replies || [])
          .map((r) => `<div style="margin-top:8px;padding:8px 10px;border-left:2px solid var(--accent-red, #D32323);background:rgba(0,0,0,0.03);font-size:13px;"><strong>${escapeHtml(r.author)}:</strong> ${escapeHtml(r.text)}</div>`)
          .join('');

        const staffControls = canManage
          ? `
            <div style="margin-top:12px;padding-top:10px;border-top:1px dashed #999;display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-sm btn-outline m-btn-sm m-btn-white" data-toggle-ticket="${escapeAttr(t.id)}">
                ${t.status === 'Открыт' ? 'Закрыть тикет' : 'Открыть заново'}
              </button>
              <button type="button" class="btn btn-sm btn-outline m-btn-sm m-btn-white" data-del-ticket="${escapeAttr(t.id)}">Удалить</button>
            </div>
            <form class="ticket-reply-form" data-reply-id="${escapeAttr(t.id)}" style="margin-top:10px;display:flex;gap:8px;">
              <input type="text" class="form-control m-input reply-input" placeholder="Ответ модератора на сайте..." required style="padding:7px 10px;font-size:13px;">
              <button type="submit" class="btn btn-sm btn-primary m-btn-sm m-btn-red">Ответить</button>
            </form>`
          : '';

        const statusBadgeClass = t.status === 'Открыт' ? 'badge badge-open' : 'badge badge-closed';

        return `
          <article class="ticket-card m-ticket-item">
            <div class="ticket-card-top m-ticket-head">
              <div>
                <strong>${escapeHtml(t.id)}</strong> · <span>${escapeHtml(t.type)}</span>
              </div>
              <span class="${statusBadgeClass}">${escapeHtml(t.status)}</span>
            </div>
            <div style="font-size:13px;margin-bottom:8px;">
              <strong>Игрок:</strong> ${escapeHtml(t.nick)} | <strong>Discord:</strong> ${escapeHtml(t.discord)}
            </div>
            <p style="margin:0 0 8px;font-size:14px;">${escapeHtml(t.desc)}</p>
            <div style="font-size:12.5px;opacity:0.85;"><strong>Доказательства:</strong> ${escapeHtml(t.proof || 'Не указаны')}</div>
            ${repliesHtml}
            ${staffControls}
          </article>`;
      })
      .join('');

    listEl.querySelectorAll('[data-toggle-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!hasPerm('can_manage_tickets')) return;
        const tid = btn.getAttribute('data-toggle-ticket');
        const t = db.tickets.find((x) => x.id === tid);
        if (t) {
          t.status = t.status === 'Открыт' ? 'Закрыт' : 'Открыт';
          saveDB(db);
          renderTicketsList();
        }
      });
    });

    listEl.querySelectorAll('[data-del-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!hasPerm('can_manage_tickets')) return;
        const tid = btn.getAttribute('data-del-ticket');
        db.tickets = db.tickets.filter((x) => x.id !== tid);
        saveDB(db);
        renderTicketsList();
      });
    });

    listEl.querySelectorAll('.ticket-reply-form').forEach((form) => {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const user = getCurrentUser();
        if (!user || !user.permissions.can_manage_tickets) return;
        const tid = form.getAttribute('data-reply-id');
        const input = form.querySelector('.reply-input');
        const txt = input.value.trim();
        const t = db.tickets.find((x) => x.id === tid);
        if (t && txt) {
          t.replies = t.replies || [];
          t.replies.push({ author: user.username, text: txt });
          saveDB(db);
          renderTicketsList();
        }
      });
    });
  }

  const siteTicketForm = document.getElementById('siteTicketForm');
  if (siteTicketForm) {
    siteTicketForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nick = document.getElementById('tNick').value.trim();
      const discord = document.getElementById('tDiscord').value.trim();
      const type = document.getElementById('tType').value;
      const desc = document.getElementById('tDesc').value.trim();
      const proof = document.getElementById('tProof').value.trim();

      const nextNum = 100 + db.tickets.length + 1;
      db.tickets.push({
        id: 'TCK-' + nextNum,
        nick,
        discord,
        type,
        desc,
        proof,
        status: 'Открыт',
        createdAt: 'Сохранено на сайте',
        replies: []
      });
      saveDB(db);
      siteTicketForm.reset();
      renderTicketsList();
      const notice = document.getElementById('ticketCreatedNotice');
      if (notice) {
        notice.style.display = 'block';
        notice.textContent = `Обращение TCK-${nextNum} сохранено в базе сайта и отображается в списке обращений.`;
      }
    });
  }

  // ==========================================================================
  // ACCOUNTS & GRANULAR PERMISSIONS MANAGEMENT (account.html)
  // ==========================================================================
  function renderAccountsPage() {
    const quickLoginList = document.getElementById('quickSwitchAccounts');
    const permsTableBody = document.getElementById('usersPermissionsBody');
    const roleLockedBanner = document.getElementById('roleManageLocked');

    if (!quickLoginList && !permsTableBody) return;

    const current = getCurrentUser();
    const canManageRoles = hasPerm('can_manage_roles');

    if (roleLockedBanner) {
      roleLockedBanner.style.display = canManageRoles ? 'none' : 'block';
    }

    if (quickLoginList) {
      quickLoginList.innerHTML = db.users
        .map((u) => {
          const activeMark = current && current.id === u.id ? ' [АКТИВЕН]' : '';
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px dashed #999;font-size:13px;">
              <div>
                <strong>${escapeHtml(u.username)}</strong>${activeMark}<br>
                <span style="opacity:0.8;">${escapeHtml(u.roleLabel)}</span>
              </div>
              <button type="button" class="btn btn-sm btn-outline m-btn-sm m-btn-white" data-login-user="${escapeAttr(u.id)}">Войти</button>
            </div>`;
        })
        .join('');

      quickLoginList.querySelectorAll('[data-login-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          db.sessionUserId = btn.getAttribute('data-login-user');
          saveDB(db);
          refreshAllViews();
        });
      });
    }

    if (permsTableBody) {
      permsTableBody.innerHTML = db.users
        .map((u) => {
          const dis = canManageRoles ? '' : 'disabled';
          return `
            <tr>
              <td><strong>${escapeHtml(u.username)}</strong></td>
              <td>
                <input type="text" class="form-control m-input role-label-input" data-uid="${escapeAttr(u.id)}" value="${escapeAttr(u.roleLabel)}" ${dis} style="padding:6px 8px;font-size:12.5px;">
              </td>
              <td style="text-align:center;">
                <input type="checkbox" class="perm-check" data-uid="${escapeAttr(u.id)}" data-perm="can_edit_rules" ${u.permissions.can_edit_rules ? 'checked' : ''} ${dis}>
              </td>
              <td style="text-align:center;">
                <input type="checkbox" class="perm-check" data-uid="${escapeAttr(u.id)}" data-perm="can_manage_tickets" ${u.permissions.can_manage_tickets ? 'checked' : ''} ${dis}>
              </td>
              <td style="text-align:center;">
                <input type="checkbox" class="perm-check" data-uid="${escapeAttr(u.id)}" data-perm="can_manage_roles" ${u.permissions.can_manage_roles ? 'checked' : ''} ${dis}>
              </td>
              <td>
                ${canManageRoles && u.id !== 'usr-admin' ? `<button type="button" class="btn btn-sm btn-outline m-btn-sm m-btn-white" data-del-user="${escapeAttr(u.id)}">Удалить</button>` : '—'}
              </td>
            </tr>`;
        })
        .join('');

      permsTableBody.querySelectorAll('.perm-check').forEach((chk) => {
        chk.addEventListener('change', () => {
          if (!hasPerm('can_manage_roles')) return;
          const uid = chk.getAttribute('data-uid');
          const perm = chk.getAttribute('data-perm');
          const target = db.users.find((x) => x.id === uid);
          if (target) {
            target.permissions[perm] = chk.checked;
            saveDB(db);
            renderHeaderAccountBar();
          }
        });
      });

      permsTableBody.querySelectorAll('.role-label-input').forEach((inp) => {
        inp.addEventListener('change', () => {
          if (!hasPerm('can_manage_roles')) return;
          const uid = inp.getAttribute('data-uid');
          const target = db.users.find((x) => x.id === uid);
          if (target) {
            target.roleLabel = inp.value.trim() || 'Участник';
            saveDB(db);
            refreshAllViews();
          }
        });
      });

      permsTableBody.querySelectorAll('[data-del-user]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!hasPerm('can_manage_roles')) return;
          const uid = btn.getAttribute('data-del-user');
          if (db.sessionUserId === uid) db.sessionUserId = 'usr-admin';
          db.users = db.users.filter((x) => x.id !== uid);
          saveDB(db);
          refreshAllViews();
        });
      });
    }
  }

  const loginByNameForm = document.getElementById('loginByNameForm');
  if (loginByNameForm) {
    loginByNameForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const nickInput = document.getElementById('loginUsername').value.trim();
      if (!nickInput) return;
      let existing = db.users.find((u) => u.username.toLowerCase() === nickInput.toLowerCase());
      if (!existing) {
        existing = {
          id: 'usr-' + Date.now(),
          username: nickInput,
          roleLabel: 'Игрок',
          permissions: {
            can_edit_rules: false,
            can_manage_tickets: false,
            can_manage_roles: false
          }
        };
        db.users.push(existing);
      }
      db.sessionUserId = existing.id;
      saveDB(db);
      loginByNameForm.reset();
      refreshAllViews();
    });
  }

  const createAccountForm = document.getElementById('createAccountForm');
  if (createAccountForm) {
    createAccountForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!hasPerm('can_manage_roles')) {
        alert('Выдавать права и создавать аккаунты с ролями может только пользователь с правом can_manage_roles.');
        return;
      }
      const username = document.getElementById('newAccName').value.trim();
      const roleLabel = document.getElementById('newAccRole').value.trim() || 'Участник';
      const pRules = document.getElementById('newPermRules').checked;
      const pTickets = document.getElementById('newPermTickets').checked;
      const pRoles = document.getElementById('newPermRoles').checked;

      if (!username) return;
      db.users.push({
        id: 'usr-' + Date.now(),
        username,
        roleLabel,
        permissions: {
          can_edit_rules: pRules,
          can_manage_tickets: pTickets,
          can_manage_roles: pRoles
        }
      });
      saveDB(db);
      createAccountForm.reset();
      refreshAllViews();
    });
  }

  // Export / Import JSON database snapshot
  const exportBtn = document.getElementById('exportDbBtn');
  const importBtn = document.getElementById('importDbBtn');
  const dumpArea = document.getElementById('dbJsonDump');

  if (exportBtn && dumpArea) {
    exportBtn.addEventListener('click', () => {
      dumpArea.value = JSON.stringify(db, null, 2);
    });
  }
  if (importBtn && dumpArea) {
    importBtn.addEventListener('click', () => {
      try {
        const nextDb = JSON.parse(dumpArea.value);
        if (nextDb && Array.isArray(nextDb.users) && Array.isArray(nextDb.rules) && Array.isArray(nextDb.tickets)) {
          db = nextDb;
          saveDB(db);
          refreshAllViews();
          alert('База данных успешно импортирована.');
        } else {
          alert('Неверная структура JSON.');
        }
      } catch (err) {
        alert('Ошибка чтения JSON: ' + err.message);
      }
    });
  }

  function refreshAllViews() {
    renderHeaderAccountBar();
    renderRulesPage();
    renderTicketsList();
    renderAccountsPage();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, '&#39;');
  }

  refreshAllViews();
})();
