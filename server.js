const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '25mb' }));

// Claves públicas de estado sincronizadas del sistema Liberty Wear
const ALLOWED_KEYS = new Set([
  'liberty_wear_products',
  'crm_leads',
  'liberty_wear_clientes',
  'presupuestos',
  'liberty_wear_pedidos_control',
  'liberty_wear_deleted_orders_refs',
  'liberty_wear_order_notes',
  'liberty_wear_users',
  'liberty_wear_team_tasks',
  'liberty_wear_team_chat',
  'liberty_wear_activity_feed',
  'ventas',
  'liberty_wear_tercerizados_seeded_v1'
]);

// Clave interna privada en la Base de Datos para la Contraseña Maestra (nunca se envía en GET /api/state)
const MASTER_PASSWORD_DB_KEY = 'liberty_wear_master_password_secret';
const DEFAULT_MASTER_PASSWORD = process.env.MASTER_PASSWORD || 'LIBERTY2026';

// Configuración de Base de Datos PostgreSQL (Railway provee DATABASE_URL automáticamente)
let pool = null;
const LOCAL_FALLBACK_FILE = path.join(__dirname, 'data_store.json');

if (process.env.DATABASE_URL) {
  const isLocalDb =
    process.env.DATABASE_URL.includes('localhost') ||
    process.env.DATABASE_URL.includes('127.0.0.1');

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocalDb ? false : { rejectUnauthorized: false }
  });
}

