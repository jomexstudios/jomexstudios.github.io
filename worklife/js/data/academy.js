// ACADEMIA · cursos con lecciones y ejercicios prácticos. Los ejercicios usan las mismas plantillas
// que las jornadas: lo que se practica aquí aparece después en el trabajo (y completar un curso
// aumenta la probabilidad de que esas tareas te lleguen).
export const COURSES = [
  { id: 'contabilidad_general', title: 'Contabilidad práctica con el PGC', area: 'Contabilidad', level: 'Principiante → Intermedio', minutes: 40,
    lessons: [
      { title: 'Partida doble sin miedo', body: 'Toda operación afecta al menos a dos cuentas y el Debe siempre suma lo mismo que el Haber. Antes de pensar en códigos, describe la operación con palabras: «compramos mercaderías a crédito con IVA».\n\nDespués identifica: qué entra en la empresa (mercaderías → 600; un derecho frente a Hacienda → 472) y qué se debe (proveedor → 400). Lo que entra o lo que es un derecho va al Debe; lo que se debe, al Haber.', points: ['Debe = Haber, siempre', 'Describe la operación antes de codificarla', 'Gastos y derechos al Debe; deudas e ingresos al Haber'] },
      { title: 'Compras, ventas y descuentos', body: 'Las compras se registran por su base imponible: precio menos descuentos incluidos en la factura. Las cuentas 606 (pronto pago), 608 (devoluciones) y 609 (rappels) se usan cuando el descuento llega después, fuera de factura.\n\nEn ventas, simétricamente: 700 por la base, 477 por el IVA y 430 por el total. Envases y embalajes que se consumen no son mercaderías: 602.', points: ['Descuento en factura → minora la 600/700', 'Descuento posterior → 606/609/706/709', 'Envases y embalajes → 602'] },
      { title: 'Servicios exteriores (subgrupo 62)', body: '621 alquileres · 622 reparaciones · 623 profesionales independientes · 624 transportes · 625 seguros · 626 servicios bancarios · 627 publicidad · 628 suministros · 629 otros servicios (incluye material de oficina).\n\nLa contrapartida de un servicio es la 410 (acreedores), no la 400. Y lo que se usa varios años (un ordenador) es inmovilizado, no gasto.', points: ['Memoriza el subgrupo 62', 'Servicios → 410', 'Activos de varios años → grupo 2'] },
    ], exercises: ['cont_compra_mercaderias', 'cont_venta_cliente', 'cont_clasificar_gastos', 'cont_periodificacion', 'cont_amortizacion', 'cont_conciliacion'] },
  { id: 'excel', title: 'Excel para la oficina', area: 'Herramientas', level: 'Principiante', minutes: 20,
    lessons: [
      { title: 'Funciones que usarás cada día', body: 'SUMA, SUMAR.SI y SUMAR.SI.CONJUNTO para totales condicionados; CONTAR.SI para contar; BUSCARV o BUSCARX para traer datos de otra tabla; SI para condiciones.\n\nEn la versión española el separador de argumentos es el punto y coma: =SUMAR.SI(B2:B6;"Vencido";C2:C6).', points: ['SUMAR.SI(rango;criterio;rango_suma)', 'BUSCARX sustituye a BUSCARV en versiones modernas', 'Separador «;» en español'] },
      { title: 'Redondeo y céntimos', body: 'El formato de celda solo cambia cómo se ve un número: el valor interno conserva todos los decimales. Si sumas cuotas de IVA sin redondear, el total puede diferir en céntimos del de la factura. Usa =REDONDEAR(expresión;2) en cada cálculo monetario.', points: ['Formato ≠ valor', 'REDONDEAR(...;2) en importes'] },
    ], exercises: ['tr_excel_formulas'] },
  { id: 'finanzas', title: 'Finanzas para no financieros', area: 'Finanzas', level: 'Intermedio', minutes: 30,
    lessons: [
      { title: 'Liquidez y solvencia', body: 'El fondo de maniobra (activo corriente − pasivo corriente) indica si los recursos a corto plazo cubren las deudas a corto plazo. La ratio de liquidez (AC/PC) lo expresa en proporción; su valor «sano» depende del sector (en distribución, con alta rotación de existencias, puede ser más bajo).\n\nEl endeudamiento mide qué parte de la financiación es ajena.', points: ['FM = AC − PC', 'Liquidez = AC / PC', 'Interpreta siempre con el sector'] },
      { title: 'Tesorería del día a día', body: 'La tesorería es la gestión de los cobros y pagos en el tiempo. Prioriza: organismos públicos y nóminas, después proveedores críticos y, por último, pagos que pueden esperar a su vencimiento. Un préstamo combina intereses (gasto) y amortización de capital (menos deuda).', points: ['Prioriza pagos con recargo automático', 'No adelantes pagos con tesorería escasa', 'Cuota = intereses + amortización'] },
    ], exercises: ['cont_ratios', 'cont_prestamo_cuota', 'cont_prioridad_pagos'] },
  { id: 'fiscalidad', title: 'Fiscalidad española para empresas', area: 'Fiscalidad', level: 'Intermedio → Avanzado', minutes: 50,
    lessons: [
      { title: 'IVA: tipos, devengo y deducción', body: 'Tipos vigentes: 21 % general, 10 % reducido y 4 % superreducido (alimentos básicos como pan, leche, huevos, queso, frutas y verduras). El IVA se devenga con la entrega o, si hay cobro anticipado, al cobrarlo (art. 75 LIVA). Solo se deduce con factura completa y si el gasto está afecto a la actividad.\n\nEn adquisiciones intracomunitarias el comprador autorrepercute y deduce (472 y 477). Comisiones bancarias: exentas.', points: ['21 / 10 / 4 %', 'Anticipos: devengo al cobro', 'Intracomunitarias: inversión del sujeto pasivo'] },
      { title: 'Retenciones y modelos trimestrales', body: 'Como pagadores retenemos: 15 % a profesionales (7 % en el año de inicio y los dos siguientes), 19 % en alquileres de inmuebles urbanos, y el porcentaje que corresponda en nóminas. Se declaran trimestralmente: 111 (trabajo y profesionales) y 115 (alquileres), del 1 al 20 del mes siguiente al trimestre (el cuarto trimestre, hasta el 20 de enero en el 111/115 y hasta el 30 de enero en el 303).', points: ['Retención = deuda (4751)', '111 ≠ 115', 'Ojo a los plazos del 4T'] },
      { title: 'Impuesto sobre Sociedades', body: 'Base imponible = resultado contable ± ajustes. No son deducibles, entre otros, las multas y sanciones, los recargos y los donativos (que, si cumplen la Ley 49/2002, generan una deducción en cuota). Tipo general: 25 %. Cuota líquida − pagos fraccionados − retenciones = cuota diferencial.', points: ['Ajustes positivos: multas, recargos, donativos', 'Tipo general 25 %', 'Deducciones restan en cuota'] },
    ], exercises: ['cont_servicios_profesionales', 'cont_alquiler_local', 'cont_modelo_303', 'cont_modelo_111', 'cont_adquisicion_intracomunitaria', 'cont_anticipo_cliente', 'cont_impuesto_sociedades'] },
  { id: 'comunicacion', title: 'Comunicación empresarial escrita', area: 'Habilidades', level: 'Todos los niveles', minutes: 25,
    lessons: [
      { title: 'El correo que se entiende a la primera', body: 'Estructura: saludo · contexto en una línea · datos concretos (documento, cifras) · petición clara · próximo paso o plazo · despedida. Escribe pensando en que el destinatario pueda actuar sin preguntarte nada.\n\nEvita mayúsculas, signos repetidos, ironía y juicios: sustituye «siempre os equivocáis» por «la factura X recoge 150 unidades y el albarán 130».', points: ['Datos concretos', 'Una petición clara', 'Tono firme y cordial'] },
      { title: 'Escribir a dirección', body: 'Dirección tiene poco tiempo: empieza por la conclusión, da solo las cifras imprescindibles, señala el riesgo principal y termina con una propuesta y lo que necesitas de ellos.', points: ['Conclusión primero', 'Pocas cifras, las clave', 'Propuesta accionable'] },
    ], exercises: ['cont_reclamacion_proveedor', 'adm_recordatorio_cobro', 'tr_informe_direccion'] },
  { id: 'gestion_tiempo', title: 'Gestión del tiempo y prioridades', area: 'Habilidades', level: 'Todos los niveles', minutes: 15,
    lessons: [
      { title: 'Urgente frente a importante', body: 'La matriz de Eisenhower separa lo urgente (tiene plazo inmediato) de lo importante (tiene impacto). Haz primero lo urgente e importante, planifica lo importante no urgente, delega o agrupa lo urgente poco importante y elimina lo demás.\n\nEn WORKLIFE, al fichar revisa siempre los plazos de las tareas y los correos marcados como urgentes antes de empezar.', points: ['Revisa plazos al fichar', 'Primero vencimientos legales y peticiones con hora', 'Lo rutinario, en huecos'] },
    ], exercises: ['tr_priorizar_agenda', 'cont_prioridad_pagos'] },
  { id: 'liderazgo', title: 'Liderazgo de equipos', area: 'Habilidades', level: 'Avanzado', minutes: 20,
    lessons: [
      { title: 'Delegar bien', body: 'Delegar no es repartir: es asignar según capacidades y carga, explicar el criterio de calidad, fijar puntos de control intermedios y asumir tu parte. El liderazgo situacional adapta el grado de supervisión a la madurez de cada persona en cada tarea.', points: ['Qué, quién, cuándo y con qué calidad', 'Puntos de control', 'No sobrecargues a la persona más fiable'] },
    ], exercises: ['tr_liderazgo_delegar', 'tr_informe_direccion'] },
  { id: 'atencion_cliente', title: 'Atención al cliente', area: 'Habilidades', level: 'Todos los niveles', minutes: 15,
    lessons: [
      { title: 'Escuchar, verificar, responder', body: 'Ante una queja: deja hablar, reconoce la molestia (sin admitir culpa aún), recoge datos concretos, verifica y comprométete a un plazo que puedas cumplir. Nunca niegues sin comprobar ni prometas sin verificar.', points: ['Escucha activa', 'Datos concretos', 'Compromisos realistas'] },
    ], exercises: ['tr_cliente_enfadado', 'adm_datos_telefono'] },
  { id: 'negociacion', title: 'Negociación con proveedores y clientes', area: 'Habilidades', level: 'Intermedio', minutes: 20,
    lessons: [
      { title: 'Preparar una negociación', body: 'Antes de negociar define tu objetivo, tu límite y tu alternativa si no hay acuerdo (BATNA). Lleva datos. Haz propuestas concretas con fechas y, cuando pidas algo, ofrece algo a cambio (pago parcial, garantía, volumen). Formaliza por escrito.', points: ['Objetivo, límite y alternativa', 'Propuesta concreta', 'Dar para recibir'] },
    ], exercises: ['tr_negociacion_aplazamiento', 'adm_comparar_presupuestos'] },
  { id: 'conflictos', title: 'Resolución de conflictos', area: 'Habilidades', level: 'Intermedio', minutes: 15,
    lessons: [
      { title: 'Separar personas y problemas', body: 'Un conflicto en público escala. Llévalo a un espacio privado, céntrate en hechos verificables, escucha a ambas partes y orienta la conversación hacia el proceso que ha fallado y cómo evitarlo. Si no se resuelve, escala con hechos, no con juicios.', points: ['Privado, no en público', 'Hechos, no juicios', 'Mejora de proceso'] },
    ], exercises: ['tr_conflicto_companeros', 'tr_cliente_enfadado'] },
];
export const getCourse = (id) => COURSES.find((c) => c.id === id);
