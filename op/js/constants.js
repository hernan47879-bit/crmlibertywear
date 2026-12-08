/**
 * LIBERTY WEAR - ERP Producción Textil (Planilla R. 050 - Rev. 0)
 * Constantes de dominio textil, estaciones y geometrales técnicos base
 */

window.LIBERTY = window.LIBERTY || {};

(function (ns) {
  'use strict';

  ns.SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', 'E'];

  ns.SIZE_LABELS = {
    XS: 'XS',
    S: 'S',
    M: 'M',
    L: 'L',
    XL: 'XL',
    '2XL': '2XL',
    '3XL': '3XL',
    E: 'E (Esp.)'
  };

  ns.FABRICS = [
    'Frisa Peinada 100% Algodón',
    'Frisa Invisible Polialgodón',
    'Set de Microfibra',
    'Rústico Peinado',
    'Ketten Deportivo',
    'Microfibra Plana / Trucker',
    'Piqué Algodón/Poliéster',
    'Gabardina 8 oz',
    'Interlock Deportivo',
    'Lycra / Polisap'
  ];

  ns.UNITS = [
    { value: 'm', short: 'mt.', label: 'Metros (mt.)' },
    { value: 'kg', short: 'kg', label: 'Kilogramos (kg)' },
    { value: 'cm', short: 'cm', label: 'Centímetros (cm)' },
    { value: 'un', short: 'un', label: 'Unidades (un)' }
  ];

  ns.formatUnit = function (unitValue) {
    const found = ns.UNITS.find(function (u) { return u.value === unitValue; });
    return found ? found.short : (unitValue || '');
  };

  ns.STATION_STATUSES = [
    { value: 'pendiente', label: 'Pendiente', color: '#64748B', bg: '#F1F5F9' },
    { value: 'en_proceso', label: 'En proceso', color: '#2563EB', bg: '#EFF6FF' },
    { value: 'taller_externo', label: 'En taller externo', color: '#D97706', bg: '#FFFBEB' },
    { value: 'terminado', label: 'Terminado', color: '#059669', bg: '#ECFDF5' },
    { value: 'no_aplica', label: 'No aplica', color: '#94A3B8', bg: '#F8FAFC' }
  ];

  ns.DEFAULT_STATIONS = [
    {
      id: 'st-1',
      code: 'DIS',
      name: 'Diseño / Moldería y Tizada',
      stageGroup: 'diseno_corte',
      defaultWorkshop: 'Oficina Técnica LIBERTY',
      supportsNA: false
    },
    {
      id: 'st-2',
      code: 'COR',
      name: 'Corte y Numeración',
      stageGroup: 'diseno_corte',
      defaultWorkshop: 'Mesa de Corte Interna',
      supportsNA: false
    },
    {
      id: 'st-3',
      code: 'EST',
      name: 'Estampado / Sublimación / Bordado',
      stageGroup: 'personalizacion',
      defaultWorkshop: 'Taller Externo Sublimación / Bordado',
      supportsNA: true
    },
    {
      id: 'st-4',
      code: 'CON',
      name: 'Confección / Costura',
      stageGroup: 'confeccion',
      defaultWorkshop: 'Taller de Costura',
      supportsNA: false
    },
    {
      id: 'st-5',
      code: 'TER',
      name: 'Terminación (ojales, botones, limpieza, planchado)',
      stageGroup: 'terminacion',
      defaultWorkshop: 'Sector Terminación Interna',
      supportsNA: false
    },
    {
      id: 'st-6',
      code: 'CAL',
      name: 'Control de Calidad y Embolsado',
      stageGroup: 'terminacion',
      defaultWorkshop: 'Control de Calidad LIBERTY',
      supportsNA: false
    },
    {
      id: 'st-7',
      code: 'DES',
      name: 'Despacho / Entrega',
      stageGroup: 'despacho',
      defaultWorkshop: 'Expedición y Logística',
      supportsNA: false
    }
  ];

  ns.KANBAN_COLUMNS = [
    { id: 'diseno_corte', title: '1. Diseño y Corte', accent: '#0A192F' },
    { id: 'personalizacion', title: '2. Estampado / Bordado', accent: '#7C3AED' },
    { id: 'confeccion', title: '3. Confección / Costura', accent: '#2563EB' },
    { id: 'terminacion', title: '4. Terminación y Calidad', accent: '#D97706' },
    { id: 'despacho', title: '5. Despacho / Completadas', accent: '#10B981' }
  ];

  /**
   * Geometrales vectoriales técnicos (Frente y Espalda) en Data URI SVG
   * para pruebas inmediatas e impresión de alta nitidez.
   */
  function svgToDataUri(svg) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
  }

  const SVG_CAMPERA = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
      <rect width="640" height="280" fill="#FFFFFF"/>
      <g stroke="#0A192F" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <!-- FRENTE -->
        <text x="160" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">FRENTE — CAMPERA EGRESADOS</text>
        <!-- Capucha -->
        <path d="M126 52 Q160 32 194 52 L188 76 Q160 88 132 76 Z" fill="#F1F5F9"/>
        <!-- Cuerpo Frente -->
        <path d="M126 58 L95 72 L52 150 L74 162 L106 112 L106 232 L214 232 L214 112 L246 162 L268 150 L225 72 L194 58" fill="#F8FAFC"/>
        <!-- Cierre central -->
        <line x1="160" y1="78" x2="160" y2="232" stroke="#2563EB" stroke-width="2.5" stroke-dasharray="4,2"/>
        <!-- Canesú contraste -->
        <path d="M106 112 L160 118 L214 112" stroke="#0A192F" stroke-width="1.6"/>
        <!-- Bolsillos laterales -->
        <path d="M118 175 L146 175 L146 212 L118 212 Z" fill="#FFFFFF" stroke-width="1.5"/>
        <path d="M174 175 L202 175 L202 212 L174 212 Z" fill="#FFFFFF" stroke-width="1.5"/>
        <!-- Ribb cintura y puños -->
        <rect x="106" y="220" width="108" height="14" fill="#E2E8F0"/>
        <path d="M52 150 L74 162 L68 172 L46 160 Z" fill="#E2E8F0"/>
        <path d="M268 150 L246 162 L252 172 L274 160 Z" fill="#E2E8F0"/>
        <!-- Escudo bordado pecho izq -->
        <circle cx="186" cy="100" r="10" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.5"/>
        <text x="186" y="103" text-anchor="middle" font-family="Arial" font-size="7" font-weight="bold" fill="#0A192F" stroke="none">LW</text>
        <!-- Cotas -->
        <line x1="106" y1="252" x2="214" y2="252" stroke="#64748B" stroke-width="1"/>
        <text x="160" y="266" text-anchor="middle" font-family="Arial" font-size="10" fill="#475569" stroke="none">ANCHO PECHO / CINTURA RIBB</text>

        <!-- ESPALDA -->
        <text x="480" y="24" text-anchor="middle" font-family="Arial,sans-serif" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">ESPALDA — ÁREA BORDADO / ESTAMPA</text>
        <path d="M446 52 Q480 30 514 52 L506 82 Q480 90 454 82 Z" fill="#E2E8F0"/>
        <path d="M446 58 L415 72 L372 150 L394 162 L426 112 L426 232 L534 232 L534 112 L566 162 L588 150 L545 72 L514 58" fill="#F8FAFC"/>
        <rect x="426" y="220" width="108" height="14" fill="#E2E8F0"/>
        <path d="M372 150 L394 162 L388 172 L366 160 Z" fill="#E2E8F0"/>
        <path d="M588 150 L566 162 L572 172 L594 160 Z" fill="#E2E8F0"/>
        <!-- Área estampa espalda -->
        <rect x="444" y="102" width="72" height="58" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5" stroke-dasharray="5,3"/>
        <text x="480" y="128" text-anchor="middle" font-family="Arial" font-size="9" font-weight="bold" fill="#2563EB" stroke="none">ESTAMPA /</text>
        <text x="480" y="141" text-anchor="middle" font-family="Arial" font-size="9" font-weight="bold" fill="#2563EB" stroke="none">BORDADO 28x22</text>
        <text x="480" y="266" text-anchor="middle" font-family="Arial" font-size="10" fill="#475569" stroke="none">COSTURA REFORZADA DOBLE AGUJA</text>
      </g>
    </svg>
  `);

  const SVG_CONJUNTO = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
      <rect width="640" height="280" fill="#FFFFFF"/>
      <g stroke="#0A192F" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <!-- CAMISETA DEPORTIVA -->
        <text x="175" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">CAMISETA DEPORTIVA (FRENTE / ESPALDA)</text>
        <!-- Frente -->
        <path d="M90 54 Q115 68 140 54 L168 68 L184 112 L158 122 L148 98 L148 218 L82 218 L82 98 L72 122 L46 112 L62 68 Z" fill="#F8FAFC"/>
        <path d="M82 125 L148 112 L148 134 L82 147 Z" fill="#DBEAFE" stroke="#2563EB" stroke-width="1.3"/>
        <circle cx="130" cy="88" r="8" fill="#FFFFFF" stroke="#2563EB" stroke-width="1.5"/>
        <text x="115" y="240" text-anchor="middle" font-family="Arial" font-size="10" fill="#475569" stroke="none">FRENTE</text>
        <!-- Espalda -->
        <path d="M225 54 Q250 62 275 54 L303 68 L319 112 L293 122 L283 98 L283 218 L217 218 L217 98 L207 122 L181 112 L197 68 Z" fill="#F8FAFC"/>
        <text x="250" y="138" text-anchor="middle" font-family="Arial" font-size="34" font-weight="bold" fill="#0A192F" stroke="none">10</text>
        <text x="250" y="240" text-anchor="middle" font-family="Arial" font-size="10" fill="#475569" stroke="none">ESPALDA SUBLIMADA</text>

        <!-- SHORT DEPORTIVO -->
        <text x="490" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">SHORT DEPORTIVO</text>
        <path d="M430 70 L550 70 L568 205 L504 205 L490 142 L476 205 L412 205 Z" fill="#F8FAFC"/>
        <rect x="430" y="70" width="120" height="16" fill="#E2E8F0"/>
        <path d="M484 78 Q490 98 482 110 M496 78 Q490 98 498 110" stroke="#2563EB" stroke-width="1.8"/>
        <line x1="422" y1="90" x2="416" y2="205" stroke="#2563EB" stroke-width="3"/>
        <line x1="558" y1="90" x2="564" y2="205" stroke="#2563EB" stroke-width="3"/>
        <text x="490" y="240" text-anchor="middle" font-family="Arial" font-size="10" fill="#475569" stroke="none">ELÁSTICO 4cm + CORDÓN INTERNO</text>
      </g>
    </svg>
  `);

  const SVG_BUZO = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
      <rect width="640" height="280" fill="#FFFFFF"/>
      <g stroke="#0A192F" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <text x="160" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">BUZO CANGURO — FRENTE</text>
        <path d="M126 50 Q160 30 194 50 L188 78 Q160 92 132 78 Z" fill="#E2E8F0"/>
        <path d="M126 58 L95 72 L52 150 L74 162 L106 112 L106 232 L214 232 L214 112 L246 162 L268 150 L225 72 L194 58" fill="#F8FAFC"/>
        <rect x="106" y="218" width="108" height="14" fill="#E2E8F0"/>
        <!-- Bolsillo canguro -->
        <path d="M122 162 L198 162 L206 216 L114 216 Z" fill="#FFFFFF" stroke="#0A192F" stroke-width="1.8"/>
        <!-- Cordón -->
        <path d="M150 82 L147 120 M170 82 L173 120" stroke="#2563EB" stroke-width="2"/>
        <text x="480" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">BUZO CANGURO — ESPALDA</text>
        <path d="M446 50 Q480 30 514 50 L508 82 Q480 92 452 82 Z" fill="#E2E8F0"/>
        <path d="M446 58 L415 72 L372 150 L394 162 L426 112 L426 232 L534 232 L534 112 L566 162 L588 150 L545 72 L514 58" fill="#F8FAFC"/>
        <rect x="426" y="218" width="108" height="14" fill="#E2E8F0"/>
        <rect x="444" y="108" width="72" height="54" rx="4" fill="#EFF6FF" stroke="#2563EB" stroke-dasharray="4,3"/>
      </g>
    </svg>
  `);

  const SVG_CHOMBA = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
      <rect width="640" height="280" fill="#FFFFFF"/>
      <g stroke="#0A192F" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <text x="170" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">CHOMBA PIQUÉ — FRENTE</text>
        <path d="M136 52 L170 68 L204 52 L242 70 L262 118 L234 130 L220 100 L220 232 L120 232 L120 100 L106 130 L78 118 L98 70 Z" fill="#F8FAFC"/>
        <!-- Cuello tejido + cartera -->
        <path d="M136 52 L156 76 L170 66 L184 76 L204 52" fill="#E2E8F0"/>
        <rect x="163" y="68" width="14" height="44" fill="#FFFFFF" stroke-width="1.6"/>
        <circle cx="170" cy="80" r="2.3" fill="#0A192F"/>
        <circle cx="170" cy="94" r="2.3" fill="#0A192F"/>
        <circle cx="170" cy="106" r="2.3" fill="#0A192F"/>
        <text x="470" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">CHOMBA PIQUÉ — ESPALDA</text>
        <path d="M436 52 Q470 60 504 52 L542 70 L562 118 L534 130 L520 100 L520 232 L420 232 L420 100 L406 130 L378 118 L398 70 Z" fill="#F8FAFC"/>
      </g>
    </svg>
  `);

  const SVG_PANTALON = svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 280" width="640" height="280">
      <rect width="640" height="280" fill="#FFFFFF"/>
      <g stroke="#0A192F" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round">
        <text x="175" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">PANTALÓN CARGO — FRENTE</text>
        <path d="M120 48 L230 48 L244 248 L194 248 L175 118 L156 248 L106 248 Z" fill="#F8FAFC"/>
        <rect x="120" y="48" width="110" height="16" fill="#E2E8F0"/>
        <line x1="175" y1="64" x2="175" y2="108" stroke-width="1.6"/>
        <!-- Bolsillos cargo -->
        <rect x="108" y="128" width="24" height="38" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
        <rect x="218" y="128" width="24" height="38" fill="#EFF6FF" stroke="#2563EB" stroke-width="1.5"/>
        <text x="465" y="24" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#0A192F" stroke="none">PANTALÓN CARGO — ESPALDA</text>
        <path d="M410 48 L520 48 L534 248 L484 248 L465 118 L446 248 L396 248 Z" fill="#F8FAFC"/>
        <rect x="410" y="48" width="110" height="16" fill="#E2E8F0"/>
        <rect x="422" y="78" width="32" height="24" fill="#FFFFFF" stroke-width="1.4"/>
        <rect x="476" y="78" width="32" height="24" fill="#FFFFFF" stroke-width="1.4"/>
      </g>
    </svg>
  `);

  ns.PRESET_SKETCHES = [
    { id: 'campera', label: 'Geometral Campera Egresados', dataUrl: SVG_CAMPERA },
    { id: 'conjunto', label: 'Geometral Conjunto Deportivo', dataUrl: SVG_CONJUNTO },
    { id: 'buzo', label: 'Geometral Buzo Canguro', dataUrl: SVG_BUZO },
    { id: 'chomba', label: 'Geometral Chomba Piqué', dataUrl: SVG_CHOMBA },
    { id: 'pantalon', label: 'Geometral Pantalón Cargo', dataUrl: SVG_PANTALON }
  ];
})(window.LIBERTY);
