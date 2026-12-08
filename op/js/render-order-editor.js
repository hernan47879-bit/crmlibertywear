/**
 * LIBERTY WEAR - Editor Integral de Orden de Producción (Módulos 1, 2 y 3)
 * Pestañas sincronizadas: Carátula/Corte · Materiales y Avíos (BOM) · Circuito Completo
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  let currentOrderId = null;
  let currentTab = 'corte'; // 'corte' | 'avios' | 'circuito'
  let expandedBomItemId = null; // Para editar consumos unitarios por talle inline

  function getOrder() {
    return currentOrderId ? ns.DB.getOrderById(currentOrderId) : null;
  }

  function persist(order) {
    ns.DB.saveOrder(order);
    if (ns.App && ns.App.updateSidebarBadges) {
      ns.App.updateSidebarBadges();
    }
  }

  function render(container, orderId, tab) {
    if (orderId) currentOrderId = orderId;
    if (tab) currentTab = tab;

    const order = getOrder();
    if (!order) {
      container.innerHTML = '<div class="card"><div class="empty-state"><h4>Orden de Producción no encontrada</h4><button class="btn btn-primary" id="backToDashEmpty">Volver al Dashboard</button></div></div>';
      const b = container.querySelector('#backToDashEmpty');
      if (b) b.addEventListener('click', function () { ns.App.navigate('dashboard'); });
      return;
    }

    const stockCatalog = ns.DB.getStockCatalog();
    const ev = ns.Calculator.evaluateOrder(order, stockCatalog);
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;

    let html = '';

    // Banner superior sincronizado
    html += '<div class="op-banner">';
    html += '  <div class="op-banner-info">';
    html += '    <button class="btn btn-outline btn-sm" id="btnBackDash" style="background:rgba(255,255,255,0.1);color:#fff;border-color:rgba(255,255,255,0.22);">' + ICONS.back + ' Dashboard</button>';
    html += '    <div class="op-banner-code" id="bannerOpCode">' + esc(order.opNumber) + '</div>';
    html += '    <div class="op-banner-meta">';
    html += '      <h3 id="bannerArticle">' + esc(order.article || 'Nueva Orden de Producción') + '</h3>';
    html += '      <div class="meta-line">';
    html += '        <span>Cliente: <strong id="bannerClient">' + esc(order.client || 'LIBERTY') + '</strong></span>';
    html += '        <span>NP: <strong id="bannerNp">' + esc(order.orderNoteNumber || '—') + '</strong></span>';
    html += '        <span>Entrega: <strong id="bannerDelivery">' + ns.UI.formatDateDisplay(order.deliveryDate) + '</strong></span>';
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';

    html += '  <div class="op-banner-stats">';
    html += '    <div class="banner-stat"><span>Total Prendas</span><strong id="bannerTotalUnits">' + ev.totalUnits + '</strong></div>';
    html += '    <div class="banner-stat"><span>Avance Taller</span><strong id="bannerProgress">' + ev.circuit.progressPct + '%</strong></div>';
    html += '    <div id="bannerTrafficLight">' + ns.UI.trafficLightBadge(ev.trafficLight) + '</div>';
    html += '    <button class="btn btn-emerald" id="btnPrintR050">' + ICONS.print + ' Exportar / Imprimir OP (PDF)</button>';
    html += '  </div>';
    html += '</div>';

    // Pestañas sincronizadas (Planilla R. 050 - 3 hojas)
    html += '<div class="tabs-bar">';
    html += '  <button class="tab-btn ' + (currentTab === 'corte' ? 'active' : '') + '" data-tab="corte">1. Carátula / Corte <span class="badge badge-slate mono" id="tabBadgeCorte">' + ev.cutting.totalCutUnits + '/' + ev.totalUnits + '</span></button>';
    html += '  <button class="tab-btn ' + (currentTab === 'avios' ? 'active' : '') + '" data-tab="avios">2. Materiales y Avíos (BOM) ' +
      (ev.bom.hasShortage
        ? '<span class="badge badge-red" id="tabBadgeBom">Falta ' + ev.bom.shortageCount + '</span>'
        : '<span class="badge badge-green" id="tabBadgeBom">' + ev.bom.rows.length + ' ítems</span>') +
      '</button>';
    html += '  <button class="tab-btn ' + (currentTab === 'circuito' ? 'active' : '') + '" data-tab="circuito">3. Circuito Completo y Hoja de Ruta <span class="badge ' + (ev.circuit.isCompleted ? 'badge-green' : 'badge-blue') + '" id="tabBadgeCircuit">' + ev.circuit.totalCompleted + '/' + ev.circuit.totalActive + '</span></button>';
    html += '</div>';

    html += '<div id="orderTabContent">';
    if (currentTab === 'corte') {
      html += renderTabCorte(order, ev);
    } else if (currentTab === 'avios') {
      html += renderTabAvios(order, ev);
    } else {
      html += renderTabCircuito(order, ev);
    }
    html += '</div>';

    container.innerHTML = html;
    bindCommonEvents(container, order);
    if (currentTab === 'corte') bindCorteEvents(container, order);
    if (currentTab === 'avios') bindAviosEvents(container, order);
    if (currentTab === 'circuito') bindCircuitoEvents(container, order);
  }

  function updateHeaderLive(container, order) {
    const ev = ns.Calculator.evaluateOrder(order, ns.DB.getStockCatalog());
    const set = function (id, txt) {
      const el = container.querySelector('#' + id);
      if (el) el.textContent = txt;
    };
    set('bannerOpCode', order.opNumber || 'OP');
    set('bannerArticle', order.article || 'Nueva Orden de Producción');
    set('bannerClient', order.client || 'LIBERTY');
    set('bannerNp', order.orderNoteNumber || '—');
    set('bannerDelivery', ns.UI.formatDateDisplay(order.deliveryDate));
    set('bannerTotalUnits', String(ev.totalUnits));
    set('bannerProgress', ev.circuit.progressPct + '%');
    set('tabBadgeCorte', ev.cutting.totalCutUnits + '/' + ev.totalUnits);

    const tlEl = container.querySelector('#bannerTrafficLight');
    if (tlEl) tlEl.innerHTML = ns.UI.trafficLightBadge(ev.trafficLight);

    const bomEl = container.querySelector('#tabBadgeBom');
    if (bomEl) {
      bomEl.className = 'badge ' + (ev.bom.hasShortage ? 'badge-red' : 'badge-green');
      bomEl.textContent = ev.bom.hasShortage ? ('Falta ' + ev.bom.shortageCount) : (ev.bom.rows.length + ' ítems');
    }

    const cirEl = container.querySelector('#tabBadgeCircuit');
    if (cirEl) {
      cirEl.className = 'badge ' + (ev.circuit.isCompleted ? 'badge-green' : 'badge-blue');
      cirEl.textContent = ev.circuit.totalCompleted + '/' + ev.circuit.totalActive;
    }

    const baseSizeCell = container.querySelector('#sizeCurveBaseCell');
    if (baseSizeCell) baseSizeCell.textContent = String(ev.baseUnits);
    const stockSizeCell = container.querySelector('#sizeCurveStockCell');
    if (stockSizeCell) stockSizeCell.textContent = String(ev.stockCutUnits);
    const realStockSizeCell = container.querySelector('#sizeCurveRealStockCell');
    if (realStockSizeCell) realStockSizeCell.textContent = String(ev.realStockCutUnits);
    const totalSizeCell = container.querySelector('#sizeCurveTotalCell');
    if (totalSizeCell) totalSizeCell.textContent = String(ev.totalUnits);
    ns.SIZES.forEach(function (sz) {
      const cCell = container.querySelector('#combinedSizeCell_' + sz);
      if (cCell) cCell.textContent = String(ev.combinedSizeCurve[sz]);
    });
  }

  /* ==========================================================================
     PESTAÑA 1: CARÁTULA / CORTE (MÓDULO 1)
     ========================================================================== */
  function renderTabCorte(order, ev) {
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    const templates = ns.DB.getBomTemplates();
    const fab = order.fabric || {};

    let html = '';

    // Fila superior de 2 columnas: Datos Maestros + Boceto / Geometral
    html += '<div class="editor-two-col">';

    // Columna Izquierda: Encabezado + Especificaciones de Tela
    html += '<div style="display:flex;flex-direction:column;gap:16px;">';

    html += '<div class="card">';
    html += '  <div class="card-header"><div><h3>Datos Maestros de la Orden (Carátula)</h3><div class="card-sub">Se sincronizan automáticamente en Corte, Avíos, Circuito y Planilla R. 050</div></div></div>';
    html += '  <div class="card-body">';
    html += '    <div class="form-grid">';
    html += '      <div class="field"><label>N° Orden Producción</label><input class="input mono" id="f_opNumber" value="' + esc(order.opNumber) + '"></div>';
    html += '      <div class="field"><label>Fecha de Emisión</label><input type="date" class="input" id="f_issueDate" value="' + esc(order.issueDate) + '"></div>';
    html += '      <div class="field"><label>Fecha Entrega Comprom.</label><input type="date" class="input" id="f_deliveryDate" value="' + esc(order.deliveryDate) + '"></div>';
    html += '      <div class="field"><label>N° Nota de Pedido</label><input class="input mono" id="f_orderNoteNumber" placeholder="Ej: NP-2026-0160" value="' + esc(order.orderNoteNumber) + '"></div>';
    html += '      <div class="field span-2"><label>Cliente (Defecto: LIBERTY)</label><input class="input" id="f_client" placeholder="LIBERTY / Club / Colegio / Marca" value="' + esc(order.client) + '"></div>';
    html += '      <div class="field span-2"><label>Plantilla Ficha Técnica (BOM)</label>';
    html += '        <div style="display:flex;gap:6px;">';
    html += '          <select class="select" id="f_templateId">';
    html += '            <option value="">-- Seleccionar plantilla BOM --</option>';
    templates.forEach(function (t) {
      html += '<option value="' + esc(t.id) + '"' + (order.templateId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
    });
    html += '          </select>';
    html += '          <button type="button" class="btn btn-primary btn-sm" id="btnApplyTemplate" title="Cargar tela, geometral y explosión BOM desde la plantilla">Aplicar BOM</button>';
    html += '        </div>';
    html += '      </div>';
    html += '      <div class="field span-4"><label>Artículo / Modelo</label><input class="input" id="f_article" placeholder="Ej: Campera de Egresados Promo 26" value="' + esc(order.article) + '"></div>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    // Especificaciones de Tela Principal
    html += '<div class="card">';
    html += '  <div class="card-header"><h3>Especificaciones de Tela Principal</h3></div>';
    html += '  <div class="card-body">';
    html += '    <div class="form-grid form-grid-5">';
    html += '      <div class="field span-2"><label>Tejido Externo</label><input class="input" list="fabricsDatalist" id="f_externalFabric" placeholder="Ej: Set de microfibra, Frisa..." value="' + esc(fab.externalFabric || '') + '">';
    html += '        <datalist id="fabricsDatalist">' + ns.FABRICS.map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist>';
    html += '      </div>';
    html += '      <div class="field"><label>Color</label><input class="input" id="f_color" placeholder="Ej: Azul Marino" value="' + esc(fab.color || '') + '"></div>';
    html += '      <div class="field"><label>Gramaje (g/m²)</label><input type="number" step="1" min="0" class="input input-num" id="f_weightGsm" value="' + esc(fab.weightGsm || '') + '"></div>';
    html += '      <div class="field"><label>Ancho (cm)</label><input type="number" step="1" min="0" class="input input-num" id="f_widthCm" value="' + esc(fab.widthCm || '') + '"></div>';
    html += '      <div class="field"><label>Rinde (m/kg)</label><input type="number" step="0.01" min="0" class="input input-num" id="f_yieldMPerKg" value="' + esc(fab.yieldMPerKg || '') + '"></div>';
    html += '      <div class="field span-4" style="justify-content:flex-end;">';
    html += '        <div style="font-size:12px;color:#475569;background:#F8FAFC;border:1px solid #E2E8F0;padding:8px 12px;border-radius:7px;">';
    html += '          Consumo teórico tela principal (desde BOM): <strong class="mono" style="color:#0A192F;">' + ns.UI.formatNum(ev.bom.mainFabricTheoreticalMeters, 2) + ' m</strong>';
    if (fab.yieldMPerKg > 0 && ev.bom.mainFabricTheoreticalMeters > 0) {
      html += ' &approx; <strong class="mono" style="color:#2563EB;">' + ns.UI.formatNum(ev.bom.mainFabricTheoreticalMeters / fab.yieldMPerKg, 2) + ' kg</strong>';
    }
    html += '        </div>';
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    html += '</div>'; // fin columna izquierda

    // Columna Derecha: Boceto / Geometral
    html += '<div class="card" style="display:flex;flex-direction:column;">';
    html += '  <div class="card-header"><div><h3>Boceto / Geometral</h3><div class="card-sub">Visible en Carátula de Corte y Circuito</div></div></div>';
    html += '  <div class="card-body" style="flex:1;display:flex;flex-direction:column;justify-content:space-between;">';
    html += '    <div class="sketch-box" id="sketchDropZone">';
    if (order.sketchDataUrl) {
      html += '<img src="' + order.sketchDataUrl + '" alt="Geometral de prenda">';
    } else {
      html += '<div style="color:#64748B;"><strong>Sin geometral cargado</strong><p style="font-size:12px;margin:4px 0 0;">Sube un PNG/JPG/SVG del diseño frontal/trasero o elige una base técnica.</p></div>';
    }
    html += '    </div>';
    html += '    <div style="margin-top:10px;">';
    html += '      <div class="field"><label>Referencia / Nota del Geometral</label><input class="input input-sm" id="f_sketchCaption" placeholder="Ej: Bordado pecho izq. + Estampa espalda" value="' + esc(order.sketchCaption || '') + '"></div>';
    html += '      <div class="sketch-actions">';
    html += '        <label class="btn btn-primary btn-sm" style="cursor:pointer;">' + ICONS.upload + ' Subir Imagen<input type="file" id="sketchFileInput" accept="image/*" style="display:none;"></label>';
    html += '        <select class="select select-sm" id="presetSketchSelect" style="flex:1;min-width:150px;">';
    html += '          <option value="">Usar geometral base...</option>';
    ns.PRESET_SKETCHES.forEach(function (sk) {
      html += '<option value="' + esc(sk.id) + '">' + esc(sk.label) + '</option>';
    });
    html += '        </select>';
    if (order.sketchDataUrl) {
      html += '<button type="button" class="btn btn-danger-outline btn-sm" id="btnRemoveSketch">Quitar</button>';
    }
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    html += '</div>'; // fin editor-two-col

    // Curva de Talles Dinámica + Pedido Stock + Corte Real Stock
    html += '<div class="card" style="margin-bottom:18px;">';
    html += '  <div class="card-header"><div><h3>Curva de Talles Dinámica y Control de Stock</h3><div class="card-sub">Al modificar cantidades de Pedido Cliente o Pedido Stock, se recalcula automáticamente la explosión de Materiales y Avíos (BOM)</div></div>';
    html += '    <div style="display:flex;gap:8px;align-items:center;">';
    if (ev.stockCutUnits > 0) {
      html += '      <button type="button" class="btn btn-outline btn-sm" id="btnClearStockCuts">Limpiar Pedido Stock</button>';
    }
    html += '      <button type="button" class="btn btn-outline btn-sm" id="btnGoToBomFromCurve">Ver Explosión BOM &rarr;</button>';
    html += '    </div>';
    html += '  </div>';
    html += '  <div class="card-body">';
    html += '    <div class="size-grid-wrap">';
    html += '      <table class="size-grid"><thead><tr>';
    html += '<th style="text-align:left;min-width:160px;">Concepto</th>';
    ns.SIZES.forEach(function (sz) {
      html += '<th>' + esc(ns.SIZE_LABELS[sz]) + '</th>';
    });
    html += '<th class="total-col">TOTAL PRENDAS</th>';
    html += '      </tr></thead><tbody>';
    html += '      <tr>';
    html += '        <td style="text-align:left;font-weight:700;font-size:12px;color:#0A192F;padding-left:10px;">PEDIDO CLIENTE</td>';
    ns.SIZES.forEach(function (sz) {
      const val = (order.sizeCurve && order.sizeCurve[sz]) || 0;
      html += '<td><input type="number" min="0" step="1" class="size-curve-input" data-size="' + sz + '" value="' + val + '"></td>';
    });
    html += '        <td class="total-cell" id="sizeCurveBaseCell" style="background:#F1F5F9;color:#0A192F;">' + ev.baseUnits + '</td>';
    html += '      </tr>';
    html += '      <tr style="background:#EFF6FF;">';
    html += '        <td style="text-align:left;font-weight:700;font-size:12px;color:#1D4ED8;padding-left:10px;">PEDIDO STOCK</td>';
    ns.SIZES.forEach(function (sz) {
      const val = (order.stockCutCurve && order.stockCutCurve[sz]) || 0;
      html += '<td><input type="number" min="0" step="1" class="stock-cut-input" data-size="' + sz + '" value="' + val + '" style="border-color:#93C5FD;color:#1D4ED8;font-weight:700;"></td>';
    });
    html += '        <td class="total-cell" id="sizeCurveStockCell" style="background:#DBEAFE;color:#1D4ED8;">' + ev.stockCutUnits + '</td>';
    html += '      </tr>';
    html += '      <tr style="background:#ECFDF5;">';
    html += '        <td style="text-align:left;font-weight:700;font-size:12px;color:#047857;padding-left:10px;">CORTE REAL STOCK</td>';
    ns.SIZES.forEach(function (sz) {
      const val = (order.realStockCutCurve && order.realStockCutCurve[sz]) || 0;
      html += '<td><input type="number" min="0" step="1" class="real-stock-cut-input" data-size="' + sz + '" value="' + val + '" style="border-color:#6EE7B7;color:#047857;font-weight:700;"></td>';
    });
    html += '        <td class="total-cell" id="sizeCurveRealStockCell" style="background:#D1FAE5;color:#047857;">' + ev.realStockCutUnits + '</td>';
    html += '      </tr>';
    html += '      <tr class="row-total">';
    html += '        <td style="text-align:left;font-weight:800;font-size:12px;padding-left:10px;">TOTAL A CORTAR</td>';
    ns.SIZES.forEach(function (sz) {
      html += '<td class="mono" id="combinedSizeCell_' + sz + '" style="font-weight:800;">' + ev.combinedSizeCurve[sz] + '</td>';
    });
    html += '        <td class="total-cell" id="sizeCurveTotalCell">' + ev.totalUnits + '</td>';
    html += '      </tr>';
    html += '      </tbody></table>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    // Planilla de Tizada y Encimada (Sección Corte)
    const cut = ev.cutting;
    const varClass = cut.variancePct > 5 ? 'bad' : (cut.variancePct > 2 ? 'warn' : 'good');

    html += '<div class="card" style="margin-bottom:18px;">';
    html += '  <div class="card-header">';
    html += '    <div><h3>Planilla de Tizada y Encimada (Sección Corte)</h3><div class="card-sub">Registro de rollos/partidas cortadas, consumo real vs. teórico y saldo de rollo</div></div>';
    html += '    <button type="button" class="btn btn-navy btn-sm" id="btnAddCuttingRoll">' + ICONS.plus + ' Registrar Rollo / Partida</button>';
    html += '  </div>';
    html += '  <div class="card-body">';

    // Resumen de métricas de corte
    html += '    <div class="cutting-summary-strip">';
    html += '      <div class="mini-stat ' + (cut.totalCutUnits >= cut.totalOrderUnits && cut.totalOrderUnits > 0 ? 'good' : '') + '"><span>Cortadas / Pedido</span><strong>' + cut.totalCutUnits + ' / ' + cut.totalOrderUnits + ' (' + cut.cutProgressPct + '%)</strong></div>';
    html += '      <div class="mini-stat"><span>Kg Recibidos / Teór. (m)</span><strong>' + ns.UI.formatNum(cut.totalKgReceived, 1) + ' kg · ' + ns.UI.formatNum(cut.totalMetersTheoretical, 1) + ' m</strong></div>';
    html += '      <div class="mini-stat"><span>Metros Encimados</span><strong>' + ns.UI.formatNum(cut.totalMetersUsed, 2) + ' m</strong></div>';
    html += '      <div class="mini-stat"><span>Cons. Real vs Teórico</span><strong>' + ns.UI.formatNum(cut.actualMetersPerUnit, 2) + ' vs ' + ns.UI.formatNum(cut.theoreticalMetersPerUnit, 2) + ' m/u</strong></div>';
    html += '      <div class="mini-stat ' + varClass + '"><span>Desvío Consumo</span><strong>' + (cut.varianceMeters >= 0 ? '+' : '') + ns.UI.formatNum(cut.varianceMeters, 2) + ' m (' + (cut.variancePct >= 0 ? '+' : '') + ns.UI.formatNum(cut.variancePct, 1) + '%)</strong></div>';
    html += '      <div class="mini-stat"><span>Saldo Rollos (m / kg)</span><strong>' + ns.UI.formatNum(cut.totalRollBalanceMeters, 1) + ' m · ' + ns.UI.formatNum(cut.totalRollBalanceKg, 1) + ' kg</strong></div>';
    html += '    </div>';

    if (!order.cuttingRolls || !order.cuttingRolls.length) {
      html += '<div class="empty-state" style="padding:26px 12px;"><h4>Sin rollos / partidas de corte registrados aún</h4><p>Haz clic en "Registrar Rollo / Partida" para cargar la tizada, capas y prendas cortadas por talle.</p></div>';
    } else {
      html += '<div class="table-responsive"><table class="data-table">';
      html += '<thead><tr>';
      html += '  <th>N° Partida / Rollo</th>';
      html += '  <th>Color</th>';
      html += '  <th class="num">Kg Recib.</th>';
      html += '  <th class="num">Largo Tiz. (m)</th>';
      html += '  <th class="num">Capas</th>';
      html += '  <th class="num">Mts Encim.</th>';
      html += '  <th class="num">Merma (kg)</th>';
      html += '  <th class="num">Saldo Rollo</th>';
      html += '  <th>Fecha / Resp.</th>';
      html += '  <th class="center">Acción</th>';
      html += '</tr></thead><tbody>';

      cut.rolls.forEach(function (evRoll, idx) {
        const r = evRoll.roll;
        html += '<tr>';
        html += '  <td><input class="input input-sm mono roll-field" data-idx="' + idx + '" data-field="lotNumber" value="' + esc(r.lotNumber || '') + '" style="min-width:110px;"></td>';
        html += '  <td><input class="input input-sm roll-field" data-idx="' + idx + '" data-field="color" value="' + esc(r.color || '') + '" style="min-width:110px;"></td>';
        html += '  <td class="num"><input type="number" step="0.1" min="0" class="input input-sm input-num roll-field" data-idx="' + idx + '" data-field="kgReceived" value="' + esc(r.kgReceived) + '" style="width:74px;"></td>';
        html += '  <td class="num"><input type="number" step="0.05" min="0" class="input input-sm input-num roll-field" data-idx="' + idx + '" data-field="markerLength" value="' + esc(r.markerLength) + '" style="width:72px;"></td>';
        html += '  <td class="num"><input type="number" step="1" min="0" class="input input-sm input-num roll-field" data-idx="' + idx + '" data-field="plies" value="' + esc(r.plies) + '" style="width:62px;"></td>';
        html += '  <td class="num"><input type="number" step="0.1" min="0" class="input input-sm input-num roll-field" data-idx="' + idx + '" data-field="metersLaid" value="' + esc(r.metersLaid) + '" placeholder="' + evRoll.computedLaid + '" style="width:78px;" title="Auto: Largo × Capas = ' + evRoll.computedLaid + ' m"></td>';
        html += '  <td class="num"><input type="number" step="0.05" min="0" class="input input-sm input-num roll-field" data-idx="' + idx + '" data-field="wasteKg" value="' + esc(r.wasteKg) + '" style="width:68px;"></td>';
        html += '  <td class="num" style="white-space:nowrap;"><strong>' + ns.UI.formatNum(evRoll.rollBalanceMeters, 1) + ' m</strong><div style="font-size:10px;color:#64748B;">' + ns.UI.formatNum(evRoll.rollBalanceKg, 1) + ' kg</div></td>';
        html += '  <td>';
        html += '    <input type="date" class="input input-sm roll-field" data-idx="' + idx + '" data-field="cutDate" value="' + esc(r.cutDate || '') + '" style="margin-bottom:3px;width:128px;">';
        html += '    <input class="input input-sm roll-field" data-idx="' + idx + '" data-field="responsible" placeholder="Responsable" value="' + esc(r.responsible || '') + '" style="width:128px;">';
        html += '  </td>';
        html += '  <td class="center"><button type="button" class="btn btn-danger-outline btn-icon btn-sm btn-del-roll" data-idx="' + idx + '" title="Eliminar partida">' + ICONS.trash + '</button></td>';
        html += '</tr>';

        // Subfila de prendas cortadas por talle para esta partida
        html += '<tr style="background:#F8FAFC;">';
        html += '  <td colspan="10" style="padding:6px 10px;">';
        html += '    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">';
        html += '      <span style="font-size:11px;font-weight:800;color:#0A192F;text-transform:uppercase;">Cortadas por Talle (' + esc(r.lotNumber || ('Rollo ' + (idx + 1))) + '):</span>';
        ns.SIZES.forEach(function (sz) {
          const val = (r.cutBySize && r.cutBySize[sz]) || 0;
          html += '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;color:#475569;">' + sz +
            '<input type="number" min="0" step="1" class="input input-sm input-num roll-size-input" data-idx="' + idx + '" data-size="' + sz + '" value="' + val + '" style="width:52px;padding:3px 5px;"></label>';
        });
        html += '      <span class="badge badge-navy mono">Subtotal: ' + evRoll.rowCutUnits + ' u.</span>';
        html += '      <button type="button" class="btn btn-outline btn-sm btn-fill-remaining" data-idx="' + idx + '" style="margin-left:auto;font-size:11px;">Cargar saldo faltante</button>';
        html += '    </div>';
        html += '  </td>';
        html += '</tr>';
      });

      // Fila de control acumulado por talle vs pedido
      html += '<tr class="row-total"><td colspan="10" style="padding:8px 10px;">';
      html += '  <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:11.5px;">';
      html += '    <span>ACUMULADO CORTE VS PEDIDO:</span>';
      ns.SIZES.forEach(function (sz) {
        const diff = cut.diffBySize[sz];
        const diffColor = diff === 0 ? '#6EE7B7' : (diff < 0 ? '#FCA5A5' : '#93C5FD');
        html += '<span class="mono">' + sz + ': ' + cut.cutBySize[sz] + '/' + (ev.combinedSizeCurve[sz] || 0) +
          ' <small style="color:' + diffColor + '">(' + (diff > 0 ? '+' : '') + diff + ')</small></span>';
      });
      html += '    <span class="mono" style="margin-left:auto;">TOTAL CORTADO: ' + cut.totalCutUnits + ' / ' + cut.totalOrderUnits + '</span>';
      html += '  </div>';
      html += '</td></tr>';

      html += '</tbody></table></div>';
    }

    html += '  </div>';
    html += '</div>';

    // Bloque de Novedades de Corte (replicado en Circuito Completo)
    html += '<div class="card">';
    html += '  <div class="card-header"><div><h3>Bloque de Novedades y Observaciones de Corte</h3><div class="card-sub">Este texto se replica automáticamente en la hoja de Circuito Completo y en las Páginas 1 y 2 del PDF</div></div></div>';
    html += '  <div class="card-body">';
    html += '    <textarea class="textarea" id="f_notes" placeholder="Anotar detalles de tizada, sentido de pelo, cambios de tono entre partidas, talles especiales, reservas para bordado/estampa...">' + esc(order.notes || '') + '</textarea>';
    html += '  </div>';
    html += '</div>';

    return html;
  }

  /* ==========================================================================
     PESTAÑA 2: EXPLOSIÓN AUTOMÁTICA DE MATERIALES Y AVÍOS (MÓDULO 2 - BOM)
     ========================================================================== */
  function renderTabAvios(order, ev) {
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    const templates = ns.DB.getBomTemplates();
    const bom = ev.bom;

    let html = '';

    // Barra superior BOM
    html += '<div class="toolbar-bar">';
    html += '  <div class="filter-group">';
    html += '    <strong style="color:#0A192F;">Motor de Explosión BOM:</strong>';
    html += '    <span class="badge badge-blue">Curva actual: ' + ev.totalUnits + ' prendas</span>';
    if (bom.hasShortage) {
      html += '<span class="badge badge-red">' + ICONS.alert + ' ' + bom.shortageCount + ' material(es) con faltante de stock</span>';
    } else {
      html += '<span class="badge badge-green">Stock suficiente para todos los materiales</span>';
    }
    html += '  </div>';
    html += '  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">';
    html += '    <select class="select select-sm" id="bomReloadSelect" style="max-width:240px;">';
    html += '      <option value="">Cargar desde Ficha Técnica...</option>';
    templates.forEach(function (t) {
      html += '<option value="' + esc(t.id) + '"' + (order.templateId === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>';
    });
    html += '    </select>';
    html += '    <button type="button" class="btn btn-outline btn-sm" id="btnReloadBom">' + ICONS.refresh + ' Aplicar Plantilla</button>';
    html += '    <button type="button" class="btn btn-primary btn-sm" id="btnAddBomRow">' + ICONS.plus + ' Agregar Avío / Material</button>';
    html += '  </div>';
    html += '</div>';

    // Mini referencia de la curva de talles activa
    html += '<div class="card" style="margin-bottom:14px;">';
    html += '  <div class="card-body" style="padding:10px 16px;display:flex;align-items:center;gap:14px;flex-wrap:wrap;">';
    html += '    <span style="font-size:11px;font-weight:800;text-transform:uppercase;color:#64748B;">Curva Base (Unidades):</span>';
    ns.SIZES.forEach(function (sz) {
      const q = (order.sizeCurve && order.sizeCurve[sz]) || 0;
      html += '<span class="mono" style="font-size:12px;"><strong>' + sz + ':</strong> ' + q + '</span>';
    });
    html += '    <span class="badge badge-navy mono" style="margin-left:auto;">TOTAL: ' + ev.totalUnits + ' u.</span>';
    html += '  </div>';
    html += '</div>';

    // Tabla principal de Explosión de Avíos
    html += '<div class="card">';
    html += '  <div class="card-header"><div><h3>Explosión Automática de Materiales y Avíos (Planilla AVIOS)</h3><div class="card-sub">Regla Variable por Talle = [Consumo talle × Prendas talle] · Regla Fija por Prenda = [Cantidad unitaria × Prendas]</div></div></div>';
    html += '  <div class="table-responsive">';
    html += '    <table class="data-table">';
    html += '      <thead><tr>';
    html += '        <th style="min-width:210px;">Material / Avío</th>';
    html += '        <th>Regla Cálculo</th>';
    html += '        <th class="center">Unid.</th>';
    ns.SIZES.forEach(function (sz) {
      html += '<th class="num">' + sz + '</th>';
    });
    html += '        <th class="num" style="background:#DBEAFE;color:#0A192F;">TOTAL REQ.</th>';
    html += '        <th style="min-width:125px;">Nro. Lote / Partida</th>';
    html += '        <th class="num" style="min-width:110px;">Stock Disp.</th>';
    html += '        <th class="center">Estado Stock</th>';
    html += '        <th class="center">Config.</th>';
    html += '      </tr></thead><tbody>';

    if (!bom.rows.length) {
      html += '<tr><td colspan="16"><div class="empty-state"><h4>Sin materiales cargados en esta OP</h4><p>Selecciona una plantilla del Catálogo BOM o agrega materiales manualmente.</p></div></td></tr>';
    } else {
      bom.rows.forEach(function (row, idx) {
        const it = row.item;
        const isShortage = row.stockStatus === 'shortage';
        const isExpanded = expandedBomItemId === it.id;

        html += '<tr class="' + (isShortage ? 'row-shortage' : '') + '">';
        html += '  <td>';
        html += '    <input class="input input-sm bom-field" data-idx="' + idx + '" data-field="description" value="' + esc(it.description) + '" style="font-weight:600;">';
        if (it.isMainFabric) {
          html += '<div style="font-size:10px;color:#2563EB;font-weight:700;margin-top:2px;">★ Tela Principal (Vinculada a Corte)</div>';
        }
        html += '  </td>';
        html += '  <td>';
        html += '    <select class="select select-sm bom-field" data-idx="' + idx + '" data-field="ruleType" style="min-width:130px;">';
        html += '      <option value="variable"' + (it.ruleType === 'variable' ? ' selected' : '') + '>Variable x Talle</option>';
        html += '      <option value="fixed"' + (it.ruleType !== 'variable' ? ' selected' : '') + '>Fijo x Prenda</option>';
        html += '    </select>';
        if (it.ruleType !== 'variable') {
          html += '<div style="display:flex;align-items:center;gap:4px;margin-top:3px;font-size:11px;color:#475569;">Unit: <input type="number" step="0.01" min="0" class="input input-sm input-num bom-field" data-idx="' + idx + '" data-field="fixedConsumption" value="' + esc(it.fixedConsumption) + '" style="width:66px;padding:2px 5px;"></div>';
        }
        html += '  </td>';
        html += '  <td class="center">';
        html += '    <select class="select select-sm bom-field" data-idx="' + idx + '" data-field="unit" style="width:68px;">';
        ns.UNITS.forEach(function (u) {
          html += '<option value="' + u.value + '"' + (it.unit === u.value ? ' selected' : '') + '>' + u.short + '</option>';
        });
        html += '    </select>';
        html += '  </td>';

        ns.SIZES.forEach(function (sz) {
          const val = row.perSize[sz];
          html += '<td class="num" style="color:' + (val > 0 ? '#0A192F' : '#CBD5E1') + ';">' + (val > 0 ? ns.UI.formatNum(val) : '0') + '</td>';
        });

        html += '  <td class="num" style="background:#EFF6FF;font-weight:800;color:#1D4ED8;font-size:13px;">' + ns.UI.formatNum(row.totalRequired) + ' ' + esc(ns.formatUnit(it.unit)) + '</td>';
        html += '  <td><input class="input input-sm mono bom-field" data-idx="' + idx + '" data-field="lotNumber" placeholder="Lote / Partida" value="' + esc(it.lotNumber || '') + '"></td>';
        html += '  <td class="num"><input type="number" step="0.1" min="0" class="input input-sm input-num bom-field" data-idx="' + idx + '" data-field="stockAvailable" value="' + esc(row.stockAvailable) + '" style="width:86px;"></td>';
        html += '  <td class="center">';
        if (row.stockStatus === 'shortage') {
          html += '<span class="badge badge-red">Falta ' + ns.UI.formatNum(Math.abs(row.stockDiff)) + '</span>';
        } else if (row.stockStatus === 'tight') {
          html += '<span class="badge badge-yellow">Justo (+' + ns.UI.formatNum(row.stockDiff) + ')</span>';
        } else {
          html += '<span class="badge badge-green">OK (+' + ns.UI.formatNum(row.stockDiff) + ')</span>';
        }
        html += '  </td>';
        html += '  <td class="center" style="white-space:nowrap;">';
        if (it.ruleType === 'variable') {
          html += '<button type="button" class="btn ' + (isExpanded ? 'btn-primary' : 'btn-outline') + ' btn-sm btn-toggle-var" data-id="' + esc(it.id) + '" title="Editar consumos unitarios por talle">Consumos</button> ';
        }
        html += '<button type="button" class="btn btn-danger-outline btn-icon btn-sm btn-del-bom" data-idx="' + idx + '" title="Eliminar ítem">' + ICONS.trash + '</button>';
        html += '  </td>';
        html += '</tr>';

        // Fila expandida para editar consumos unitarios por talle
        if (it.ruleType === 'variable' && isExpanded) {
          html += '<tr style="background:#EFF6FF;">';
          html += '  <td colspan="16" style="padding:10px 14px;">';
          html += '    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">';
          html += '      <span style="font-size:11px;font-weight:800;color:#1D4ED8;text-transform:uppercase;">Consumo Unitario por Prenda (' + esc(it.unit) + '/u):</span>';
          ns.SIZES.forEach(function (sz) {
            const c = (it.perSizeConsumption && it.perSizeConsumption[sz]) || 0;
            html += '<label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:700;">' + sz +
              '<input type="number" step="0.01" min="0" class="input input-sm input-num bom-var-input" data-idx="' + idx + '" data-size="' + sz + '" value="' + c + '" style="width:66px;padding:3px 5px;"></label>';
          });
          html += '      <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;margin-left:auto;"><input type="checkbox" class="bom-main-fabric-chk" data-idx="' + idx + '"' + (it.isMainFabric ? ' checked' : '') + '> Usar como Tela Principal en Corte</label>';
          html += '    </div>';
          html += '  </td>';
          html += '</tr>';
        }
      });
    }

    html += '      </tbody></table>';
    html += '  </div>';
    html += '</div>';

    return html;
  }

  /* ==========================================================================
     PESTAÑA 3: CIRCUITO COMPLETO Y HOJA DE RUTA (MÓDULO 3)
     ========================================================================== */
  function renderTabCircuito(order, ev) {
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    const cir = ev.circuit;

    let html = '';

    // Bloque sincronizado de Cabecera + Geometral + Novedades desde Corte
    html += '<div class="synced-summary-grid">';
    html += '  <div class="card">';
    html += '    <div class="card-header"><h3>Datos Sincronizados desde Carátula / Corte</h3><button type="button" class="btn btn-outline btn-sm" id="btnEditMasterFromCircuit">Editar Carátula</button></div>';
    html += '    <div class="card-body">';
    html += '      <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;font-size:12.5px;margin-bottom:12px;">';
    html += '        <div><span style="color:#64748B;display:block;font-size:10px;text-transform:uppercase;font-weight:700;">Cliente</span><strong>' + esc(order.client || 'LIBERTY') + '</strong></div>';
    html += '        <div><span style="color:#64748B;display:block;font-size:10px;text-transform:uppercase;font-weight:700;">Artículo / Modelo</span><strong>' + esc(order.article || '—') + '</strong></div>';
    html += '        <div><span style="color:#64748B;display:block;font-size:10px;text-transform:uppercase;font-weight:700;">Tela / Color</span><strong>' + esc((order.fabric && order.fabric.externalFabric) || '—') + ' (' + esc((order.fabric && order.fabric.color) || '—') + ')</strong></div>';
    html += '      </div>';

    // Curva de talles resumida
    html += '      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;padding:8px 10px;background:#F8FAFC;border-radius:7px;border:1px solid #E2E8F0;font-size:12px;">';
    html += '        <strong style="color:#0A192F;">Curva:</strong>';
    ns.SIZES.forEach(function (sz) {
      html += '<span class="mono">' + sz + ': <strong>' + ((order.sizeCurve && order.sizeCurve[sz]) || 0) + '</strong></span>';
    });
    html += '        <span class="badge badge-navy mono" style="margin-left:auto;">Total: ' + ev.totalUnits + '</span>';
    html += '      </div>';

    // Bloque de Novedades sincronizado
    html += '      <div style="font-size:11px;font-weight:800;color:#92400E;text-transform:uppercase;margin-bottom:4px;">Novedades de Corte (Sincronizado Automáticamente)</div>';
    html += '      <div class="novedades-box">' + esc(order.notes || 'Sin novedades registradas en Corte.') + '</div>';
    html += '    </div>';
    html += '  </div>';

    // Geometral sincronizado + Progreso
    html += '  <div class="card">';
    html += '    <div class="card-header"><h3>Referencia Visual & Avance</h3><span class="badge ' + (cir.isCompleted ? 'badge-green' : 'badge-blue') + ' mono">' + cir.progressPct + '%</span></div>';
    html += '    <div class="card-body" style="display:flex;flex-direction:column;gap:10px;">';
    html += '      <div style="border:1px solid #E2E8F0;border-radius:8px;padding:8px;text-align:center;background:#fff;min-height:130px;display:flex;align-items:center;justify-content:center;">';
    if (order.sketchDataUrl) {
      html += '<img src="' + order.sketchDataUrl + '" alt="Geometral" style="max-width:100%;max-height:130px;object-fit:contain;">';
    } else {
      html += '<span style="color:#94A3B8;font-size:12px;">Sin geometral adjunto</span>';
    }
    html += '      </div>';
    html += '      <div>';
    html += '        <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;"><span>Estaciones completadas</span><span class="mono">' + cir.totalCompleted + ' / ' + cir.totalActive + '</span></div>';
    html += '        <div class="progress-bar-wrap" style="height:9px;"><div class="progress-bar-fill ' + (cir.isCompleted ? 'done' : '') + '" style="width:' + cir.progressPct + '%"></div></div>';
    html += '        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#64748B;margin-top:6px;">';
    html += '          <span>Fallas/2das acumuladas: <strong class="mono" style="color:' + (cir.totalDefects > 0 ? '#DC2626' : '#059669') + ';">' + cir.totalDefects + ' u.</strong></span>';
    html += '        </div>';
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    // Tabla de Estaciones de la Hoja de Ruta
    html += '<div class="card">';
    html += '  <div class="card-header">';
    html += '    <div><h3>Hoja de Ruta — Estaciones de Producción</h3><div class="card-sub">Registra taller responsable, cantidades recibidas vs. entregadas, fallas/segundas y fechas de control</div></div>';
    html += '    <button type="button" class="btn btn-outline btn-sm" id="btnAddStation">' + ICONS.plus + ' Agregar Estación</button>';
    html += '  </div>';
    html += '  <div class="table-responsive">';
    html += '    <table class="data-table">';
    html += '      <thead><tr>';
    html += '        <th style="width:42px;" class="center">#</th>';
    html += '        <th style="min-width:190px;">Estación del Circuito</th>';
    html += '        <th style="min-width:145px;">Estado</th>';
    html += '        <th style="min-width:185px;">Taller / Responsable</th>';
    html += '        <th class="num">Recib.</th>';
    html += '        <th class="num">Entreg.</th>';
    html += '        <th class="num">Fallas/2das</th>';
    html += '        <th>Entrada / Salida</th>';
    html += '        <th style="min-width:180px;">Observaciones</th>';
    html += '        <th class="center">Rápido</th>';
    html += '      </tr></thead><tbody>';

    (order.circuit || []).forEach(function (st, idx) {
      const isDone = st.status === 'terminado';
      const isNA = st.status === 'no_aplica';
      const rowStyle = isNA ? 'opacity:0.55;background:#F8FAFC;' : (isDone ? 'background:#F0FDF4;' : '');
      const rec = ns.Calculator.num(st.qtyReceived);
      const del = ns.Calculator.num(st.qtyDelivered);
      const calcDef = (rec > 0 && del > 0 && del < rec) ? (rec - del) : 0;
      const shownDef = st.qtyDefects > 0 ? st.qtyDefects : calcDef;

      html += '<tr style="' + rowStyle + '">';
      html += '  <td class="center mono" style="font-weight:800;color:#64748B;">' + (idx + 1) + '</td>';
      html += '  <td><input class="input input-sm st-field" data-idx="' + idx + '" data-field="name" value="' + esc(st.name) + '" style="font-weight:700;"></td>';
      html += '  <td>';
      html += '    <select class="select select-sm st-field" data-idx="' + idx + '" data-field="status">';
      ns.STATION_STATUSES.forEach(function (sOpt) {
        html += '<option value="' + sOpt.value + '"' + (st.status === sOpt.value ? ' selected' : '') + '>' + esc(sOpt.label) + '</option>';
      });
      html += '    </select>';
      html += '  </td>';
      html += '  <td><input class="input input-sm st-field" data-idx="' + idx + '" data-field="workshop" placeholder="Interno o externo..." value="' + esc(st.workshop || '') + '"></td>';
      html += '  <td class="num"><input type="number" min="0" step="1" class="input input-sm input-num st-field" data-idx="' + idx + '" data-field="qtyReceived" value="' + esc(st.qtyReceived || 0) + '" style="width:66px;"></td>';
      html += '  <td class="num"><input type="number" min="0" step="1" class="input input-sm input-num st-field" data-idx="' + idx + '" data-field="qtyDelivered" value="' + esc(st.qtyDelivered || 0) + '" style="width:66px;"></td>';
      html += '  <td class="num"><input type="number" min="0" step="1" class="input input-sm input-num st-field" data-idx="' + idx + '" data-field="qtyDefects" value="' + esc(shownDef) + '" style="width:60px;color:' + (shownDef > 0 ? '#DC2626' : '#059669') + ';"></td>';
      html += '  <td>';
      html += '    <div style="display:flex;flex-direction:column;gap:3px;">';
      html += '      <input type="date" class="input input-sm st-field" data-idx="' + idx + '" data-field="dateIn" value="' + esc(st.dateIn || '') + '" title="Fecha de Entrada" style="width:128px;">';
      html += '      <input type="date" class="input input-sm st-field" data-idx="' + idx + '" data-field="dateOut" value="' + esc(st.dateOut || '') + '" title="Fecha de Salida" style="width:128px;">';
      html += '    </div>';
      html += '  </td>';
      html += '  <td><input class="input input-sm st-field" data-idx="' + idx + '" data-field="notes" placeholder="Observaciones..." value="' + esc(st.notes || '') + '"></td>';
      html += '  <td class="center" style="white-space:nowrap;">';
      if (!isDone && !isNA) {
        html += '<button type="button" class="btn btn-emerald btn-icon btn-sm btn-complete-st" data-idx="' + idx + '" title="Marcar estación como Terminada">' + ICONS.check + '</button>';
      } else if (isDone) {
        html += '<span class="badge badge-green">OK</span>';
      }
      if (idx >= 7) {
        html += ' <button type="button" class="btn btn-danger-outline btn-icon btn-sm btn-del-st" data-idx="' + idx + '" title="Eliminar estación extra">' + ICONS.trash + '</button>';
      }
      html += '  </td>';
      html += '</tr>';
    });

    html += '      </tbody></table>';
    html += '  </div>';
    html += '</div>';

    return html;
  }

  /* ==========================================================================
     EVENT BINDING
     ========================================================================== */
  function bindCommonEvents(container, order) {
    const backBtn = container.querySelector('#btnBackDash');
    if (backBtn) {
      backBtn.addEventListener('click', function () {
        ns.App.navigate('dashboard');
      });
    }

    const printBtn = container.querySelector('#btnPrintR050');
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        ns.PrintR050.openPreview(order.id);
      });
    }

    container.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const nextTab = btn.getAttribute('data-tab');
        render(container, order.id, nextTab);
      });
    });
  }

  function applyTemplateToOrder(order, tplId, preserveLots) {
    const tpl = ns.DB.getBomTemplates().find(function (t) { return t.id === tplId; });
    if (!tpl) return false;

    const existingLots = {};
    if (preserveLots && order.bomItems) {
      order.bomItems.forEach(function (b) {
        if (b.lotNumber) {
          existingLots[b.materialId || b.description] = b.lotNumber;
        }
      });
    }

    order.templateId = tpl.id;
    if (!order.article) order.article = tpl.name;
    if (tpl.defaultFabric) {
      order.fabric = Object.assign({}, order.fabric, JSON.parse(JSON.stringify(tpl.defaultFabric)));
    }
    if (!order.sketchDataUrl && tpl.sketchId) {
      const sk = ns.PRESET_SKETCHES.find(function (s) { return s.id === tpl.sketchId; });
      if (sk) {
        order.sketchDataUrl = sk.dataUrl;
        order.sketchCaption = tpl.name;
      }
    }

    const stockCatalog = ns.DB.getStockCatalog();
    order.bomItems = tpl.items.map(function (it) {
      const copy = JSON.parse(JSON.stringify(it));
      copy.id = ns.DB.uid('bi');
      const prevLot = existingLots[copy.materialId || copy.description];
      if (prevLot) copy.lotNumber = prevLot;
      // Sincronizar stock actual desde catálogo
      const st = stockCatalog.find(function (s) { return s.id === copy.materialId; });
      if (st) copy.stockAvailable = st.stock;
      return copy;
    });

    persist(order);
    return true;
  }

  function bindCorteEvents(container, order) {
    const mapTextField = function (id, prop) {
      const el = container.querySelector('#' + id);
      if (!el) return;
      el.addEventListener('input', function (e) {
        order[prop] = e.target.value;
        persist(order);
        updateHeaderLive(container, order);
      });
    };

    mapTextField('f_opNumber', 'opNumber');
    mapTextField('f_issueDate', 'issueDate');
    mapTextField('f_deliveryDate', 'deliveryDate');
    mapTextField('f_orderNoteNumber', 'orderNoteNumber');
    mapTextField('f_client', 'client');
    mapTextField('f_article', 'article');
    mapTextField('f_sketchCaption', 'sketchCaption');
    mapTextField('f_notes', 'notes');

    // Campos de tela
    ['externalFabric', 'color', 'weightGsm', 'widthCm', 'yieldMPerKg'].forEach(function (prop) {
      const el = container.querySelector('#f_' + prop);
      if (!el) return;
      el.addEventListener('input', function (e) {
        order.fabric = order.fabric || {};
        order.fabric[prop] = (prop === 'externalFabric' || prop === 'color')
          ? e.target.value
          : ns.Calculator.num(e.target.value);
        persist(order);
      });
      if (prop === 'yieldMPerKg') {
        el.addEventListener('change', function () {
          render(container, order.id, 'corte');
        });
      }
    });

    // Aplicar Plantilla BOM
    const btnApplyTpl = container.querySelector('#btnApplyTemplate');
    if (btnApplyTpl) {
      btnApplyTpl.addEventListener('click', function () {
        const sel = container.querySelector('#f_templateId');
        const tplId = sel ? sel.value : '';
        if (!tplId) {
          ns.UI.showToast('Selecciona una plantilla de Ficha Técnica (BOM) primero.', 'warning');
          return;
        }
        if (order.bomItems && order.bomItems.length > 0 && !confirm('¿Deseas aplicar esta Ficha Técnica? Se recalculará el listado de Materiales y Avíos (se conservarán los Nros. de Lote coincidentes).')) {
          return;
        }
        applyTemplateToOrder(order, tplId, true);
        ns.UI.showToast('Ficha Técnica aplicada y BOM explotado automáticamente.', 'success');
        render(container, order.id, 'corte');
      });
    }

    // Curva de talles (Pedido Base)
    container.querySelectorAll('.size-curve-input').forEach(function (inp) {
      inp.addEventListener('input', function (e) {
        const sz = inp.getAttribute('data-size');
        order.sizeCurve = order.sizeCurve || ns.Calculator.emptySizeMap(0);
        order.sizeCurve[sz] = Math.max(0, parseInt(e.target.value, 10) || 0);
        persist(order);
        updateHeaderLive(container, order);
      });
      inp.addEventListener('change', function () {
        render(container, order.id, 'corte');
      });
    });

    // Pedido Stock
    container.querySelectorAll('.stock-cut-input').forEach(function (inp) {
      inp.addEventListener('input', function (e) {
        const sz = inp.getAttribute('data-size');
        order.stockCutCurve = order.stockCutCurve || ns.Calculator.emptySizeMap(0);
        order.stockCutCurve[sz] = Math.max(0, parseInt(e.target.value, 10) || 0);
        persist(order);
        updateHeaderLive(container, order);
      });
      inp.addEventListener('change', function () {
        render(container, order.id, 'corte');
      });
    });

    // Corte Real Stock
    container.querySelectorAll('.real-stock-cut-input').forEach(function (inp) {
      inp.addEventListener('input', function (e) {
        const sz = inp.getAttribute('data-size');
        order.realStockCutCurve = order.realStockCutCurve || ns.Calculator.emptySizeMap(0);
        order.realStockCutCurve[sz] = Math.max(0, parseInt(e.target.value, 10) || 0);
        persist(order);
        updateHeaderLive(container, order);
      });
      inp.addEventListener('change', function () {
        render(container, order.id, 'corte');
      });
    });

    const btnClearStockCuts = container.querySelector('#btnClearStockCuts');
    if (btnClearStockCuts) {
      btnClearStockCuts.addEventListener('click', function () {
        order.stockCutCurve = ns.Calculator.emptySizeMap(0);
        persist(order);
        ns.UI.showToast('Pedido Stock reiniciado a 0.', 'info');
        render(container, order.id, 'corte');
      });
    }

    const btnGoBom = container.querySelector('#btnGoToBomFromCurve');
    if (btnGoBom) {
      btnGoBom.addEventListener('click', function () {
        render(container, order.id, 'avios');
      });
    }

    // Subir imagen de Geometral (con compresión ligera para localStorage)
    const fileInput = container.querySelector('#sketchFileInput');
    if (fileInput) {
      fileInput.addEventListener('change', function (e) {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = function (evLoad) {
          const rawUrl = evLoad.target.result;
          if (file.type === 'image/svg+xml' || rawUrl.length < 220000) {
            order.sketchDataUrl = rawUrl;
            persist(order);
            ns.UI.showToast('Geometral cargado correctamente.', 'success');
            render(container, order.id, 'corte');
          } else {
            // Redimensionar en canvas para ahorrar espacio en LocalStorage
            const img = new Image();
            img.onload = function () {
              const maxW = 900;
              const scale = Math.min(1, maxW / img.width);
              const canvas = document.createElement('canvas');
              canvas.width = Math.round(img.width * scale);
              canvas.height = Math.round(img.height * scale);
              const ctx = canvas.getContext('2d');
              ctx.fillStyle = '#FFFFFF';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
              order.sketchDataUrl = canvas.toDataURL('image/jpeg', 0.84);
              persist(order);
              ns.UI.showToast('Geometral optimizado y cargado.', 'success');
              render(container, order.id, 'corte');
            };
            img.src = rawUrl;
          }
        };
        reader.readAsDataURL(file);
      });
    }

    // Geometral predefinido
    const presetSel = container.querySelector('#presetSketchSelect');
    if (presetSel) {
      presetSel.addEventListener('change', function (e) {
        const sk = ns.PRESET_SKETCHES.find(function (s) { return s.id === e.target.value; });
        if (sk) {
          order.sketchDataUrl = sk.dataUrl;
          if (!order.sketchCaption) order.sketchCaption = sk.label;
          persist(order);
          render(container, order.id, 'corte');
        }
      });
    }

    const btnRemoveSketch = container.querySelector('#btnRemoveSketch');
    if (btnRemoveSketch) {
      btnRemoveSketch.addEventListener('click', function () {
        order.sketchDataUrl = '';
        persist(order);
        render(container, order.id, 'corte');
      });
    }

    // Planilla de Tizada y Encimada (Corte)
    const btnAddRoll = container.querySelector('#btnAddCuttingRoll');
    if (btnAddRoll) {
      btnAddRoll.addEventListener('click', function () {
        order.cuttingRolls = order.cuttingRolls || [];
        order.cuttingRolls.push({
          id: ns.DB.uid('cut'),
          lotNumber: 'R-' + String(order.cuttingRolls.length + 1).padStart(2, '0'),
          color: (order.fabric && order.fabric.color) || '',
          kgReceived: 25,
          metersLaid: 0,
          markerLength: 4.0,
          plies: 10,
          cutBySize: ns.Calculator.emptySizeMap(0),
          wasteKg: 0.5,
          cutDate: ns.DB.todayIso(0),
          responsible: ''
        });
        persist(order);
        render(container, order.id, 'corte');
      });
    }

    container.querySelectorAll('.roll-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const field = inp.getAttribute('data-field');
        const roll = order.cuttingRolls[idx];
        if (!roll) return;
        const numFields = ['kgReceived', 'markerLength', 'plies', 'metersLaid', 'wasteKg'];
        roll[field] = numFields.indexOf(field) >= 0 ? ns.Calculator.num(e.target.value) : e.target.value;
        // Si modificó largo o capas y metersLaid era 0, actualizar metros encimados sugeridos
        if ((field === 'markerLength' || field === 'plies') && (!roll.metersLaid || roll.metersLaid === 0)) {
          roll.metersLaid = ns.Calculator.round2(roll.markerLength * roll.plies);
        }
        persist(order);
        render(container, order.id, 'corte');
      });
    });

    container.querySelectorAll('.roll-size-input').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const sz = inp.getAttribute('data-size');
        const roll = order.cuttingRolls[idx];
        if (!roll) return;
        roll.cutBySize = roll.cutBySize || ns.Calculator.emptySizeMap(0);
        roll.cutBySize[sz] = Math.max(0, parseInt(e.target.value, 10) || 0);
        persist(order);
        render(container, order.id, 'corte');
      });
    });

    container.querySelectorAll('.btn-fill-remaining').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        const roll = order.cuttingRolls[idx];
        if (!roll) return;
        // Calcular cuánto falta cortar excluyendo esta misma fila
        const otherCut = ns.Calculator.emptySizeMap(0);
        order.cuttingRolls.forEach(function (r, rIdx) {
          if (rIdx === idx) return;
          ns.SIZES.forEach(function (sz) {
            otherCut[sz] += Math.max(0, parseInt((r.cutBySize && r.cutBySize[sz]) || 0, 10));
          });
        });
        const combinedCurve = ns.Calculator.getCombinedSizeCurve(order);
        roll.cutBySize = ns.Calculator.emptySizeMap(0);
        ns.SIZES.forEach(function (sz) {
          const req = Math.max(0, parseInt(combinedCurve[sz] || 0, 10));
          roll.cutBySize[sz] = Math.max(0, req - otherCut[sz]);
        });
        persist(order);
        ns.UI.showToast('Saldo faltante de la curva asignado a la partida.', 'success');
        render(container, order.id, 'corte');
      });
    });

    container.querySelectorAll('.btn-del-roll').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        if (confirm('¿Eliminar esta partida / rollo de la planilla de corte?')) {
          order.cuttingRolls.splice(idx, 1);
          persist(order);
          render(container, order.id, 'corte');
        }
      });
    });
  }

  function bindAviosEvents(container, order) {
    const btnReload = container.querySelector('#btnReloadBom');
    if (btnReload) {
      btnReload.addEventListener('click', function () {
        const sel = container.querySelector('#bomReloadSelect');
        const tplId = sel ? sel.value : '';
        if (!tplId) {
          ns.UI.showToast('Selecciona una Ficha Técnica para cargar.', 'warning');
          return;
        }
        if (order.bomItems.length > 0 && !confirm('¿Reemplazar los avíos actuales con la plantilla seleccionada? (Se conservarán los Nros. de Lote coincidentes)')) {
          return;
        }
        applyTemplateToOrder(order, tplId, true);
        ns.UI.showToast('Explosión de Materiales y Avíos actualizada.', 'success');
        render(container, order.id, 'avios');
      });
    }

    const btnAdd = container.querySelector('#btnAddBomRow');
    if (btnAdd) {
      btnAdd.addEventListener('click', function () {
        const newItem = {
          id: ns.DB.uid('bi'),
          description: 'Nuevo Avío / Material',
          ruleType: 'fixed',
          unit: 'un',
          isMainFabric: false,
          perSizeConsumption: ns.Calculator.emptySizeMap(1),
          fixedConsumption: 1,
          stockAvailable: 100,
          lotNumber: ''
        };
        order.bomItems.push(newItem);
        persist(order);
        render(container, order.id, 'avios');
      });
    }

    container.querySelectorAll('.bom-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const field = inp.getAttribute('data-field');
        const item = order.bomItems[idx];
        if (!item) return;

        if (field === 'fixedConsumption' || field === 'stockAvailable') {
          item[field] = ns.Calculator.num(e.target.value);
        } else {
          item[field] = e.target.value;
        }
        if (field === 'ruleType' && item.ruleType === 'variable') {
          item.perSizeConsumption = item.perSizeConsumption || ns.Calculator.emptySizeMap(1);
          expandedBomItemId = item.id;
        }
        persist(order);
        render(container, order.id, 'avios');
      });
    });

    container.querySelectorAll('.btn-toggle-var').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        expandedBomItemId = (expandedBomItemId === id) ? null : id;
        render(container, order.id, 'avios');
      });
    });

    container.querySelectorAll('.bom-var-input').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const sz = inp.getAttribute('data-size');
        const item = order.bomItems[idx];
        if (!item) return;
        item.perSizeConsumption = item.perSizeConsumption || ns.Calculator.emptySizeMap(0);
        item.perSizeConsumption[sz] = ns.Calculator.num(e.target.value);
        persist(order);
        render(container, order.id, 'avios');
      });
    });

    container.querySelectorAll('.bom-main-fabric-chk').forEach(function (chk) {
      chk.addEventListener('change', function (e) {
        const idx = parseInt(chk.getAttribute('data-idx'), 10);
        order.bomItems.forEach(function (it, i) {
          it.isMainFabric = (i === idx) ? e.target.checked : false;
        });
        persist(order);
        render(container, order.id, 'avios');
      });
    });

    container.querySelectorAll('.btn-del-bom').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        order.bomItems.splice(idx, 1);
        persist(order);
        render(container, order.id, 'avios');
      });
    });
  }

  function bindCircuitoEvents(container, order) {
    const btnEditMaster = container.querySelector('#btnEditMasterFromCircuit');
    if (btnEditMaster) {
      btnEditMaster.addEventListener('click', function () {
        render(container, order.id, 'corte');
      });
    }

    const btnAddSt = container.querySelector('#btnAddStation');
    if (btnAddSt) {
      btnAddSt.addEventListener('click', function () {
        order.circuit.push({
          id: ns.DB.uid('st'),
          code: 'EXT',
          name: 'Proceso Adicional / Taller Externo',
          stageGroup: 'confeccion',
          status: 'pendiente',
          workshop: '',
          qtyReceived: 0,
          qtyDelivered: 0,
          qtyDefects: 0,
          dateIn: '',
          dateOut: '',
          notes: ''
        });
        persist(order);
        render(container, order.id, 'circuito');
      });
    }

    container.querySelectorAll('.st-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const field = inp.getAttribute('data-field');
        const st = order.circuit[idx];
        if (!st) return;

        const numFields = ['qtyReceived', 'qtyDelivered', 'qtyDefects'];
        st[field] = numFields.indexOf(field) >= 0 ? Math.max(0, parseInt(e.target.value, 10) || 0) : e.target.value;

        // Auto calcular fallas si se actualiza recibida y entregada
        if ((field === 'qtyReceived' || field === 'qtyDelivered') && st.qtyReceived > 0 && st.qtyDelivered > 0) {
          st.qtyDefects = Math.max(0, st.qtyReceived - st.qtyDelivered);
        }
        persist(order);
        render(container, order.id, 'circuito');
      });
    });

    container.querySelectorAll('.btn-complete-st').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        const st = order.circuit[idx];
        if (!st) return;
        const total = ns.Calculator.getTotalUnits(ns.Calculator.getCombinedSizeCurve(order));
        st.status = 'terminado';
        if (!st.dateIn) st.dateIn = ns.DB.todayIso(0);
        if (!st.dateOut) st.dateOut = ns.DB.todayIso(0);
        if (!st.qtyReceived && total > 0) st.qtyReceived = total;
        if (!st.qtyDelivered && st.qtyReceived > 0) st.qtyDelivered = st.qtyReceived;
        persist(order);
        ns.UI.showToast('Estación "' + st.name + '" marcada como Terminada.', 'success');
        render(container, order.id, 'circuito');
      });
    });

    container.querySelectorAll('.btn-del-st').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        order.circuit.splice(idx, 1);
        persist(order);
        render(container, order.id, 'circuito');
      });
    });
  }

  ns.OrderEditorView = {
    render: render
  };
})(window.LIBERTY);
