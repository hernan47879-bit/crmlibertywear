/**
 * LIBERTY WEAR - Datos Maestros Iniciales (Catálogo BOM, Stock y 2 OPs de Ejemplo)
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  function formatDateOffset(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return yyyy + '-' + mm + '-' + dd;
  }

  function getSketchById(id) {
    const found = ns.PRESET_SKETCHES.find(function (s) { return s.id === id; });
    return found ? found.dataUrl : '';
  }

  ns.createSeedStockCatalog = function () {
    return [
      { id: 'mat-frisa-marino', name: 'Tela Base Frisa Peinada 320g', unit: 'm', stock: 340, defaultLot: 'L-FR26-084' },
      { id: 'mat-forreria-tafeta', name: 'Forrería Capucha Jersey / Tafeta', unit: 'm', stock: 120, defaultLot: 'L-TF26-019' },
      { id: 'mat-ribb-algodon', name: 'Ribb 1x1 Puños y Cintura', unit: 'm', stock: 45, defaultLot: 'L-RB26-052' },
      { id: 'mat-cierre-ykk', name: 'Cierre Desmontable YKK N°5 (cm lineales)', unit: 'cm', stock: 3200, defaultLot: 'L-YKK-9912' },
      { id: 'mat-set-micro', name: 'Tela Base Set de Microfibra 165g', unit: 'm', stock: 480, defaultLot: 'L-SM26-112' },
      { id: 'mat-ketten-short', name: 'Tela Short Ketten Deportivo 210g', unit: 'm', stock: 260, defaultLot: 'L-KT26-044' },
      { id: 'mat-pique-inst', name: 'Tela Base Piqué 220g', unit: 'm', stock: 210, defaultLot: 'L-PQ26-031' },
      { id: 'mat-gabardina', name: 'Tela Base Gabardina 8oz Elastizada', unit: 'm', stock: 190, defaultLot: 'L-GB26-015' },
      { id: 'mat-elastico-4cm', name: 'Elástico Cintura 4cm Reforzado', unit: 'm', stock: 180, defaultLot: 'L-EL4-077' },
      { id: 'mat-cordon-cap', name: 'Cordón Algodón Trenzado Capucha', unit: 'm', stock: 95, defaultLot: 'L-CD-305' },
      { id: 'mat-ojalillos', name: 'Ojalillos Metálicos Níquel 8mm', unit: 'un', stock: 500, defaultLot: 'L-OJ-880' },
      { id: 'mat-etq-marca', name: 'Etiqueta de Marca Tejida LIBERTY WEAR', unit: 'un', stock: 1200, defaultLot: 'L-ETQ-LW26' },
      { id: 'mat-etq-talle', name: 'Etiqueta de Talle y Composición', unit: 'un', stock: 1500, defaultLot: 'L-ETQ-TL26' },
      { id: 'mat-botones-chomba', name: 'Botones Nácar 18L (Chomba)', unit: 'un', stock: 800, defaultLot: 'L-BT-18L' },
      { id: 'mat-cuello-tejido', name: 'Cuello y Puño Tejido Chomba (Juego)', unit: 'un', stock: 160, defaultLot: 'L-CU-220' },
      { id: 'mat-broches-cargo', name: 'Broches Presión Metálicos 15mm', unit: 'un', stock: 600, defaultLot: 'L-BR-15M' },
      { id: 'mat-bolsa-pack', name: 'Bolsa Packaging Polipropileno 35x45 LIBERTY', unit: 'un', stock: 950, defaultLot: 'L-PK-3545' },
      { id: 'mat-hilo-poliester', name: 'Hilo Poliéster 120 Costura/Overlock (Conos equiv.)', unit: 'un', stock: 85, defaultLot: 'L-HL-120' }
    ];
  };

  ns.createSeedBomTemplates = function () {
    return [
      {
        id: 'tpl-campera-egresados',
        name: 'Campera de Egresados (Frisa / Microfibra)',
        category: 'Egresados',
        defaultFabric: {
          externalFabric: 'Frisa Peinada 100% Algodón',
          color: 'Azul Marino / Blanco',
          weightGsm: 320,
          widthCm: 180,
          yieldMPerKg: 1.75
        },
        sketchId: 'campera',
        items: [
          {
            id: 'bi-camp-1',
            materialId: 'mat-frisa-marino',
            description: 'Tela Base Frisa Peinada 320g',
            ruleType: 'variable',
            unit: 'm',
            isMainFabric: true,
            perSizeConsumption: { XS: 1.15, S: 1.22, M: 1.30, L: 1.38, XL: 1.48, '2XL': 1.58, '3XL': 1.68, E: 1.85 },
            fixedConsumption: 0,
            stockAvailable: 340,
            lotNumber: 'L-FR26-084'
          },
          {
            id: 'bi-camp-2',
            materialId: 'mat-forreria-tafeta',
            description: 'Forrería Capucha Jersey / Tafeta',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.32, S: 0.34, M: 0.36, L: 0.38, XL: 0.40, '2XL': 0.42, '3XL': 0.45, E: 0.48 },
            fixedConsumption: 0,
            stockAvailable: 120,
            lotNumber: 'L-TF26-019'
          },
          {
            id: 'bi-camp-3',
            materialId: 'mat-ribb-algodon',
            description: 'Ribb 1x1 Puños y Cintura',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.22, S: 0.24, M: 0.26, L: 0.28, XL: 0.30, '2XL': 0.32, '3XL': 0.35, E: 0.38 },
            fixedConsumption: 0,
            stockAvailable: 45,
            lotNumber: 'L-RB26-052'
          },
          {
            id: 'bi-camp-4',
            materialId: 'mat-cierre-ykk',
            description: 'Cierre Desmontable YKK N°5 (cm por talle)',
            ruleType: 'variable',
            unit: 'cm',
            perSizeConsumption: { XS: 60, S: 62, M: 65, L: 68, XL: 70, '2XL': 72, '3XL': 75, E: 80 },
            fixedConsumption: 0,
            stockAvailable: 3200,
            lotNumber: 'L-YKK-9912'
          },
          {
            id: 'bi-camp-5',
            materialId: 'mat-cordon-cap',
            description: 'Cordón Algodón Trenzado Capucha',
            ruleType: 'fixed',
            unit: 'm',
            perSizeConsumption: {},
            fixedConsumption: 1.20,
            stockAvailable: 95,
            lotNumber: 'L-CD-305'
          },
          {
            id: 'bi-camp-6',
            materialId: 'mat-ojalillos',
            description: 'Ojalillos Metálicos Níquel 8mm',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 2,
            stockAvailable: 500,
            lotNumber: 'L-OJ-880'
          },
          {
            id: 'bi-camp-7',
            materialId: 'mat-etq-marca',
            description: 'Etiqueta de Marca Tejida LIBERTY WEAR',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1200,
            lotNumber: 'L-ETQ-LW26'
          },
          {
            id: 'bi-camp-8',
            materialId: 'mat-etq-talle',
            description: 'Etiqueta de Talle y Composición',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1500,
            lotNumber: 'L-ETQ-TL26'
          },
          {
            id: 'bi-camp-9',
            materialId: 'mat-bolsa-pack',
            description: 'Bolsa Packaging Polipropileno 35x45 LIBERTY',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 950,
            lotNumber: 'L-PK-3545'
          }
        ]
      },
      {
        id: 'tpl-buzo-canguro',
        name: 'Buzo Canguro Egresados (Frisa Peinada)',
        category: 'Egresados / Urbana',
        defaultFabric: {
          externalFabric: 'Frisa Invisible Polialgodón',
          color: 'Negro / Gris Melange',
          weightGsm: 300,
          widthCm: 185,
          yieldMPerKg: 1.85
        },
        sketchId: 'buzo',
        items: [
          {
            id: 'bi-buzo-1',
            materialId: 'mat-frisa-marino',
            description: 'Tela Base Frisa Invisible 300g',
            ruleType: 'variable',
            unit: 'm',
            isMainFabric: true,
            perSizeConsumption: { XS: 1.20, S: 1.28, M: 1.36, L: 1.44, XL: 1.54, '2XL': 1.64, '3XL': 1.74, E: 1.90 },
            fixedConsumption: 0,
            stockAvailable: 340,
            lotNumber: 'L-FR26-084'
          },
          {
            id: 'bi-buzo-2',
            materialId: 'mat-ribb-algodon',
            description: 'Ribb 1x1 Puños y Cintura',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.24, S: 0.25, M: 0.27, L: 0.29, XL: 0.31, '2XL': 0.33, '3XL': 0.36, E: 0.40 },
            fixedConsumption: 0,
            stockAvailable: 45,
            lotNumber: 'L-RB26-052'
          },
          {
            id: 'bi-buzo-3',
            materialId: 'mat-cordon-cap',
            description: 'Cordón Algodón Trenzado Capucha',
            ruleType: 'fixed',
            unit: 'm',
            perSizeConsumption: {},
            fixedConsumption: 1.25,
            stockAvailable: 95,
            lotNumber: 'L-CD-305'
          },
          {
            id: 'bi-buzo-4',
            materialId: 'mat-ojalillos',
            description: 'Ojalillos Metálicos Níquel 8mm',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 2,
            stockAvailable: 500,
            lotNumber: 'L-OJ-880'
          },
          {
            id: 'bi-buzo-5',
            materialId: 'mat-etq-marca',
            description: 'Etiqueta de Marca Tejida LIBERTY WEAR',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1200,
            lotNumber: 'L-ETQ-LW26'
          },
          {
            id: 'bi-buzo-6',
            materialId: 'mat-etq-talle',
            description: 'Etiqueta de Talle y Composición',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1500,
            lotNumber: 'L-ETQ-TL26'
          },
          {
            id: 'bi-buzo-7',
            materialId: 'mat-bolsa-pack',
            description: 'Bolsa Packaging Polipropileno 35x45 LIBERTY',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 950,
            lotNumber: 'L-PK-3545'
          }
        ]
      },
      {
        id: 'tpl-conjunto-deportivo',
        name: 'Conjunto Deportivo (Camiseta + Short)',
        category: 'Deportiva',
        defaultFabric: {
          externalFabric: 'Set de Microfibra',
          color: 'Azul Eléctrico / Marino',
          weightGsm: 165,
          widthCm: 160,
          yieldMPerKg: 3.75
        },
        sketchId: 'conjunto',
        items: [
          {
            id: 'bi-conj-1',
            materialId: 'mat-set-micro',
            description: 'Tela Base Set de Microfibra 165g (Camiseta)',
            ruleType: 'variable',
            unit: 'm',
            isMainFabric: true,
            perSizeConsumption: { XS: 0.72, S: 0.78, M: 0.84, L: 0.90, XL: 0.98, '2XL': 1.06, '3XL': 1.15, E: 1.28 },
            fixedConsumption: 0,
            stockAvailable: 480,
            lotNumber: 'L-SM26-112'
          },
          {
            id: 'bi-conj-2',
            materialId: 'mat-ketten-short',
            description: 'Tela Short Ketten Deportivo 210g',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.55, S: 0.60, M: 0.65, L: 0.70, XL: 0.76, '2XL': 0.82, '3XL': 0.88, E: 0.98 },
            fixedConsumption: 0,
            stockAvailable: 260,
            lotNumber: 'L-KT26-044'
          },
          {
            id: 'bi-conj-3',
            materialId: 'mat-elastico-4cm',
            description: 'Elástico Cintura 4cm Reforzado',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.64, S: 0.68, M: 0.72, L: 0.76, XL: 0.82, '2XL': 0.88, '3XL': 0.94, E: 1.04 },
            fixedConsumption: 0,
            stockAvailable: 180,
            lotNumber: 'L-EL4-077'
          },
          {
            id: 'bi-conj-4',
            materialId: 'mat-cordon-cap',
            description: 'Cordón Interno Ajuste Short',
            ruleType: 'fixed',
            unit: 'm',
            perSizeConsumption: {},
            fixedConsumption: 1.10,
            stockAvailable: 95,
            lotNumber: 'L-CD-305'
          },
          {
            id: 'bi-conj-5',
            materialId: 'mat-etq-marca',
            description: 'Etiqueta de Marca Tejida LIBERTY WEAR',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 2,
            stockAvailable: 1200,
            lotNumber: 'L-ETQ-LW26'
          },
          {
            id: 'bi-conj-6',
            materialId: 'mat-etq-talle',
            description: 'Etiqueta de Talle y Composición',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 2,
            stockAvailable: 1500,
            lotNumber: 'L-ETQ-TL26'
          },
          {
            id: 'bi-conj-7',
            materialId: 'mat-bolsa-pack',
            description: 'Bolsa Packaging Polipropileno 35x45 LIBERTY',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 950,
            lotNumber: 'L-PK-3545'
          }
        ]
      },
      {
        id: 'tpl-chomba-pique',
        name: 'Chomba Piqué Institucional',
        category: 'Colegios / Corporativa',
        defaultFabric: {
          externalFabric: 'Piqué Algodón/Poliéster',
          color: 'Blanco / Vivo Marino',
          weightGsm: 220,
          widthCm: 180,
          yieldMPerKg: 2.50
        },
        sketchId: 'chomba',
        items: [
          {
            id: 'bi-chom-1',
            materialId: 'mat-pique-inst',
            description: 'Tela Base Piqué 220g',
            ruleType: 'variable',
            unit: 'm',
            isMainFabric: true,
            perSizeConsumption: { XS: 0.78, S: 0.84, M: 0.90, L: 0.96, XL: 1.04, '2XL': 1.12, '3XL': 1.20, E: 1.32 },
            fixedConsumption: 0,
            stockAvailable: 210,
            lotNumber: 'L-PQ26-031'
          },
          {
            id: 'bi-chom-2',
            materialId: 'mat-cuello-tejido',
            description: 'Cuello y Puño Tejido Chomba (Juego)',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 160,
            lotNumber: 'L-CU-220'
          },
          {
            id: 'bi-chom-3',
            materialId: 'mat-botones-chomba',
            description: 'Botones Nácar 18L (Cartera)',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 3,
            stockAvailable: 800,
            lotNumber: 'L-BT-18L'
          },
          {
            id: 'bi-chom-4',
            materialId: 'mat-etq-marca',
            description: 'Etiqueta de Marca Tejida LIBERTY WEAR',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1200,
            lotNumber: 'L-ETQ-LW26'
          },
          {
            id: 'bi-chom-5',
            materialId: 'mat-bolsa-pack',
            description: 'Bolsa Packaging Polipropileno 35x45 LIBERTY',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 950,
            lotNumber: 'L-PK-3545'
          }
        ]
      },
      {
        id: 'tpl-pantalon-cargo',
        name: 'Pantalón Cargo Urbano',
        category: 'Urbana',
        defaultFabric: {
          externalFabric: 'Gabardina 8 oz',
          color: 'Verde Militar / Negro',
          weightGsm: 270,
          widthCm: 150,
          yieldMPerKg: 2.45
        },
        sketchId: 'pantalon',
        items: [
          {
            id: 'bi-pant-1',
            materialId: 'mat-gabardina',
            description: 'Tela Base Gabardina 8oz Elastizada',
            ruleType: 'variable',
            unit: 'm',
            isMainFabric: true,
            perSizeConsumption: { XS: 1.18, S: 1.24, M: 1.32, L: 1.40, XL: 1.48, '2XL': 1.56, '3XL': 1.65, E: 1.80 },
            fixedConsumption: 0,
            stockAvailable: 190,
            lotNumber: 'L-GB26-015'
          },
          {
            id: 'bi-pant-2',
            materialId: 'mat-elastico-4cm',
            description: 'Elástico Cintura 4cm Reforzado',
            ruleType: 'variable',
            unit: 'm',
            perSizeConsumption: { XS: 0.68, S: 0.72, M: 0.76, L: 0.80, XL: 0.86, '2XL': 0.92, '3XL': 0.98, E: 1.08 },
            fixedConsumption: 0,
            stockAvailable: 180,
            lotNumber: 'L-EL4-077'
          },
          {
            id: 'bi-pant-3',
            materialId: 'mat-broches-cargo',
            description: 'Broches Presión Metálicos 15mm (Bolsillos)',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 6,
            stockAvailable: 600,
            lotNumber: 'L-BR-15M'
          },
          {
            id: 'bi-pant-4',
            materialId: 'mat-etq-marca',
            description: 'Etiqueta de Marca Tejida LIBERTY WEAR',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 1200,
            lotNumber: 'L-ETQ-LW26'
          },
          {
            id: 'bi-pant-5',
            materialId: 'mat-bolsa-pack',
            description: 'Bolsa Packaging Polipropileno 35x45 LIBERTY',
            ruleType: 'fixed',
            unit: 'un',
            perSizeConsumption: {},
            fixedConsumption: 1,
            stockAvailable: 950,
            lotNumber: 'L-PK-3545'
          }
        ]
      }
    ];
  };

  ns.createSeedOrders = function (templates) {
    const campTpl = templates.find(function (t) { return t.id === 'tpl-campera-egresados'; });
    const conjTpl = templates.find(function (t) { return t.id === 'tpl-conjunto-deportivo'; });

    function cloneBom(tpl, overrides) {
      return tpl.items.map(function (it) {
        const copy = JSON.parse(JSON.stringify(it));
        if (overrides && overrides[it.materialId]) {
          Object.assign(copy, overrides[it.materialId]);
        }
        return copy;
      });
    }

    const op1 = {
      id: 'ord-0001',
      opNumber: 'OP-0001',
      issueDate: formatDateOffset(-8),
      deliveryDate: formatDateOffset(10),
      client: 'COLEGIO SAN MARTÍN - PROMO 26',
      orderNoteNumber: 'NP-2026-0142',
      article: 'Campera de Egresados Promo 26 (Frisa + Bordado)',
      templateId: 'tpl-campera-egresados',
      fabric: {
        externalFabric: 'Frisa Peinada 100% Algodón',
        color: 'Azul Marino Profundo / Vivo Blanco',
        weightGsm: 320,
        widthCm: 180,
        yieldMPerKg: 1.75
      },
      sizeCurve: { XS: 8, S: 18, M: 26, L: 22, XL: 12, '2XL': 6, '3XL': 2, E: 2 },
      sketchDataUrl: getSketchById('campera'),
      sketchCaption: 'Campera Egresados — Escudo bordado pecho izq. + Estampa espalda 28x22cm',
      cuttingRolls: [
        {
          id: 'cut-101',
          lotNumber: 'R-FR26-084A',
          color: 'Azul Marino Profundo',
          kgReceived: 48.5,
          metersLaid: 76.8,
          markerLength: 4.80,
          plies: 16,
          cutBySize: { XS: 8, S: 16, M: 16, L: 16, XL: 0, '2XL': 0, '3XL': 0, E: 0 },
          wasteKg: 1.9,
          cutDate: formatDateOffset(-6),
          responsible: 'Carlos M. (Mesa 1)'
        },
        {
          id: 'cut-102',
          lotNumber: 'R-FR26-084B',
          color: 'Azul Marino Profundo',
          kgReceived: 42.0,
          metersLaid: 58.5,
          markerLength: 4.50,
          plies: 13,
          cutBySize: { XS: 0, S: 2, M: 10, L: 6, XL: 12, '2XL': 6, '3XL': 2, E: 2 },
          wasteKg: 1.4,
          cutDate: formatDateOffset(-5),
          responsible: 'Carlos M. (Mesa 1)'
        }
      ],
      notes: 'ATENCIÓN CORTE / TALLER: Controlar sentido de pelo en Frisa Marino antes de encimar. Talle E corresponde a 2 alumnos especiales (largo manga +5cm, largo cuerpo +6cm). Separar frentes izquierdos para bordado de escudo antes de armar cierre.',
      bomItems: cloneBom(campTpl, {
        // Simulamos faltante en cierre YKK para mostrar semáforo de stock de avíos en acción
        'mat-cierre-ykk': { stockAvailable: 4800, lotNumber: 'L-YKK-9912 (Falta reponer)' }
      }),
      circuit: [
        {
          id: 'st-1', code: 'DIS', name: 'Diseño / Moldería y Tizada', stageGroup: 'diseno_corte',
          status: 'terminado', workshop: 'Oficina Técnica LIBERTY (Lucía R.)',
          qtyReceived: 96, qtyDelivered: 96, qtyDefects: 0,
          dateIn: formatDateOffset(-8), dateOut: formatDateOffset(-7),
          notes: 'Moldería digitalizada aprobada con cliente. Talle E graduado.'
        },
        {
          id: 'st-2', code: 'COR', name: 'Corte y Numeración', stageGroup: 'diseno_corte',
          status: 'terminado', workshop: 'Mesa de Corte Interna (Carlos M.)',
          qtyReceived: 96, qtyDelivered: 96, qtyDefects: 0,
          dateIn: formatDateOffset(-6), dateOut: formatDateOffset(-5),
          notes: '96 prendas cortadas y numeradas en 2 partidas sin desvío.'
        },
        {
          id: 'st-3', code: 'EST', name: 'Estampado / Sublimación / Bordado', stageGroup: 'personalizacion',
          status: 'terminado', workshop: 'Bordados del Sur (Externo)',
          qtyReceived: 96, qtyDelivered: 95, qtyDefects: 1,
          dateIn: formatDateOffset(-4), dateOut: formatDateOffset(-2),
          notes: '1 frente talle M con falla de bastidor — repuesto con retazo.'
        },
        {
          id: 'st-4', code: 'CON', name: 'Confección / Costura', stageGroup: 'confeccion',
          status: 'en_proceso', workshop: 'Taller Costura San Juan (Externo)',
          qtyReceived: 96, qtyDelivered: 42, qtyDefects: 0,
          dateIn: formatDateOffset(-1), dateOut: '',
          notes: '42 unidades armadas. Esperando saldo de cierres YKK para finalizar 2XL/3XL.'
        },
        {
          id: 'st-5', code: 'TER', name: 'Terminación (ojales, botones, limpieza, planchado)', stageGroup: 'terminacion',
          status: 'pendiente', workshop: 'Sector Terminación Interna',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Colocar ojalillos níquel y cordón capucha.'
        },
        {
          id: 'st-6', code: 'CAL', name: 'Control de Calidad y Embolsado', stageGroup: 'terminacion',
          status: 'pendiente', workshop: 'Control de Calidad LIBERTY',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Verificar tabla de talles y apellidos bordados.'
        },
        {
          id: 'st-7', code: 'DES', name: 'Despacho / Entrega', stageGroup: 'despacho',
          status: 'pendiente', workshop: 'Expedición LIBERTY',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Entregar en caja rotulada por curso.'
        }
      ],
      createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      updatedAt: new Date().toISOString()
    };

    const op2 = {
      id: 'ord-0002',
      opNumber: 'OP-0002',
      issueDate: formatDateOffset(-4),
      deliveryDate: formatDateOffset(3),
      client: 'LIBERTY',
      orderNoteNumber: 'NP-2026-0158',
      article: 'Conjunto Deportivo Titular (Camiseta + Short)',
      templateId: 'tpl-conjunto-deportivo',
      fabric: {
        externalFabric: 'Set de Microfibra',
        color: 'Blanco Sublimable / Marino',
        weightGsm: 165,
        widthCm: 160,
        yieldMPerKg: 3.75
      },
      sizeCurve: { XS: 4, S: 12, M: 20, L: 20, XL: 14, '2XL': 6, '3XL': 4, E: 0 },
      sketchDataUrl: getSketchById('conjunto'),
      sketchCaption: 'Conjunto Deportivo LIBERTY — Sublimación full print frente/espalda + vivos laterales',
      cuttingRolls: [
        {
          id: 'cut-201',
          lotNumber: 'R-SM26-112',
          color: 'Blanco Sublimable',
          kgReceived: 22.0,
          metersLaid: 74.4,
          markerLength: 3.72,
          plies: 20,
          cutBySize: { XS: 4, S: 12, M: 20, L: 20, XL: 14, '2XL': 6, '3XL': 4, E: 0 },
          wasteKg: 0.85,
          cutDate: formatDateOffset(-2),
          responsible: 'Martín G. (Mesa 2)'
        }
      ],
      notes: 'Corte completo de 80 conjuntos en Set de Microfibra. Enviar piezas separadas por talle a calandra de sublimación (temperatura 205°C / 35 seg). Verificar numeración 1 al 80 en espalda.',
      bomItems: cloneBom(conjTpl, {}),
      circuit: [
        {
          id: 'st-1', code: 'DIS', name: 'Diseño / Moldería y Tizada', stageGroup: 'diseno_corte',
          status: 'terminado', workshop: 'Oficina Técnica LIBERTY',
          qtyReceived: 80, qtyDelivered: 80, qtyDefects: 0,
          dateIn: formatDateOffset(-4), dateOut: formatDateOffset(-3),
          notes: 'Archivos de sublimación ploteados y chequeados.'
        },
        {
          id: 'st-2', code: 'COR', name: 'Corte y Numeración', stageGroup: 'diseno_corte',
          status: 'terminado', workshop: 'Mesa de Corte Interna (Martín G.)',
          qtyReceived: 80, qtyDelivered: 80, qtyDefects: 0,
          dateIn: formatDateOffset(-2), dateOut: formatDateOffset(-2),
          notes: '80 camisetas + 80 shorts cortados.'
        },
        {
          id: 'st-3', code: 'EST', name: 'Estampado / Sublimación / Bordado', stageGroup: 'personalizacion',
          status: 'taller_externo', workshop: 'SubliMax Industrial (Externo)',
          qtyReceived: 80, qtyDelivered: 0, qtyDefects: 0,
          dateIn: formatDateOffset(-1), dateOut: '',
          notes: 'En calandra. Retiro programado mañana 14:00 hs.'
        },
        {
          id: 'st-4', code: 'CON', name: 'Confección / Costura', stageGroup: 'confeccion',
          status: 'pendiente', workshop: 'Taller Deportivo Interno',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Overlock 4 hilos + collareta en cuello y bajos.'
        },
        {
          id: 'st-5', code: 'TER', name: 'Terminación (ojales, botones, limpieza, planchado)', stageGroup: 'terminacion',
          status: 'pendiente', workshop: 'Sector Terminación Interna',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Pasar cordón de short y atracar cintura.'
        },
        {
          id: 'st-6', code: 'CAL', name: 'Control de Calidad y Embolsado', stageGroup: 'terminacion',
          status: 'pendiente', workshop: 'Control de Calidad LIBERTY',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Emparejar camiseta + short del mismo talle por bolsa.'
        },
        {
          id: 'st-7', code: 'DES', name: 'Despacho / Entrega', stageGroup: 'despacho',
          status: 'pendiente', workshop: 'Depósito Central LIBERTY',
          qtyReceived: 0, qtyDelivered: 0, qtyDefects: 0,
          dateIn: '', dateOut: '',
          notes: 'Stock showroom / entrega prioritaria.'
        }
      ],
      createdAt: new Date(Date.now() - 4 * 86400000).toISOString(),
      updatedAt: new Date().toISOString()
    };

    return [op1, op2];
  };
})(window.LIBERTY);
