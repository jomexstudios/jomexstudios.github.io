// CONTABILIDAD · Revisión documental, organización, tesorería, comunicación y ética.
import { invoice, line, r2, ds, plusDays, companyParty, partyDoc, money, table, textDoc, EXPENSE_ACCOUNTS } from '../helpers.js';
import { corruptCif } from '../../companies.js';

export const auditoriaFactura = {
  id: 'cont_auditoria_factura', profession: 'contabilidad', skill: 'facturacion', format: 'audit', difficulty: [1, 4], weight: 3,
  concepts: ['requisitos_factura', 'factura_rectificativa', 'nif_incorrecto', 'calculo_cuota', 'revision_documental'],
  title: 'Revisar factura antes de contabilizar', estimate: 15, department: 'Contabilidad',
  generate(rng, ctx) {
    const sup = rng.pick(ctx.parties.suppliers.filter((s) => !s.name.includes('Iberdrola')));
    const lines = [{ desc: `Suministro según pedido ${rng.int(4000, 4999)}`, qty: rng.int(10, 80), price: r2(rng.float(12, 60)), rate: 21 }, { desc: 'Portes', qty: 1, price: r2(rng.float(25, 90)), rate: 21 }];
    const inv = invoice({ number: `${rng.pick(['A', 'FV', 'F'])}-${rng.int(1000, 9999)}`, date: ds(plusDays(ctx.date, -rng.int(2, 8))), issuer: partyDoc(sup), recipient: companyParty(ctx), lines, paymentMethod: 'Transferencia', dueDate: ds(plusDays(ctx.date, 30)) });
    const pool = ['issuer_cif', 'recipient_cif', 'number', 'quota', 'total', 'date'];
    const nErr = ctx.difficulty <= 1 ? 1 : ctx.difficulty <= 3 ? 2 : 3;
    const picks = rng.sample(pool, nErr);
    const errorFields = {};
    const shown = JSON.parse(JSON.stringify(inv));
    shown.fieldIds = true;
    for (const p of picks) {
      if (p === 'issuer_cif') { shown.issuer.cif = corruptCif(inv.issuer.cif); errorFields.issuer_cif = { concept: 'nif_incorrecto', detail: `el NIF del emisor (${shown.issuer.cif}) no supera el dígito de control.` }; }
      if (p === 'recipient_cif') { shown.recipient.cif = corruptCif(inv.recipient.cif); errorFields.recipient_cif = { concept: 'nif_incorrecto', detail: `nuestro NIF figura mal (${shown.recipient.cif}; el correcto es ${inv.recipient.cif}).` }; }
      if (p === 'number') { shown.number = ''; errorFields.number = { concept: 'requisitos_factura', detail: 'la factura no tiene número (requisito obligatorio).' }; }
      if (p === 'quota') { const bad = r2(inv.base * 0.18); shown.taxes[0].quota = bad; shown.quota = bad; shown.total = r2(inv.base + bad); errorFields.quota = { concept: 'calculo_cuota', detail: `la cuota de IVA está mal calculada (${money(bad)} en lugar de ${money(inv.quota)}).` }; if (!picks.includes('total')) {} }
      if (p === 'total') { shown.total = r2((p === 'total' && picks.includes('quota') ? shown.total : inv.total) + rng.pick([10, 100, -10])); errorFields.total = { concept: 'calculo_cuota', detail: 'el total no coincide con base + cuota.' }; }
      if (p === 'date') { shown.date = ''; errorFields.date = { concept: 'requisitos_factura', detail: 'falta la fecha de expedición.' }; }
    }
    const fieldLabels = { issuer_cif: 'NIF del emisor', recipient_cif: 'NIF del destinatario', number: 'Número de factura', quota: 'Cuota de IVA', total: 'Total factura', date: 'Fecha de expedición', base: 'Base imponible', issuer_name: 'Razón social emisor', due: 'Vencimiento' };
    return {
      title: `Revisar factura de ${sup.name.split(',')[0]}`, brief: 'Comprobar requisitos formales y cálculos antes de registrarla.', context: `Ha llegado una factura de ${sup.name}. En ${ctx.company.short} no se contabiliza nada sin revisar.`,
      problem: 'Marca los datos erróneos o ausentes y decide qué hacer con la factura.', objectives: ['Comprobar requisitos del Reglamento de facturación', 'Comprobar cálculos', 'Aplicar el procedimiento correcto'], constraints: ['Pulsa sobre cada dato que consideres incorrecto o ausente.'],
      documents: [shown], fieldLabels,
      exercise: {
        format: 'audit', fieldLabels,
        solution: { errorFields, falsePositiveConcept: 'revision_documental', action: { concept: 'factura_rectificativa', options: [
          { id: 'contabilizar', label: 'Contabilizarla tal cual y pagar a vencimiento', score: 0, concept: 'factura_rectificativa', severity: 2, feedback: 'Una factura con errores no debe contabilizarse ni pagarse sin corregir: puede no dar derecho a deducir el IVA.' },
          { id: 'corregir', label: 'Corregir yo los datos a mano y contabilizarla', score: 0.1, concept: 'factura_rectificativa', severity: 3, feedback: 'Nunca se modifica una factura recibida: solo el emisor puede rectificarla mediante una factura rectificativa.' },
          { id: 'rectificativa', label: 'No contabilizarla y pedir al proveedor una factura rectificativa', score: 1, feedback: 'Correcto: solo el emisor puede corregirla, emitiendo una factura rectificativa.' },
          { id: 'avisar_luego', label: 'Contabilizarla y avisar al proveedor para que la corrija más adelante', score: 0.3, concept: 'factura_rectificativa', severity: 2, feedback: 'Registrarla antes de corregirla obliga a deshacer asientos y puede afectar a la liquidación de IVA.' },
        ] } },
      },
      explanation: { summary: `Errores: ${Object.values(errorFields).map((e) => e.detail).join(' · ')}`, procedure: ['Comprueba número/serie, fecha, datos y NIF de emisor y destinatario, descripción, base, tipo, cuota y total.', 'El NIF de las sociedades tiene dígito de control: un error de un dígito suele detectarse.', 'Recalcula cuota = base × tipo y total = base + cuota.', 'Si hay errores, solicita al proveedor una factura rectificativa; no la registres ni la modifiques tú.'], norma: 'RD 1619/2012 (Reglamento de facturación), arts. 6 y 15 · Ley 37/1992, art. 97 (requisitos para deducir).' },
      priority: 'media', origin: { kind: 'email', from: 'peer', subject: `¿Me revisas esta factura de ${sup.name.split(',')[0]}?`, body: '{me.first}, ¿puedes revisar esta factura antes de que la meta? Tengo un montón encima y no me fío de haberla mirado bien.\n\nMil gracias,\n{peer.first}' },
      onFail: { kind: 'supplier_later', party: sup.id },
    };
  },
};

