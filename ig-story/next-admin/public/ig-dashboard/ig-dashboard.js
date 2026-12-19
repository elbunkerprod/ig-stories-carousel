/**
 * <ig-dashboard>
 * Dashboard central: métricas manuales de Instagram (CSV), posts del calendario, atribución de ventas, campañas
 * Sin dependencia de Instagram Graph API - todo local/DB
 */
class IgDashboard extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: 'open' });
    this.render();
    this.loadAll();
  }

  async loadAll() {
    await Promise.all([
      this.loadConnections(),
      this.loadManualReciprocity(),
      this.loadPosts(),
      this.loadSales(),
    ]);
  }

  async loadConnections() {
    const el = this.shadowRoot.querySelector('#connections');
    try {
      const [db, mp, tg] = await Promise.allSettled([
        fetch('/api/services').then(r => r.json()),
        fetch('/api/mercadopago-logo').then(r => ({ ok: r.ok })),
        fetch('/api/telegram/status').catch(() => ({ ok: false })).then(r => r.json?.() || { ok: false }),
      ]);

      const renderBadge = (name, result, extra = '') => {
        const ok = result.status === 'fulfilled' && result.value?.ok !== false;
        const data = result.status === 'fulfilled' ? result.value : { error: result.reason?.message };
        return `
          <div class="conn-row ${ok ? 'ok' : 'warn'}">
            <span class="conn-name">${name}</span>
            <span class="conn-status">${ok ? '✅ Conectado' : '❌ Desconectado'}</span>
            ${extra}
            ${!ok && data.error ? `<span class="conn-error" title="${data.error}">(${data.error})</span>` : ''}
          </div>
        `;
      };

      const dbSrc = db.status === 'fulfilled' ? ` (${db.value.source})` : '';
      const mpOk = mp.status === 'fulfilled' && mp.value.ok;

      el.innerHTML = `
        ${renderBadge('Base de Datos (Neon)', db, dbSrc)}
        ${renderBadge('MercadoPago', mp, mpOk ? ' (logo OK)' : ' (sin logo/config)')}
        ${renderBadge('Telegram Bot', tg, '')}
      `;
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error cargando conexiones: ${e.message}</div>`;
    }
  }

  // ===== RECIPROCIDAD MANUAL (CSV) =====
  async loadManualReciprocity() {
    const el = this.shadowRoot.querySelector('#reciprocity');
    const data = this.loadLocalReciprocity();
    const c = data.counts || {};
    const lastSync = data.lastSync ? new Date(data.lastSync).toLocaleString('es-AR') : 'Nunca';
    
    el.innerHTML = `
      <div class="metrics-grid">
        <div class="metric-card">
          <div class="metric-value">${(c.followers || 0).toLocaleString()}</div>
          <div class="metric-label">Seguidores</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${(c.following || 0).toLocaleString()}</div>
          <div class="metric-label">Siguiendo</div>
        </div>
        <div class="metric-card ${c.notFollowingBack > 0 ? 'warn' : ''}">
          <div class="metric-value">${(c.notFollowingBack || 0).toLocaleString()}</div>
          <div class="metric-label">No me siguen</div>
        </div>
        <div class="metric-card ${c.notFollowedBack > 0 ? 'info' : ''}">
          <div class="metric-value">${(c.notFollowedBack || 0).toLocaleString()}</div>
          <div class="metric-label">No los sigo</div>
        </div>
        <div class="metric-card">
          <div class="metric-value">${(c.mutual || 0).toLocaleString()}</div>
          <div class="metric-label">Mutuos</div>
        </div>
      </div>
      <div class="metric-meta">Última actualización: ${lastSync}</div>
      <div class="metric-actions">
        <label class="btn-secondary" style="cursor:pointer;display:inline-flex;align-items:center;gap:8px">
          📥 Subir followers.csv
          <input type="file" accept=".csv" style="display:none" onchange="this.closest('ig-dashboard').handleFollowersCSV(event)">
        </label>
        <label class="btn-secondary" style="cursor:pointer;display:inline-flex;align-items:center;gap:8px">
          📥 Subir following.csv
          <input type="file" accept=".csv" style="display:none" onchange="this.closest('ig-dashboard').handleFollowingCSV(event)">
        </label>
        <button class="btn-main" onclick="this.closest('ig-dashboard').loadManualReciprocity()">🔄 Recalcular</button>
        <button class="btn-secondary" onclick="this.closest('ig-dashboard').openReciprocityDetail()">Ver detalle</button>
      </div>
      <div id="reciprocity-detail" style="display:none;margin-top:16px"></div>
    `;
  }

  loadLocalReciprocity() {
    try {
      const raw = localStorage.getItem('ig-reciprocity-manual');
      if (raw) return JSON.parse(raw);
    } catch {}
    return { followers: {}, following: {}, counts: {}, lastSync: 0 };
  }

  saveLocalReciprocity(data) {
    localStorage.setItem('ig-reciprocity-manual', JSON.stringify(data));
  }

  parseCSV(text) {
    const lines = text.trim().split('\n').filter(l => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const usernameIdx = headers.findIndex(h => h.includes('user') || h === 'username');
    const idIdx = headers.findIndex(h => h === 'id' || h.includes('pk'));
    return lines.slice(1).map(line => {
      const cols = line.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      return {
        username: cols[usernameIdx >= 0 ? usernameIdx : 0] || '',
        id: cols[idIdx >= 0 ? idIdx : 1] || ''
      };
    }).filter(u => u.username);
  }

  async handleFollowersCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    const users = this.parseCSV(text);
    const data = this.loadLocalReciprocity();
    const followers = {};
    for (const u of users) followers[u.id || u.username] = { id: u.id || u.username, username: u.username, followedAt: Date.now() };
    data.followers = followers;
    data.counts = this.computeCounts(data.followers, data.following);
    data.lastSync = Date.now();
    this.saveLocalReciprocity(data);
    this.loadManualReciprocity();
  }

  async handleFollowingCSV(event) {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    const users = this.parseCSV(text);
    const data = this.loadLocalReciprocity();
    const following = {};
    for (const u of users) following[u.id || u.username] = { id: u.id || u.username, username: u.username, followedAt: Date.now() };
    data.following = following;
    data.counts = this.computeCounts(data.followers, data.following);
    data.lastSync = Date.now();
    this.saveLocalReciprocity(data);
    this.loadManualReciprocity();
  }

  computeCounts(followers, following) {
    const followerIds = new Set(Object.keys(followers));
    const followingIds = new Set(Object.keys(following));
    const mutual = Object.values(following).filter(f => followerIds.has(f.id));
    const notFollowingBack = Object.values(following).filter(f => !followerIds.has(f.id));
    const notFollowedBack = Object.values(followers).filter(f => !followingIds.has(f.id));
    return {
      followers: Object.keys(followers).length,
      following: Object.keys(following).length,
      mutual: mutual.length,
      notFollowingBack: notFollowingBack.length,
      notFollowedBack: notFollowedBack.length,
    };
  }

  openReciprocityDetail() {
    const detailEl = this.shadowRoot.querySelector('#reciprocity-detail');
    const data = this.loadLocalReciprocity();
    const tabs = ['mutual', 'notFollowingBack', 'notFollowedBack', 'allFollowing', 'allFollowers'];
    const tabLabels = { mutual: 'Mutuos', notFollowingBack: 'No me siguen', notFollowedBack: 'No los sigo', allFollowing: 'Siguiendo', allFollowers: 'Seguidores' };
    
    const buildList = (tab) => {
      let list = [];
      if (tab === 'mutual') list = data.counts.mutualList || Object.values(data.following).filter(f => data.followers[f.id]);
      else if (tab === 'notFollowingBack') list = data.counts.notFollowingBackList || Object.values(data.following).filter(f => !data.followers[f.id]);
      else if (tab === 'notFollowedBack') list = data.counts.notFollowedBackList || Object.values(data.followers).filter(f => !data.following[f.id]);
      else if (tab === 'allFollowing') list = Object.values(data.following);
      else if (tab === 'allFollowers') list = Object.values(data.followers);
      
      return list.map(u => `
        <tr data-username="${u.username}" style="cursor:pointer;border-bottom:1px solid #222">
          <td style="padding:10px 8px"><a href="https://instagram.com/${u.username}" target="_blank" style="color:#ec4899;text-decoration:none;font-weight:600">@${u.username}</a></td>
          <td style="padding:10px 8px;color:#aaa;font-size:12px">${tabLabels[tab]}</td>
        </tr>
      `).join('');
    };

    detailEl.style.display = 'block';
    detailEl.innerHTML = `
      <div style="display:flex;gap:4px;margin-bottom:12px;border-bottom:1px solid #333;padding-bottom:8px">
        ${tabs.map(t => `<button class="recip-tab ${t === 'mutual' ? 'active' : ''}" data-tab="${t}" style="padding:6px 12px;background:transparent;border:1px solid #333;border-radius:6px;font-size:12px;color:#aaa;cursor:pointer">${tabLabels[t]} (${this.getTabCount(data, t)})</button>`).join('')}
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:13px;max-height:400px;overflow-y:auto;display:block">
        <thead style="position:sticky;top:0;background:#0d0d0f;z-index:1"><tr style="border-bottom:1px solid #333"><th style="padding:8px;text-align:left;color:#888;font-weight:500">@usuario</th><th style="padding:8px;text-align:left;color:#888;font-weight:500">Estado</th></tr></thead>
        <tbody id="recip-tbody">${buildList('mutual')}</tbody>
      </table>
    `;
    
    detailEl.querySelectorAll('.recip-tab').forEach(btn => {
      btn.onclick = () => {
        detailEl.querySelectorAll('.recip-tab').forEach(b => b.classList.toggle('active', b === btn));
        detailEl.querySelector('#recip-tbody').innerHTML = buildList(btn.dataset.tab);
      };
    });
  }

  getTabCount(data, tab) {
    switch(tab) {
      case 'mutual': return data.counts.mutual || 0;
      case 'notFollowingBack': return data.counts.notFollowingBack || 0;
      case 'notFollowedBack': return data.counts.notFollowedBack || 0;
      case 'allFollowing': return data.counts.following || 0;
      case 'allFollowers': return data.counts.followers || 0;
    }
  }

  // ===== POSTS (desde DB) =====
  async loadPosts() {
    const el = this.shadowRoot.querySelector('#posts-stats');
    try {
      const res = await fetch('/api/calendar-events');
      const data = await res.json();
      const events = data.events || [];
      const now = new Date().toISOString().slice(0, 10);
      const past = events.filter(e => e.fecha < now).length;
      const future = events.filter(e => e.fecha >= now).length;
      const published = events.filter(e => e.ig_media_id).length;
      const pending = events.filter(e => !e.ig_media_id && e.fecha < now).length;

      el.innerHTML = `
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-value">${events.length}</div><div class="metric-label">Total posts</div></div>
          <div class="metric-card"><div class="metric-value">${published}</div><div class="metric-label">Publicados (con ig_media_id)</div></div>
          <div class="metric-card"><div class="metric-value">${future}</div><div class="metric-label">Programados</div></div>
          <div class="metric-card ${pending > 0 ? 'warn' : ''}"><div class="metric-value">${pending}</div><div class="metric-label">Pendientes (pasados sin publicar)</div></div>
        </div>
      `;
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error: ${e.message}</div>`;
    }
  }

  // ===== VENTAS / ATRIBUCIÓN (DB real) =====
  async loadSales() {
    const el = this.shadowRoot.querySelector('#sales');
    try {
      const [eventsRes, servicesRes] = await Promise.all([
        fetch('/api/calendar-events').then(r => r.json()).catch(() => ({ events: [] })),
        fetch('/api/services').then(r => r.json()).catch(() => ({ services: [] })),
      ]);
      
      const events = eventsRes.events || [];
      const services = servicesRes.services || [];
      
      const postsWithService = events.filter(e => e.servicio);
      const byService = {};
      for (const e of postsWithService) {
        const svc = e.servicio?.id || e.servicio;
        if (!byService[svc]) byService[svc] = { count: 0, serviceName: e.servicio?.nombre || svc, price: 0 };
        byService[svc].count++;
        // precio base del servicio
        const svcInfo = services.find(s => s.id === svc);
        if (svcInfo) byService[svc].price = svcInfo.precio?.contado || 0;
      }
      
      const now = new Date().toISOString().slice(0, 10);
      const upcoming = events.filter(e => e.fecha >= now && e.servicio).slice(0, 10);
      const past = events.filter(e => e.fecha < now && e.servicio).slice(0, 10);
      
      // Estimación de revenue potencial (posts * precio)
      const potentialRevenue = Object.values(byService).reduce((sum, s) => sum + (s.count * (s.price || 0)), 0);
      
      el.innerHTML = `
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-value">${events.length}</div><div class="metric-label">Total posts en calendario</div></div>
          <div class="metric-card"><div class="metric-value">${postsWithService.length}</div><div class="metric-label">Posts con servicio asociado</div></div>
          <div class="metric-card"><div class="metric-value">${Object.keys(byService).length}</div><div class="metric-label">Servicios distintos promovidos</div></div>
          <div class="metric-card highlight"><div class="metric-value">$${potentialRevenue.toLocaleString()}</div><div class="metric-label">Revenue potencial (estimado)</div></div>
        </div>
        
        <h5>Posts por servicio</h5>
        <table class="data-table">
          <thead><tr><th>Servicio</th><th>Posts</th><th>Precio base</th><th>Potencial</th></tr></thead>
          <tbody>
            ${Object.entries(byService).map(([id, d]) => `
              <tr><td>${d.serviceName}</td><td>${d.count}</td><td>$${(d.price || 0).toLocaleString()}</td><td>$${(d.count * (d.price || 0)).toLocaleString()}</td></tr>
            `).join('') || '<tr><td colspan="4" style="color:#888">Sin datos</td></tr>'}
          </tbody>
        </table>
        
        <h5 style="margin-top:16px">Próximos posts programados</h5>
        <table class="data-table">
          <thead><tr><th>Fecha</th><th>Título</th><th>Servicio</th><th>Estado</th></tr></thead>
          <tbody>
            ${upcoming.map(e => `
              <tr>
                <td>${new Date(e.fecha).toLocaleDateString('es-AR')}</td>
                <td>${e.titulo}</td>
                <td>${e.servicio?.nombre || e.servicio || '-'}</td>
                <td>${e.ig_media_id ? '✅ Publicado' : '⏳ Programado'}</td>
              </tr>
            `).join('') || '<tr><td colspan="4" style="color:#888">Sin posts próximos</td></tr>'}
          </tbody>
        </table>
        
        <h5 style="margin-top:16px">Posts pasados</h5>
        <table class="data-table">
          <thead><tr><th>Fecha</th><th>Título</th><th>Servicio</th><th>Estado</th></tr></thead>
          <tbody>
            ${past.map(e => `
              <tr>
                <td>${new Date(e.fecha).toLocaleDateString('es-AR')}</td>
                <td>${e.titulo}</td>
                <td>${e.servicio?.nombre || e.servicio || '-'}</td>
                <td>${e.ig_media_id ? '✅ Publicado' : '⚠️ No publicado'}</td>
              </tr>
            `).join('') || '<tr><td colspan="4" style="color:#888">Sin posts pasados</td></tr>'}
          </tbody>
        </table>
        
        <details style="margin-top:16px">
          <summary style="cursor:pointer;color:#aaa;font-size:12px">Ver servicios disponibles (${services.length})</summary>
          <table class="data-table" style="margin-top:8px">
            <thead><tr><th>Servicio</th><th>Contado</th><th>Cuotas</th></tr></thead>
            <tbody>
              ${services.map(s => `
                <tr>
                  <td>${s.nombre}</td>
                  <td>$${(s.precio?.contado || 0).toLocaleString()}</td>
                  <td>${s.precio?.cuotas || 1}x $${(s.precio?.cuota || 0).toLocaleString()}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </details>
      `;
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error: ${e.message}</div>`;
    }
  }

  // ===== CAMPAÑAS (localStorage + agenda posts) =====
  async loadServices() {
    try {
      const res = await fetch('/api/services');
      const data = await res.json();
      const services = data.services || [];
      const select = this.shadowRoot.querySelector('select[name="service_id"]');
      if (select) select.innerHTML = services.map(s => `<option value="${s.id}">${s.nombre} - $${s.precio?.contado?.toLocaleString() || 0}</option>`).join('');
    } catch (e) {
      console.error('Error loading services:', e);
    }
  }

  async createCampaign(e) {
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const resultEl = this.shadowRoot.querySelector('#campaign-result');
    
    try {
      const posts = data.posts.split('\n')
        .map(l => l.trim())
        .filter(l => l)
        .map(l => {
          const [date, caption, type] = l.split('|').map(s => s.trim());
          return { scheduled_at: `${date}T18:00:00-03:00`, caption, tipo: type || 'custom' };
        });
      
      const campaign = {
        name: data.name,
        service_id: data.service_id,
        start_date: data.start_date,
        end_date: data.end_date,
        posts,
        utm_campaign: data.name.toLowerCase().replace(/\s+/g, '-'),
        created_at: new Date().toISOString(),
      };
      
      const campaigns = JSON.parse(localStorage.getItem('ig-campaigns') || '[]');
      campaigns.push(campaign);
      localStorage.setItem('ig-campaigns', JSON.stringify(campaigns));
      
      // Schedule each post via calendar API (guarda en localStorage del calendar)
      for (const post of posts) {
        // El calendario usa localStorage 'ig-calendar:custom-events'
        const customEvents = JSON.parse(localStorage.getItem('ig-calendar:custom-events') || '[]');
        customEvents.push({
          id: `campaign-${campaign.utm_campaign}-${post.scheduled_at}-${Math.random().toString(36).slice(2,8)}`,
          scheduled_at: post.scheduled_at,
          tipo: post.tipo?.toLowerCase() || 'custom',
          titulo: data.name,
          caption: `${post.caption}\n\n#elbunkerprod #${campaign.utm_campaign}`,
          servicio: data.service_id,
          off: 0,
          estado: 'programado',
          media_url: '',
          ig_media_id: null,
        });
        localStorage.setItem('ig-calendar:custom-events', JSON.stringify(customEvents));
      }
      
      // Disparar render del calendario si está abierto
      window.dispatchEvent(new StorageEvent('storage', { key: 'ig-calendar:custom-events' }));
      
      resultEl.innerHTML = `<div style="padding:12px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);border-radius:8px;color:#4ade80">✅ Campaña "${data.name}" creada con ${posts.length} posts programados. UTM: ${campaign.utm_campaign}</div>`;
      form.reset();
    } catch (err) {
      resultEl.innerHTML = `<div style="padding:12px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);border-radius:8px;color:#f87171">❌ Error: ${err.message}</div>`;
    }
  }

  render() {
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; background:#070707; color:#fafafa; font-family:system-ui,sans-serif; min-height:100vh }
        .container { max-width:1100px; margin:0 auto; padding:24px }
        h1 { font-family:"VertigoFLF",sans-serif; font-size:32px; margin:0 0 8px }
        .subtitle { color:#888; margin-bottom:24px }
        
        .section { background:#0d0d0f; border:1px solid rgba(255,255,255,.08); border-radius:16px; padding:20px; margin-bottom:20px }
        .section h2 { margin:0 0 16px; font-size:18px; display:flex; align-items:center; gap:10px }
        
        .metrics-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px }
        .metric-card { background:rgba(255,255,255,.02); border:1px solid rgba(255,255,255,.06); border-radius:12px; padding:16px; text-align:center }
        .metric-card.warn { border-color:rgba(248,113,113,.4) }
        .metric-card.info { border-color:rgba(90,169,255,.4) }
        .metric-card.highlight { border-color:rgba(34,197,94,.4); background:rgba(34,197,94,.05) }
        .metric-value { font-size:28px; font-weight:700; line-height:1.2 }
        .metric-label { font-size:12px; color:#888; margin-top:4px }
        .metric-meta { font-size:12px; color:#666; margin:12px 0 }
        .metric-actions { display:flex; gap:8px; flex-wrap:wrap }
        
        .conn-row { display:flex; align-items:center; gap:12px; padding:10px; background:rgba(255,255,255,.02); border-radius:8px; margin-bottom:8px }
        .conn-row.ok { border-left:3px solid #22c55e }
        .conn-row.warn { border-left:3px solid #f87171 }
        .conn-name { min-width:180px; font-weight:500 }
        .conn-status { font-size:13px }
        .conn-error { font-size:11px; color:#888; font-family:monospace }
        
        .btn-main, .btn-secondary { padding:10px 16px; border-radius:8px; font-weight:600; font-size:13px; cursor:pointer; border:1px solid transparent; display:inline-flex; align-items:center; gap:8px }
        .btn-main { background:#ec4899; color:#fff }
        .btn-main:hover { background:#db2777 }
        .btn-secondary { background:#1a1a1a; border-color:#333; color:#fff }
        .btn-secondary:hover { background:#2a2a2a }
        .btn-secondary input { display:none }
        
        .data-table { width:100%; border-collapse:collapse; font-size:13px; margin-top:8px }
        .data-table th, .data-table td { padding:8px 12px; text-align:left; border-bottom:1px solid #222 }
        .data-table th { color:#888; font-weight:500; font-size:11px; text-transform:uppercase }
        .data-table tr:hover td { background:rgba(255,255,255,.02) }
        
        .campaign-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:12px; margin-top:12px }
        .campaign-form .full { grid-column:1/-1 }
        .campaign-form input, .campaign-form select, .campaign-form textarea { width:100%; padding:10px 12px; background:#1a1a1a; border:1px solid #333; border-radius:8px; color:#fff; font-family:inherit; font-size:13px }
        .campaign-form label { font-size:12px; color:#888; margin-bottom:4px; display:block }
        
        .recip-tab { padding:6px 12px; background:transparent; border:1px solid #333; border-radius:6px; font-size:12px; color:#aaa; cursor:pointer; transition:.15s }
        .recip-tab:hover { border-color:#555; color:#fff }
        .recip-tab.active { background:#ec4899; border-color:#ec4899; color:#fff }
      </style>
      <div class="container">
        <h1>Dashboard El Búnker</h1>
        <p class="subtitle">Métricas manuales de Instagram (CSV), posts del calendario, atribución de ventas y campañas</p>
        
        <!-- Conexiones -->
        <section class="section">
          <h2>🔌 Estado de conexiones</h2>
          <div id="connections">Cargando...</div>
        </section>
        
        <!-- Reciprocidad Manual (CSV) -->
        <section class="section">
          <h2>📈 Crecimiento Instagram <span style="font-size:12px;color:#888;font-weight:400">(datos manuales CSV)</span></h2>
          <div id="reciprocity">Cargando...</div>
        </section>
        
        <!-- Posts stats -->
        <section class="section">
          <h2>📅 Posts del calendario</h2>
          <div id="posts-stats">Cargando...</div>
        </section>
        
        <!-- Ventas / Atribución -->
        <section class="section">
          <h2>💰 Atribución de ventas (estimada)</h2>
          <div id="sales">Cargando...</div>
        </section>
        
        <!-- Crear campaña -->
        <section class="section">
          <h2>🚀 Nueva campaña</h2>
          <p style="color:#888;font-size:13px;margin-bottom:12px">Programa posts coordinados con tracking UTM para atribución de ventas</p>
          <form class="campaign-form" id="campaign-form">
            <div>
              <label>Nombre de campaña</label>
              <input type="text" name="name" placeholder="ej: Lanzamiento Beat Pack Agosto" required>
            </div>
            <div>
              <label>Servicio principal</label>
              <select name="service_id" required>
                <option value="">Cargando...</option>
              </select>
            </div>
            <div>
              <label>Fecha inicio</label>
              <input type="date" name="start_date" required>
            </div>
            <div>
              <label>Fecha fin</label>
              <input type="date" name="end_date" required>
            </div>
            <div class="full">
              <label>Posts a programar (uno por línea: fecha | caption | tipo)</label>
              <textarea name="posts" rows="6" placeholder="2026-08-15 | Nuevo beat drop 🔥 | REELS
2026-08-18 | Detrás de cámaras del pack | STORY
2026-08-21 | Testimonio cliente | CAROUSEL"></textarea>
            </div>
            <div class="full">
              <button type="submit" class="btn-main">Crear campaña y programar posts</button>
            </div>
          </form>
          <div id="campaign-result" style="margin-top:12px"></div>
        </section>
      </div>
    `;
    
    this.loadServices();
    this.shadowRoot.querySelector('#campaign-form').addEventListener('submit', (e) => this.createCampaign(e));
  }
}

customElements.define('ig-dashboard', IgDashboard);