/**
 * LIBERTY WEAR - Motor de Cálculos de Producción Textil (Planilla R. 050)
 * Centraliza fórmulas de talles, explosión BOM (variable/fijo), corte y circuito.
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  function num(val) {
    const n = parseFloat(val);
    return Number.isFinite(n) ? n : 0;
  }

  function round2(val) {
    return Math.round((num(val) + Number.EPSILON) * 100) / 100;
  }

  function round3(val) {
    return Math.round((num(val) + Number.EPSILON) * 1000) / 1000;
  }

  function emptySizeMap(defaultVal) {
    const map = {};
    const v = defaultVal === undefined ? 0 : defaultVal;
    ns.SIZES.forEach(function (sz) {
      map[sz] = v;
    });
    return map;
  }

  function getTotalUnits(sizeCurve) {
    if (!sizeCurve) return 0;
    return ns.SIZES.reduce(function (acc, sz) {
      return acc + Math.max(0, Math.round(num(sizeCurve[sz])));
    }, 0);
  }

  function getCombinedSizeCurve(order) {
    const base = (order && order.sizeCurve) || {};
    const stockCut = (order && order.stockCutCurve) || {};
    const combined = {};
    ns.SIZES.forEach(function (sz) {
      combined[sz] = Math.max(0, Math.round(num(base[sz]))) + Math.max(0, Math.round(num(stockCut[sz])));
    });
    return combined;
  }

  /**
   * Calcula la explosión de un ítem de material/avío (Regla Variable por Talle o Fijo por Prenda).
   */
  function explodeBomItem(item, sizeCurve, stockCatalog) {
    const perSize = {};
    let totalRequired = 0;
    const ruleType = item.ruleType === 'variable' ? 'variable' : 'fixed';

    ns.SIZES.forEach(function (sz) {
      const qty = Math.max(0, Math.round(num(sizeCurve && sizeCurve[sz])));
      let consumption = 0;
      if (ruleType === 'variable') {
        const unitConsumption = num(item.perSizeConsumption && item.perSizeConsumption[sz]);
        consumption = round2(unitConsumption * qty);
      } else {
        const fixedUnit = num(item.fixedConsumption);
        consumption = round2(fixedUnit * qty);
      }
      perSize[sz] = consumption;
      totalRequired += consumption;
    });

    totalRequired = round2(totalRequired);

    // Stock disponible: prioriza stock manual en el ítem si se definió, o busca en catálogo por materialCode/descripción
    let stockAvailable = 0;
    if (item.stockAvailable !== undefined && item.stockAvailable !== null && item.stockAvailable !== '') {
      stockAvailable = num(item.stockAvailable);
    } else if (stockCatalog && stockCatalog.length) {
      const match = stockCatalog.find(function (s) {
        return (item.materialId && s.id === item.materialId) ||
          (s.name && item.description && s.name.toLowerCase() === item.description.toLowerCase());
      });
      if (match) stockAvailable = num(match.stock);
    }

    const stockDiff = round2(stockAvailable - totalRequired);
    let stockStatus = 'ok';
    if (totalRequired > 0) {
      if (stockAvailable < totalRequired) {
        stockStatus = 'shortage';
      } else if (stockAvailable < totalRequired * 1.1) {
        stockStatus = 'tight';
      }
    }

    return {
      item: item,
      perSize: perSize,
      totalRequired: totalRequired,
      stockAvailable: round2(stockAvailable),
      stockDiff: stockDiff,
      stockStatus: stockStatus
    };
  }

  /**
   * Calcula la explosión completa de todos los materiales/avíos de una OP.
   */
  function explodeOrderBom(order, stockCatalog) {
    const items = (order && order.bomItems) || [];
    const sizeCurve = getCombinedSizeCurve(order);
    const rows = items.map(function (item) {
      return explodeBomItem(item, sizeCurve, stockCatalog);
    });

    let shortageCount = 0;
    let tightCount = 0;
    let mainFabricTheoreticalMeters = 0;
    let mainFabricFound = false;

    rows.forEach(function (r) {
      if (r.stockStatus === 'shortage') shortageCount++;
      if (r.stockStatus === 'tight') tightCount++;
      if (!mainFabricFound && (r.item.isMainFabric || (r.item.ruleType === 'variable' && r.item.unit === 'm'))) {
        mainFabricTheoreticalMeters = r.totalRequired;
        mainFabricFound = true;
      }
    });

    return {
      rows: rows,
      shortageCount: shortageCount,
      tightCount: tightCount,
      hasShortage: shortageCount > 0,
      mainFabricTheoreticalMeters: round2(mainFabricTheoreticalMeters)
    };
  }

  /**
   * Calcula las métricas de la Planilla de Tizada y Encimada (Sección Corte).
   */
  function calculateCuttingMetrics(order, bomSummary) {
    const rolls = (order && order.cuttingRolls) || [];
    const rinde = num(order && order.fabric && order.fabric.yieldMPerKg);
    const sizeCurve = getCombinedSizeCurve(order);
    const totalOrderUnits = getTotalUnits(sizeCurve);

    const cutBySize = emptySizeMap(0);
    let totalKgReceived = 0;
    let totalMetersTheoretical = 0;
    let totalMetersUsed = 0;
    let totalWasteKg = 0;
    let totalCutUnits = 0;
    let totalRollBalanceMeters = 0;
    let totalRollBalanceKg = 0;

    const evaluatedRolls = rolls.map(function (roll) {
      const kgReceived = num(roll.kgReceived);
      const markerLength = num(roll.markerLength);
      const plies = num(roll.plies);
      const wasteKg = num(roll.wasteKg);

      // Si el usuario ingresó metros encimados explícitamente, úsalo; si no, largo de tizada * capas
      const computedLaid = round2(markerLength * plies);
      const metersLaid = num(roll.metersLaid) > 0 ? num(roll.metersLaid) : computedLaid;

      const rollMetersTheoretical = rinde > 0 ? round2(kgReceived * rinde) : 0;
      const wasteMeters = rinde > 0 ? round2(wasteKg * rinde) : 0;
      const rollBalanceMeters = rinde > 0 ? round2(rollMetersTheoretical - metersLaid - wasteMeters) : 0;
      const rollBalanceKg = rinde > 0 ? round2(rollBalanceMeters / rinde) : round2(kgReceived - wasteKg);

      let rowCutUnits = 0;
      const rowCutBySize = emptySizeMap(0);
      ns.SIZES.forEach(function (sz) {
        const c = Math.max(0, Math.round(num(roll.cutBySize && roll.cutBySize[sz])));
        rowCutBySize[sz] = c;
        rowCutUnits += c;
        cutBySize[sz] += c;
      });

      totalKgReceived += kgReceived;
      totalMetersTheoretical += rollMetersTheoretical;
      totalMetersUsed += metersLaid;
      totalWasteKg += wasteKg;
      totalCutUnits += rowCutUnits;
      totalRollBalanceMeters += rollBalanceMeters;
      totalRollBalanceKg += rollBalanceKg;

      return {
        roll: roll,
        computedLaid: computedLaid,
        metersUsed: round2(metersLaid),
        rollMetersTheoretical: rollMetersTheoretical,
        wasteMeters: wasteMeters,
        rollBalanceMeters: rollBalanceMeters,
        rollBalanceKg: rollBalanceKg,
        rowCutUnits: rowCutUnits,
        rowCutBySize: rowCutBySize
      };
    });

    const diffBySize = emptySizeMap(0);
    ns.SIZES.forEach(function (sz) {
      diffBySize[sz] = cutBySize[sz] - Math.max(0, Math.round(num(sizeCurve[sz])));
    });

    const mainFabricTheoreticalTotal = bomSummary ? num(bomSummary.mainFabricTheoreticalMeters) : 0;
    const theoreticalMetersPerUnit = totalOrderUnits > 0 ? round3(mainFabricTheoreticalTotal / totalOrderUnits) : 0;
    const actualMetersPerUnit = totalCutUnits > 0 ? round3(totalMetersUsed / totalCutUnits) : 0;
    const actualKgPerUnit = (totalCutUnits > 0 && rinde > 0) ? round3((totalMetersUsed / rinde) / totalCutUnits) : 0;

    // Consumo teórico proporcional a las prendas realmente cortadas
    const theoreticalForCutUnits = round2(theoreticalMetersPerUnit * totalCutUnits);
    const varianceMeters = totalCutUnits > 0 && theoreticalForCutUnits > 0
      ? round2(totalMetersUsed - theoreticalForCutUnits)
      : 0;
    const variancePct = theoreticalForCutUnits > 0
      ? round2((varianceMeters / theoreticalForCutUnits) * 100)
      : 0;

    return {
      rolls: evaluatedRolls,
      totalOrderUnits: totalOrderUnits,
      totalCutUnits: totalCutUnits,
      cutProgressPct: totalOrderUnits > 0 ? Math.min(100, Math.round((totalCutUnits / totalOrderUnits) * 100)) : 0,
      cutBySize: cutBySize,
      diffBySize: diffBySize,
      totalKgReceived: round2(totalKgReceived),
      totalMetersTheoretical: round2(totalMetersTheoretical),
      totalMetersUsed: round2(totalMetersUsed),
      totalWasteKg: round2(totalWasteKg),
      totalRollBalanceMeters: round2(totalRollBalanceMeters),
      totalRollBalanceKg: round2(totalRollBalanceKg),
      mainFabricTheoreticalTotal: round2(mainFabricTheoreticalTotal),
      theoreticalMetersPerUnit: theoreticalMetersPerUnit,
      actualMetersPerUnit: actualMetersPerUnit,
      actualKgPerUnit: actualKgPerUnit,
      theoreticalForCutUnits: theoreticalForCutUnits,
      varianceMeters: varianceMeters,
      variancePct: variancePct
    };
  }

  /**
   * Calcula avance del Circuito Completo de Producción y columna Kanban actual.
   */
  function calculateCircuitMetrics(order) {
    const stations = (order && order.circuit) || [];
    const activeStations = stations.filter(function (s) {
      return s.status !== 'no_aplica';
    });
    const completedStations = activeStations.filter(function (s) {
      return s.status === 'terminado';
    });

    const totalActive = activeStations.length;
    const totalCompleted = completedStations.length;
    const progressPct = totalActive > 0 ? Math.round((totalCompleted / totalActive) * 100) : 0;

    // Determinar estación activa actual (la primera en proceso/externo, o primera pendiente)
    let currentStation = activeStations.find(function (s) {
      return s.status === 'en_proceso' || s.status === 'taller_externo';
    });
    if (!currentStation) {
      currentStation = activeStations.find(function (s) {
        return s.status === 'pendiente';
      });
    }

    let kanbanStage = 'despacho';
    let currentStationLabel = 'Completada / Entregada';
    let isCompleted = totalActive > 0 && totalCompleted === totalActive;

    if (!isCompleted && currentStation) {
      kanbanStage = currentStation.stageGroup || 'diseno_corte';
      currentStationLabel = currentStation.name;
    }

    let totalDefects = 0;
    stations.forEach(function (st) {
      const rec = num(st.qtyReceived);
      const del = num(st.qtyDelivered);
      const manualDef = num(st.qtyDefects);
      if (manualDef > 0) {
        totalDefects += manualDef;
      } else if (rec > 0 && del > 0 && del < rec) {
        totalDefects += (rec - del);
      }
    });

    return {
      totalActive: totalActive,
      totalCompleted: totalCompleted,
      progressPct: progressPct,
      isCompleted: isCompleted,
      currentStation: currentStation || null,
      currentStationLabel: currentStationLabel,
      kanbanStage: kanbanStage,
      totalDefects: Math.round(totalDefects)
    };
  }

  /**
   * Calcula el semáforo de fecha de entrega y estado de avíos.
   */
  function calculateTrafficLight(order, circuitMetrics, bomSummary) {
    if (circuitMetrics && circuitMetrics.isCompleted) {
      return {
        level: 'green',
        code: 'completed',
        label: 'Completada',
        daysRemaining: null,
        detail: 'Todas las estaciones finalizadas'
      };
    }

    let daysRemaining = null;
    if (order && order.deliveryDate) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const parts = String(order.deliveryDate).split('-');
      if (parts.length === 3) {
        const due = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        due.setHours(0, 0, 0, 0);
        daysRemaining = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      }
    }

    const hasShortage = bomSummary && bomSummary.hasShortage;

    if (daysRemaining !== null && daysRemaining < 0) {
      return {
        level: 'red',
        code: 'overdue',
        label: 'Vencida (' + Math.abs(daysRemaining) + 'd)',
        daysRemaining: daysRemaining,
        detail: hasShortage ? 'Entrega vencida + Faltante de avíos' : 'Fecha de entrega superada'
      };
    }

    if (hasShortage) {
      return {
        level: 'red',
        code: 'shortage',
        label: 'Faltante Avíos (' + bomSummary.shortageCount + ')',
        daysRemaining: daysRemaining,
        detail: daysRemaining !== null && daysRemaining <= 5
          ? 'Faltante de avíos y entrega en ' + daysRemaining + ' día(s)'
          : 'Revisar stock de materiales y avíos'
      };
    }

    if (daysRemaining !== null && daysRemaining <= 5) {
      return {
        level: 'yellow',
        code: 'soon',
        label: daysRemaining === 0 ? 'Vence HOY' : 'Vence en ' + daysRemaining + 'd',
        daysRemaining: daysRemaining,
        detail: 'Priorizar seguimiento en taller'
      };
    }

    return {
      level: 'green',
      code: 'ontrack',
      label: daysRemaining !== null ? 'En término (' + daysRemaining + 'd)' : 'En curso',
      daysRemaining: daysRemaining,
      detail: 'Plazo y avíos en condiciones normales'
    };
  }

  /**
   * Evaluador completo de una orden (reutilizado en Dashboard, Editor e Impresión).
   */
  function evaluateOrder(order, stockCatalog) {
    const combinedSizeCurve = getCombinedSizeCurve(order);
    const baseUnits = getTotalUnits(order.sizeCurve);
    const stockCutUnits = getTotalUnits(order.stockCutCurve);
    const realStockCutUnits = getTotalUnits(order.realStockCutCurve);
    const totalUnits = getTotalUnits(combinedSizeCurve);
    const bom = explodeOrderBom(order, stockCatalog);
    const cutting = calculateCuttingMetrics(order, bom);
    const circuit = calculateCircuitMetrics(order);
    const trafficLight = calculateTrafficLight(order, circuit, bom);
    return {
      baseUnits: baseUnits,
      stockCutUnits: stockCutUnits,
      realStockCutUnits: realStockCutUnits,
      combinedSizeCurve: combinedSizeCurve,
      totalUnits: totalUnits,
      bom: bom,
      cutting: cutting,
      circuit: circuit,
      trafficLight: trafficLight
    };
  }

  ns.Calculator = {
    num: num,
    round2: round2,
    round3: round3,
    emptySizeMap: emptySizeMap,
    getTotalUnits: getTotalUnits,
    getCombinedSizeCurve: getCombinedSizeCurve,
    explodeBomItem: explodeBomItem,
    explodeOrderBom: explodeOrderBom,
    calculateCuttingMetrics: calculateCuttingMetrics,
    calculateCircuitMetrics: calculateCircuitMetrics,
    calculateTrafficLight: calculateTrafficLight,
    evaluateOrder: evaluateOrder
  };
})(window.LIBERTY);