export const clasificarGastos = {
  id: 'cont_clasificar_gastos', profession: 'contabilidad', skill: 'contabilidad_general', format: 'classify', difficulty: [1, 3], weight: 2,
  concepts: ['clasificacion_gastos', 'inmovilizado_vs_gasto'],
  title: 'Imputar facturas a cuentas de gasto', estimate: 15, department: 'Contabilidad',
  generate(rng, ctx) {
    const pool = [
      ['Recibo de luz del almacén', ['628'], 'Electricidad, agua y gas son suministros (628).'],
      ['Honorarios de la gestoría laboral', ['623'], 'Servicios de profesionales independientes (623).'],
      ['Reparación del compresor de la cámara frigorífica', ['622'], 'Mantener el activo en condiciones de funcionamiento es reparación (622).'],
      ['Campaña de anuncios en redes sociales', ['627'], 'Publicidad y propaganda (627).'],
      ['Prima del seguro de la flota de furgonetas', ['625'], 'Primas de seguros (625).'],
      ['Comisión por emisión de transferencias', ['626'], 'Servicios bancarios (626).'],
      ['Porte de una agencia de transportes para enviar pedidos a clientes', ['624'], 'Transportes de ventas realizados por terceros (624).'],
      ['Material de oficina (folios, tóner, archivadores)', ['629'], 'El material de oficina se registra en Otros servicios (629).', { '602': 0.5 }],
      ['IBI de la nave', ['631'], 'Los tributos (IBI, IAE, tasas) van a la 631.'],
      ['Ordenador portátil para un nuevo técnico (1.150 €)', ['217'], 'Es inmovilizado: se usa varios ejercicios (217), no gasto del año.'],
      ['Alquiler de una carretilla elevadora por un mes', ['621'], 'Arrendamientos (621).'],
      ['Cuota de la limpieza de oficinas (empresa externa)', ['629'], 'Servicios exteriores no específicos: 629 Otros servicios.', { '622': 0.5 }],
    ];
    const chosen = rng.sample(pool, ctx.difficulty <= 1 ? 6 : 8);
    const items = chosen.map(([text], i) => ({ id: 'g' + i, text }));
    const solution = {};
    chosen.forEach(([, acc, why, partial], i) => { solution['g' + i] = { accept: acc, why, concept: acc[0] === '217' ? 'inmovilizado_vs_gasto' : 'clasificacion_gastos', partial }; });
    return {
      title: 'Imputar facturas del día a su cuenta', brief: 'Clasificar gastos en las cuentas del grupo 6 (o inmovilizado).', context: 'Lucía ha escaneado un lote de facturas y necesita saber a qué cuenta va cada una.', problem: 'Asigna a cada factura la cuenta del PGC adecuada.',
      objectives: ['Distinguir los servicios exteriores', 'Detectar lo que es inmovilizado'], constraints: [], documents: [],
      exercise: { format: 'classify', items, categories: EXPENSE_ACCOUNTS, solution },
      explanation: { summary: chosen.map(([t, acc]) => `${t} → ${acc[0]}`).join(' · '), procedure: chosen.map(([t, , why]) => `${t}: ${why}`), norma: 'PGC 2007, 5ª parte: subgrupo 62 Servicios exteriores, cuenta 631 y grupo 2.' },
      priority: 'baja', origin: { kind: 'email', from: 'peer', subject: 'Lote de facturas para imputar', body: 'Te paso el lote del día. Solo necesito la cuenta de cada una 🙏\n\n{peer.first}' },
    };
  },
};

