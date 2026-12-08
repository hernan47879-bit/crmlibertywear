/**
 * LIBERTY WEAR - Módulo 4: Dashboard General y Control de Taller (Kanban + Lista)
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  const filterState = {
    search: '',
    client: '',
    stage: '',
    alert: '',
    viewMode: 'kanban' // 'kanban' | 'list'
  };

  function render(container) {
    const orders = ns.DB.getOrders();
    const stockCatalog = ns.DB.getStockCatalog();
    const evaluated = orders.map(function (o) {
      return { order: o, eval: ns.Calculator.evaluateOrder(o, stockCatalog) };
    });

    // KPIs globales (sobre todas las órdenes)
    let activeCount = 0;
    let totalUnitsActive = 0;
    let urgentCount = 0;
    let shortageOrdersCount = 0;
    let completedCount = 0;

    const clientsSet = {};

    evaluated.forEach(function (item) {
      if (item.order.client) clientsSet[item.order.client] = true;
      if (item.eval.circuit.isCompleted) {
        completedCount++;
      } else {
        activeCount++;
        totalUnitsActive += item.eval.totalUnits;
        if (item.eval.trafficLight.daysRemaining !== null && item.eval.trafficLight.daysRemaining <= 5) {
          urgentCount++;
        }
      }
      if (item.eval.bom.hasShortage) {
        shortageOrdersCount++;
      }
    });

    const clients = Object.keys(clientsSet).sort();

    // Aplicar filtros
    const filtered = evaluated.filter(function (item) {
      const o = item.order;
      const ev = item.eval;
      if (filterState.search) {
        const q = filterState.search.toLowerCase();
        const hay = [o.opNumber, o.client, o.article, o.orderNoteNumber, o.fabric && o.fabric.externalFabric]
          .join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      if (filterState.client && o.client !== filterState.client) return false;
      if (filterState.stage && ev.circuit.kanbanStage !== filterState.stage) return false;
      if (filterState.alert) {
        if (filterState.alert === 'red' && ev.trafficLight.level !== 'red') return false;
        if (filterState.alert === 'yellow' && ev.trafficLight.level !== 'yellow') return false;
        if (filterState.alert === 'shortage' && !ev.bom.hasShortage) return false;
        if (filterState.alert === 'green' && ev.trafficLight.level !== 'green') return false;
      }
      return true;
    });

    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;

    let html = '';

    // KPIs
    html += '<div class="kpi-grid">';
    html += '  <div class="kpi-card blue">';
    html += '    <div class="kpi-label">Órdenes Activas</div>';
    html += '    <div class="kpi-value">' + activeCount + '</div>';
    html += '    <div class="kpi-sub">Total registradas: ' + orders.length + '</div>';
    html += '  </div>';
    html += '  <div class="kpi-card">';
    html += '    <div class="kpi-label">Prendas en Taller</div>';
    html += '    <div class="kpi-value">' + totalUnitsActive.toLocaleString('es-AR') + '</div>';
    html += '    <div class="kpi-sub">Unidades en producción</div>';
    html += '  </div>';
    html += '  <div class="kpi-card amber">';
    html += '    <div class="kpi-label">Próx. a Vencer / Vencidas</div>';
    html += '    <div class="kpi-value">' + urgentCount + '</div>';
    html += '    <div class="kpi-sub">Entrega en &le; 5 días</div>';
    html += '  </div>';
    html += '  <div class="kpi-card red">';
    html += '    <div class="kpi-label">Alertas Faltante Avíos</div>';
    html += '    <div class="kpi-value">' + shortageOrdersCount + '</div>';
    html += '    <div class="kpi-sub">OPs con stock insuficiente</div>';
    html += '  </div>';
    html += '  <div class="kpi-card emerald">';
    html += '    <div class="kpi-label">Órdenes Completadas</div>';
    html += '    <div class="kpi-value">' + completedCount + '</div>';
    html += '    <div class="kpi-sub">Circuito 100% finalizado</div>';
    html += '  </div>';
    html += '</div>';

    // Barra de filtros y selector Kanban / Lista
    html += '<div class="toolbar-bar">';
    html += '  <div class="filter-group">';
    html += '    <input type="text" id="dashSearch" class="input input-sm" style="max-width:250px" placeholder="Buscar OP, cliente, artículo o NP..." value="' + esc(filterState.search) + '">';
    html += '    <select id="dashClientFilter" class="select select-sm" style="max-width:200px">';
    html += '      <option value="">Todos los clientes</option>';
    clients.forEach(function (c) {
      html += '<option value="' + esc(c) + '"' + (filterState.client === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    });
    html += '    </select>';
    html += '    <select id="dashStageFilter" class="select select-sm" style="max-width:190px">';
    html += '      <option value="">Todas las etapas</option>';
    ns.KANBAN_COLUMNS.forEach(function (col) {
      html += '<option value="' + col.id + '"' + (filterState.stage === col.id ? ' selected' : '') + '>' + esc(col.title) + '</option>';
    });
    html += '    </select>';
    html += '    <select id="dashAlertFilter" class="select select-sm" style="max-width:190px">';
    html += '      <option value="">Semáforo: Todos</option>';
    html += '      <option value="red"' + (filterState.alert === 'red' ? ' selected' : '') + '>Crítico (Vencida / Faltante)</option>';
    html += '      <option value="yellow"' + (filterState.alert === 'yellow' ? ' selected' : '') + '>Alerta (Próx. a vencer)</option>';
    html += '      <option value="shortage"' + (filterState.alert === 'shortage' ? ' selected' : '') + '>Solo con faltante de avíos</option>';
    html += '      <option value="green"' + (filterState.alert === 'green' ? ' selected' : '') + '>En término / Completadas</option>';
    html += '    </select>';
    if (filterState.search || filterState.client || filterState.stage || filterState.alert) {
      html += '<button class="btn btn-ghost btn-sm" id="dashClearFilters">Limpiar</button>';
    }
    html += '  </div>';

    html += '  <div class="view-switcher">';
    html += '    <button data-view="kanban" class="' + (filterState.viewMode === 'kanban' ? 'active' : '') + '">' + ICONS.kanban + ' Kanban</button>';
    html += '    <button data-view="list" class="' + (filterState.viewMode === 'list' ? 'active' : '') + '">' + ICONS.list + ' Lista</button>';
    html += '  </div>';
    html += '</div>';

    if (filterState.viewMode === 'kanban') {
      html += renderKanban(filtered);
    } else {
      html += renderListTable(filtered);
    }

    container.innerHTML = html;
    bindEvents(container);
  }

  function renderKanban(items) {
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    let html = '<div class="kanban-board">';

    ns.KANBAN_COLUMNS.forEach(function (col) {
      const colItems = items.filter(function (it) {
        return it.eval.circuit.kanbanStage === col.id;
      });
      html += '<div class="kanban-col">';
      html += '  <div class="kanban-col-header">';
      html += '    <div class="kanban-col-title"><span class="kanban-col-dot" style="background:' + col.accent + '"></span>' + esc(col.title) + '</div>';
      html += '    <span class="kanban-count">' + colItems.length + '</span>';
      html += '  </div>';
      html += '  <div class="kanban-cards">';

      if (!colItems.length) {
        html += '<div style="text-align:center;padding:28px 10px;color:#94A3B8;font-size:12px;">Sin órdenes en esta etapa</div>';
      } else {
        colItems.forEach(function (it) {
          const o = it.order;
          const ev = it.eval;
          html += '<div class="kanban-card" data-open-order="' + esc(o.id) + '">';
          html += '  <div class="kanban-card-top">';
          html += '    <span class="op-code-pill">' + esc(o.opNumber) + '</span>';
          html += ns.UI.trafficLightBadge(ev.trafficLight);
          html += '  </div>';
          html += '  <div class="kanban-client">' + esc(o.client || 'LIBERTY') + '</div>';
          html += '  <div class="kanban-article">' + esc(o.article || '(Sin artículo definido)') + '</div>';
          html += '  <div class="kanban-meta">';
          html += '    <span><strong>' + ev.totalUnits + '</strong> prendas</span>';
          html += '    <span>Ent: <strong>' + ns.UI.formatDateDisplay(o.deliveryDate) + '</strong></span>';
          html += '  </div>';
          html += '  <div style="font-size:11px;color:#475569;display:flex;justify-content:space-between;">';
          html += '    <span>' + esc(ev.circuit.currentStationLabel) + '</span>';
          html += '    <strong class="mono">' + ev.circuit.progressPct + '%</strong>';
          html += '  </div>';
          html += '  <div class="progress-bar-wrap"><div class="progress-bar-fill ' + (ev.circuit.isCompleted ? 'done' : '') + '" style="width:' + ev.circuit.progressPct + '%"></div></div>';

          html += '  <div class="kanban-card-footer">';
          if (ev.bom.hasShortage) {
            html += '<span class="badge badge-red" style="font-size:10px;">Falta ' + ev.bom.shortageCount + ' avío(s)</span>';
          } else {
            html += '<span class="badge badge-green" style="font-size:10px;">Avíos OK</span>';
          }
          html += '    <div style="display:flex;gap:4px;">';
          html += '      <button class="btn btn-outline btn-icon btn-sm" title="Imprimir Planilla R. 050 (PDF)" data-print-order="' + esc(o.id) + '">' + ICONS.print + '</button>';
          html += '      <button class="btn btn-primary btn-sm" data-open-order="' + esc(o.id) + '">Abrir</button>';
          html += '    </div>';
          html += '  </div>';
          html += '</div>';
        });
      }

      html += '  </div>';
      html += '</div>';
    });

    html += '</div>';
    return html;
  }

  function renderListTable(items) {
    const esc = ns.UI.esc;
    const ICONS = ns.UI.ICONS;
    let html = '<div class="card"><div class="table-responsive">';
    html += '<table class="data-table">';
    html += '<thead><tr>';
    html += '  <th>N° OP</th>';
    html += '  <th>Cliente / NP</th>';
    html += '  <th>Artículo / Tela</th>';
    html += '  <th class="num">Prendas</th>';
    html += '  <th>Entrega</th>';
    html += '  <th>Estación Actual / Avance</th>';
    html += '  <th>Avíos / Stock</th>';
    html += '  <th>Semáforo</th>';
    html += '  <th class="right">Acciones</th>';
    html += '</tr></thead><tbody>';

    if (!items.length) {
      html += '<tr><td colspan="9"><div class="empty-state"><h4>No hay órdenes que coincidan con los filtros</h4><p>Prueba limpiar los filtros o crea una nueva Orden de Producción.</p></div></td></tr>';
    } else {
      items.forEach(function (it) {
        const o = it.order;
        const ev = it.eval;
        html += '<tr>';
        html += '  <td><button class="btn btn-ghost btn-sm mono" style="font-weight:800;color:#0A192F;padding:2px 6px;" data-open-order="' + esc(o.id) + '">' + esc(o.opNumber) + '</button></td>';
        html += '  <td><strong>' + esc(o.client || 'LIBERTY') + '</strong><div style="font-size:11px;color:#64748B;">NP: ' + esc(o.orderNoteNumber || '—') + '</div></td>';
        html += '  <td><strong>' + esc(o.article || '—') + '</strong><div style="font-size:11px;color:#64748B;">' + esc((o.fabric && o.fabric.externalFabric) || '') + ' · ' + esc((o.fabric && o.fabric.color) || '') + '</div></td>';
        html += '  <td class="num"><strong>' + ev.totalUnits + '</strong><div style="font-size:10px;color:#64748B;">Cort: ' + ev.cutting.totalCutUnits + '</div></td>';
        html += '  <td class="mono" style="white-space:nowrap;">' + ns.UI.formatDateDisplay(o.deliveryDate) + '</td>';
        html += '  <td style="min-width:190px;">';
        html += '    <div style="font-size:12px;font-weight:600;">' + esc(ev.circuit.currentStationLabel) + '</div>';
        html += '    <div style="display:flex;align-items:center;gap:8px;margin-top:3px;">';
        html += '      <div class="progress-bar-wrap" style="flex:1;margin:0;"><div class="progress-bar-fill ' + (ev.circuit.isCompleted ? 'done' : '') + '" style="width:' + ev.circuit.progressPct + '%"></div></div>';
        html += '      <span class="mono" style="font-size:11px;font-weight:700;">' + ev.circuit.progressPct + '%</span>';
        html += '    </div>';
        html += '  </td>';
        html += '  <td>' + (ev.bom.hasShortage
          ? '<span class="badge badge-red">Faltan ' + ev.bom.shortageCount + '</span>'
          : '<span class="badge badge-green">Completo</span>') + '</td>';
        html += '  <td>' + ns.UI.trafficLightBadge(ev.trafficLight) + '</td>';
        html += '  <td class="right" style="white-space:nowrap;">';
        html += '    <button class="btn btn-primary btn-sm" data-open-order="' + esc(o.id) + '" title="Editar OP">' + ICONS.edit + ' Editar</button> ';
        html += '    <button class="btn btn-navy btn-icon btn-sm" data-print-order="' + esc(o.id) + '" title="Imprimir Planilla R. 050 (PDF)">' + ICONS.print + '</button> ';
        html += '    <button class="btn btn-outline btn-icon btn-sm" data-dup-order="' + esc(o.id) + '" title="Duplicar OP">' + ICONS.copy + '</button> ';
        html += '    <button class="btn btn-danger-outline btn-icon btn-sm" data-del-order="' + esc(o.id) + '" title="Eliminar OP">' + ICONS.trash + '</button>';
        html += '  </td>';
        html += '</tr>';
      });
    }

    html += '</tbody></table></div></div>';
    return html;
  }

  function bindEvents(container) {
    const searchEl = container.querySelector('#dashSearch');
    if (searchEl) {
      searchEl.addEventListener('input', function (e) {
        filterState.search = e.target.value;
        render(container);
        // Restaurar foco y cursor
        const nextSearch = container.querySelector('#dashSearch');
        if (nextSearch) {
          nextSearch.focus();
          nextSearch.setSelectionRange(nextSearch.value.length, nextSearch.value.length);
        }
      });
    }

    const clientEl = container.querySelector('#dashClientFilter');
    if (clientEl) {
      clientEl.addEventListener('change', function (e) {
        filterState.client = e.target.value;
        render(container);
      });
    }

    const stageEl = container.querySelector('#dashStageFilter');
    if (stageEl) {
      stageEl.addEventListener('change', function (e) {
        filterState.stage = e.target.value;
        render(container);
      });
    }

    const alertEl = container.querySelector('#dashAlertFilter');
    if (alertEl) {
      alertEl.addEventListener('change', function (e) {
        filterState.alert = e.target.value;
        render(container);
      });
    }

    const clearBtn = container.querySelector('#dashClearFilters');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        filterState.search = '';
        filterState.client = '';
        filterState.stage = '';
        filterState.alert = '';
        render(container);
      });
    }

    container.querySelectorAll('.view-switcher button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        filterState.viewMode = btn.getAttribute('data-view');
        render(container);
      });
    });

    container.querySelectorAll('[data-print-order]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const id = btn.getAttribute('data-print-order');
        ns.PrintR050.openPreview(id);
      });
    });

    container.querySelectorAll('[data-dup-order]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const id = btn.getAttribute('data-dup-order');
        const copy = ns.DB.duplicateOrder(id);
        if (copy) {
          ns.UI.showToast('Orden duplicada como ' + copy.opNumber, 'success');
          ns.App.refreshAll();
        }
      });
    });

    container.querySelectorAll('[data-del-order]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const id = btn.getAttribute('data-del-order');
        const o = ns.DB.getOrderById(id);
        if (o && confirm('¿Seguro que deseas eliminar la Orden de Producción ' + o.opNumber + ' (' + o.client + ')?')) {
          ns.DB.deleteOrder(id);
          ns.UI.showToast('Orden ' + o.opNumber + ' eliminada', 'warning');
          ns.App.refreshAll();
        }
      });
    });

    container.querySelectorAll('[data-open-order]').forEach(function (el) {
      el.addEventListener('click', function () {
        const id = el.getAttribute('data-open-order');
        ns.App.openOrderEditor(id, 'corte');
      });
    });
  }

  ns.DashboardView = {
    render: render
  };
})(window.LIBERTY);
