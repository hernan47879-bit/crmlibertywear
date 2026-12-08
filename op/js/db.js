/**
 * LIBERTY WEAR - Capa de Persistencia (LocalStorage + Backup JSON + Conector Firestore REST)
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  const STORAGE_KEY = 'liberty_wear_erp_r050_v1';

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }

  function todayIso(offsetDays) {
    const d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function formatOpNumber(seq) {
    return 'OP-' + String(seq).padStart(4, '0');
  }

  function buildInitialState() {
    const stockCatalog = ns.createSeedStockCatalog();
    const bomTemplates = ns.createSeedBomTemplates();
    const orders = ns.createSeedOrders(bomTemplates);
    return {
      version: 1,
      nextOpSequence: 3,
      orders: orders,
      bomTemplates: bomTemplates,
      stockCatalog: stockCatalog,
      settings: {
        companyName: 'LIBERTY WEAR',
        companySubtitle: 'Indumentaria Deportiva, Egresados y Urbana',
        formCode: 'R. 050 - Rev. 0',
        defaultClient: 'LIBERTY',
        firebase: {
          enabled: false,
          projectId: '',
          apiKey: '',
          lastSyncAt: null
        }
      }
    };
  }

  let state = null;

  function load() {
    if (state) return state;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.bomTemplates)) {
          state = parsed;
          if (!Array.isArray(state.stockCatalog)) {
            state.stockCatalog = ns.createSeedStockCatalog();
          }
          if (!state.settings) {
            state.settings = buildInitialState().settings;
          }
          return state;
        }
      }
    } catch (err) {
      console.warn('Error cargando LocalStorage, inicializando datos base:', err);
    }
    state = buildInitialState();
    save();
    return state;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Error guardando estado en LocalStorage:', err);
      if (ns.Toast) {
        ns.Toast.show('Advertencia: espacio de almacenamiento local lleno (prueba reducir el tamaño de la imagen).', 'error');
      }
    }
  }

  function getState() {
    return load();
  }

  function getOrders() {
    return load().orders;
  }

  function getOrderById(id) {
    return load().orders.find(function (o) { return o.id === id; }) || null;
  }

  function saveOrder(order) {
    const db = load();
    order.updatedAt = new Date().toISOString();
    const idx = db.orders.findIndex(function (o) { return o.id === order.id; });
    if (idx >= 0) {
      db.orders[idx] = order;
    } else {
      order.createdAt = order.createdAt || new Date().toISOString();
      db.orders.unshift(order);
    }
    // Asegurar que nextOpSequence sea mayor al número usado
    const m = String(order.opNumber || '').match(/(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n >= db.nextOpSequence) {
        db.nextOpSequence = n + 1;
      }
    }
    save();
    return order;
  }

  function deleteOrder(id) {
    const db = load();
    db.orders = db.orders.filter(function (o) { return o.id !== id; });
    save();
  }

  function createNewOrder(templateId) {
    const db = load();
    const seq = db.nextOpSequence || (db.orders.length + 1);
    const tpl = templateId
      ? db.bomTemplates.find(function (t) { return t.id === templateId; })
      : null;

    let sketchDataUrl = '';
    if (tpl && tpl.sketchId) {
      const sk = ns.PRESET_SKETCHES.find(function (s) { return s.id === tpl.sketchId; });
      if (sk) sketchDataUrl = sk.dataUrl;
    }

    const bomItems = tpl
      ? tpl.items.map(function (it) {
          const copy = JSON.parse(JSON.stringify(it));
          copy.id = uid('bi');
          return copy;
        })
      : [];

    const circuit = ns.DEFAULT_STATIONS.map(function (st) {
      return {
        id: st.id,
        code: st.code,
        name: st.name,
        stageGroup: st.stageGroup,
        status: 'pendiente',
        workshop: st.defaultWorkshop,
        qtyReceived: 0,
        qtyDelivered: 0,
        qtyDefects: 0,
        dateIn: '',
        dateOut: '',
        notes: ''
      };
    });

    const newOrder = {
      id: uid('ord'),
      opNumber: formatOpNumber(seq),
      issueDate: todayIso(0),
      deliveryDate: todayIso(14),
      client: (db.settings && db.settings.defaultClient) || 'LIBERTY',
      orderNoteNumber: '',
      article: tpl ? tpl.name : '',
      templateId: tpl ? tpl.id : '',
      fabric: tpl && tpl.defaultFabric
        ? JSON.parse(JSON.stringify(tpl.defaultFabric))
        : {
            externalFabric: 'Frisa Peinada 100% Algodón',
            color: '',
            weightGsm: 300,
            widthCm: 180,
            yieldMPerKg: 1.85
          },
      sizeCurve: ns.Calculator.emptySizeMap(0),
      sketchDataUrl: sketchDataUrl,
      sketchCaption: tpl ? tpl.name : '',
      cuttingRolls: [],
      notes: '',
      bomItems: bomItems,
      circuit: circuit,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.nextOpSequence = seq + 1;
    db.orders.unshift(newOrder);
    save();
    return newOrder;
  }

  function duplicateOrder(id) {
    const db = load();
    const orig = getOrderById(id);
    if (!orig) return null;
    const copy = JSON.parse(JSON.stringify(orig));
    const seq = db.nextOpSequence || (db.orders.length + 1);
    copy.id = uid('ord');
    copy.opNumber = formatOpNumber(seq);
    copy.issueDate = todayIso(0);
    copy.deliveryDate = todayIso(14);
    copy.cuttingRolls = [];
    copy.circuit = copy.circuit.map(function (st) {
      return Object.assign({}, st, {
        status: st.status === 'no_aplica' ? 'no_aplica' : 'pendiente',
        qtyReceived: 0,
        qtyDelivered: 0,
        qtyDefects: 0,
        dateIn: '',
        dateOut: ''
      });
    });
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = new Date().toISOString();
    db.nextOpSequence = seq + 1;
    db.orders.unshift(copy);
    save();
    return copy;
  }

  function getBomTemplates() {
    return load().bomTemplates;
  }

  function saveBomTemplate(tpl) {
    const db = load();
    const idx = db.bomTemplates.findIndex(function (t) { return t.id === tpl.id; });
    if (idx >= 0) {
      db.bomTemplates[idx] = tpl;
    } else {
      tpl.id = tpl.id || uid('tpl');
      db.bomTemplates.push(tpl);
    }
    save();
    return tpl;
  }

  function deleteBomTemplate(id) {
    const db = load();
    db.bomTemplates = db.bomTemplates.filter(function (t) { return t.id !== id; });
    save();
  }

  function getStockCatalog() {
    return load().stockCatalog;
  }

  function saveStockItem(item) {
    const db = load();
    const idx = db.stockCatalog.findIndex(function (s) { return s.id === item.id; });
    if (idx >= 0) {
      db.stockCatalog[idx] = item;
    } else {
      item.id = item.id || uid('mat');
      db.stockCatalog.push(item);
    }
    save();
    return item;
  }

  function deleteStockItem(id) {
    const db = load();
    db.stockCatalog = db.stockCatalog.filter(function (s) { return s.id !== id; });
    save();
  }

  function updateSettings(partial) {
    const db = load();
    db.settings = Object.assign({}, db.settings, partial);
    save();
    return db.settings;
  }

  function exportJson() {
    return JSON.stringify(load(), null, 2);
  }

  function importJson(jsonString) {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !Array.isArray(parsed.orders) || !Array.isArray(parsed.bomTemplates)) {
      throw new Error('El archivo JSON no tiene una estructura válida de LIBERTY ERP.');
    }
    state = parsed;
    save();
    return state;
  }

  function resetDemoData() {
    state = buildInitialState();
    save();
    return state;
  }

  /**
   * Conector opcional a Firebase Firestore vía API REST oficial (sin dependencias de build).
   * Guarda un documento consolidado en: projects/{projectId}/databases/(default)/documents/liberty_erp/state
   */
  async function syncToFirestore(projectId, apiKey) {
    if (!projectId) throw new Error('Debe indicar el Project ID de Firebase.');
    const payloadJson = JSON.stringify(load());
    const url = 'https://firestore.googleapis.com/v1/projects/' +
      encodeURIComponent(projectId.trim()) +
      '/databases/(default)/documents/liberty_erp/erp_state' +
      (apiKey ? ('?key=' + encodeURIComponent(apiKey.trim())) : '');

    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fields: {
          updatedAt: { stringValue: new Date().toISOString() },
          payload: { stringValue: payloadJson }
        }
      })
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error('Error Firestore (' + res.status + '): ' + txt.slice(0, 180));
    }
    const db = load();
    db.settings.firebase = {
      enabled: true,
      projectId: projectId.trim(),
      apiKey: (apiKey || '').trim(),
      lastSyncAt: new Date().toISOString()
    };
    save();
    return true;
  }

  async function pullFromFirestore(projectId, apiKey) {
    if (!projectId) throw new Error('Debe indicar el Project ID de Firebase.');
    const url = 'https://firestore.googleapis.com/v1/projects/' +
      encodeURIComponent(projectId.trim()) +
      '/databases/(default)/documents/liberty_erp/erp_state' +
      (apiKey ? ('?key=' + encodeURIComponent(apiKey.trim())) : '');

    const res = await fetch(url);
    if (!res.ok) {
      const txt = await res.text();
      throw new Error('Error Firestore (' + res.status + '): ' + txt.slice(0, 180));
    }
    const doc = await res.json();
    if (!doc.fields || !doc.fields.payload || !doc.fields.payload.stringValue) {
      throw new Error('No se encontró un estado guardado en Firestore (liberty_erp/erp_state).');
    }
    importJson(doc.fields.payload.stringValue);
    return state;
  }

  ns.DB = {
    uid: uid,
    todayIso: todayIso,
    formatOpNumber: formatOpNumber,
    getState: getState,
    getOrders: getOrders,
    getOrderById: getOrderById,
    saveOrder: saveOrder,
    deleteOrder: deleteOrder,
    createNewOrder: createNewOrder,
    duplicateOrder: duplicateOrder,
    getBomTemplates: getBomTemplates,
    saveBomTemplate: saveBomTemplate,
    deleteBomTemplate: deleteBomTemplate,
    getStockCatalog: getStockCatalog,
    saveStockItem: saveStockItem,
    deleteStockItem: deleteStockItem,
    updateSettings: updateSettings,
    exportJson: exportJson,
    importJson: importJson,
    resetDemoData: resetDemoData,
    syncToFirestore: syncToFirestore,
    pullFromFirestore: pullFromFirestore
  };
})(window.LIBERTY);
