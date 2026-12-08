/**
 * LIBERTY WEAR - Catálogo Maestro de Fichas Técnicas (BOM) y Control de Stock de Avíos
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  let selectedTemplateId = null;

  function renderBomCatalog(container) {
    const templates = ns.DB.getBomTemplates();
    if (!selectedTemplateId || !templates.some(function (t) { return t.id === selectedTemplateId; })) {
      selectedTemplateId = templates.length ? templates[0].id : null;
    }
    const activeTpl = templates.find(function (t) { return t.id === selectedTemplateId; }) || null;
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;

    let html = '<div class="bom-catalog-layout">';

    // Panel izquierdo: Lista de Plantillas BOM
    html += '<div class="card">';
    html += '  <div class="card-header">';
    html += '    <h3>Plantillas BOM</h3>';
    html += '    <button class="btn btn-primary btn-sm" id="btnNewTemplate">' + ICONS.plus + ' Nueva</button>';
    html += '  </div>';
    html += '  <div class="card-body" style="padding:10px;display:flex;flex-direction:column;gap:6px;">';
    templates.forEach(function (tpl) {
      const isActive = activeTpl && activeTpl.id === tpl.id;
      html += '<button type="button" class="nav-item ' + (isActive ? 'active' : '') + '" data-select-tpl="' + esc(tpl.id) + '" style="' + (isActive ? '' : 'color:#1E293B;background:#F8FAFC;border:1px solid #E2E8F0;') + '">';
      html += '  <div style="min-width:0;flex:1;">';
      html += '    <div style="font-weight:700;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(tpl.name) + '</div>';
      html += '    <div style="font-size:11px;opacity:0.8;">' + esc(tpl.category || 'General') + ' · ' + tpl.items.length + ' insumos</div>';
      html += '  </div>';
      html += '</button>';
    });
    html += '  </div>';
    html += '</div>';

    // Panel derecho: Editor de Ficha Técnica BOM
    if (!activeTpl) {
      html += '<div class="card"><div class="empty-state"><h4>Sin plantillas BOM</h4><p>Crea una nueva Ficha Técnica para definir consumos por talle.</p></div></div>';
    } else {
      const fab = activeTpl.defaultFabric || {};
      html += '<div style="display:flex;flex-direction:column;gap:16px;">';

      html += '<div class="card">';
      html += '  <div class="card-header">';
      html += '    <div><h3>' + esc(activeTpl.name) + '</h3><div class="card-sub">Ficha Técnica Maestra — Define tela sugerida y consumos variables/fijos para explosión automática</div></div>';
      html += '    <div style="display:flex;gap:8px;">';
      html += '      <button class="btn btn-emerald btn-sm" id="btnCreateOpFromTpl">' + ICONS.plus + ' Crear OP con esta Ficha</button>';
      html += '      <button class="btn btn-outline btn-sm" id="btnDupTpl">' + ICONS.copy + ' Duplicar</button>';
      html += '      <button class="btn btn-danger-outline btn-sm" id="btnDelTpl">' + ICONS.trash + '</button>';
      html += '    </div>';
      html += '  </div>';
      html += '  <div class="card-body">';
      html += '    <div class="form-grid">';
      html += '      <div class="field span-2"><label>Nombre de Artículo / Plantilla</label><input class="input tpl-field" data-field="name" value="' + esc(activeTpl.name) + '"></div>';
      html += '      <div class="field"><label>Línea / Categoría</label><input class="input tpl-field" data-field="category" value="' + esc(activeTpl.category || '') + '" placeholder="Egresados, Deportiva, Urbana..."></div>';
      html += '      <div class="field"><label>Geometral Base</label>';
      html += '        <select class="select tpl-field" data-field="sketchId">';
      html += '          <option value="">Ninguno</option>';
      ns.PRESET_SKETCHES.forEach(function (sk) {
        html += '<option value="' + esc(sk.id) + '"' + (activeTpl.sketchId === sk.id ? ' selected' : '') + '>' + esc(sk.label) + '</option>';
      });
      html += '        </select>';
      html += '      </div>';
      html += '      <div class="field span-2"><label>Tela Base Sugerida</label><input class="input tpl-fab-field" data-field="externalFabric" list="fabListTpl" value="' + esc(fab.externalFabric || '') + '"><datalist id="fabListTpl">' + ns.FABRICS.map(function (f) { return '<option value="' + esc(f) + '">'; }).join('') + '</datalist></div>';
      html += '      <div class="field"><label>Gramaje (g/m²)</label><input type="number" class="input input-num tpl-fab-field" data-field="weightGsm" value="' + esc(fab.weightGsm || 0) + '"></div>';
      html += '      <div class="field"><label>Ancho (cm) / Rinde (m/kg)</label>';
      html += '        <div style="display:flex;gap:6px;">';
      html += '          <input type="number" class="input input-num tpl-fab-field" data-field="widthCm" value="' + esc(fab.widthCm || 0) + '" placeholder="cm">';
      html += '          <input type="number" step="0.01" class="input input-num tpl-fab-field" data-field="yieldMPerKg" value="' + esc(fab.yieldMPerKg || 0) + '" placeholder="m/kg">';
      html += '        </div>';
      html += '      </div>';
      html += '    </div>';
      html += '  </div>';
      html += '</div>';

      // Tabla de Consumos de la Ficha Técnica
      html += '<div class="card">';
      html += '  <div class="card-header">';
      html += '    <div><h3>Insumos y Consumos Unitarios (Regla Variable por Talle / Fijo por Prenda)</h3><div class="card-sub">Estos consumos se multiplican automáticamente por la Curva de Talles al generar una OP</div></div>';
      html += '    <button class="btn btn-primary btn-sm" id="btnAddTplItem">' + ICONS.plus + ' Agregar Insumo</button>';
      html += '  </div>';
      html += '  <div class="table-responsive">';
      html += '    <table class="data-table">';
      html += '      <thead><tr>';
      html += '        <th style="min-width:200px;">Descripción del Material / Avío</th>';
      html += '        <th>Tipo Regla</th>';
      html += '        <th class="center">Unid.</th>';
      ns.SIZES.forEach(function (sz) {
        html += '<th class="num">' + sz + '</th>';
      });
      html += '        <th class="center">Acción</th>';
      html += '      </tr></thead><tbody>';

      activeTpl.items.forEach(function (it, idx) {
        html += '<tr>';
        html += '  <td><input class="input input-sm tpl-item-field" data-idx="' + idx + '" data-field="description" value="' + esc(it.description) + '" style="font-weight:600;"></td>';
        html += '  <td>';
        html += '    <select class="select select-sm tpl-item-field" data-idx="' + idx + '" data-field="ruleType" style="min-width:122px;">';
        html += '      <option value="variable"' + (it.ruleType === 'variable' ? ' selected' : '') + '>Variable x Talle</option>';
        html += '      <option value="fixed"' + (it.ruleType !== 'variable' ? ' selected' : '') + '>Fijo x Prenda</option>';
        html += '    </select>';
        html += '  </td>';
        html += '  <td class="center">';
        html += '    <select class="select select-sm tpl-item-field" data-idx="' + idx + '" data-field="unit" style="width:66px;">';
        ns.UNITS.forEach(function (u) {
          html += '<option value="' + u.value + '"' + (it.unit === u.value ? ' selected' : '') + '>' + u.short + '</option>';
        });
        html += '    </select>';
        html += '  </td>';

        if (it.ruleType === 'variable') {
          ns.SIZES.forEach(function (sz) {
            const v = (it.perSizeConsumption && it.perSizeConsumption[sz]) || 0;
            html += '<td class="num"><input type="number" step="0.01" min="0" class="input input-sm input-num tpl-var-input" data-idx="' + idx + '" data-size="' + sz + '" value="' + v + '" style="width:60px;padding:3px 4px;"></td>';
          });
        } else {
          html += '<td colspan="8" style="background:#F8FAFC;">';
          html += '  <div style="display:flex;align-items:center;gap:10px;">';
          html += '    <span style="font-size:11.5px;color:#475569;font-weight:600;">Consumo Fijo por Prenda (aplica igual a todos los talles XS a E):</span>';
          html += '    <input type="number" step="0.01" min="0" class="input input-sm input-num tpl-item-field" data-idx="' + idx + '" data-field="fixedConsumption" value="' + esc(it.fixedConsumption || 0) + '" style="width:90px;">';
          html += '    <span class="mono" style="font-size:12px;font-weight:700;">' + esc(ns.formatUnit(it.unit)) + ' / prenda</span>';
          html += '  </div>';
          html += '</td>';
        }

        html += '  <td class="center"><button type="button" class="btn btn-danger-outline btn-icon btn-sm btn-del-tpl-item" data-idx="' + idx + '">' + ICONS.trash + '</button></td>';
        html += '</tr>';
      });

      html += '      </tbody></table>';
      html += '  </div>';
      html += '</div>';

      html += '</div>';
    }

    html += '</div>';

    container.innerHTML = html;
    bindBomCatalogEvents(container, activeTpl);
  }

  function bindBomCatalogEvents(container, activeTpl) {
    container.querySelectorAll('[data-select-tpl]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        selectedTemplateId = btn.getAttribute('data-select-tpl');
        renderBomCatalog(container);
      });
    });

    const btnNew = container.querySelector('#btnNewTemplate');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        const tpl = {
          id: ns.DB.uid('tpl'),
          name: 'Nueva Prenda LIBERTY',
          category: 'Urbana',
          sketchId: '',
          defaultFabric: { externalFabric: 'Rústico Peinado', color: '', weightGsm: 260, widthCm: 180, yieldMPerKg: 2.1 },
          items: [
            {
              id: ns.DB.uid('bi'),
              description: 'Tela Base Principal',
              ruleType: 'variable',
              unit: 'm',
              isMainFabric: true,
              perSizeConsumption: { XS: 1.0, S: 1.05, M: 1.12, L: 1.18, XL: 1.25, '2XL': 1.32, '3XL': 1.40, E: 1.55 },
              fixedConsumption: 0,
              stockAvailable: 200,
              lotNumber: ''
            },
            {
              id: ns.DB.uid('bi'),
              description: 'Etiqueta de Marca LIBERTY WEAR',
              ruleType: 'fixed',
              unit: 'un',
              perSizeConsumption: {},
              fixedConsumption: 1,
              stockAvailable: 1000,
              lotNumber: ''
            }
          ]
        };
        ns.DB.saveBomTemplate(tpl);
        selectedTemplateId = tpl.id;
        ns.UI.showToast('Nueva Ficha Técnica creada.', 'success');
        renderBomCatalog(container);
      });
    }

    if (!activeTpl) return;

    const btnCreateOp = container.querySelector('#btnCreateOpFromTpl');
    if (btnCreateOp) {
      btnCreateOp.addEventListener('click', function () {
        const op = ns.DB.createNewOrder(activeTpl.id);
        ns.UI.showToast('Orden ' + op.opNumber + ' creada con ficha "' + activeTpl.name + '"', 'success');
        ns.App.openOrderEditor(op.id, 'corte');
      });
    }

    const btnDup = container.querySelector('#btnDupTpl');
    if (btnDup) {
      btnDup.addEventListener('click', function () {
        const copy = JSON.parse(JSON.stringify(activeTpl));
        copy.id = ns.DB.uid('tpl');
        copy.name = activeTpl.name + ' (Copia)';
        ns.DB.saveBomTemplate(copy);
        selectedTemplateId = copy.id;
        ns.UI.showToast('Plantilla duplicada.', 'success');
        renderBomCatalog(container);
      });
    }

    const btnDel = container.querySelector('#btnDelTpl');
    if (btnDel) {
      btnDel.addEventListener('click', function () {
        if (confirm('¿Eliminar la plantilla "' + activeTpl.name + '" del catálogo maestro? (Las OPs existentes no se verán afectadas)')) {
          ns.DB.deleteBomTemplate(activeTpl.id);
          selectedTemplateId = null;
          ns.UI.showToast('Plantilla eliminada.', 'warning');
          renderBomCatalog(container);
        }
      });
    }

    container.querySelectorAll('.tpl-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        activeTpl[inp.getAttribute('data-field')] = e.target.value;
        ns.DB.saveBomTemplate(activeTpl);
        renderBomCatalog(container);
      });
    });

    container.querySelectorAll('.tpl-fab-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const field = inp.getAttribute('data-field');
        activeTpl.defaultFabric = activeTpl.defaultFabric || {};
        activeTpl.defaultFabric[field] = field === 'externalFabric' ? e.target.value : ns.Calculator.num(e.target.value);
        ns.DB.saveBomTemplate(activeTpl);
      });
    });

    const btnAddItem = container.querySelector('#btnAddTplItem');
    if (btnAddItem) {
      btnAddItem.addEventListener('click', function () {
        activeTpl.items.push({
          id: ns.DB.uid('bi'),
          description: 'Nuevo Insumo / Avío',
          ruleType: 'fixed',
          unit: 'un',
          perSizeConsumption: ns.Calculator.emptySizeMap(1),
          fixedConsumption: 1,
          stockAvailable: 100,
          lotNumber: ''
        });
        ns.DB.saveBomTemplate(activeTpl);
        renderBomCatalog(container);
      });
    }

    container.querySelectorAll('.tpl-item-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const field = inp.getAttribute('data-field');
        const it = activeTpl.items[idx];
        if (!it) return;
        it[field] = field === 'fixedConsumption' ? ns.Calculator.num(e.target.value) : e.target.value;
        if (field === 'ruleType' && it.ruleType === 'variable' && (!it.perSizeConsumption || !Object.keys(it.perSizeConsumption).length)) {
          it.perSizeConsumption = ns.Calculator.emptySizeMap(1);
        }
        ns.DB.saveBomTemplate(activeTpl);
        renderBomCatalog(container);
      });
    });

    container.querySelectorAll('.tpl-var-input').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const sz = inp.getAttribute('data-size');
        const it = activeTpl.items[idx];
        if (!it) return;
        it.perSizeConsumption = it.perSizeConsumption || ns.Calculator.emptySizeMap(0);
        it.perSizeConsumption[sz] = ns.Calculator.num(e.target.value);
        ns.DB.saveBomTemplate(activeTpl);
      });
    });

    container.querySelectorAll('.btn-del-tpl-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        activeTpl.items.splice(idx, 1);
        ns.DB.saveBomTemplate(activeTpl);
        renderBomCatalog(container);
      });
    });
  }

  /* ==========================================================================
     VISTA DE STOCK DE DEPÓSITO DE TELAS, AVÍOS E INSUMOS (CON TRAZABILIDAD)
     ========================================================================== */
  let expandedStockHistoryId = null;
  let showNewStockForm = false;

  function inferStockCategory(item) {
    if (item.category) return item.category;
    const n = (item.name || '').toLowerCase();
    if (n.indexOf('tela') >= 0 || n.indexOf('frisa') >= 0 || n.indexOf('ribb') >= 0 || n.indexOf('forrer') >= 0 || n.indexOf('piqué') >= 0 || n.indexOf('gabardina') >= 0 || n.indexOf('ketten') >= 0) {
      return 'Tejido';
    }
    if (n.indexOf('hilo') >= 0 || n.indexOf('bolsa') >= 0 || n.indexOf('insumo') >= 0) {
      return 'Insumo';
    }
    return 'Avío';
  }

  function renderStockView(container) {
    const stock = ns.DB.getStockCatalog();
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    const fmtUnit = ns.formatUnit || function (u) { return u === 'm' ? 'mt.' : u; };

    // Calcular totales por unidad
    const totalsByUnit = {};
    ns.UNITS.forEach(function (u) { totalsByUnit[u.value] = 0; });
    stock.forEach(function (item) {
      const u = item.unit || 'un';
      totalsByUnit[u] = (totalsByUnit[u] || 0) + ns.Calculator.num(item.stock);
    });

    let html = '<div class="card">';
    html += '  <div class="card-header">';
    html += '    <div><h3>Depósito de Telas, Avíos e Insumos (Stock y Trazabilidad)</h3><div class="card-sub">Control de ingresos, proveedor, remito/factura, fecha de modificación y suma de totales</div></div>';
    html += '    <button class="btn btn-primary btn-sm" id="btnToggleNewStock">' + ICONS.plus + ' Agregar Artículo</button>';
    html += '  </div>';

    if (showNewStockForm) {
      html += '  <div style="padding:14px 16px;background:#F8FAFC;border-bottom:1px solid #E2E8F0;">';
      html += '    <div style="font-size:12px;font-weight:800;color:#0A192F;margin-bottom:10px;text-transform:uppercase;">Nuevo Ingreso / Artículo al Stock</div>';
      html += '    <div class="form-grid" style="grid-template-columns:110px 2fr 85px 100px 135px 1.2fr 1.1fr 1fr;gap:8px;align-items:end;">';
      html += '      <div class="field"><label>Tipo</label><select class="select select-sm" id="newStockCategory"><option value="Tejido">Tejido</option><option value="Avío">Avío</option><option value="Insumo">Insumo</option></select></div>';
      html += '      <div class="field"><label>Descripción</label><input class="input input-sm" id="newStockName" placeholder="Ej: Frisa Peinada Negra"></div>';
      html += '      <div class="field"><label>Unidad</label><select class="select select-sm" id="newStockUnit">' +
        ns.UNITS.map(function (u) { return '<option value="' + u.value + '">' + u.short + '</option>'; }).join('') +
        '</select></div>';
      html += '      <div class="field"><label>Cantidad</label><input type="number" step="0.1" min="0" class="input input-sm input-num" id="newStockQty" value="0"></div>';
      html += '      <div class="field"><label>Fecha</label><input type="date" class="input input-sm" id="newStockDate" value="' + esc(ns.DB.todayIso(0)) + '"></div>';
      html += '      <div class="field"><label>Proveedor</label><input class="input input-sm" id="newStockSupplier" placeholder="Nombre proveedor"></div>';
      html += '      <div class="field"><label>Remito / Factura</label><input class="input input-sm mono" id="newStockDoc" placeholder="R-0001-0000"></div>';
      html += '      <div class="field"><label>N° Lote</label><input class="input input-sm mono" id="newStockLot" placeholder="Lote"></div>';
      html += '    </div>';
      html += '    <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">';
      html += '      <button type="button" class="btn btn-outline btn-sm" id="btnCancelNewStock">Cancelar</button>';
      html += '      <button type="button" class="btn btn-emerald btn-sm" id="btnConfirmNewStock">' + ICONS.plus + ' Guardar y Sumar al Total</button>';
      html += '    </div>';
      html += '  </div>';
    }

    html += '  <div class="table-responsive"><table class="data-table">';
    html += '    <thead><tr>';
    html += '      <th>Tipo</th>';
    html += '      <th>Descripción del Material / Avío / Tejido</th>';
    html += '      <th class="center">Unidad</th>';
    html += '      <th class="num">Stock Total</th>';
    html += '      <th class="center">Sumar Ingreso (+)</th>';
    html += '      <th>Fecha Modif.</th>';
    html += '      <th>Proveedor</th>';
    html += '      <th>N° Remito / Factura</th>';
    html += '      <th>N° Lote</th>';
    html += '      <th class="center">Trazab. / Acción</th>';
    html += '    </tr></thead><tbody>';

    stock.forEach(function (item) {
      const cat = inferStockCategory(item);
      const history = Array.isArray(item.history) ? item.history : [];
      const isHistOpen = expandedStockHistoryId === item.id;

      html += '<tr>';
      html += '  <td><select class="select select-sm stock-field" data-id="' + esc(item.id) + '" data-field="category" style="width:88px;">' +
        ['Tejido', 'Avío', 'Insumo'].map(function (c) {
          return '<option value="' + c + '"' + (cat === c ? ' selected' : '') + '>' + c + '</option>';
        }).join('') +
        '</select></td>';
      html += '  <td><input class="input input-sm stock-field" data-id="' + esc(item.id) + '" data-field="name" value="' + esc(item.name) + '" style="font-weight:600;min-width:190px;"></td>';
      html += '  <td class="center"><select class="select select-sm stock-field" data-id="' + esc(item.id) + '" data-field="unit" style="width:74px;">' +
        ns.UNITS.map(function (u) { return '<option value="' + u.value + '"' + (item.unit === u.value ? ' selected' : '') + '>' + u.short + '</option>'; }).join('') +
        '</select></td>';
      html += '  <td class="num"><input type="number" step="0.1" min="0" class="input input-sm input-num stock-field" data-id="' + esc(item.id) + '" data-field="stock" value="' + esc(item.stock) + '" style="width:92px;font-weight:700;"></td>';
      html += '  <td class="center" style="white-space:nowrap;">';
      html += '    <div style="display:inline-flex;align-items:center;gap:4px;">';
      html += '      <input type="number" step="0.1" min="0" class="input input-sm input-num stock-add-qty" data-id="' + esc(item.id) + '" placeholder="+ Cant." style="width:68px;">';
      html += '      <button type="button" class="btn btn-emerald btn-sm btn-sum-stock" data-id="' + esc(item.id) + '" title="Sumar al stock actual">+</button>';
      html += '    </div>';
      html += '  </td>';
      html += '  <td><input type="date" class="input input-sm stock-field" data-id="' + esc(item.id) + '" data-field="updatedAt" value="' + esc(item.updatedAt || ns.DB.todayIso(0)) + '" style="width:128px;"></td>';
      html += '  <td><input class="input input-sm stock-field" data-id="' + esc(item.id) + '" data-field="supplier" placeholder="Proveedor" value="' + esc(item.supplier || '') + '" style="min-width:120px;"></td>';
      html += '  <td><input class="input input-sm mono stock-field" data-id="' + esc(item.id) + '" data-field="docNumber" placeholder="Remito / Fact." value="' + esc(item.docNumber || '') + '" style="min-width:115px;"></td>';
      html += '  <td><input class="input input-sm mono stock-field" data-id="' + esc(item.id) + '" data-field="defaultLot" placeholder="Lote" value="' + esc(item.defaultLot || '') + '" style="min-width:95px;"></td>';
      html += '  <td class="center" style="white-space:nowrap;">';
      html += '    <button type="button" class="btn btn-outline btn-sm btn-toggle-stock-hist" data-id="' + esc(item.id) + '" title="Ver trazabilidad de movimientos">' + history.length + ' mov.</button>';
      html += '    <button type="button" class="btn btn-danger-outline btn-icon btn-sm btn-del-stock" data-id="' + esc(item.id) + '" title="Eliminar">' + ICONS.trash + '</button>';
      html += '  </td>';
      html += '</tr>';

      if (isHistOpen) {
        html += '<tr style="background:#F8FAFC;"><td colspan="10" style="padding:10px 14px;">';
        html += '  <div style="font-size:11.5px;font-weight:800;color:#0A192F;margin-bottom:6px;text-transform:uppercase;">Trazabilidad de Movimientos — ' + esc(item.name) + '</div>';
        if (!history.length) {
          html += '  <div style="font-size:12px;color:#64748B;">Sin movimientos registrados aún. Al sumar ingresos o modificar el stock se guardará el historial aquí.</div>';
        } else {
          html += '  <table class="data-table" style="background:#FFF;border:1px solid #E2E8F0;">';
          html += '    <thead><tr><th>Fecha</th><th>Tipo</th><th class="num">Cantidad</th><th class="num">Total Resultante</th><th>Proveedor</th><th>Remito / Factura</th><th>Lote</th></tr></thead><tbody>';
          history.slice().reverse().forEach(function (h) {
            const sign = h.qtyDelta >= 0 ? '+' : '';
            html += '    <tr>';
            html += '      <td class="mono">' + esc(h.date || '') + '</td>';
            html += '      <td>' + esc(h.type || 'Movimiento') + '</td>';
            html += '      <td class="num mono" style="font-weight:700;color:' + (h.qtyDelta >= 0 ? '#059669' : '#DC2626') + ';">' + sign + ns.UI.formatNum(h.qtyDelta) + ' ' + esc(fmtUnit(item.unit)) + '</td>';
            html += '      <td class="num mono" style="font-weight:700;">' + ns.UI.formatNum(h.totalAfter) + ' ' + esc(fmtUnit(item.unit)) + '</td>';
            html += '      <td>' + esc(h.supplier || '—') + '</td>';
            html += '      <td class="mono">' + esc(h.docNumber || '—') + '</td>';
            html += '      <td class="mono">' + esc(h.lot || '—') + '</td>';
            html += '    </tr>';
          });
          html += '    </tbody></table>';
        }
        html += '</td></tr>';
      }
    });

    // Fila de Totales Generales
    const unitSummaryParts = ns.UNITS.map(function (u) {
      const tot = totalsByUnit[u.value] || 0;
      return tot > 0 ? (ns.UI.formatNum(tot) + ' ' + u.short) : null;
    }).filter(Boolean);

    html += '    <tr class="row-total">';
    html += '      <td colspan="3" style="padding:10px 12px;">TOTALES GENERALES (' + stock.length + ' artículos cargados)</td>';
    html += '      <td colspan="7" class="mono" style="padding:10px 12px;">' + (unitSummaryParts.length ? unitSummaryParts.join('  ·  ') : '0') + '</td>';
    html += '    </tr>';

    html += '    </tbody></table></div>';
    html += '</div>';

    container.innerHTML = html;

    const btnToggleNew = container.querySelector('#btnToggleNewStock');
    if (btnToggleNew) {
      btnToggleNew.addEventListener('click', function () {
        showNewStockForm = !showNewStockForm;
        renderStockView(container);
      });
    }

    const btnCancelNew = container.querySelector('#btnCancelNewStock');
    if (btnCancelNew) {
      btnCancelNew.addEventListener('click', function () {
        showNewStockForm = false;
        renderStockView(container);
      });
    }

    const btnConfirmNew = container.querySelector('#btnConfirmNewStock');
    if (btnConfirmNew) {
      btnConfirmNew.addEventListener('click', function () {
        const name = (container.querySelector('#newStockName').value || '').trim();
        if (!name) {
          ns.UI.showToast('Ingresá una descripción para el artículo.', 'warning');
          return;
        }
        const category = container.querySelector('#newStockCategory').value;
        const unit = container.querySelector('#newStockUnit').value;
        const qty = Math.max(0, ns.Calculator.num(container.querySelector('#newStockQty').value));
        const date = container.querySelector('#newStockDate').value || ns.DB.todayIso(0);
        const supplier = (container.querySelector('#newStockSupplier').value || '').trim();
        const docNumber = (container.querySelector('#newStockDoc').value || '').trim();
        const lot = (container.querySelector('#newStockLot').value || '').trim();

        ns.DB.saveStockItem({
          id: ns.DB.uid('mat'),
          category: category,
          name: name,
          unit: unit,
          stock: qty,
          updatedAt: date,
          supplier: supplier,
          docNumber: docNumber,
          defaultLot: lot,
          history: [{
            date: date,
            type: 'Alta inicial',
            qtyDelta: qty,
            totalAfter: qty,
            supplier: supplier,
            docNumber: docNumber,
            lot: lot
          }]
        });
        showNewStockForm = false;
        ns.UI.showToast('Artículo agregado y sumado al total de stock.', 'success');
        renderStockView(container);
      });
    }

    // Sumar ingreso a un artículo existente
    container.querySelectorAll('.btn-sum-stock').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        const qtyInp = container.querySelector('.stock-add-qty[data-id="' + id + '"]');
        const addQty = qtyInp ? ns.Calculator.num(qtyInp.value) : 0;
        if (addQty <= 0) {
          ns.UI.showToast('Ingresá una cantidad mayor a 0 para sumar.', 'warning');
          return;
        }
        const item = ns.DB.getStockCatalog().find(function (s) { return s.id === id; });
        if (!item) return;
        const prevStock = ns.Calculator.num(item.stock);
        const newTotal = Math.round((prevStock + addQty) * 100) / 100;
        const today = ns.DB.todayIso(0);
        item.stock = newTotal;
        item.updatedAt = today;
        item.history = Array.isArray(item.history) ? item.history : [];
        item.history.push({
          date: today,
          type: 'Ingreso (+)',
          qtyDelta: addQty,
          totalAfter: newTotal,
          supplier: item.supplier || '',
          docNumber: item.docNumber || '',
          lot: item.defaultLot || ''
        });
        ns.DB.saveStockItem(item);
        ns.UI.showToast('Se sumaron ' + ns.UI.formatNum(addQty) + ' ' + fmtUnit(item.unit) + '. Total: ' + ns.UI.formatNum(newTotal) + ' ' + fmtUnit(item.unit), 'success');
        renderStockView(container);
      });
    });

    container.querySelectorAll('.stock-field').forEach(function (inp) {
      inp.addEventListener('change', function (e) {
        const id = inp.getAttribute('data-id');
        const field = inp.getAttribute('data-field');
        const item = ns.DB.getStockCatalog().find(function (s) { return s.id === id; });
        if (!item) return;

        const prevStock = ns.Calculator.num(item.stock);
        item[field] = field === 'stock' ? ns.Calculator.num(e.target.value) : e.target.value;
        if (field !== 'updatedAt') {
          item.updatedAt = ns.DB.todayIso(0);
        }
        if (field === 'stock' && item.stock !== prevStock) {
          item.history = Array.isArray(item.history) ? item.history : [];
          item.history.push({
            date: item.updatedAt,
            type: 'Ajuste manual',
            qtyDelta: Math.round((item.stock - prevStock) * 100) / 100,
            totalAfter: item.stock,
            supplier: item.supplier || '',
            docNumber: item.docNumber || '',
            lot: item.defaultLot || ''
          });
        }
        ns.DB.saveStockItem(item);
        ns.UI.showToast('Stock actualizado.', 'success');
        if (field === 'stock' || field === 'unit') {
          renderStockView(container);
        }
      });
    });

    container.querySelectorAll('.btn-toggle-stock-hist').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        expandedStockHistoryId = expandedStockHistoryId === id ? null : id;
        renderStockView(container);
      });
    });

    container.querySelectorAll('.btn-del-stock').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-id');
        if (confirm('¿Eliminar este material del stock maestro?')) {
          ns.DB.deleteStockItem(id);
          renderStockView(container);
        }
      });
    });
  }

  ns.BomCatalogView = {
    render: renderBomCatalog,
    renderStock: renderStockView
  };
})(window.LIBERTY);