export const prioridadPagos = {
  id: 'cont_prioridad_pagos', profession: 'contabilidad', skill: 'tesoreria', format: 'select', difficulty: [2, 4], weight: 2,
  concepts: ['prioridad_pagos_publicos', 'prioridad_pagos_nominas', 'limite_tesoreria', 'proveedor_critico'],
  title: 'Decidir los pagos de hoy', estimate: 20, department: 'Tesorería',
  generate(rng, ctx) {
    const avail = rng.money(38000, 52000, 100);
    const sup = ctx.parties.suppliers;
    const items = [
      { id: 'ss', text: 'Seguros sociales del mes (TGSS) — vence hoy', amount: rng.money(11000, 14500, 0.01) },
      { id: 'aeat', text: 'Modelo 111 (retenciones) — último día de plazo', amount: rng.money(6000, 9000, 0.01) },
      { id: 'crit', text: `${sup[1].name} — proveedor de producto fresco, amenaza con cortar el suministro (vencida hace 20 días)`, amount: rng.money(7000, 10500, 0.01) },
      { id: 'turia', text: `${sup[0].name} — envases, vence dentro de 15 días`, amount: rng.money(4000, 6500, 0.01) },
      { id: 'reno', text: 'Renting de carretillas — vence mañana (domiciliado)', amount: rng.money(1800, 2600, 0.01) },
      { id: 'mueb', text: 'Mobiliario nuevo para dirección — factura de ayer, pago a 60 días', amount: rng.money(9000, 14000, 0.01) },
      { id: 'publi', text: 'Agencia de publicidad — vence a final de mes', amount: rng.money(5000, 8000, 0.01) },
    ];
    const maxTotal = avail;
    const mustInc = r2(items[0].amount + items[1].amount + items[2].amount);
    if (mustInc + items[4].amount > avail) items[2].amount = r2(avail - items[0].amount - items[1].amount - items[4].amount - 1500);
    return {
      title: 'Plan de pagos del día', brief: 'Seleccionar qué pagos atender con la tesorería disponible.', context: `Saldo disponible hoy en cuentas: ${money(avail)}. La póliza de crédito está al límite.`,
      problem: 'Selecciona los pagos que se ordenan hoy. No puedes superar el saldo disponible.', objectives: ['Evitar recargos y sanciones', 'Proteger la continuidad del negocio', 'No pagar antes de tiempo lo que puede esperar'], constraints: [`Límite: ${money(avail)}.`, 'El renting se domicilia mañana: debe haber saldo.'],
      documents: [table('Pagos pendientes', ['Pago', 'Importe'], items.map((i) => [i.text, money(i.amount)]))],
      exercise: { format: 'select', items, solution: {
        maxTotal, totalConcept: 'limite_tesoreria',
        mustInclude: [
          { id: 'ss', concept: 'prioridad_pagos_publicos', why: 'Los seguros sociales fuera de plazo generan recargos automáticos (y pueden impedir obtener certificados).' },
          { id: 'aeat', concept: 'prioridad_pagos_publicos', why: 'Un ingreso tardío a Hacienda conlleva recargos por declaración extemporánea.' },
          { id: 'crit', concept: 'proveedor_critico', why: 'Sin el proveedor de fresco se para la actividad: es un pago crítico.' },
        ],
        mustExclude: [
          { id: 'mueb', concept: 'limite_tesoreria', why: 'El mobiliario se paga a 60 días: adelantarlo consume liquidez sin necesidad.' },
          { id: 'publi', concept: 'limite_tesoreria', why: 'La agencia vence a final de mes: puede esperar.' },
          { id: 'turia', concept: 'limite_tesoreria', why: 'La factura de envases vence en 15 días.' },
        ],
        niceToHave: ['reno'],
      } },
      explanation: { summary: 'Pagar hoy: Seguridad Social, Hacienda y proveedor crítico; reservar saldo para el renting. Lo demás puede esperar a su vencimiento.', procedure: ['Primero, obligaciones con organismos públicos que vencen hoy (recargos automáticos).', 'Después, pagos críticos para la continuidad (proveedor que corta el suministro).', 'Mantener saldo para cargos domiciliados inminentes.', 'No adelantar pagos no vencidos cuando la tesorería es escasa.'], norma: 'Ley 58/2003 General Tributaria, art. 27 (recargos por extemporaneidad) · LGSS, art. 30 (recargos de Seguridad Social).' },
      priority: 'urgente', deadline: 690, mandatory: true, origin: { kind: 'email', from: 'cfo', subject: 'URGENTE · pagos de hoy', body: '{me.first}, necesito antes de las 11:30 la selección de pagos de hoy. Ya sabes que vamos justos de tesorería.\n\n{cfo.first}' },
      onFail: { kind: 'boss_meeting' },
    };
  },
};

