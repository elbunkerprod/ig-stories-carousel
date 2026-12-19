/**
 * <ig-dashboard>
 * Dashboard central: estado de conexiones, métricas de crecimiento, atribución de ventas, campañas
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
      this.loadReciprocity(),
      this.loadPosts(),
      this.loadSales(),
    ]);
  }

  async loadConnections() {
    const el = this.shadowRoot.querySelector('#connections');
    try {
      const [ig, db, mp, tg] = await Promise.allSettled([
        fetch('/api/ig/status').then(r => r.json()),
        fetch('/api/services').then(r => r.json()),
        fetch('/api/mercadopago-logo').then(r => ({ ok: r.ok })),
        fetch('/api/telegram/status').catch(() => ({ ok: false })).then(r => r.json?.() || { ok: false }),
      ]);

      const renderBadge = (name, result, extra = '') => {
        const ok = result.status === 'fulfilled' && result.value?.connected !== false && result.value?.ok !== false;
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

      const igUser = ig.status === 'fulfilled' && ig.value?.connected ? `@${ig.value.igUsername} (${ig.value.followers?.toLocaleString()} seg)` : '';
      const dbSrc = db.status === 'fulfilled' ? ` (${db.value.source})` : '';
      const mpOk = mp.status === 'fulfilled' && mp.value.ok;

      el.innerHTML = `
        ${renderBadge('Instagram Graph API', ig, igUser)}
        ${renderBadge('Base de Datos (Neon)', db, dbSrc)}
        ${renderBadge('MercadoPago', mp, mpOk ? ' (logo OK)' : ' (sin logo/config)')}
        ${renderBadge('Telegram Bot', tg, '')}
      `;
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error cargando conexiones: ${e.message}</div>`;
    }
  }

  async loadReciprocity() {
    const el = this.shadowRoot.querySelector('#reciprocity');
    try {
      const res = await fetch('/api/ig/reciprocity');
      const data = await res.json();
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
        <div class="metric-meta">Última sync: ${lastSync}</div>
        <div class="metric-actions">
          <button class="btn-main" onclick="this.closest('ig-dashboard').loadReciprocity()">🔄 Sincronizar ahora</button>
          <button class="btn-secondary" onclick="this.closest('ig-dashboard').openReciprocityPanel()">Ver detalle</button>
        </div>
      `;
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error: ${e.message}</div>`;
    }
  }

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

  async loadSales() {
    const el = this.shadowRoot.querySelector('#sales');
    try {
      // Try to fetch from a sales/orders endpoint if it exists
      const res = await fetch('/api/sales/summary').catch(() => null);
      if (res?.ok) {
        const data = await res.json();
        el.innerHTML = this.renderSales(data);
      } else {
        // No sales endpoint yet - show setup guide
        el.innerHTML = `
          <div class="setup-card">
            <h4>📊 Atribución de ventas</h4>
            <p>No hay endpoint de ventas configurado aún.</p>
            <h5>Para activar:</h5>
            <ol>
              <li>Crear tabla <code>bunker.orders</code> en Neon (ver SQL abajo)</li>
              <li>Configurar webhook MercadoPago → <code>/api/mercadopago/webhook</code></li>
              <li>Agregar UTM a links de Instagram: <code>?utm_source=instagram&utm_medium=post&utm_campaign={post_id}</code></li>
              <li>Crear endpoint <code>/api/sales/summary</code> que una orders + posts por UTM/campaign</li>
            </ol>
            <details>
              <summary>SQL para tabla orders</summary>
              <pre><code>CREATE TABLE bunker.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT, -- MP payment_id
  service_slug TEXT REFERENCES bunker.service_catalog(slug),
  amount_ars INT,
  status TEXT, -- pending, approved, rejected, refunded
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  utm_content TEXT,
  customer_email TEXT,
  customer_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  approved_at TIMESTAMPTZ
);

CREATE INDEX ON bunker.orders (utm_campaign);
CREATE INDEX ON bunker.orders (created_at);</code></pre>
            </details>
          </div>
        `;
      }
    } catch (e) {
      el.innerHTML = `<div class="conn-error">Error: ${e.message}</div>`;
    }
  }

  renderSales(data) {
    const { totalRevenue, byPost, byService, recent } = data;
    return `
      <div class="metrics-grid">
        <div class="metric-card highlight"><div class="metric-value">$${(totalRevenue || 0).toLocaleString()}</div><div class="metric-label">Revenue total</div></div>
        <div class="metric-card"><div class="metric-value">${(byPost?.length || 0)}</div><div class="metric-label">Posts con ventas</div></div>
        <div class="metric-card"><div class="metric-value">${(byService?.length || 0)}</div><div class="metric-label">Servicios vendidos</div></div>
      </div>
      <h5>Top posts por ventas</h5>
      <table class="data-table">
        <thead><tr><th>Post</th><th>Fecha</th><th>Servicio</th><th>Ventas</th><th>Revenue</th></tr></thead>
        <tbody>
          ${(byPost || []).slice(0, 10).map(p => `
            <tr><td>${p.postTitle}</td><td>${p.date}</td><td>${p.service}</td><td>${p.sales}</td><td>$${p.revenue.toLocaleString()}</td></tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  openReciprocityPanel() {
    // Delegate to calendar's panel if available
    const cal = document.querySelector('ig-calendar');
    if (cal && cal._showIGPanel) cal._showIGPanel();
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
        
        .setup-card { padding:16px; background:rgba(236,72,153,.05); border:1px solid rgba(236,72,153,.2); border-radius:12px }
        .setup-card h4 { margin:0 0 8px; color:#ec4899 }
        .setup-card h5 { margin:16px 0 8px; font-size:13px }
        .setup-card ol { margin:8px 0; padding-left:20px; font-size:13px; line-height:1.8 }
        .setup-card code { background:#1a1a1a; padding:2px 6px; border-radius:4px; font-size:12px }
        .setup-card pre { background:#090909; padding:12px; border-radius:8px; overflow:auto; font-size:11px; line-height:1.5 }
        .setup-card details { margin-top:12px }
        .setup-card summary { cursor:pointer; color:#aaa; font-size:12px }
        
        .btn-main, .btn-secondary { padding:10px 16px; border-radius:8px; font-weight:600; font-size:13px; cursor:pointer; border:1px solid transparent }
        .btn-main { background:#ec4899; color:#fff }
        .btn-main:hover { background:#db2777 }
        .btn-secondary { background:#1a1a1a; border-color:#333; color:#fff }
        .btn-secondary:hover { background:#2a2a2a }
        
        .data-table { width:100%; border-collapse:collapse; font-size:13px; margin-top:8px }
        .data-table th, .data-table td { padding:8px 12px; text-align:left; border-bottom:1px solid #222 }
        .data-table th { color:#888; font-weight:500; font-size:11px; text-transform:uppercase }
        .data-table tr:hover td { background:rgba(255,255,255,.02) }
        
        .campaign-form { display:grid; grid-template-columns:repeat(auto-fit,minmax(250px,1fr)); gap:12px; margin-top:12px }
        .campaign-form .full { grid-column:1/-1 }
        .campaign-form input, .campaign-form select, .campaign-form textarea { width:100%; padding:10px 12px; background:#1a1a1a; border:1px solid #333; border-radius:8px; color:#fff; font-family:inherit; font-size:13px }
        .campaign-form label { font-size:12px; color:#888; margin-bottom:4px; display:block }
      </style>
      <div class="container">
        <h1>Dashboard El Búnker</h1>
        <p class="subtitle">Estado de integraciones, métricas de Instagram, atribución de ventas y campañas</p>
        
        <!-- Conexiones -->
        <section class="section">
          <h2>🔌 Estado de conexiones</h2>
          <div id="connections">Cargando...</div>
        </section>
        
        <!-- Reciprocity / Seguidores -->
        <section class="section">
          <h2>📈 Crecimiento Instagram</h2>
          <div id="reciprocity">Cargando...</div>
        </section>
        
        <!-- Posts stats -->
        <section class="section">
          <h2>📅 Posts del calendario</h2>
          <div id="posts-stats">Cargando...</div>
        </section>
        
        <!-- Ventas / Atribución -->
        <section class="section">
          <h2>💰 Atribución de ventas</h2>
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
    
    // Load services into select
    this.loadServices();
    
    // Form submit
    this.shadowRoot.querySelector('#campaign-form').addEventListener('submit', (e) => this.createCampaign(e));
  }

  async loadServices() {
    try {
      const res = await fetch('/api/services');
      const data = await res.json();
      const services = data.services || [];
      const select = this.shadowRoot.querySelector('select[name="service_id"]');
      select.innerHTML = services.map(s => `<option value="${s.id}">${s.nombre} - $${s.precio.toLocaleString()}</option>`).join('');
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
      // Parse posts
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
      
      // Save to localStorage for now (later: DB table)
      const campaigns = JSON.parse(localStorage.getItem('ig-campaigns') || '[]');
      campaigns.push(campaign);
      localStorage.setItem('ig-campaigns', JSON.stringify(campaigns));
      
      // Also schedule each post in calendar
      for (const post of posts) {
        await fetch('/api/ig/schedule', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...post,
            mediaType: post.tipo === 'REELS' ? 'VIDEO' : 'IMAGE',
            imageUrl: '', // TODO: user must fill
            caption: `${post.caption}\n\n#elbunkerprod #${campaign.utm_campaign}`,
            scheduledAt: post.scheduled_at,
          }),
        });
      }
      
      resultEl.innerHTML = `<div style="padding:12px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);border-radius:8px;color:#4ade80">✅ Campaña "${data.name}" creada con ${posts.length} posts programados. UTM: ${campaign.utm_campaign}</div>`;
      form.reset();
    } catch (err) {
      resultEl.innerHTML = `<div style="padding:12px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);border-radius:8px;color:#f87171">❌ Error: ${err.message}</div>`;
    }
  }
}

customElements.define('ig-dashboard', IgDashboard);