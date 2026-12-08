/**
 * LIBERTY WEAR - Generador Oficial de Impresión / Exportación PDF (Planilla R. 050 - Rev. 0)
 * Genera las 3 páginas oficiales en formato A4:
 *   Pág. 1: Carátula / Corte
 *   Pág. 2: Circuito Completo y Hoja de Ruta
 *   Pág. 3: Listado de Materiales y Avíos (BOM)
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  function renderHeaderBox(order, pageTitle, pageNum) {
    const esc = ns.UI.esc;
    return (
      '<table class="r050-header-table">' +
      '  <tr>' +
      '    <td class="r050-brand-cell">' +
      '      <div class="logo-main">LIBERTY WEAR</div>' +
      '      <div class="logo-sub">INDUMENTARIA DEPORTIVA &amp; EGRESADOS</div>' +
      '    </td>' +
      '    <td class="r050-title-cell">' +
      '      <div class="doc-title">ORDEN DE PRODUCCIÓN</div>' +
      '      <div class="doc-subtitle">' + esc(pageTitle) + '</div>' +
      '    </td>' +
      '    <td class="r050-meta-cell">' +
      '      <table class="r050-meta-inner">' +
      '        <tr><td class="k">PLANILLA:</td><td class="v">R. 050 - Rev. 0</td></tr>' +
      '        <tr><td class="k">N° ORDEN:</td><td class="v" style="font-size:9.5pt;color:#2563EB;">' + esc(order.opNumber) + '</td></tr>' +
      '        <tr><td class="k">EMISIÓN:</td><td class="v">' + ns.UI.formatDateDisplay(order.issueDate) + '</td></tr>' +
      '        <tr><td class="k">PÁGINA:</td><td class="v">' + pageNum + ' de 3</td></tr>' +
      '      </table>' +
      '    </td>' +
      '  </tr>' +
      '</table>'
    );
  }

  function renderMasterInfoTable(order) {
    const esc = ns.UI.esc;
    const fab = order.fabric || {};
    return (
      '<table class="r050-table">' +
      '  <tr>' +
      '    <td class="label-cell">CLIENTE</td>' +
      '    <td class="val-cell" style="width:36%;">' + esc(order.client || 'LIBERTY') + '</td>' +
      '    <td class="label-cell">N° NOTA PEDIDO</td>' +
      '    <td class="val-cell mono-cell" style="width:16%;">' + esc(order.orderNoteNumber || '—') + '</td>' +
      '    <td class="label-cell">ENTREGA COMP.</td>' +
      '    <td class="val-cell mono-cell" style="width:14%;color:#2563EB;">' + ns.UI.formatDateDisplay(order.deliveryDate) + '</td>' +
      '  </tr>' +
      '  <tr>' +
      '    <td class="label-cell">ARTÍCULO / MOD.</td>' +
      '    <td class="val-cell" colspan="3">' + esc(order.article || '—') + '</td>' +
      '    <td class="label-cell">COLOR</td>' +
      '    <td class="val-cell">' + esc(fab.color || '—') + '</td>' +
      '  </tr>' +
      '  <tr>' +
      '    <td class="label-cell">TEJIDO EXTERNO</td>' +
      '    <td class="val-cell">' + esc(fab.externalFabric || '—') + '</td>' +
      '    <td class="label-cell">GRAMAJE / ANCHO</td>' +
      '    <td class="val-cell mono-cell">' + (fab.weightGsm || '—') + ' g/m² · ' + (fab.widthCm || '—') + ' cm</td>' +
      '    <td class="label-cell">RINDE TELA</td>' +
      '    <td class="val-cell mono-cell">' + (fab.yieldMPerKg || '—') + ' m/kg</td>' +
      '  </tr>' +
      '</table>'
    );
  }

  function renderSizeCurveTable(order, totalUnits, cutBySize) {
    const baseUnits = ns.Calculator.getTotalUnits(order.sizeCurve);
    const stockCutUnits = ns.Calculator.getTotalUnits(order.stockCutCurve);
    const realStockCutUnits = ns.Calculator.getTotalUnits(order.realStockCutCurve);
    const combinedCurve = ns.Calculator.getCombinedSizeCurve(order);

    let html = '<table class="r050-table">';
    html += '<thead><tr><th class="left" style="width:18%;">CURVA DE TALLES</th>';
    ns.SIZES.forEach(function (sz) {
      html += '<th>' + sz + '</th>';
    });
    html += '<th style="background:#0A192F;color:#fff;">TOTAL</th></tr></thead><tbody>';

    html += '<tr><td class="label-cell">PEDIDO CLIENTE</td>';
    ns.SIZES.forEach(function (sz) {
      const q = (order.sizeCurve && order.sizeCurve[sz]) || 0;
      html += '<td class="center mono-cell" style="font-size:9.5pt;">' + q + '</td>';
    });
    html += '<td class="center ' + (stockCutUnits > 0 ? 'mono-cell' : 'total-hl') + '" style="font-size:10pt;">' + baseUnits + '</td></tr>';

    if (stockCutUnits > 0) {
      html += '<tr><td class="label-cell">PEDIDO STOCK</td>';
      ns.SIZES.forEach(function (sz) {
        const q = (order.stockCutCurve && order.stockCutCurve[sz]) || 0;
        html += '<td class="center mono-cell" style="font-size:9.5pt;">' + q + '</td>';
      });
      html += '<td class="center mono-cell" style="font-size:9.5pt;">' + stockCutUnits + '</td></tr>';

      html += '<tr><td class="label-cell">TOTAL A CORTAR</td>';
      ns.SIZES.forEach(function (sz) {
        html += '<td class="center mono-cell" style="font-weight:700;font-size:9.5pt;">' + (combinedCurve[sz] || 0) + '</td>';
      });
      html += '<td class="center total-hl" style="font-size:10pt;">' + totalUnits + '</td></tr>';
    }

    if (realStockCutUnits > 0) {
      html += '<tr><td class="label-cell">CORTE REAL STOCK</td>';
      ns.SIZES.forEach(function (sz) {
        const q = (order.realStockCutCurve && order.realStockCutCurve[sz]) || 0;
        html += '<td class="center mono-cell" style="font-size:9.5pt;">' + q + '</td>';
      });
      html += '<td class="center mono-cell" style="background:#ECFDF5;font-weight:700;font-size:9.5pt;">' + realStockCutUnits + '</td></tr>';
    }

    if (cutBySize) {
      let totalCut = 0;
      html += '<tr><td class="label-cell">CANTIDAD CORTADA</td>';
      ns.SIZES.forEach(function (sz) {
        const c = cutBySize[sz] || 0;
        totalCut += c;
        html += '<td class="center mono-cell">' + c + '</td>';
      });
      html += '<td class="center mono-cell" style="background:#ECFDF5;">' + totalCut + '</td></tr>';
    }

    html += '</tbody></table>';
    return html;
  }

  function renderPageFooter(order, pageNum) {
    const now = new Date();
    const stamp = String(now.getDate()).padStart(2, '0') + '/' +
      String(now.getMonth() + 1).padStart(2, '0') + '/' + now.getFullYear() + ' ' +
      String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    return (
      '<div class="r050-page-footer">' +
      '  <span>LIBERTY WEAR — Sistema ERP de Manufactura Textil · Planilla Oficial R. 050 (Rev. 0)</span>' +
      '  <span>' + ns.UI.esc(order.opNumber) + ' · Impreso: ' + stamp + ' · Hoja ' + pageNum + '/3</span>' +
      '</div>'
    );
  }

  /* ==========================================================================
     PÁGINA 1: CARÁTULA / CORTE
     ========================================================================== */
  function buildPage1(order, ev) {
    const esc = ns.UI.esc;
    const cut = ev.cutting;

    let body = '<div>';
    body += renderHeaderBox(order, 'CARÁTULA / SECCIÓN CORTE', 1);
    body += renderMasterInfoTable(order);
    body += renderSizeCurveTable(order, ev.totalUnits, cut.totalCutUnits > 0 ? cut.cutBySize : null);

    // Geometral
    body += '<div class="r050-sec-title"><span>BOCETO / GEOMETRAL DE PRENDA (FRENTE Y ESPALDA)</span><span class="sub">ESPECIFICACIÓN VISUAL</span></div>';
    body += '<div class="r050-sketch-wrap">';
    if (order.sketchDataUrl) {
      body += '<img src="' + order.sketchDataUrl + '" alt="Geometral">';
      if (order.sketchCaption) {
        body += '<div class="r050-sketch-caption">' + esc(order.sketchCaption) + '</div>';
      }
    } else {
      body += '<div style="color:#94A3B8;font-size:8pt;">[ ESPACIO RESERVADO PARA BOCETO / GEOMETRAL ]</div>';
    }
    body += '</div>';

    // Planilla de Tizada y Encimada
    body += '<div class="r050-sec-title"><span>PLANILLA DE TIZADA Y ENCIMADA (CONTROL DE CORTE)</span><span class="sub">CONS. TEÓRICO: ' +
      ns.UI.formatNum(cut.mainFabricTheoreticalTotal, 2) + ' m (' + ns.UI.formatNum(cut.theoreticalMetersPerUnit, 2) + ' m/u) · REAL: ' +
      ns.UI.formatNum(cut.actualMetersPerUnit, 2) + ' m/u</span></div>';

    body += '<table class="r050-table">';
    body += '<thead><tr>';
    body += '  <th>Partida / Rollo</th>';
    body += '  <th>Color</th>';
    body += '  <th>Kg Rec.</th>';
    body += '  <th>Mts Enc.</th>';
    body += '  <th>L. Tiz.(m)</th>';
    body += '  <th>Capas</th>';
    body += '  <th>Cortadas</th>';
    body += '  <th>Merma(kg)</th>';
    body += '  <th>Saldo (m)</th>';
    body += '  <th>Fecha</th>';
    body += '  <th>Resp.</th>';
    body += '</tr></thead><tbody>';

    cut.rolls.forEach(function (evR) {
      const r = evR.roll;
      body += '<tr>';
      body += '  <td class="mono-cell">' + esc(r.lotNumber) + '</td>';
      body += '  <td>' + esc(r.color) + '</td>';
      body += '  <td class="right mono-cell">' + ns.UI.formatNum(r.kgReceived, 1) + '</td>';
      body += '  <td class="right mono-cell">' + ns.UI.formatNum(evR.metersUsed, 2) + '</td>';
      body += '  <td class="right mono-cell">' + ns.UI.formatNum(r.markerLength, 2) + '</td>';
      body += '  <td class="center mono-cell">' + r.plies + '</td>';
      body += '  <td class="center mono-cell">' + evR.rowCutUnits + '</td>';
      body += '  <td class="right mono-cell">' + ns.UI.formatNum(r.wasteKg, 2) + '</td>';
      body += '  <td class="right mono-cell">' + ns.UI.formatNum(evR.rollBalanceMeters, 1) + '</td>';
      body += '  <td class="center mono-cell">' + ns.UI.formatDateDisplay(r.cutDate) + '</td>';
      body += '  <td>' + esc(r.responsible) + '</td>';
      body += '</tr>';
    });

    // Filas en blanco para completar a mano en mesa de corte
    const blankRows = Math.max(2, 5 - cut.rolls.length);
    for (let i = 0; i < blankRows; i++) {
      body += '<tr style="height:17px;"><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
    }

    body += '<tr class="total-row">';
    body += '  <td colspan="2" class="left">TOTALES CORTE</td>';
    body += '  <td class="right">' + ns.UI.formatNum(cut.totalKgReceived, 1) + '</td>';
    body += '  <td class="right">' + ns.UI.formatNum(cut.totalMetersUsed, 2) + '</td>';
    body += '  <td colspan="2" class="center">DESVÍO: ' + (cut.variancePct >= 0 ? '+' : '') + ns.UI.formatNum(cut.variancePct, 1) + '%</td>';
    body += '  <td class="center">' + cut.totalCutUnits + '</td>';
    body += '  <td class="right">' + ns.UI.formatNum(cut.totalWasteKg, 2) + '</td>';
    body += '  <td class="right">' + ns.UI.formatNum(cut.totalRollBalanceMeters, 1) + '</td>';
    body += '  <td colspan="2" class="center">SALDO: ' + ns.UI.formatNum(cut.totalRollBalanceKg, 1) + ' kg</td>';
    body += '</tr>';
    body += '</tbody></table>';

    // Novedades de Corte
    body += '<div class="r050-sec-title"><span>NOVEDADES Y OBSERVACIONES DE CORTE</span><span class="sub">REPLICADO EN CIRCUITO COMPLETO</span></div>';
    body += '<div class="r050-notes-box">' + esc(order.notes || 'Sin novedades registradas.') + '</div>';
    body += '</div>';

    // Pie + Firmas
    let footer = '<div>';
    footer += '<div class="r050-signatures">';
    footer += '  <div class="r050-sig-box">RESPONSABLE DE MOLDERÍA / TIZADA<span>Firma y Aclaración</span></div>';
    footer += '  <div class="r050-sig-box">RESPONSABLE DE CORTE Y NUMERACIÓN<span>Firma y Fecha</span></div>';
    footer += '  <div class="r050-sig-box">JEFE DE PRODUCCIÓN LIBERTY WEAR<span>Autorización</span></div>';
    footer += '</div>';
    footer += renderPageFooter(order, 1);
    footer += '</div>';

    return '<section class="r050-page">' + body + footer + '</section>';
  }

  /* ==========================================================================
     PÁGINA 2: CIRCUITO COMPLETO Y HOJA DE RUTA
     ========================================================================== */
  function buildPage2(order, ev) {
    const esc = ns.UI.esc;

    function statusTagHtml(status) {
      const map = {
        terminado: '<span class="r050-tag ok">Terminado</span>',
        en_proceso: '<span class="r050-tag proc">En proceso</span>',
        taller_externo: '<span class="r050-tag warn">T. Externo</span>',
        no_aplica: '<span class="r050-tag na">No aplica</span>',
        pendiente: '<span class="r050-tag na">Pendiente</span>'
      };
      return map[status] || map.pendiente;
    }

    let body = '<div>';
    body += renderHeaderBox(order, 'CIRCUITO COMPLETO — HOJA DE RUTA', 2);
    body += renderMasterInfoTable(order);

    // Curva + Mini geometral lado a lado
    body += '<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:6px;margin-bottom:5px;align-items:stretch;">';
    body += '  <div>' + renderSizeCurveTable(order, ev.totalUnits, null) + '</div>';
    body += '  <div style="border:1px solid #475569;padding:3px;text-align:center;display:flex;align-items:center;justify-content:center;background:#fff;">';
    if (order.sketchDataUrl) {
      body += '<img src="' + order.sketchDataUrl + '" alt="Geometral" style="max-width:100%;max-height:24mm;object-fit:contain;">';
    } else {
      body += '<span style="font-size:7pt;color:#94A3B8;">SIN GEOMETRAL</span>';
    }
    body += '  </div>';
    body += '</div>';

    // Tabla de Hoja de Ruta
    body += '<div class="r050-sec-title"><span>SEGUIMIENTO DE ESTACIONES DE PRODUCCIÓN Y TALLERES</span><span class="sub">AVANCE ACTUAL: ' + ev.circuit.progressPct + '% (' + ev.circuit.totalCompleted + '/' + ev.circuit.totalActive + ' ESTACIONES)</span></div>';
    body += '<table class="r050-table">';
    body += '<thead><tr>';
    body += '  <th style="width:4%;">#</th>';
    body += '  <th class="left" style="width:20%;">Estación / Proceso</th>';
    body += '  <th class="left" style="width:18%;">Taller / Responsable</th>';
    body += '  <th style="width:10%;">Estado</th>';
    body += '  <th style="width:9%;">F. Entrada</th>';
    body += '  <th style="width:9%;">F. Salida</th>';
    body += '  <th style="width:6%;">Recib.</th>';
    body += '  <th style="width:6%;">Entr.</th>';
    body += '  <th style="width:6%;">2das</th>';
    body += '  <th class="left" style="width:12%;">Firma / Obs.</th>';
    body += '</tr></thead><tbody>';

    (order.circuit || []).forEach(function (st, idx) {
      body += '<tr style="height:26px;">';
      body += '  <td class="center mono-cell">' + (idx + 1) + '</td>';
      body += '  <td class="left" style="font-weight:700;">' + esc(st.name) + '</td>';
      body += '  <td class="left">' + esc(st.workshop || '') + '</td>';
      body += '  <td class="center">' + statusTagHtml(st.status) + '</td>';
      body += '  <td class="center mono-cell">' + ns.UI.formatDateDisplay(st.dateIn) + '</td>';
      body += '  <td class="center mono-cell">' + ns.UI.formatDateDisplay(st.dateOut) + '</td>';
      body += '  <td class="center mono-cell">' + (st.qtyReceived || '—') + '</td>';
      body += '  <td class="center mono-cell">' + (st.qtyDelivered || '—') + '</td>';
      body += '  <td class="center mono-cell" style="color:' + (st.qtyDefects > 0 ? '#DC2626' : '#0A192F') + ';">' + (st.qtyDefects || 0) + '</td>';
      body += '  <td class="left" style="font-size:7pt;">' + esc(st.notes || '') + '</td>';
      body += '</tr>';
    });

    body += '<tr class="total-row">';
    body += '  <td colspan="6" class="left">RESUMEN DE CONTROL DE CIRCUITO</td>';
    body += '  <td class="center">' + ev.totalUnits + '</td>';
    body += '  <td class="center">—</td>';
    body += '  <td class="center">' + ev.circuit.totalDefects + '</td>';
    body += '  <td class="center">' + ev.circuit.progressPct + '% COMPL.</td>';
    body += '</tr>';
    body += '</tbody></table>';

    // Novedades sincronizadas desde Corte
    body += '<div class="r050-sec-title"><span>NOVEDADES DE CORTE (SINCRONIZADO)</span><span class="sub">INDICACIONES OBLIGATORIAS PARA TALLERES</span></div>';
    body += '<div class="r050-notes-box">' + esc(order.notes || 'Sin novedades registradas.') + '</div>';

    // Cuadro de observaciones de calidad / despacho para anotar en planta
    body += '<div class="r050-sec-title"><span>CONTROL FINAL DE CALIDAD, EMPAQUE Y DESPACHO</span><span class="sub">COMPLETAR AL CIERRE</span></div>';
    body += '<div class="r050-notes-box" style="min-height:24mm;background:#FFFFFF;"></div>';
    body += '</div>';

    let footer = '<div>';
    footer += '<div class="r050-signatures">';
    footer += '  <div class="r050-sig-box">JEFE DE TALLER / CONFECCIÓN<span>Firma y Fecha</span></div>';
    footer += '  <div class="r050-sig-box">CONTROL DE CALIDAD Y EMBOLSADO<span>Aprobación Final</span></div>';
    footer += '  <div class="r050-sig-box">RECEPCIÓN DEPÓSITO / DESPACHO<span>Cantidad Conforme</span></div>';
    footer += '</div>';
    footer += renderPageFooter(order, 2);
    footer += '</div>';

    return '<section class="r050-page">' + body + footer + '</section>';
  }

  /* ==========================================================================
     PÁGINA 3: LISTADO DE MATERIALES Y AVÍOS (BOM)
     ========================================================================== */
  function buildPage3(order, ev) {
    const esc = ns.UI.esc;
    const bom = ev.bom;

    let body = '<div>';
    body += renderHeaderBox(order, 'LISTADO DE MATERIALES Y AVÍOS (BOM)', 3);
    body += renderMasterInfoTable(order);
    body += renderSizeCurveTable(order, ev.totalUnits, null);

    body += '<div class="r050-sec-title"><span>EXPLOSIÓN DE MATERIALES Y AVÍOS POR CURVA DE TALLES</span><span class="sub">REGLA VARIABLE POR TALLE / FIJA POR PRENDA · CONTROL DE LOTES</span></div>';
    body += '<table class="r050-table">';
    body += '<thead><tr>';
    body += '  <th class="left" style="width:24%;">Descripción Material / Avío</th>';
    body += '  <th style="width:7%;">Regla</th>';
    body += '  <th style="width:5%;">Un.</th>';
    ns.SIZES.forEach(function (sz) {
      body += '<th style="width:4.5%;">' + sz + '</th>';
    });
    body += '  <th style="width:9%;background:#0A192F;color:#fff;">TOTAL REQ.</th>';
    body += '  <th class="left" style="width:12%;">Nro. Lote / Partida</th>';
    body += '  <th style="width:7%;">Stock</th>';
    body += '</tr></thead><tbody>';

    bom.rows.forEach(function (r) {
      const it = r.item;
      const ruleShort = it.ruleType === 'variable' ? 'Var.' : ('Fijo (' + ns.UI.formatNum(it.fixedConsumption) + ')');
      const stTag = r.stockStatus === 'shortage'
        ? '<span class="r050-tag bad">FALTA</span>'
        : (r.stockStatus === 'tight' ? '<span class="r050-tag warn">JUSTO</span>' : '<span class="r050-tag ok">OK</span>');

      body += '<tr>';
      body += '  <td class="left" style="font-weight:700;">' + esc(it.description) + '</td>';
      body += '  <td class="center" style="font-size:6.8pt;">' + esc(ruleShort) + '</td>';
      body += '  <td class="center mono-cell">' + esc(it.unit) + '</td>';
      ns.SIZES.forEach(function (sz) {
        const v = r.perSize[sz];
        body += '<td class="right mono-cell" style="font-size:7.3pt;color:' + (v > 0 ? '#0A192F' : '#94A3B8') + ';">' + (v > 0 ? ns.UI.formatNum(v) : '0') + '</td>';
      });
      body += '  <td class="right total-hl">' + ns.UI.formatNum(r.totalRequired) + '</td>';
      body += '  <td class="left mono-cell" style="font-size:7.2pt;">' + esc(it.lotNumber || '') + '</td>';
      body += '  <td class="center">' + stTag + '</td>';
      body += '</tr>';
    });

    // Filas extra en blanco para depósito
    const extraRows = Math.max(3, 12 - bom.rows.length);
    for (let i = 0; i < extraRows; i++) {
      body += '<tr style="height:18px;"><td>&nbsp;</td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>';
    }

    body += '</tbody></table>';

    // Resumen estado avíos
    body += '<div class="r050-sec-title"><span>OBSERVACIONES DE DEPÓSITO Y REPOSICIÓN DE AVÍOS</span><span class="sub">' +
      (bom.hasShortage ? ('ATENCIÓN: ' + bom.shortageCount + ' MATERIAL(ES) CON FALTANTE') : 'STOCK VERIFICADO COMPLETO') + '</span></div>';
    body += '<div class="r050-notes-box" style="min-height:22mm;background:#FFFFFF;">';
    if (bom.hasShortage) {
      const faltantes = bom.rows.filter(function (x) { return x.stockStatus === 'shortage'; }).map(function (x) {
        return '• ' + x.item.description + ': Requerido ' + ns.UI.formatNum(x.totalRequired) + ' ' + x.item.unit +
          ' | Disponible ' + ns.UI.formatNum(x.stockAvailable) + ' ' + x.item.unit +
          ' | Faltante: ' + ns.UI.formatNum(Math.abs(x.stockDiff)) + ' ' + x.item.unit;
      });
      body += esc('ALERTA DE FALTANTES DETECTADOS POR EL SISTEMA:\n' + faltantes.join('\n'));
    } else {
      body += 'Todos los materiales y avíos cuentan con stock disponible al momento de emisión de la Orden de Producción.';
    }
    body += '</div>';
    body += '</div>';

    let footer = '<div>';
    footer += '<div class="r050-signatures">';
    footer += '  <div class="r050-sig-box">PREPARÓ DEPÓSITO DE AVÍOS<span>Firma, Lotes y Fecha</span></div>';
    footer += '  <div class="r050-sig-box">CONTROL DE COMPRAS / STOCK<span>Verificación Faltantes</span></div>';
    footer += '  <div class="r050-sig-box">RECIBIÓ TALLER DE CONFECCIÓN<span>Conformidad de Entrega</span></div>';
    footer += '</div>';
    footer += renderPageFooter(order, 3);
    footer += '</div>';

    return '<section class="r050-page">' + body + footer + '</section>';
  }

  function buildFullDocumentHtml(order) {
    const ev = ns.Calculator.evaluateOrder(order, ns.DB.getStockCatalog());
    return buildPage1(order, ev) + buildPage2(order, ev) + buildPage3(order, ev);
  }

  function openPreview(orderId) {
    const order = ns.DB.getOrderById(orderId);
    if (!order) {
      ns.UI.showToast('No se encontró la orden para imprimir.', 'error');
      return;
    }

    const docHtml = buildFullDocumentHtml(order);

    // Inyectar en el contenedor real de impresión
    const printRoot = document.getElementById('printRoot');
    if (printRoot) {
      printRoot.innerHTML = docHtml;
    }

    // Mostrar en modal de vista previa
    const modal = document.getElementById('printPreviewModal');
    const stage = document.getElementById('printPreviewStage');
    const title = document.getElementById('printModalTitle');

    if (title) {
      title.textContent = 'Vista Previa Planilla R. 050 (3 Hojas A4) — ' + order.opNumber + ' · ' + (order.client || 'LIBERTY');
    }
    if (stage) {
      stage.innerHTML = docHtml;
    }
    if (modal) {
      modal.classList.add('open');
    }
  }

  function triggerPrint() {
    window.print();
  }

  function closePreview() {
    const modal = document.getElementById('printPreviewModal');
    if (modal) modal.classList.remove('open');
  }

  ns.PrintR050 = {
    openPreview: openPreview,
    triggerPrint: triggerPrint,
    closePreview: closePreview,
    buildFullDocumentHtml: buildFullDocumentHtml
  };
})(window.LIBERTY);