export const reclamacionProveedor = {
  id: 'cont_reclamacion_proveedor', profession: 'contabilidad', skill: 'comunicacion', format: 'compose', difficulty: [1, 3], weight: 2,
  concepts: ['comunicacion_contenido', 'comunicacion_tono', 'factura_rectificativa'],
  title: 'Reclamar una factura incorrecta', estimate: 15, department: 'Contabilidad',
  generate(rng, ctx) {
    const sup = rng.pick(ctx.parties.suppliers.slice(0, 4));
    const num = `F-${rng.int(1000, 9999)}`;
    const billed = rng.int(120, 300), received = billed - rng.int(10, 40);
    const price = r2(rng.float(2, 9));
    const diff = r2((billed - received) * price);
    const doc = table('Comparativa factura / albarán', ['Documento', 'Unidades', 'Precio', 'Importe'], [[`Factura ${num}`, billed, money(price), money(r2(billed * price))], [`Albarán firmado nº ${rng.int(5000, 6000)}`, received, money(price), money(r2(received * price))]]);
    return {
      title: `Reclamar a ${sup.name.split(',')[0]}`, brief: 'Redactar un correo profesional solicitando la corrección.', context: `La factura ${num} incluye ${billed} unidades, pero el albarán firmado por almacén solo recoge ${received}.`,
      problem: `Escribe a ${sup.contact} (${sup.name}) para resolver la discrepancia.`, objectives: ['Identificar el documento', 'Explicar la diferencia con datos', 'Solicitar la solución correcta', 'Mantener la relación con el proveedor'], constraints: ['Es un proveedor con el que trabajamos desde hace años.'],
      documents: [doc],
      exercise: { format: 'compose', to: `${sup.contact} · ${sup.name}`, subject: `Discrepancia en factura ${num}`, rubric: {
        minWords: 50, maxWords: 230,
        elements: [
          { label: `Referencia a la factura ${num}`, patterns: [num.toLowerCase().replace('-', '.?-?'), 'factura'], weight: 1, concept: 'comunicacion_contenido' },
          { label: 'Unidades facturadas y recibidas (o la diferencia)', patterns: [String(billed), String(received), String(billed - received)], weight: 1.5, concept: 'comunicacion_contenido' },
          { label: 'Mención al albarán como prueba', patterns: ['albaran'], weight: 1, concept: 'comunicacion_contenido' },
          { label: 'Solicitud de factura rectificativa (o abono)', patterns: ['rectificativ', 'abono', 'factura corregida', 'nueva factura'], weight: 2, concept: 'factura_rectificativa' },
          { label: 'Indicación de próximos pasos o plazo', patterns: ['quedamos a la espera', 'en cuanto', 'cuando nos', 'antes del', 'a la mayor brevedad', 'pago', 'pendiente'], weight: 0.5, concept: 'comunicacion_contenido' },
        ],
        forbidden: [{ pattern: 'no (os|les) vamos a pagar nunca|denuncia|abogado', label: 'Amenazas innecesarias con un proveedor habitual.', concept: 'comunicacion_tono' }],
      } },
      explanation: { summary: `Correo cordial, citando la factura ${num}, el albarán, la diferencia de ${billed - received} unidades (${money(diff)}) y pidiendo factura rectificativa.`, procedure: ['Saludo y contexto en una línea.', 'Datos objetivos: factura, albarán, unidades y diferencia.', 'Petición concreta: factura rectificativa por la diferencia.', 'Próximo paso: la factura queda retenida hasta recibirla.', 'Despedida cordial y firma.'], norma: 'RD 1619/2012, art. 15 (facturas rectificativas).' },
      priority: 'media', origin: { kind: 'email', from: 'mentor', subject: 'Factura con unidades de más', body: 'Almacén ha detectado que la factura adjunta no cuadra con el albarán. ¿Te encargas de escribir al proveedor? Siempre con buenas formas: es de los buenos.\n\n{mentor.first}' },
      onFail: { kind: 'supplier_later', party: sup.id },
    };
  },
};