async function initDatabase() {
  if (!pool) {
    console.log('ℹ️ Sin DATABASE_URL: usando almacenamiento local en data_store.json');
    return;
  }
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS liberty_wear_store (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS portal_pedidos (
        pedido_id TEXT PRIMARY KEY,
        token_publico TEXT UNIQUE NOT NULL,
        portal_activo BOOLEAN NOT NULL DEFAULT TRUE,
        estado_carga_cliente TEXT NOT NULL DEFAULT 'Pendiente',
        presupuesto_id TEXT,
        datos_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pedido_items_detalle (
        id TEXT PRIMARY KEY,
        pedido_id TEXT NOT NULL,
        producto_id TEXT,
        talle TEXT,
        nombre_estampa TEXT,
        numero_dorsal TEXT,
        notas TEXT,
        precio_unitario NUMERIC NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pedido_pagos_cliente (
        id TEXT PRIMARY KEY,
        pedido_id TEXT NOT NULL,
        monto NUMERIC NOT NULL DEFAULT 0,
        medio_pago TEXT,
        titular_cuenta TEXT,
        fecha_pago TEXT,
        comprobante_url TEXT,
        estado_verificacion TEXT NOT NULL DEFAULT 'Pendiente de revisión',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`ALTER TABLE portal_pedidos ADD COLUMN IF NOT EXISTS edicion_habilitada BOOLEAN NOT NULL DEFAULT FALSE;`);
    await pool.query(`ALTER TABLE portal_pedidos ADD COLUMN IF NOT EXISTS edicion_item_id TEXT DEFAULT '';`);
    await pool.query(`ALTER TABLE portal_pedidos ADD COLUMN IF NOT EXISTS confirmado_at TIMESTAMPTZ;`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS portal_edit_requests (
        id TEXT PRIMARY KEY,
        pedido_id TEXT NOT NULL,
        item_id TEXT DEFAULT '',
        item_label TEXT DEFAULT '',
        mensaje TEXT NOT NULL,
        estado TEXT NOT NULL DEFAULT 'Pendiente',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await pool.query(`ALTER TABLE portal_edit_requests ADD COLUMN IF NOT EXISTS item_id TEXT DEFAULT '';`);
    await pool.query(`ALTER TABLE portal_edit_requests ADD COLUMN IF NOT EXISTS item_label TEXT DEFAULT '';`);
    console.log('✅ Tablas PostgreSQL verificadas y listas (store + portal autogestión).');
  } catch (err) {
    console.error('❌ Error al inicializar la tabla en PostgreSQL:', err.message);
  }
}

function readLocalFallback() {
  try {
    if (fs.existsSync(LOCAL_FALLBACK_FILE)) {
      return JSON.parse(fs.readFileSync(LOCAL_FALLBACK_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Error leyendo fallback local:', e.message);
  }
  return {};
}

function writeLocalFallback(dataObj) {
  try {
    fs.writeFileSync(LOCAL_FALLBACK_FILE, JSON.stringify(dataObj, null, 2), 'utf8');
  } catch (e) {
    console.error('Error guardando fallback local:', e.message);
  }
}

// Obtiene la Contraseña Maestra vigente (prioriza la variable de entorno MASTER_PASSWORD de Railway)
async function getEffectiveMasterPassword() {
  if (process.env.MASTER_PASSWORD && String(process.env.MASTER_PASSWORD).trim() !== '') {
    return String(process.env.MASTER_PASSWORD).trim();
  }
  try {
    if (pool) {
      const res = await pool.query('SELECT value FROM liberty_wear_store WHERE key = $1', [MASTER_PASSWORD_DB_KEY]);
      if (res.rows.length > 0 && res.rows[0].value && res.rows[0].value.secret) {
        return String(res.rows[0].value.secret);
      }
    } else {
      const localData = readLocalFallback();
      if (localData[MASTER_PASSWORD_DB_KEY] && localData[MASTER_PASSWORD_DB_KEY].secret) {
        return String(localData[MASTER_PASSWORD_DB_KEY].secret);
      }
    }
  } catch (e) {}
  return DEFAULT_MASTER_PASSWORD;
}

// Endpoint para verificar la Contraseña Maestra de forma segura en el servidor (sin exponerla al navegador)
app.post('/api/verify-master-password', async (req, res) => {
  try {
    const candidate = req.body && req.body.masterPassword !== undefined ? String(req.body.masterPassword) : '';
    const effective = await getEffectiveMasterPassword();
    const isValid = Boolean(candidate && candidate === effective);
    return res.json({
      ok: true,
      valid: isValid,
      managedByRailwayEnv: Boolean(process.env.MASTER_PASSWORD && String(process.env.MASTER_PASSWORD).trim() !== '')
    });
  } catch (err) {
    return res.status(500).json({ ok: false, valid: false, error: err.message });
  }
});

// Endpoint para cambiar la Contraseña Maestra (si no está fijada por variable de entorno en Railway)
app.post('/api/change-master-password', async (req, res) => {
  try {
    if (process.env.MASTER_PASSWORD && String(process.env.MASTER_PASSWORD).trim() !== '') {
      return res.status(400).json({
        ok: false,
        error: 'La Contraseña Maestra está alojada y protegida en las Variables de Railway (MASTER_PASSWORD). Para cambiarla, modificala directamente desde el panel Variables de tu proyecto en Railway.'
      });
    }

    const currentPassword = req.body && req.body.currentMasterPassword ? String(req.body.currentMasterPassword) : '';
    const newPassword = req.body && req.body.newMasterPassword ? String(req.body.newMasterPassword).trim() : '';

    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ ok: false, error: 'La nueva Contraseña Maestra debe tener al menos 4 caracteres.' });
    }

    const effective = await getEffectiveMasterPassword();
    if (currentPassword !== effective) {
      return res.status(403).json({ ok: false, error: 'La Contraseña Maestra actual ingresada es incorrecta.' });
    }

    if (pool) {
      await pool.query(
        `INSERT INTO liberty_wear_store (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key)
         DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [MASTER_PASSWORD_DB_KEY, JSON.stringify({ secret: newPassword })]
      );
    } else {
      const current = readLocalFallback();
      current[MASTER_PASSWORD_DB_KEY] = { secret: newPassword };
      writeLocalFallback(current);
    }

    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Endpoint de estado / salud del servidor y base de datos
app.get('/api/health', async (req, res) => {
  if (!pool) {
    return res.json({ ok: true, mode: 'local_file', databaseConnected: false });
  }
  try {
    await pool.query('SELECT 1');
    return res.json({ ok: true, mode: 'postgresql', databaseConnected: true });
  } catch (err) {
    return res.status(500).json({ ok: false, mode: 'postgresql', databaseConnected: false, error: err.message });
  }
});

// Obtener todo el estado almacenado en la Base de Datos (excluyendo la clave privada de Contraseña Maestra)
app.get('/api/state', async (req, res) => {
  try {
    if (pool) {
      const result = await pool.query('SELECT key, value, updated_at FROM liberty_wear_store WHERE key != $1', [MASTER_PASSWORD_DB_KEY]);
      const data = {};
      let latestUpdate = null;
      for (const row of result.rows) {
        if (ALLOWED_KEYS.has(row.key)) {
          data[row.key] = row.value;
          if (!latestUpdate || new Date(row.updated_at) > new Date(latestUpdate)) {
            latestUpdate = row.updated_at;
          }
        }
      }
      return res.json({ ok: true, mode: 'postgresql', updatedAt: latestUpdate, data });
    } else {
      const raw = readLocalFallback();
      const data = {};
      for (const k of Object.keys(raw)) {
        if (ALLOWED_KEYS.has(k)) data[k] = raw[k];
      }
      return res.json({ ok: true, mode: 'local_file', updatedAt: new Date().toISOString(), data });
    }
  } catch (err) {
    console.error('Error en GET /api/state:', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Guardar / actualizar una o múltiples claves en la Base de Datos
app.post('/api/state', async (req, res) => {
  const payload = req.body && req.body.data ? req.body.data : req.body;
  if (!payload || typeof payload !== 'object') {
    return res.status(400).json({ ok: false, error: 'Formato de datos inválido' });
  }

  const entries = Object.entries(payload).filter(([k]) => ALLOWED_KEYS.has(k));
  if (entries.length === 0) {
    return res.json({ ok: true, savedKeys: [] });
  }

  // Protección anti-sobrescritura accidental con los 2 clientes de demostración (lead_001 y lead_002)
  function isDemoSampleLeadsOnly(arr) {
    if (!Array.isArray(arr) || arr.length === 0 || arr.length > 2) return false;
    return arr.every(item => item && (item.id === 'lead_001' || item.id === 'lead_002'));
  }

  function isDemoSampleBudgetsOnly(arr) {
    if (!Array.isArray(arr) || arr.length === 0 || arr.length > 2) return false;
    return arr.every(item => item && (item.id === 'pres_sample_001' || item.id === 'pres_sample_002'));
  }

  try {
    if (pool) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const existingRes = await client.query('SELECT key, value FROM liberty_wear_store WHERE key IN ($1, $2, $3)', ['crm_leads', 'liberty_wear_clientes', 'presupuestos']);
        const existingMap = {};
        for (const r of existingRes.rows) existingMap[r.key] = r.value;

        for (const [key, value] of entries) {
          if ((key === 'crm_leads' || key === 'liberty_wear_clientes') && isDemoSampleLeadsOnly(value)) {
            const prev = existingMap[key];
            if (Array.isArray(prev) && prev.length > 0 && !isDemoSampleLeadsOnly(prev)) {
              continue;
            }
          }
          if (key === 'presupuestos' && isDemoSampleBudgetsOnly(value)) {
            const prev = existingMap[key];
            if (Array.isArray(prev) && prev.length > 0 && !isDemoSampleBudgetsOnly(prev)) {
              continue;
            }
          }
          await client.query(
            `INSERT INTO liberty_wear_store (key, value, updated_at)
             VALUES ($1, $2::jsonb, NOW())
             ON CONFLICT (key)
             DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
            [key, JSON.stringify(value)]
          );
        }
        await client.query('COMMIT');
      } catch (txErr) {
        await client.query('ROLLBACK');
        throw txErr;
      } finally {
        client.release();
      }
      return res.json({ ok: true, mode: 'postgresql', savedKeys: entries.map(([k]) => k) });
    } else {
      const current = readLocalFallback();
      for (const [key, value] of entries) {
        if ((key === 'crm_leads' || key === 'liberty_wear_clientes') && isDemoSampleLeadsOnly(value)) {
          const prev = current[key];
          if (Array.isArray(prev) && prev.length > 0 && !isDemoSampleLeadsOnly(prev)) {
            continue;
          }
        }
        if (key === 'presupuestos' && isDemoSampleBudgetsOnly(value)) {
          const prev = current[key];
          if (Array.isArray(prev) && prev.length > 0 && !isDemoSampleBudgetsOnly(prev)) {
            continue;
          }
        }
        current[key] = value;
      }
      writeLocalFallback(current);
      return res.json({ ok: true, mode: 'local_file', savedKeys: entries.map(([k]) => k) });
    }
  } catch (err) {
    console.error('Error en POST /api/state:', err.message);
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// ============================================================
// PORTAL AUTOGESTIÓN DE CLIENTES (TALLES Y PAGOS)
// ============================================================
function generateSecureToken() {
  return crypto.randomBytes(12).toString('hex');
}

function getLocalPortalStore() {
  const raw = readLocalFallback();
  if (!raw._portal) {
    raw._portal = { pedidos: {}, items: [], pagos: [] };
  }
  return { raw, portal: raw._portal };
}

async function pushPortalActivityNotification(title, message, targetSection = 'ordersControlSection') {
  const now = new Date();
  const timeLabel = now.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const newEv = {
    id: 'act_portal_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
    actorId: 'PORTAL_CLIENTE',
    actorName: 'Portal Cliente',
    actorUsername: 'cliente',
    title,
    message,
    targetSection,
    timeLabel,
    createdAt: now.toISOString()
  };

  try {
    if (pool) {
      const res = await pool.query('SELECT value FROM liberty_wear_store WHERE key = $1', ['liberty_wear_activity_feed']);
      const feed = (res.rows.length > 0 && Array.isArray(res.rows[0].value)) ? res.rows[0].value : [];
      feed.unshift(newEv);
      const trimmed = feed.slice(0, 35);
      await pool.query(
        `INSERT INTO liberty_wear_store (key, value, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key)
         DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        ['liberty_wear_activity_feed', JSON.stringify(trimmed)]
      );
    } else {
      const raw = readLocalFallback();
      const feed = Array.isArray(raw.liberty_wear_activity_feed) ? raw.liberty_wear_activity_feed : [];
      feed.unshift(newEv);
      raw.liberty_wear_activity_feed = feed.slice(0, 35);
      writeLocalFallback(raw);
    }
  } catch (e) {
    console.error('Error registrando notificación del portal:', e.message);
  }
}

// Generar o recuperar link público único para un Pedido o Presupuesto
app.post('/api/portal/link', async (req, res) => {
  try {
    const body = req.body || {};
    const pedidoId = String(body.pedidoId || body.budgetId || '').trim();
    if (!pedidoId) {
      return res.status(400).json({ ok: false, error: 'Falta pedidoId o budgetId' });
    }
    const snapshot = body.snapshot || {};

    if (pool) {
      const existing = await pool.query('SELECT * FROM portal_pedidos WHERE pedido_id = $1', [pedidoId]);
      let row;
      if (existing.rows.length > 0) {
        const upd = await pool.query(
          `UPDATE portal_pedidos
           SET datos_snapshot = $2::jsonb,
               presupuesto_id = COALESCE($3, presupuesto_id),
               updated_at = NOW()
           WHERE pedido_id = $1
           RETURNING *`,
          [pedidoId, JSON.stringify(snapshot), body.budgetId || null]
        );
        row = upd.rows[0];
      } else {
        const token = generateSecureToken();
        const ins = await pool.query(
          `INSERT INTO portal_pedidos (pedido_id, token_publico, portal_activo, estado_carga_cliente, presupuesto_id, datos_snapshot, updated_at)
           VALUES ($1, $2, TRUE, 'Pendiente', $3, $4::jsonb, NOW())
           RETURNING *`,
          [pedidoId, token, body.budgetId || null, JSON.stringify(snapshot)]
        );
        row = ins.rows[0];
      }
      return res.json({
        ok: true,
        token: row.token_publico,
        portalPath: `/portal/${row.token_publico}`,
        portal_activo: row.portal_activo,
        estado_carga_cliente: row.estado_carga_cliente
      });
    } else {
      const { raw, portal } = getLocalPortalStore();
      if (!portal.pedidos[pedidoId]) {
        portal.pedidos[pedidoId] = {
          pedido_id: pedidoId,
          token_publico: generateSecureToken(),
          portal_activo: true,
          estado_carga_cliente: 'Pendiente',
          presupuesto_id: body.budgetId || null,
          datos_snapshot: snapshot,
          updated_at: new Date().toISOString()
        };
      } else {
        portal.pedidos[pedidoId].datos_snapshot = snapshot;
        portal.pedidos[pedidoId].updated_at = new Date().toISOString();
      }
      writeLocalFallback(raw);
      const row = portal.pedidos[pedidoId];
      return res.json({
        ok: true,
        token: row.token_publico,
        portalPath: `/portal/${row.token_publico}`,
        portal_activo: row.portal_activo,
        estado_carga_cliente: row.estado_carga_cliente
      });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Obtener mapa de estados de todos los portales para el CRM
app.get('/api/portal/admin/states', async (req, res) => {
  try {
    const states = {};
    if (pool) {
      const portals = await pool.query('SELECT pedido_id, token_publico, portal_activo, estado_carga_cliente, edicion_habilitada, presupuesto_id, datos_snapshot, updated_at FROM portal_pedidos ORDER BY updated_at DESC');
      const itemsRows = await pool.query('SELECT pedido_id, talle FROM pedido_items_detalle');
      const payRows = await pool.query('SELECT pedido_id, monto, estado_verificacion FROM pedido_pagos_cliente');
      const editReqRows = await pool.query(`SELECT pedido_id, COUNT(*) FILTER (WHERE estado = 'Pendiente')::int AS cnt FROM portal_edit_requests GROUP BY pedido_id`);

      const editReqMap = {};
      for (const r of editReqRows.rows) editReqMap[r.pedido_id] = r.cnt;

      const itemCountMap = {};
      const sizeSummaryMap = {};
      for (const r of itemsRows.rows) {
        itemCountMap[r.pedido_id] = (itemCountMap[r.pedido_id] || 0) + 1;
        if (!sizeSummaryMap[r.pedido_id]) sizeSummaryMap[r.pedido_id] = {};
        const t = (r.talle || 'S/T').trim();
        sizeSummaryMap[r.pedido_id][t] = (sizeSummaryMap[r.pedido_id][t] || 0) + 1;
      }

      const payStatsMap = {};
      for (const r of payRows.rows) {
        if (!payStatsMap[r.pedido_id]) payStatsMap[r.pedido_id] = { total_cnt: 0, pending_cnt: 0, total_monto: 0, approved_monto: 0 };
        payStatsMap[r.pedido_id].total_cnt += 1;
        const m = Number(r.monto || 0);
        payStatsMap[r.pedido_id].total_monto += m;
        if (r.estado_verificacion === 'Pendiente de revisión') payStatsMap[r.pedido_id].pending_cnt += 1;
        if (r.estado_verificacion === 'Aprobado') payStatsMap[r.pedido_id].approved_monto += m;
      }

      for (const p of portals.rows) {
        const ps = payStatsMap[p.pedido_id] || { total_cnt: 0, pending_cnt: 0, total_monto: 0, approved_monto: 0 };
        states[p.pedido_id] = {
          pedido_id: p.pedido_id,
          presupuesto_id: p.presupuesto_id || '',
          token_publico: p.token_publico,
          portal_activo: p.portal_activo,
          estado_carga_cliente: p.estado_carga_cliente,
          edicion_habilitada: Boolean(p.edicion_habilitada),
          edit_requests_pending_count: editReqMap[p.pedido_id] || 0,
          datos_snapshot: p.datos_snapshot || {},
          updated_at: p.updated_at,
          items_count: itemCountMap[p.pedido_id] || 0,
          sizes_summary: sizeSummaryMap[p.pedido_id] || {},
          pagos_count: ps.total_cnt,
          pagos_pendientes_count: ps.pending_cnt,
          pagos_total_monto: ps.total_monto,
          pagos_aprobados_monto: ps.approved_monto
        };
      }
    } else {
      const { portal } = getLocalPortalStore();
      for (const pid of Object.keys(portal.pedidos)) {
        const p = portal.pedidos[pid];
        const pItems = portal.items.filter(i => i.pedido_id === pid);
        const pPagos = portal.pagos.filter(pg => pg.pedido_id === pid);
        const sizes = {};
        pItems.forEach(i => {
          const t = (i.talle || 'S/T').trim();
          sizes[t] = (sizes[t] || 0) + 1;
        });
        states[pid] = {
          pedido_id: pid,
          presupuesto_id: p.presupuesto_id || '',
          token_publico: p.token_publico,
          portal_activo: p.portal_activo,
          estado_carga_cliente: p.estado_carga_cliente,
          edicion_habilitada: Boolean(p.edicion_habilitada),
          edit_requests_pending_count: (portal.editRequests || []).filter(er => er.pedido_id === pid && er.estado === 'Pendiente').length,
          datos_snapshot: p.datos_snapshot || {},
          updated_at: p.updated_at || new Date().toISOString(),
          items_count: pItems.length,
          sizes_summary: sizes,
          pagos_count: pPagos.length,
          pagos_pendientes_count: pPagos.filter(pg => pg.estado_verificacion === 'Pendiente de revisión').length,
          pagos_total_monto: pPagos.reduce((acc, pg) => acc + Number(pg.monto || 0), 0),
          pagos_aprobados_monto: pPagos.filter(pg => pg.estado_verificacion === 'Aprobado').reduce((acc, pg) => acc + Number(pg.monto || 0), 0)
        };
      }
    }
    return res.json({ ok: true, states });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Sincronizar número de pedido real en el portal cuando se pasa un presupuesto a Pedido
app.post('/api/portal/admin/sync-order-number', async (req, res) => {
  try {
    const { pedidoId, budgetId, orderNumber, budgetNumber } = req.body || {};
    const realNum = String(orderNumber || '').trim();
    if (!realNum) return res.json({ ok: true, updated: false });

    if (pool) {
      const candidates = [String(pedidoId || ''), String(budgetId || '')].filter(Boolean);
      const qRes = await pool.query(
        `SELECT pedido_id, datos_snapshot FROM portal_pedidos
         WHERE pedido_id = ANY($1::text[]) OR presupuesto_id = ANY($1::text[])
            OR ($2 <> '' AND datos_snapshot->>'budgetNumber' = $2)`,
        [candidates.length ? candidates : ['__none__'], String(budgetNumber || '')]
      );
      for (const row of qRes.rows) {
        const snap = { ...(row.datos_snapshot || {}), orderNumber: realNum };
        await pool.query(
          `UPDATE portal_pedidos SET datos_snapshot = $2::jsonb, updated_at = NOW() WHERE pedido_id = $1`,
          [row.pedido_id, JSON.stringify(snap)]
        );
      }
      return res.json({ ok: true, updated: qRes.rows.length > 0 });
    } else {
      const { raw, portal } = getLocalPortalStore();
      let updated = false;
      Object.values(portal.pedidos).forEach(p => {
        const matchId = (pedidoId && p.pedido_id === pedidoId) || (budgetId && (p.pedido_id === budgetId || p.presupuesto_id === budgetId));
        const matchBNum = budgetNumber && p.datos_snapshot && p.datos_snapshot.budgetNumber === budgetNumber;
        if (matchId || matchBNum) {
          p.datos_snapshot = { ...(p.datos_snapshot || {}), orderNumber: realNum };
          p.updated_at = new Date().toISOString();
          updated = true;
        }
      });
      if (updated) writeLocalFallback(raw);
      return res.json({ ok: true, updated });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin CRM: eliminar un portal y sus talles/pagos/solicitudes
app.delete('/api/portal/admin/pedido/:pedidoId', async (req, res) => {
  try {
    const pedidoId = String(req.params.pedidoId);
    if (pool) {
      await pool.query('DELETE FROM pedido_items_detalle WHERE pedido_id = $1', [pedidoId]);
      await pool.query('DELETE FROM pedido_pagos_cliente WHERE pedido_id = $1', [pedidoId]);
      await pool.query('DELETE FROM portal_edit_requests WHERE pedido_id = $1', [pedidoId]);
      await pool.query('DELETE FROM portal_pedidos WHERE pedido_id = $1', [pedidoId]);
      return res.json({ ok: true });
    } else {
      const { raw, portal } = getLocalPortalStore();
      delete portal.pedidos[pedidoId];
      portal.items = portal.items.filter(i => i.pedido_id !== pedidoId);
      portal.pagos = portal.pagos.filter(pg => pg.pedido_id !== pedidoId);
      if (Array.isArray(portal.editRequests)) {
        portal.editRequests = portal.editRequests.filter(er => er.pedido_id !== pedidoId);
      }
      writeLocalFallback(raw);
      return res.json({ ok: true });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin CRM: obtener detalle de talles y pagos de un pedido
app.get('/api/portal/admin/pedido/:pedidoId', async (req, res) => {
  try {
    const pedidoId = String(req.params.pedidoId);
    if (pool) {
      const pRes = await pool.query('SELECT * FROM portal_pedidos WHERE pedido_id = $1', [pedidoId]);
      const iRes = await pool.query('SELECT * FROM pedido_items_detalle WHERE pedido_id = $1 ORDER BY created_at ASC', [pedidoId]);
      const gRes = await pool.query('SELECT * FROM pedido_pagos_cliente WHERE pedido_id = $1 ORDER BY created_at DESC', [pedidoId]);
      const eRes = await pool.query('SELECT * FROM portal_edit_requests WHERE pedido_id = $1 ORDER BY created_at DESC', [pedidoId]);
      return res.json({
        ok: true,
        portal: pRes.rows[0] || null,
        items: iRes.rows,
        pagos: gRes.rows,
        editRequests: eRes.rows
      });
    } else {
      const { portal } = getLocalPortalStore();
      return res.json({
        ok: true,
        portal: portal.pedidos[pedidoId] || null,
        items: portal.items.filter(i => i.pedido_id === pedidoId),
        pagos: portal.pagos.filter(pg => pg.pedido_id === pedidoId),
        editRequests: (portal.editRequests || []).filter(er => er.pedido_id === pedidoId)
      });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin CRM: guardar correcciones de talles/nombres y estado del portal
app.post('/api/portal/admin/pedido/:pedidoId/items', async (req, res) => {
  try {
    const pedidoId = String(req.params.pedidoId);
    const { items, estado_carga_cliente, portal_activo, edicion_habilitada, edicion_item_id } = req.body || {};

    if (pool) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        if (Array.isArray(items)) {
          await client.query('DELETE FROM pedido_items_detalle WHERE pedido_id = $1', [pedidoId]);
          for (const it of items) {
            const itemId = it.id || ('itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6));
            await client.query(
              `INSERT INTO pedido_items_detalle (id, pedido_id, producto_id, talle, nombre_estampa, numero_dorsal, notas, precio_unitario)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
              [itemId, pedidoId, it.producto_id || '', it.talle || '', it.nombre_estampa || '', it.numero_dorsal || '', it.notas || '', Number(it.precio_unitario) || 0]
            );
          }
        }
        if (estado_carga_cliente !== undefined || portal_activo !== undefined || edicion_habilitada !== undefined) {
          await client.query(
            `UPDATE portal_pedidos
             SET estado_carga_cliente = COALESCE($2, estado_carga_cliente),
                 portal_activo = COALESCE($3, portal_activo),
                 edicion_habilitada = COALESCE($4, edicion_habilitada),
                 edicion_item_id = CASE WHEN $4 IS NOT NULL THEN COALESCE($5, '') ELSE edicion_item_id END,
                 updated_at = NOW()
             WHERE pedido_id = $1`,
            [
              pedidoId,
              estado_carga_cliente || null,
              portal_activo === undefined ? null : Boolean(portal_activo),
              edicion_habilitada === undefined ? null : Boolean(edicion_habilitada),
              edicion_item_id === undefined ? '' : String(edicion_item_id)
            ]
          );
        }
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
      return res.json({ ok: true });
    } else {
      const { raw, portal } = getLocalPortalStore();
      if (Array.isArray(items)) {
        portal.items = portal.items.filter(i => i.pedido_id !== pedidoId);
        items.forEach(it => {
          portal.items.push({
            id: it.id || ('itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)),
            pedido_id: pedidoId,
            producto_id: it.producto_id || '',
            talle: it.talle || '',
            nombre_estampa: it.nombre_estampa || '',
            numero_dorsal: it.numero_dorsal || '',
            notas: it.notas || '',
            precio_unitario: Number(it.precio_unitario) || 0
          });
        });
      }
      if (portal.pedidos[pedidoId]) {
        if (estado_carga_cliente !== undefined) portal.pedidos[pedidoId].estado_carga_cliente = estado_carga_cliente;
        if (portal_activo !== undefined) portal.pedidos[pedidoId].portal_activo = Boolean(portal_activo);
        if (edicion_habilitada !== undefined) {
          portal.pedidos[pedidoId].edicion_habilitada = Boolean(edicion_habilitada);
          portal.pedidos[pedidoId].edicion_item_id = edicion_item_id === undefined ? '' : String(edicion_item_id);
        }
      }
      writeLocalFallback(raw);
      return res.json({ ok: true });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin CRM: aprobar o rechazar pago informado por cliente
app.post('/api/portal/admin/pago/:pagoId/estado', async (req, res) => {
  try {
    const pagoId = String(req.params.pagoId);
    const { estado, monto } = req.body || {};
    if (!['Pendiente de revisión', 'Aprobado', 'Rechazado'].includes(estado)) {
      return res.status(400).json({ ok: false, error: 'Estado inválido' });
    }
    const hasVerifiedMonto = monto !== undefined && monto !== null && Number(monto) > 0;

    if (pool) {
      const upd = hasVerifiedMonto
        ? await pool.query(
            'UPDATE pedido_pagos_cliente SET estado_verificacion = $2, monto = $3 WHERE id = $1 RETURNING *',
            [pagoId, estado, Number(monto)]
          )
        : await pool.query(
            'UPDATE pedido_pagos_cliente SET estado_verificacion = $2 WHERE id = $1 RETURNING *',
            [pagoId, estado]
          );
      if (upd.rows.length === 0) return res.status(404).json({ ok: false, error: 'Pago no encontrado' });
      return res.json({ ok: true, pago: upd.rows[0] });
    } else {
      const { raw, portal } = getLocalPortalStore();
      const idx = portal.pagos.findIndex(pg => pg.id === pagoId);
      if (idx === -1) return res.status(404).json({ ok: false, error: 'Pago no encontrado' });
      portal.pagos[idx].estado_verificacion = estado;
      if (hasVerifiedMonto) portal.pagos[idx].monto = Number(monto);
      writeLocalFallback(raw);
      return res.json({ ok: true, pago: portal.pagos[idx] });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Admin CRM: aprobar o rechazar solicitud de edición del cliente
app.post('/api/portal/admin/pedido/:pedidoId/edit-request/:reqId', async (req, res) => {
  try {
    const pedidoId = String(req.params.pedidoId);
    const reqId = String(req.params.reqId);
    const { accion } = req.body || {};
    if (!['Aprobada', 'Rechazada'].includes(accion)) {
      return res.status(400).json({ ok: false, error: 'Acción inválida' });
    }
    if (pool) {
      const updReq = await pool.query(
        'UPDATE portal_edit_requests SET estado = $2 WHERE id = $1 AND pedido_id = $3 RETURNING item_id',
        [reqId, accion, pedidoId]
      );
      if (accion === 'Aprobada') {
        const targetItemId = (updReq.rows[0] && updReq.rows[0].item_id) ? String(updReq.rows[0].item_id) : '';
        await pool.query(
          'UPDATE portal_pedidos SET edicion_habilitada = TRUE, edicion_item_id = $2, updated_at = NOW() WHERE pedido_id = $1',
          [pedidoId, targetItemId]
        );
      }
      return res.json({ ok: true });
    } else {
      const { raw, portal } = getLocalPortalStore();
      if (!Array.isArray(portal.editRequests)) portal.editRequests = [];
      const rIdx = portal.editRequests.findIndex(r => r.id === reqId && r.pedido_id === pedidoId);
      let targetItemId = '';
      if (rIdx !== -1) {
        portal.editRequests[rIdx].estado = accion;
        targetItemId = String(portal.editRequests[rIdx].item_id || '');
      }
      if (accion === 'Aprobada' && portal.pedidos[pedidoId]) {
        portal.pedidos[pedidoId].edicion_habilitada = true;
        portal.pedidos[pedidoId].edicion_item_id = targetItemId;
      }
      writeLocalFallback(raw);
      return res.json({ ok: true });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// API Pública del Portal para el Cliente (valida token)
app.get('/api/portal/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    if (pool) {
      const pRes = await pool.query('SELECT * FROM portal_pedidos WHERE token_publico = $1', [token]);
      if (pRes.rows.length === 0) return res.status(404).json({ ok: false, error: 'Enlace inválido o inexistente.' });
      const portalRow = pRes.rows[0];
      if (!portalRow.portal_activo) return res.status(403).json({ ok: false, error: 'Este portal fue desactivado por Liberty Wear.' });

      const iRes = await pool.query('SELECT * FROM pedido_items_detalle WHERE pedido_id = $1 ORDER BY created_at ASC', [portalRow.pedido_id]);
      const gRes = await pool.query('SELECT * FROM pedido_pagos_cliente WHERE pedido_id = $1 ORDER BY created_at DESC', [portalRow.pedido_id]);
      const eRes = await pool.query('SELECT * FROM portal_edit_requests WHERE pedido_id = $1 ORDER BY created_at DESC', [portalRow.pedido_id]);
      return res.json({ ok: true, portal: portalRow, items: iRes.rows, pagos: gRes.rows, editRequests: eRes.rows });
    } else {
      const { portal } = getLocalPortalStore();
      const portalRow = Object.values(portal.pedidos).find(p => p.token_publico === token);
      if (!portalRow) return res.status(404).json({ ok: false, error: 'Enlace inválido o inexistente.' });
      if (!portalRow.portal_activo) return res.status(403).json({ ok: false, error: 'Este portal fue desactivado por Liberty Wear.' });
      return res.json({
        ok: true,
        portal: portalRow,
        items: portal.items.filter(i => i.pedido_id === portalRow.pedido_id),
        pagos: portal.pagos.filter(pg => pg.pedido_id === portalRow.pedido_id),
        editRequests: (portal.editRequests || []).filter(er => er.pedido_id === portalRow.pedido_id)
      });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// API Pública: el cliente solicita autorización para editar talles ya enviados
app.post('/api/portal/:token/request-edit', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const mensaje = String((req.body && req.body.mensaje) || '').trim();
    const itemId = String((req.body && req.body.itemId) || '').trim();
    const itemLabel = String((req.body && req.body.itemLabel) || '').trim();
    if (!itemId) return res.status(400).json({ ok: false, error: 'Seleccioná qué prenda querés modificar.' });
    if (!mensaje) return res.status(400).json({ ok: false, error: 'Indicá el motivo o qué talle necesitás modificar.' });

    const reqId = 'edr_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    if (pool) {
      const pRes = await pool.query('SELECT * FROM portal_pedidos WHERE token_publico = $1', [token]);
      if (pRes.rows.length === 0) return res.status(404).json({ ok: false, error: 'Enlace inválido.' });
      const portalRow = pRes.rows[0];
      await pool.query(
        'INSERT INTO portal_edit_requests (id, pedido_id, item_id, item_label, mensaje, estado) VALUES ($1, $2, $3, $4, $5, $6)',
        [reqId, portalRow.pedido_id, itemId, itemLabel, mensaje, 'Pendiente']
      );
      const snap = portalRow.datos_snapshot || {};
      await pushPortalActivityNotification(
        '📝 Solicitud de Edición de Prenda',
        `${snap.clientName || 'Cliente'} (Pedido #${snap.orderNumber || 'S/N'}) — ${itemLabel || 'Prenda'}: "${mensaje}"`,
        'portalAdminSection'
      );
      const eRes = await pool.query('SELECT * FROM portal_edit_requests WHERE pedido_id = $1 ORDER BY created_at DESC', [portalRow.pedido_id]);
      return res.json({ ok: true, editRequests: eRes.rows });
    } else {
      const { raw, portal } = getLocalPortalStore();
      const portalRow = Object.values(portal.pedidos).find(p => p.token_publico === token);
      if (!portalRow) return res.status(404).json({ ok: false, error: 'Enlace inválido.' });
      if (!Array.isArray(portal.editRequests)) portal.editRequests = [];
      portal.editRequests.unshift({ id: reqId, pedido_id: portalRow.pedido_id, item_id: itemId, item_label: itemLabel, mensaje, estado: 'Pendiente', created_at: new Date().toISOString() });
      writeLocalFallback(raw);
      return res.json({ ok: true, editRequests: portal.editRequests.filter(er => er.pedido_id === portalRow.pedido_id) });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// API Pública para guardar avance o confirmar listado y pago del cliente
app.post('/api/portal/:token/save', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const { items, newPayment, confirmFinal } = req.body || {};
    const nextStatus = confirmFinal ? 'Completado por cliente' : 'En carga parcial';

    if (pool) {
      const pRes = await pool.query('SELECT * FROM portal_pedidos WHERE token_publico = $1', [token]);
      if (pRes.rows.length === 0) return res.status(404).json({ ok: false, error: 'Enlace inválido.' });
      const portalRow = pRes.rows[0];
      if (!portalRow.portal_activo) return res.status(403).json({ ok: false, error: 'Portal desactivado.' });
      const isAlreadyFinalized = Boolean(portalRow.confirmado_at || portalRow.estado_carga_cliente === 'Completado por cliente');
      const hasNewPayment = Boolean(newPayment && Number(newPayment.monto) > 0);
      const snapPrendas = Array.isArray((portalRow.datos_snapshot || {}).prendas)
        ? portalRow.datos_snapshot.prendas
        : (Array.isArray((portalRow.datos_snapshot || {}).items) ? portalRow.datos_snapshot.items : []);
      const maxByProd = {};
      snapPrendas.forEach(p => {
        const pName = String(p.nombre || p.description || p.name || '').trim();
        const pQty = Number(p.cantidad || p.quantity || 0);
        if (pName && pQty > 0) maxByProd[pName] = (maxByProd[pName] || 0) + pQty;
      });
      const hasBudgetCaps = Object.keys(maxByProd).length > 0;
      const keepGlobalEditOpen = Boolean(portalRow.edicion_habilitada && String(portalRow.edicion_item_id || '').trim() === '');

      const client = await pool.connect();
      let effectiveStatus = (confirmFinal || isAlreadyFinalized) ? 'Completado por cliente' : 'En carga parcial';
      try {
        await client.query('BEGIN');
        const currentRows = (await client.query('SELECT id, producto_id FROM pedido_items_detalle WHERE pedido_id = $1', [portalRow.pedido_id])).rows;
        const currentCounts = {};
        currentRows.forEach(r => {
          const k = String(r.producto_id || '').trim();
          currentCounts[k] = (currentCounts[k] || 0) + 1;
        });
        const allExistingBudgetCompleted = hasBudgetCaps && Object.entries(maxByProd).every(([k, maxQ]) => (currentCounts[k] || 0) >= maxQ);
        const isClosedForAdding = isAlreadyFinalized && !portalRow.edicion_habilitada && (!hasBudgetCaps || allExistingBudgetCompleted);

        if (isClosedForAdding && !hasNewPayment && Array.isArray(items) && items.length > 0) {
          await client.query('ROLLBACK');
          return res.status(403).json({ ok: false, error: 'La carga de talles ya fue completada y está cerrada. Solicitá edición desde el portal para modificarla.' });
        }

        if (Array.isArray(items) && !isClosedForAdding) {
          if (hasBudgetCaps) {
            const existingRows = portalRow.edicion_habilitada ? [] : currentRows;
            const existingIds = new Set(existingRows.map(r => String(r.id)));
            const counts = {};
            existingRows.forEach(r => {
              const k = String(r.producto_id || '').trim();
              counts[k] = (counts[k] || 0) + 1;
            });
            for (const it of items) {
              if (!portalRow.edicion_habilitada && (it._locked || (it.id && existingIds.has(String(it.id))))) continue;
              const k = String(it.producto_id || '').trim();
              counts[k] = (counts[k] || 0) + 1;
              if (maxByProd[k] !== undefined && counts[k] > maxByProd[k]) {
                await client.query('ROLLBACK');
                return res.status(400).json({ ok: false, error: `Se superó la cantidad presupuestada para "${k}" (máximo ${maxByProd[k]}).` });
              }
            }
          }

          if (portalRow.edicion_habilitada) {
            const targetItemId = String(portalRow.edicion_item_id || '').trim();
            const targetIds = new Set(targetItemId.split(',').map(s => s.trim()).filter(Boolean));
            if (targetIds.size > 0) {
              // Actualizar únicamente las prendas del bloque autorizado + insertar ítems nuevos si hay
              const existingIdsRes = await client.query('SELECT id FROM pedido_items_detalle WHERE pedido_id = $1', [portalRow.pedido_id]);
              const existingIds = new Set(existingIdsRes.rows.map(r => String(r.id)));
              for (const it of items) {
                if (it.id && targetIds.has(String(it.id))) {
                  await client.query(
                    `UPDATE pedido_items_detalle SET producto_id = $3, talle = $4, nombre_estampa = $5, numero_dorsal = $6, notas = $7
                     WHERE id = $1 AND pedido_id = $2`,
                    [String(it.id), portalRow.pedido_id, it.producto_id || '', it.talle || '', it.nombre_estampa || '', it.numero_dorsal || '', it.notas || '']
                  );
                } else if (!it._locked && (!it.id || !existingIds.has(String(it.id)))) {
                  const itemId = 'itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
                  await client.query(
                    `INSERT INTO pedido_items_detalle (id, pedido_id, producto_id, talle, nombre_estampa, numero_dorsal, notas, precio_unitario)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                    [itemId, portalRow.pedido_id, it.producto_id || '', it.talle || '', it.nombre_estampa || '', it.numero_dorsal || '', it.notas || '', 0]
                  );
                }
              }
            } else {
              await client.query('DELETE FROM pedido_items_detalle WHERE pedido_id = $1', [portalRow.pedido_id]);
              for (const it of items) {
                const itemId = it.id || ('itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7));
                await client.query(
                  `INSERT INTO pedido_items_detalle (id, pedido_id, producto_id, talle, nombre_estampa, numero_dorsal, notas, precio_unitario)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                  [itemId, portalRow.pedido_id, it.producto_id || '', it.talle || '', it.nombre_estampa || '', it.numero_dorsal || '', it.notas || '', 0]
                );
              }
            }
          } else {
            // Sin permiso de edición: solo insertar ítems NUEVOS; lo ya grabado queda fijo
            const existingIdsRes = await client.query('SELECT id FROM pedido_items_detalle WHERE pedido_id = $1', [portalRow.pedido_id]);
            const existingIds = new Set(existingIdsRes.rows.map(r => String(r.id)));
            for (const it of items) {
              if (it._locked || (it.id && existingIds.has(String(it.id)))) continue;
              const itemId = 'itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
              await client.query(
                `INSERT INTO pedido_items_detalle (id, pedido_id, producto_id, talle, nombre_estampa, numero_dorsal, notas, precio_unitario)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [itemId, portalRow.pedido_id, it.producto_id || '', it.talle || '', it.nombre_estampa || '', it.numero_dorsal || '', it.notas || '', 0]
              );
            }
          }
        }
        if (newPayment && Number(newPayment.monto) > 0) {
          const payId = 'pay_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
          await client.query(
            `INSERT INTO pedido_pagos_cliente (id, pedido_id, monto, medio_pago, titular_cuenta, fecha_pago, comprobante_url, estado_verificacion)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 'Pendiente de revisión')`,
            [payId, portalRow.pedido_id, Number(newPayment.monto) || 0, newPayment.medio_pago || '', newPayment.titular_cuenta || '', newPayment.fecha_pago || '', newPayment.comprobante_url || '']
          );
        }
        if (hasBudgetCaps) {
          const afterRows = (await client.query('SELECT producto_id FROM pedido_items_detalle WHERE pedido_id = $1', [portalRow.pedido_id])).rows;
          const afterCounts = {};
          afterRows.forEach(r => {
            const k = String(r.producto_id || '').trim();
            afterCounts[k] = (afterCounts[k] || 0) + 1;
          });
          const allDone = Object.entries(maxByProd).every(([k, maxQ]) => (afterCounts[k] || 0) >= maxQ);
          effectiveStatus = allDone ? 'Completado por cliente' : 'En carga parcial';
        }
        const updPortalRes = await client.query(
          `UPDATE portal_pedidos
           SET estado_carga_cliente = $2,
               edicion_habilitada = $4,
               edicion_item_id = '',
               confirmado_at = CASE WHEN $3 THEN COALESCE(confirmado_at, NOW()) ELSE confirmado_at END,
               updated_at = NOW()
           WHERE pedido_id = $1
           RETURNING confirmado_at`,
          [portalRow.pedido_id, effectiveStatus, Boolean(confirmFinal && (!hasBudgetCaps || effectiveStatus === 'Completado por cliente')), keepGlobalEditOpen]
        );
        const savedConfirmadoAt = updPortalRes.rows[0] ? updPortalRes.rows[0].confirmado_at : portalRow.confirmado_at;
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }

      const iRes = await pool.query('SELECT * FROM pedido_items_detalle WHERE pedido_id = $1 ORDER BY created_at ASC', [portalRow.pedido_id]);
      const gRes = await pool.query('SELECT * FROM pedido_pagos_cliente WHERE pedido_id = $1 ORDER BY created_at DESC', [portalRow.pedido_id]);
      const pAfter = await pool.query('SELECT confirmado_at FROM portal_pedidos WHERE pedido_id = $1', [portalRow.pedido_id]);
      const snap = portalRow.datos_snapshot || {};
      if (confirmFinal || (newPayment && Number(newPayment.monto) > 0)) {
        const clientLabel = snap.clientName || 'Cliente';
        const notifTitle = confirmFinal ? '👕 Cliente Confirmó Talles' : '💳 Cliente Informó un Pago';
        const notifMsg = confirmFinal
          ? `${clientLabel} completó y envió su planilla de talles (${iRes.rows.length} prendas).`
          : `${clientLabel} informó un pago de $ ${Number(newPayment.monto).toLocaleString('es-AR')}.`;
        await pushPortalActivityNotification(notifTitle, notifMsg, 'ordersControlSection');
      }
      return res.json({
        ok: true,
        estado_carga_cliente: effectiveStatus,
        edicion_habilitada: keepGlobalEditOpen,
        confirmado_at: pAfter.rows[0] ? pAfter.rows[0].confirmado_at : null,
        items: iRes.rows,
        pagos: gRes.rows
      });
    } else {
      const { raw, portal } = getLocalPortalStore();
      const portalRow = Object.values(portal.pedidos).find(p => p.token_publico === token);
      if (!portalRow) return res.status(404).json({ ok: false, error: 'Enlace inválido.' });
      if (!portalRow.portal_activo) return res.status(403).json({ ok: false, error: 'Portal desactivado.' });
      const isAlreadyFinalized = Boolean(portalRow.confirmado_at || portalRow.estado_carga_cliente === 'Completado por cliente');
      const hasNewPayment = Boolean(newPayment && Number(newPayment.monto) > 0);
      const snapPrendas = Array.isArray((portalRow.datos_snapshot || {}).prendas)
        ? portalRow.datos_snapshot.prendas
        : (Array.isArray((portalRow.datos_snapshot || {}).items) ? portalRow.datos_snapshot.items : []);
      const maxByProd = {};
      snapPrendas.forEach(p => {
        const pName = String(p.nombre || p.description || p.name || '').trim();
        const pQty = Number(p.cantidad || p.quantity || 0);
        if (pName && pQty > 0) maxByProd[pName] = (maxByProd[pName] || 0) + pQty;
      });
      const hasBudgetCaps = Object.keys(maxByProd).length > 0;
      const keepGlobalEditOpen = Boolean(portalRow.edicion_habilitada && String(portalRow.edicion_item_id || '').trim() === '');
      const currentRows = portal.items.filter(i => i.pedido_id === portalRow.pedido_id);
      const currentCounts = {};
      currentRows.forEach(r => {
        const k = String(r.producto_id || '').trim();
        currentCounts[k] = (currentCounts[k] || 0) + 1;
      });
      const allExistingBudgetCompleted = hasBudgetCaps && Object.entries(maxByProd).every(([k, maxQ]) => (currentCounts[k] || 0) >= maxQ);
      const isClosedForAdding = isAlreadyFinalized && !portalRow.edicion_habilitada && (!hasBudgetCaps || allExistingBudgetCompleted);

      if (isClosedForAdding && !hasNewPayment && Array.isArray(items) && items.length > 0) {
        return res.status(403).json({ ok: false, error: 'La carga de talles ya fue completada y está cerrada. Solicitá edición desde el portal para modificarla.' });
      }
      let effectiveStatus = (confirmFinal || isAlreadyFinalized) ? 'Completado por cliente' : 'En carga parcial';

      if (Array.isArray(items) && !isClosedForAdding) {
        if (portalRow.edicion_habilitada) {
          const targetItemId = String(portalRow.edicion_item_id || '').trim();
          const targetIds = new Set(targetItemId.split(',').map(s => s.trim()).filter(Boolean));
          if (targetIds.size > 0) {
            const existingIds = new Set(portal.items.filter(i => i.pedido_id === portalRow.pedido_id).map(i => String(i.id)));
            items.forEach(it => {
              if (it.id && targetIds.has(String(it.id))) {
                const idx = portal.items.findIndex(x => String(x.id) === String(it.id) && x.pedido_id === portalRow.pedido_id);
                if (idx !== -1) {
                  portal.items[idx] = {
                    ...portal.items[idx],
                    producto_id: it.producto_id || '',
                    talle: it.talle || '',
                    nombre_estampa: it.nombre_estampa || '',
                    numero_dorsal: it.numero_dorsal || '',
                    notas: it.notas || ''
                  };
                }
              } else if (!it._locked && (!it.id || !existingIds.has(String(it.id)))) {
                portal.items.push({
                  id: 'itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
                  pedido_id: portalRow.pedido_id,
                  producto_id: it.producto_id || '',
                  talle: it.talle || '',
                  nombre_estampa: it.nombre_estampa || '',
                  numero_dorsal: it.numero_dorsal || '',
                  notas: it.notas || '',
                  precio_unitario: 0
                });
              }
            });
          } else {
            portal.items = portal.items.filter(i => i.pedido_id !== portalRow.pedido_id);
            items.forEach(it => {
              portal.items.push({
                id: it.id || ('itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7)),
                pedido_id: portalRow.pedido_id,
                producto_id: it.producto_id || '',
                talle: it.talle || '',
                nombre_estampa: it.nombre_estampa || '',
                numero_dorsal: it.numero_dorsal || '',
                notas: it.notas || '',
                precio_unitario: 0
              });
            });
          }
          portalRow.edicion_item_id = '';
        } else {
          const existingIds = new Set(portal.items.filter(i => i.pedido_id === portalRow.pedido_id).map(i => String(i.id)));
          items.forEach(it => {
            if (it._locked || (it.id && existingIds.has(String(it.id)))) return;
            portal.items.push({
              id: 'itm_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
              pedido_id: portalRow.pedido_id,
              producto_id: it.producto_id || '',
              talle: it.talle || '',
              nombre_estampa: it.nombre_estampa || '',
              numero_dorsal: it.numero_dorsal || '',
              notas: it.notas || '',
              precio_unitario: 0
            });
          });
        }
      }
      if (newPayment && Number(newPayment.monto) > 0) {
        portal.pagos.unshift({
          id: 'pay_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
          pedido_id: portalRow.pedido_id,
          monto: Number(newPayment.monto) || 0,
          medio_pago: newPayment.medio_pago || '',
          titular_cuenta: newPayment.titular_cuenta || '',
          fecha_pago: newPayment.fecha_pago || '',
          comprobante_url: newPayment.comprobante_url || '',
          estado_verificacion: 'Pendiente de revisión',
          created_at: new Date().toISOString()
        });
      }
      if (hasBudgetCaps) {
        const afterRows = portal.items.filter(i => i.pedido_id === portalRow.pedido_id);
        const afterCounts = {};
        afterRows.forEach(r => {
          const k = String(r.producto_id || '').trim();
          afterCounts[k] = (afterCounts[k] || 0) + 1;
        });
        const allDone = Object.entries(maxByProd).every(([k, maxQ]) => (afterCounts[k] || 0) >= maxQ);
        effectiveStatus = allDone ? 'Completado por cliente' : 'En carga parcial';
      }
      portalRow.estado_carga_cliente = effectiveStatus;
      portalRow.edicion_habilitada = keepGlobalEditOpen;
      if (confirmFinal && (!hasBudgetCaps || effectiveStatus === 'Completado por cliente') && !portalRow.confirmado_at) {
        portalRow.confirmado_at = new Date().toISOString();
      }
      portalRow.updated_at = new Date().toISOString();
      writeLocalFallback(raw);
      return res.json({
        ok: true,
        estado_carga_cliente: effectiveStatus,
        edicion_habilitada: keepGlobalEditOpen,
        confirmado_at: portalRow.confirmado_at || null,
        items: portal.items.filter(i => i.pedido_id === portalRow.pedido_id),
        pagos: portal.pagos.filter(pg => pg.pedido_id === portalRow.pedido_id)
      });
    }
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

// Ruta pública del Portal de Autogestión del Cliente
app.get('/portal/:token', (req, res) => {
  res.sendFile(path.join(__dirname, 'portal.html'));
});

// Servir archivos estáticos y la aplicación principal LIBERTY WEAR - Sistema.html
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use('/op', express.static(path.join(__dirname, 'op')));

app.use('/op', (req, res) => {
  res.status(404).send('Falta subir la carpeta /op al repositorio.');
});

app.get('/liberty-wear-logo.png', (req, res) => {
  res.sendFile(path.join(__dirname, 'liberty-wear-logo.png'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'LIBERTY WEAR - Sistema.html'));
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'LIBERTY WEAR - Sistema.html'));
});

initDatabase().then(() => {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Servidor Liberty Wear activo en el puerto ${PORT}`);
  });
});
