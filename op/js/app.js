/**
 * LIBERTY WEAR - Controlador Principal ERP (Planilla R. 050 - Rev. 0)
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  const appState = {
    currentView: 'dashboard', // 'dashboard' | 'editor' | 'bom' | 'stock' | 'settings'
    activeOrderId: null,
    activeOrderTab: 'corte'
  };

  function updateSidebarBadges() {
    const orders = ns.DB.getOrders();
    const stockCatalog = ns.DB.getStockCatalog();
    let active = 0;
    let alerts = 0;

    orders.forEach(function (o) {
      const ev = ns.Calculator.evaluateOrder(o, stockCatalog);
      if (!ev.circuit.isCompleted) active++;
      if (ev.trafficLight.level === 'red') alerts++;
    });

    const bOrders = document.getElementById('badgeOrdersCount');
    if (bOrders) bOrders.textContent = String(active);

    const bAlerts = document.getElementById('badgeAlertsCount');
    if (bAlerts) {
      bAlerts.textContent = String(alerts);
      bAlerts.style.display = alerts > 0 ? 'inline-block' : 'none';
    }

    const bBom = document.getElementById('badgeBomCount');
    if (bBom) bBom.textContent = String(ns.DB.getBomTemplates().length);
  }

  function setTopbar(title, subtitle, showPrintForOrderId) {
    const titleEl = document.getElementById('topbarTitle');
    const subEl = document.getElementById('topbarSubtitle');
    const printBtn = document.getElementById('topbarPrintBtn');

    if (titleEl) titleEl.textContent = title;
    if (subEl) subEl.textContent = subtitle;
    if (printBtn) {
      if (showPrintForOrderId) {
        printBtn.style.display = 'inline-flex';
        printBtn.onclick = function () { ns.PrintR050.openPreview(showPrintForOrderId); };
      } else {
        printBtn.style.display = 'none';
      }
    }
  }

  function updateActiveNav() {
    document.querySelectorAll('.sidebar .nav-item[data-route]').forEach(function (btn) {
      const r = btn.getAttribute('data-route');
      const isActive = (r === appState.currentView) || (r === 'dashboard' && appState.currentView === 'editor');
      btn.classList.toggle('active', isActive);
    });
  }

  function closeMobileSidebar() {
    const sb = document.getElementById('sidebar');
    const ov = document.getElementById('sidebarOverlay');
    if (sb) sb.classList.remove('mobile-open');
    if (ov) ov.classList.remove('open');
  }

  function renderCurrentView() {
    const main = document.getElementById('appContent');
    if (!main) return;

    updateActiveNav();
    updateSidebarBadges();

    if (appState.currentView === 'dashboard') {
      setTopbar('Dashboard General y Control de Taller', 'Seguimiento en tiempo real de Órdenes de Producción (Planilla R. 050 - Rev. 0)', null);
      ns.DashboardView.render(main);
    } else if (appState.currentView === 'editor') {
      const o = ns.DB.getOrderById(appState.activeOrderId);
      setTopbar(
        o ? ('Orden de Producción ' + o.opNumber) : 'Editor de Orden de Producción',
        o ? ((o.client || 'LIBERTY') + ' · ' + (o.article || 'Sin artículo')) : '',
        o ? o.id : null
      );
      ns.OrderEditorView.render(main, appState.activeOrderId, appState.activeOrderTab);
    } else if (appState.currentView === 'bom') {
      setTopbar('Catálogo Maestro de Fichas Técnicas (BOM)', 'Plantillas de consumos variables por talle y fijos por prenda para explosión automática', null);
      ns.BomCatalogView.render(main);
    } else if (appState.currentView === 'stock') {
      setTopbar('Depósito de Telas y Avíos', 'Control de stock disponible y lotes vigentes para validación automática de OPs', null);
      ns.BomCatalogView.renderStock(main);
    } else if (appState.currentView === 'settings') {
      setTopbar('Base de Datos, Respaldo y Sincronización Cloud', 'Persistencia local automática, respaldo JSON y conector opcional Firebase Firestore', null);
      renderSettingsView(main);
    }
  }

  function navigate(route) {
    appState.currentView = route;
    closeMobileSidebar();
    renderCurrentView();
  }

  function openOrderEditor(orderId, tab) {
    appState.currentView = 'editor';
    appState.activeOrderId = orderId;
    appState.activeOrderTab = tab || 'corte';
    closeMobileSidebar();
    renderCurrentView();
  }

  function openNewOrderModal() {
    const modal = document.getElementById('newOrderModal');
    const tplSelect = document.getElementById('newOpTemplate');
    const opPreview = document.getElementById('newOpNumberPreview');
    const clientInput = document.getElementById('newOpClient');
    const noteInput = document.getElementById('newOpNote');
    const templates = ns.DB.getBomTemplates();
    const dbState = ns.DB.getState();

    if (opPreview) {
      opPreview.textContent = ns.DB.formatOpNumber(dbState.nextOpSequence || 1);
    }
    if (clientInput) {
      clientInput.value = (dbState.settings && dbState.settings.defaultClient) || 'LIBERTY';
    }
    if (noteInput) {
      noteInput.value = '';
    }
    if (tplSelect) {
      tplSelect.innerHTML = '<option value="">-- En blanco (sin plantilla BOM) --</option>' +
        templates.map(function (t) {
          return '<option value="' + ns.UI.esc(t.id) + '">' + ns.UI.esc(t.name) + ' (' + t.items.length + ' insumos)</option>';
        }).join('');
      if (templates.length) {
        tplSelect.value = templates[0].id;
      }
    }
    if (modal) modal.classList.add('open');
  }

  function closeNewOrderModal() {
    const modal = document.getElementById('newOrderModal');
    if (modal) modal.classList.remove('open');
  }

  function confirmCreateNewOrder() {
    const tplId = document.getElementById('newOpTemplate').value;
    const clientVal = (document.getElementById('newOpClient').value || '').trim() || 'LIBERTY';
    const npVal = (document.getElementById('newOpNote').value || '').trim();

    const newOp = ns.DB.createNewOrder(tplId || null);
    newOp.client = clientVal;
    newOp.orderNoteNumber = npVal;
    ns.DB.saveOrder(newOp);

    closeNewOrderModal();
    ns.UI.showToast('Orden ' + newOp.opNumber + ' generada automáticamente.', 'success');
    openOrderEditor(newOp.id, 'corte');
  }

  /* ==========================================================================
     VISTA CONFIGURACIÓN / BASE DE DATOS / FIREBASE FIRESTORE
     ========================================================================== */
  function renderSettingsView(container) {
    const state = ns.DB.getState();
    const fb = (state.settings && state.settings.firebase) || {};
    const esc = ns.UI.esc;

    let html = '<div class="settings-grid">';

    // Tarjeta 1: Respaldo Local y Datos Demo
    html += '<div class="card">';
    html += '  <div class="card-header"><div><h3>Respaldo y Administración de Datos</h3><div class="card-sub">Almacenamiento local persistente automático en el navegador</div></div></div>';
    html += '  <div class="card-body" style="display:flex;flex-direction:column;gap:14px;">';
    html += '    <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:12px;font-size:12.5px;">';
    html += '      <div>Órdenes almacenadas: <strong class="mono">' + state.orders.length + '</strong></div>';
    html += '      <div>Fichas Técnicas BOM: <strong class="mono">' + state.bomTemplates.length + '</strong></div>';
    html += '      <div>Insumos en Depósito: <strong class="mono">' + state.stockCatalog.length + '</strong></div>';
    html += '      <div>Próximo N° correlativo: <strong class="mono">' + ns.DB.formatOpNumber(state.nextOpSequence) + '</strong></div>';
    html += '    </div>';
    html += '    <div class="field"><label>Cliente por Defecto en Nuevas OPs</label><input class="input" id="cfgDefaultClient" value="' + esc(state.settings.defaultClient || 'LIBERTY') + '"></div>';
    html += '    <div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '      <button class="btn btn-primary" id="btnExportBackup">Exportar Backup (.JSON)</button>';
    html += '      <label class="btn btn-outline" style="cursor:pointer;">Importar Backup (.JSON)<input type="file" id="inputImportBackup" accept="application/json" style="display:none;"></label>';
    html += '      <button class="btn btn-danger-outline" id="btnResetDemo">Restaurar Datos Demo LIBERTY</button>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    // Tarjeta 2: Conector Firebase Firestore
    html += '<div class="card">';
    html += '  <div class="card-header"><div><h3>Sincronización Opcional con Firebase Firestore</h3><div class="card-sub">Conecta tu proyecto Firebase para sincronizar OPs y BOMs entre PCs del taller</div></div></div>';
    html += '  <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">';
    html += '    <div class="field"><label>Firebase Project ID</label><input class="input mono" id="fbProjectId" placeholder="ej: liberty-wear-erp" value="' + esc(fb.projectId || '') + '"></div>';
    html += '    <div class="field"><label>Firebase Web API Key (opcional si reglas abiertas en dev)</label><input class="input mono" id="fbApiKey" placeholder="AIzaSy..." value="' + esc(fb.apiKey || '') + '"></div>';
    html += '    <div style="font-size:11.5px;color:#64748B;">Colección destino: <code class="mono">liberty_erp/erp_state</code> · Última sincronización: <strong class="mono">' + (fb.lastSyncAt ? new Date(fb.lastSyncAt).toLocaleString('es-AR') : 'Nunca') + '</strong></div>';
    html += '    <div style="display:flex;gap:10px;flex-wrap:wrap;">';
    html += '      <button class="btn btn-navy" id="btnFbPush">Subir a Firestore (Push)</button>';
    html += '      <button class="btn btn-outline" id="btnFbPull">Descargar de Firestore (Pull)</button>';
    html += '    </div>';
    html += '  </div>';
    html += '</div>';

    html += '</div>';

    container.innerHTML = html;

    const defClient = container.querySelector('#cfgDefaultClient');
    if (defClient) {
      defClient.addEventListener('change', function (e) {
        ns.DB.updateSettings({ defaultClient: e.target.value.trim() || 'LIBERTY' });
        ns.UI.showToast('Cliente por defecto actualizado.', 'success');
      });
    }

    container.querySelector('#btnExportBackup').addEventListener('click', function () {
      const dataStr = ns.DB.exportJson();
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'LIBERTY_WEAR_ERP_Backup_' + ns.DB.todayIso(0) + '.json';
      a.click();
      URL.revokeObjectURL(url);
      ns.UI.showToast('Backup JSON descargado.', 'success');
    });

    container.querySelector('#inputImportBackup').addEventListener('change', function (e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function (ev) {
        try {
          ns.DB.importJson(ev.target.result);
          ns.UI.showToast('Backup importado correctamente.', 'success');
          renderCurrentView();
        } catch (err) {
          ns.UI.showToast(err.message, 'error');
        }
      };
      reader.readAsText(file);
    });

    container.querySelector('#btnResetDemo').addEventListener('click', function () {
      if (confirm('¿Restaurar los datos iniciales de prueba (5 Fichas BOM + OP-0001 y OP-0002)? Se reemplazarán los cambios locales actuales.')) {
        ns.DB.resetDemoData();
        ns.UI.showToast('Datos demo de LIBERTY WEAR restaurados.', 'success');
        navigate('dashboard');
      }
    });

    container.querySelector('#btnFbPush').addEventListener('click', async function () {
      const pid = container.querySelector('#fbProjectId').value;
      const key = container.querySelector('#fbApiKey').value;
      try {
        await ns.DB.syncToFirestore(pid, key);
        ns.UI.showToast('Datos sincronizados en Firebase Firestore.', 'success');
        renderCurrentView();
      } catch (err) {
        ns.UI.showToast(err.message, 'error');
      }
    });

    container.querySelector('#btnFbPull').addEventListener('click', async function () {
      const pid = container.querySelector('#fbProjectId').value;
      const key = container.querySelector('#fbApiKey').value;
      try {
        await ns.DB.pullFromFirestore(pid, key);
        ns.UI.showToast('Datos descargados desde Firebase Firestore.', 'success');
        renderCurrentView();
      } catch (err) {
        ns.UI.showToast(err.message, 'error');
      }
    });
  }

  function init() {
    // Inicializar DB (carga o siembra datos iniciales)
    ns.DB.getState();

    // Enlazar navegación lateral
    document.querySelectorAll('.sidebar .nav-item[data-route]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        navigate(btn.getAttribute('data-route'));
      });
    });

    // Botones Nueva OP
    ['btnSidebarNewOp', 'btnTopbarNewOp'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', openNewOrderModal);
    });

    // Modal Nueva OP
    const btnCloseNew = document.getElementById('btnCloseNewOpModal');
    const btnCancelNew = document.getElementById('btnCancelNewOp');
    const btnConfirmNew = document.getElementById('btnConfirmNewOp');
    if (btnCloseNew) btnCloseNew.addEventListener('click', closeNewOrderModal);
    if (btnCancelNew) btnCancelNew.addEventListener('click', closeNewOrderModal);
    if (btnConfirmNew) btnConfirmNew.addEventListener('click', confirmCreateNewOrder);

    // Modal Vista Previa Impresión R. 050
    const btnClosePrint = document.getElementById('btnClosePrintModal');
    const btnCancelPrint = document.getElementById('btnCancelPrintModal');
    const btnDoPrint = document.getElementById('btnExecutePrint');
    if (btnClosePrint) btnClosePrint.addEventListener('click', ns.PrintR050.closePreview);
    if (btnCancelPrint) btnCancelPrint.addEventListener('click', ns.PrintR050.closePreview);
    if (btnDoPrint) btnDoPrint.addEventListener('click', ns.PrintR050.triggerPrint);

    // Menú responsive móvil
    const menuBtn = document.getElementById('menuToggleBtn');
    const overlay = document.getElementById('sidebarOverlay');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () {
        document.getElementById('sidebar').classList.toggle('mobile-open');
        overlay.classList.toggle('open');
      });
    }
    if (overlay) {
      overlay.addEventListener('click', closeMobileSidebar);
    }

    renderCurrentView();
  }

  ns.App = {
    init: init,
    navigate: navigate,
    openOrderEditor: openOrderEditor,
    refreshAll: renderCurrentView,
    updateSidebarBadges: updateSidebarBadges
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.LIBERTY);