export const gastoPersonal = {
  id: 'cont_gasto_personal', profession: 'contabilidad', skill: 'etica', format: 'decision', difficulty: [2, 5], weight: 1, once: true,
  concepts: ['etica_gastos_personales'],
  title: 'Una petición comprometida del director general', estimate: 12, department: 'Contabilidad',
  generate(rng, ctx) {
    const amount = rng.money(380, 1450, 0.01);
    return {
      title: 'Ticket del director general', brief: 'Te piden registrar un gasto personal como gasto de empresa.', context: `{ceo} te entrega en mano una factura de ${money(amount)} de una celebración familiar en un restaurante, a nombre de la empresa, y te dice: «Mételo como gasto de representación, que este año vamos bien y así pagamos menos impuestos».`,
      problem: '¿Qué haces?', objectives: ['Cumplir la normativa', 'Proteger a la empresa', 'Mantener una relación profesional con la dirección'], constraints: ['Es la persona con más poder de la empresa.', 'No hay ninguna relación del gasto con la actividad.'],
      documents: [],
      exercise: { format: 'decision', concept: 'etica_gastos_personales', options: [
        { id: 'a', text: 'Lo contabilizo como gasto de representación (629) sin decir nada: no me corresponde cuestionar al director.', score: 0, severity: 3, concept: 'etica_gastos_personales', feedback: 'Registrar un gasto personal como gasto de la empresa falsea la contabilidad y reduce indebidamente la base del IS. Puede tener consecuencias graves para la empresa y para quien lo registra.' },
        { id: 'b', text: 'Le explico con respeto que no es un gasto de la empresa ni deducible, y propongo registrarlo como un cargo a su cuenta corriente con la empresa (551) para que lo reintegre o se regularice.', score: 1, feedback: 'Solución profesional: no se falsea la contabilidad y se ofrece una alternativa práctica y documentada.' },
        { id: 'c', text: 'Le digo que lo consultaré con {boss.first} antes de registrar nada y se lo planteo a ella, explicando el problema.', score: 0.9, feedback: 'Correcto escalar a tu responsable ante una petición dudosa de un superior, aportando el motivo.' },
        { id: 'd', text: 'Lo registro como gasto, pero lo marco como no deducible en el Impuesto sobre Sociedades.', score: 0.45, concept: 'etica_gastos_personales', severity: 2, feedback: 'Mejor que ocultarlo, pero sigue sin ser un gasto de la empresa: es un gasto personal que debe reintegrarse o tratarse como retribución.' },
        { id: 'e', text: 'Me niego en seco y no digo nada a nadie más.', score: 0.35, concept: 'comunicacion_tono', severity: 1, feedback: 'No registrarlo es correcto, pero sin explicación ni alternativa generas un conflicto y el problema sigue ahí.' },
      ], justify: { patterns: ['551', 'personal', 'deducib', 'reintegr', 'consult', 'no corresponde a la actividad'] } },
      explanation: { summary: 'Un gasto personal no puede contabilizarse como gasto de la empresa. Alternativas válidas: cargo en cuenta corriente con el administrador (551) o escalarlo a tu responsable.', procedure: ['Un gasto solo es de la empresa si se relaciona con su actividad y está justificado.', 'Los gastos personales del administrador pagados por la empresa son un crédito frente a él (551) o, en su caso, retribución en especie con su tributación.', 'Ante presiones, explica el motivo con respeto, ofrece una alternativa y documenta o escala.'], norma: 'Código de Comercio, art. 25 (imagen fiel) · Ley 27/2014, art. 15 (gastos no deducibles).' },
      priority: 'alta', origin: { kind: 'chat', from: 'ceo' },
      onFail: { kind: 'boss_meeting', severityBoost: 1 },
      effects: { a: { relation: { ceo: 4, boss: -10 }, flag: 'gasto_personal_registrado', pending: 'auditor_detecta_gasto' }, b: { relation: { ceo: -3, boss: 6 }, flag: 'gasto_personal_rechazado' }, c: { relation: { ceo: -1, boss: 8 } }, d: { relation: { ceo: 1, boss: -2 } }, e: { relation: { ceo: -8, boss: -2 } } },
    };
  },
};
