// ADMINISTRACIÓN Y GESTIÓN EMPRESARIAL · tareas propias del puesto administrativo.
import { invoice, r2, ds, plusDays, companyParty, partyDoc, money, table, textDoc } from '../helpers.js';

export const emitirFactura = {
  id: 'adm_emitir_factura', profession: 'administracion', skill: 'facturacion', format: 'form', difficulty: [1, 3], weight: 3,
  concepts: ['numeracion_correlativa', 'calculo_cuota', 'requisitos_factura', 'descuento_en_factura'], title: 'Emitir factura a cliente', estimate: 18, department: 'Facturación',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const last = rng.int(120, 860);
    const qty = rng.int(20, 150), price = r2(rng.float(3, 14)), disc = rng.pick([0, 2, 5, 10]), rate = rng.pick([4, 10, 21]);
    const gross = r2(qty * price), d = r2(gross * disc / 100), base = r2(gross - d), quota = r2(base * rate / 100), total = r2(base + quota);
    const prod = { 4: 'Fruta y verdura de temporada (kg)', 10: 'Productos cárnicos envasados (kg)', 21: 'Bandejas y envases (caja)' }[rate];
    const y = ctx.date.getUTCFullYear();
    const doc = textDoc('Pedido del cliente y datos de facturación', `Cliente: ${cli.name} · NIF ${cli.cif}.\nPedido entregado hoy: ${qty} unidades de «${prod}» a ${money(price)} por unidad.\nCondiciones pactadas: descuento comercial del ${disc} % en factura. IVA aplicable: ${rate} %.\nÚltima factura emitida en la serie ordinaria: A-${y}-${String(last).padStart(4, '0')}.`);
    const fields = [
      { id: 'num', label: 'Número de la nueva factura', kind: 'select', options: rng.shuffle([{ id: 'ok', label: `A-${y}-${String(last + 1).padStart(4, '0')}` }, { id: 'r', label: `R-${y}-${String(last + 1).padStart(4, '0')}` }, { id: 'same', label: `A-${y}-${String(last).padStart(4, '0')}` }, { id: 'jump', label: `A-${y}-${String(last + 10).padStart(4, '0')}` }]), answer: 'ok', concept: 'numeracion_correlativa' },
      { id: 'base', label: 'Base imponible', kind: 'number', answer: base, concept: disc ? 'descuento_en_factura' : 'calculo_cuota' },
      { id: 'cuota', label: `Cuota de IVA (${rate} %)`, kind: 'number', answer: quota, concept: 'calculo_cuota' },
      { id: 'total', label: 'Total factura', kind: 'number', answer: total, concept: 'calculo_cuota' },
      { id: 'nif', label: '¿Es obligatorio que figure el NIF del cliente?', kind: 'select', options: [{ id: 'si', label: 'Sí, en una factura completa' }, { id: 'no', label: 'No, basta con el nombre' }, { id: 'solo', label: 'Solo si lo pide el cliente' }], answer: 'si', concept: 'requisitos_factura', weight: 0.5 },
    ];
    return {
      title: `Facturar pedido de ${cli.name.split(',')[0]}`, brief: 'Calcular y numerar una factura ordinaria.', context: 'Comercial ha cerrado un pedido y hay que facturarlo hoy.', problem: 'Completa los datos de la factura.', objectives: ['Numeración correlativa', 'Descuento y base correctos', 'Cuota y total'], constraints: ['Serie A: ordinaria. Serie R: rectificativas.'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `A-${y}-${String(last + 1).padStart(4, '0')} · base ${money(base)} · IVA ${money(quota)} · total ${money(total)}.`, procedure: ['La numeración de cada serie es correlativa y sin saltos; las rectificativas van en serie aparte.', 'Base = importe bruto − descuento comercial en factura.', 'Cuota = base × tipo; total = base + cuota.', 'La factura completa debe identificar al destinatario con su NIF.'], norma: 'RD 1619/2012, arts. 6 y 7.' },
      priority: 'alta', origin: { kind: 'email', from: 'sales', subject: `Facturar pedido ${cli.name.split(',')[0]}`, body: '{me.first}, pedido entregado. ¡Factúralo hoy, que el cliente lo quiere para su cierre!\n\n{sales.first}' },
      onFail: { kind: 'client_later', party: cli.id },
    };
  },
};

export const tripleCotejo = {
  id: 'adm_triple_cotejo', profession: 'administracion', skill: 'administracion', format: 'audit', difficulty: [1, 4], weight: 3,
  concepts: ['cotejo_pedido_albaran', 'revision_documental', 'factura_rectificativa'], title: 'Cotejo pedido-albarán-factura', estimate: 15, department: 'Compras',
  generate(rng, ctx) {
    const sup = rng.pick(ctx.parties.suppliers.slice(0, 6));
    const products = [['Bandeja envasado', 0.8, 2.1], ['Caja cartón', 0.5, 1.4], ['Film alimentario', 8, 19], ['Etiqueta adhesiva (rollo)', 4, 9]];
    const ls = rng.sample(products, 3).map(([d, a, b], i) => ({ id: 'l' + i, desc: d, qty: rng.int(50, 400), price: r2(rng.float(a, b)) }));
    const errs = rng.sample(['qty', 'price', 'extra'], ctx.difficulty <= 1 ? 1 : 2);
    const invLines = ls.map((l) => ({ ...l }));
    const errorFields = {};
    const fieldLabels = {};
    if (errs.includes('qty')) { const l = invLines[0]; const recv = l.qty - rng.int(10, 30); ls[0].recv = recv; errorFields['inv_qty_l0'] = { concept: 'cotejo_pedido_albaran', detail: `se facturan ${l.qty} uds de ${l.desc}, pero el albarán recoge ${recv}.` }; }
    if (errs.includes('price')) { const l = invLines[1]; const p = r2(l.price * 1.12); errorFields['inv_price_l1'] = { concept: 'cotejo_pedido_albaran', detail: `el precio de ${l.desc} (${money(p)}) no es el pactado en el pedido (${money(l.price)}).` }; l.price = p; }
    if (errs.includes('extra')) { invLines.push({ id: 'l3', desc: 'Recargo por urgencia', qty: 1, price: r2(rng.float(35, 90)) }); errorFields['inv_line_l3'] = { concept: 'cotejo_pedido_albaran', detail: 'se cobra un recargo por urgencia que no figura en el pedido.' }; }
    invLines.forEach((l) => { fieldLabels[`inv_qty_${l.id}`] = `Unidades factura — ${l.desc}`; fieldLabels[`inv_price_${l.id}`] = `Precio factura — ${l.desc}`; fieldLabels[`inv_line_${l.id}`] = `Línea factura — ${l.desc}`; });
    const compare = { kind: 'compare', title: `Pedido, albarán y factura de ${sup.name}`, rows: invLines.map((l) => { const o = ls.find((x) => x.id === l.id); return { id: l.id, desc: l.desc, order: o ? { qty: o.qty, price: o.price } : null, delivery: o ? { qty: o.recv ?? o.qty } : null, invoice: { qty: l.qty, price: l.price } }; }) };
    return {
      title: `Cotejar compra a ${sup.name.split(',')[0]}`, brief: 'Comprobar que la factura coincide con lo pedido y recibido.', context: 'Antes de dar el visto bueno al pago, administración coteja los tres documentos.', problem: 'Marca en la factura los datos que no cuadran y decide cómo proceder.',
      objectives: ['Comparar cantidades con el albarán', 'Comparar precios con el pedido', 'Detectar conceptos no pactados'], constraints: ['Se paga lo pedido y efectivamente recibido.'],
      documents: [compare], fieldLabels,
      exercise: { format: 'audit', fieldLabels, solution: { errorFields, falsePositiveConcept: 'revision_documental', action: { concept: 'factura_rectificativa', options: [
        { id: 'ok', label: 'Dar el visto bueno y pasarla a pago', score: 0, severity: 2, feedback: 'Se pagaría más de lo debido.' },
        { id: 'parcial', label: 'Pagar solo lo correcto sin avisar al proveedor', score: 0.3, severity: 2, feedback: 'Pagar parcialmente sin comunicarlo genera saldos descuadrados y conflictos.' },
        { id: 'rect', label: 'Retener la factura, comunicar las diferencias al proveedor y solicitar rectificativa', score: 1, feedback: 'Procedimiento correcto.' },
      ] } } },
      explanation: { summary: Object.values(errorFields).map((e) => e.detail).join(' · '), procedure: ['Pedido → precio y conceptos pactados.', 'Albarán → cantidades realmente recibidas.', 'Factura → debe coincidir con ambos.', 'Ante diferencias: retener, comunicar y pedir rectificativa.'], norma: 'Control interno de compras (three-way match) · RD 1619/2012, art. 15.' },
      priority: 'media', origin: { kind: 'email', from: 'peer', subject: 'Factura para cotejar', body: '{me.first}, ¿me haces el cotejo de esta compra? Almacén ya ha subido el albarán.\n\n{peer.first}' },
      onFail: { kind: 'peer_detects' },
    };
  },
};

export const arqueoCaja = {
  id: 'adm_arqueo_caja', profession: 'administracion', skill: 'tesoreria', format: 'form', difficulty: [1, 3], weight: 2,
  concepts: ['arqueo_caja', 'descuadre_caja'], title: 'Arqueo de caja', estimate: 12, department: 'Tesorería',
  generate(rng, ctx) {
    const counts = { 50: rng.int(2, 8), 20: rng.int(3, 12), 10: rng.int(2, 9), 5: rng.int(1, 8), 2: rng.int(2, 12), 1: rng.int(3, 15), 0.5: rng.int(2, 14), 0.2: rng.int(1, 10) };
    const counted = r2(Object.entries(counts).reduce((s, [v, n]) => s + Number(v) * n, 0));
    const diff = rng.pick([0, -rng.pick([5, 10, 20]), rng.pick([2, 0.5])]);
    const theoretical = r2(counted - diff);
    const vales = rng.chance(0.5) ? rng.money(12, 40, 0.5) : 0;
    const doc = table('Recuento de caja · cierre del día', ['Valor', 'Unidades'], Object.entries(counts).map(([v, n]) => [money(Number(v)), n]), { note: `Saldo teórico según el libro de caja: ${money(theoretical + vales)}.${vales ? ` Hay en la caja un ticket de taxi de ${money(vales)} pagado hoy por un comercial y aún no registrado.` : ''}` });
    const fields = [
      { id: 'tot', label: 'Efectivo contado', kind: 'number', answer: counted, concept: 'arqueo_caja' },
      { id: 'dif', label: 'Descuadre (efectivo contado + justificantes no registrados − saldo teórico)', kind: 'number', answer: r2(counted + vales - theoretical - vales), concept: 'descuadre_caja' },
      { id: 'acc', label: '¿Qué haces?', kind: 'select', options: [{ id: 'ok', label: diff === 0 ? 'Registrar los justificantes pendientes y cerrar la caja: cuadra' : 'Registrar los justificantes y documentar el descuadre en el acta de arqueo, informando al responsable' }, { id: 'tapar', label: 'Ajustar con dinero propio o del cajón para que cuadre' }, { id: 'nada', label: 'Dejarlo para mañana' }], answer: 'ok', concept: 'descuadre_caja' },
    ];
    return {
      title: 'Arqueo de caja de fin de jornada', brief: 'Contar el efectivo y comprobar el saldo.', context: 'Cada día se cierra la caja de mostrador.', problem: 'Realiza el arqueo y decide cómo proceder.', objectives: ['Recuento exacto', 'Detectar descuadres', 'Procedimiento ante diferencias'], constraints: [],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `Contado ${money(counted)}; descuadre ${money(diff)}.`, procedure: ['Multiplica cada valor por sus unidades y suma.', 'Suma los justificantes pendientes de registrar y compara con el saldo teórico.', 'Un descuadre nunca se tapa: se documenta e informa.'], norma: 'Control interno de tesorería.' },
      priority: 'media', deadline: 1000, origin: { kind: 'assign', from: 'boss' },
    };
  },
};

export const archivoDocumental = {
  id: 'adm_archivo_documental', profession: 'administracion', skill: 'administracion', format: 'classify', difficulty: [1, 3], weight: 2,
  concepts: ['archivo_expedientes', 'proteccion_datos'], title: 'Organizar el archivo', estimate: 12, department: 'Administración',
  generate(rng, ctx) {
    const cats = [{ id: 'prov', label: 'Expediente del proveedor' }, { id: 'rrhh', label: 'Expediente de personal (acceso restringido RRHH)' }, { id: 'fact', label: 'Contabilidad · facturas recibidas' }, { id: 'fiscal', label: 'Fiscal · modelos presentados' }, { id: 'destruir', label: 'Destrucción segura' }, { id: 'cli', label: 'Expediente del cliente' }];
    const pool = [
      ['Copia del DNI y contrato de un nuevo empleado', 'rrhh', 'Datos personales del trabajador: expediente de personal con acceso restringido.', 'proteccion_datos'],
      ['Certificado de estar al corriente con Hacienda de un proveedor', 'prov', 'Documentación del proveedor (homologación, subcontratación).', 'archivo_expedientes'],
      ['Factura de compra de envases ya contabilizada', 'fact', 'Justificante contable: se conserva con los libros.', 'archivo_expedientes'],
      ['Justificante de presentación del modelo 303', 'fiscal', 'Documentación fiscal: se archiva con las declaraciones.', 'archivo_expedientes'],
      ['Currículums de candidatos de un proceso cerrado hace dos años, sin consentimiento para conservarlos', 'destruir', 'Sin base para conservarlos, deben suprimirse de forma segura.', 'proteccion_datos'],
      ['Contrato de suministro firmado con un cliente', 'cli', 'Documentación contractual del cliente.', 'archivo_expedientes'],
      ['Baja médica de una trabajadora', 'rrhh', 'Datos de salud: categoría especial, acceso muy restringido.', 'proteccion_datos'],
      ['Borrador impreso de un listado de nóminas con errores', 'destruir', 'Contiene datos personales y no tiene valor: destrucción segura (no a la papelera).', 'proteccion_datos'],
    ];
    const chosen = rng.sample(pool, ctx.difficulty <= 1 ? 6 : 8);
    const items = chosen.map(([t], i) => ({ id: 'd' + i, text: t }));
    const solution = {};
    chosen.forEach(([, c, why, concept], i) => { solution['d' + i] = { accept: [c], why, concept }; });
    return {
      title: 'Clasificar documentación pendiente de archivo', brief: 'Decidir dónde se archiva cada documento.', context: 'La bandeja de archivo lleva dos semanas acumulándose.', problem: 'Clasifica cada documento.', objectives: ['Archivo ordenado', 'Proteger datos personales'], constraints: ['Los datos de salud y personales tienen acceso restringido.'], documents: [],
      exercise: { format: 'classify', items, categories: cats, solution },
      explanation: { summary: chosen.map(([t, c]) => `${t} → ${cats.find((x) => x.id === c).label}`).join(' · '), procedure: chosen.map(([t, , why]) => `${t}: ${why}`), norma: 'Reglamento (UE) 2016/679 (RGPD) y LO 3/2018 · Código de Comercio, art. 30 (conservación de libros y justificantes durante seis años).' },
      priority: 'baja', origin: { kind: 'assign', from: 'boss' },
    };
  },
};

export const compararPresupuestos = {
  id: 'adm_comparar_presupuestos', profession: 'administracion', skill: 'administracion', format: 'form', difficulty: [2, 4], weight: 2,
  concepts: ['comparativa_ofertas', 'calculo_cuota'], title: 'Comparar presupuestos de proveedores', estimate: 20, department: 'Compras',
  generate(rng, ctx) {
    const units = rng.int(500, 2000);
    const offers = ['Alfa Embalajes', 'Envases Júcar', 'Plásticos Safor'].map((n) => ({ n, price: r2(rng.float(0.9, 1.3)), disc: rng.pick([0, 3, 5, 8]), ship: rng.pick([0, 45, 90, 150]), days: rng.pick([3, 5, 7, 12]) }));
    offers.forEach((o) => { o.total = r2(units * o.price * (1 - o.disc / 100) + o.ship); });
    const valid = offers.filter((o) => o.days <= 7);
    const best = (valid.length ? valid : offers).reduce((a, b) => (a.total <= b.total ? a : b));
    const cheapest = offers.reduce((a, b) => (a.total <= b.total ? a : b));
    const doc = table(`Ofertas para ${units} cajas de envío`, ['Proveedor', 'Precio/ud', 'Descuento', 'Portes', 'Plazo de entrega'], offers.map((o) => [o.n, money(o.price), o.disc + ' %', o.ship ? money(o.ship) : 'Incluidos', `${o.days} días`]));
    const fields = offers.map((o, i) => ({ id: 'o' + i, label: `Coste total (sin IVA) de ${o.n}`, kind: 'number', answer: o.total, concept: 'comparativa_ofertas', weight: 0.7 }));
    fields.push({ id: 'pick', label: 'Proveedor recomendado (necesitamos el material en 7 días como máximo)', kind: 'select', options: offers.map((o) => ({ id: o.n, label: o.n })), answer: best.n, concept: 'comparativa_ofertas', weight: 1.5 });
    return {
      title: 'Elegir proveedor de cajas', brief: 'Calcular el coste real de cada oferta y recomendar una.', context: 'Compras pide una comparativa antes de emitir el pedido.', problem: 'Calcula el coste total de cada oferta y recomienda la mejor que cumpla el plazo.',
      objectives: ['Comparar costes homogéneos', 'Respetar el plazo'], constraints: ['Plazo máximo: 7 días.', 'El IVA es el mismo en todas: compara sin IVA.'], documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `Recomendado: ${best.n} (${money(best.total)})${best.n !== cheapest.n ? `; ${cheapest.n} es más barato pero no cumple el plazo` : ''}.`, procedure: ['Coste total = unidades × precio × (1 − descuento) + portes.', 'Descarta las ofertas que no cumplen requisitos (plazo).', 'Entre las válidas, elige la de menor coste total.'], norma: 'Procedimiento interno de compras.' },
      priority: 'media', origin: { kind: 'email', from: 'boss', subject: 'Comparativa de cajas', body: '{me.first}, prepárame la comparativa de las tres ofertas de cajas. Ojo, almacén las necesita en una semana como mucho.\n\n{boss.first}' },
    };
  },
};

export const remesaCobros = {
  id: 'adm_remesa_cobros', profession: 'administracion', skill: 'tesoreria', format: 'select', difficulty: [2, 4], weight: 2,
  concepts: ['remesa_vencimientos', 'mandato_sepa'], title: 'Preparar remesa de recibos SEPA', estimate: 15, department: 'Tesorería',
  generate(rng, ctx) {
    const cl = ctx.parties.clients;
    const items = [
      { id: 'r1', text: `${cl[0].name} — vence en 3 días — mandato SEPA firmado`, amount: rng.money(800, 3000, 0.01) },
      { id: 'r2', text: `${cl[1].name} — vence en 5 días — mandato SEPA firmado`, amount: rng.money(800, 3000, 0.01) },
      { id: 'r3', text: `${cl[2].name} — vence dentro de 40 días — mandato firmado`, amount: rng.money(800, 3000, 0.01) },
      { id: 'r4', text: `${cl[3].name} — vence en 4 días — SIN mandato SEPA (paga por transferencia)`, amount: rng.money(800, 3000, 0.01) },
      { id: 'r5', text: `${cl[4].name} — vence en 6 días — mandato firmado, pero la factura está en disputa`, amount: rng.money(800, 3000, 0.01) },
      { id: 'r6', text: `${cl[5].name} — vence en 2 días — mandato firmado`, amount: rng.money(800, 3000, 0.01) },
    ];
    return {
      title: 'Remesa de recibos de esta semana', brief: 'Seleccionar qué recibos se envían al banco.', context: 'La remesa semanal cubre vencimientos de los próximos 7 días.', problem: 'Selecciona los recibos que deben incluirse.', objectives: ['Solo vencimientos de la semana', 'Solo clientes con mandato', 'No cargar facturas en disputa'], constraints: [],
      documents: [], exercise: { format: 'select', items, solution: {
        mustInclude: [{ id: 'r1', concept: 'remesa_vencimientos', why: 'Vence esta semana y tiene mandato.' }, { id: 'r2', concept: 'remesa_vencimientos', why: 'Vence esta semana y tiene mandato.' }, { id: 'r6', concept: 'remesa_vencimientos', why: 'Vence en 2 días y tiene mandato.' }],
        mustExclude: [{ id: 'r3', concept: 'remesa_vencimientos', why: 'Vence dentro de 40 días: fuera de esta remesa.' }, { id: 'r4', concept: 'mandato_sepa', why: 'Sin mandato SEPA no se puede domiciliar el cobro.', severity: 2 }, { id: 'r5', concept: 'remesa_vencimientos', why: 'Cargar una factura en disputa provoca devolución y deteriora la relación.', severity: 2 }],
      } },
      explanation: { summary: `Incluir recibos de ${cl[0].name.split(',')[0]}, ${cl[1].name.split(',')[0]} y ${cl[5].name.split(',')[0]}.`, procedure: ['Filtra por vencimiento dentro del periodo de la remesa.', 'Comprueba que existe mandato SEPA firmado.', 'Excluye facturas en disputa hasta resolverlas.'], norma: 'Reglamento (UE) 260/2012 (SEPA) · Real Decreto-ley 19/2018 de servicios de pago (mandatos y devoluciones).' },
      priority: 'media', origin: { kind: 'assign', from: 'boss' },
    };
  },
};

export const recordatorioCobro = {
  id: 'adm_recordatorio_cobro', profession: 'administracion', skill: 'comunicacion', format: 'compose', difficulty: [1, 3], weight: 2,
  concepts: ['comunicacion_contenido', 'comunicacion_tono'], title: 'Recordatorio de pago a cliente', estimate: 12, department: 'Cobros',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const num = `A-${ctx.date.getUTCFullYear()}-${String(rng.int(10, 400)).padStart(4, '0')}`, amount = rng.money(600, 4800, 0.01), days = rng.int(12, 35);
    return {
      title: `Recordar pago a ${cli.name.split(',')[0]}`, brief: 'Primer recordatorio amable de una factura vencida.', context: `La factura ${num} de ${money(amount)} venció hace ${days} días. Es un buen cliente.`, problem: `Escribe a ${cli.contact} el primer recordatorio.`,
      objectives: ['Identificar la factura', 'Pedir el pago o confirmación', 'Mantener la relación'], constraints: ['Primer aviso: tono cordial, sin amenazas.'], documents: [],
      exercise: { format: 'compose', to: `${cli.contact} · ${cli.name}`, subject: `Factura ${num} pendiente`, rubric: { minWords: 40, maxWords: 180, elements: [
        { label: `Número de factura ${num}`, patterns: [num.toLowerCase()], weight: 1.5 }, { label: 'Importe', patterns: [String(Math.floor(amount)).slice(0, 3), 'importe'], weight: 1 }, { label: 'Fecha o tiempo de vencimiento', patterns: ['venci', 'dias', 'fecha'], weight: 0.5 },
        { label: 'Petición concreta (pago o fecha prevista)', patterns: ['fecha prevista', 'cuando podr', 'rogamos', 'agradeceri', 'podria', 'pago'], weight: 1.5 }, { label: 'Ofrecer ayuda si hay incidencia', patterns: ['incidencia', 'error', 'duda', 'cualquier', 'si ya'], weight: 1 },
      ], forbidden: [{ pattern: 'moroso|abogad|juzgado|demanda', label: 'Amenazas legales en un primer recordatorio a un buen cliente.', concept: 'comunicacion_tono' }] } },
      explanation: { summary: 'Recordatorio cordial con número, importe y vencimiento, petición concreta y apertura a incidencias.', procedure: ['Saludo cordial.', 'Datos de la factura.', 'Posibilidad de que ya esté pagada o haya una incidencia.', 'Petición concreta.', 'Despedida.'], norma: 'Buenas prácticas de gestión de cobros.' },
      priority: 'media', origin: { kind: 'assign', from: 'boss' },
      onFail: { kind: 'client_later', party: cli.id },
    };
  },
};

export const datosTelefono = {
  id: 'adm_datos_telefono', profession: 'administracion', skill: 'etica', format: 'decision', difficulty: [1, 4], weight: 1,
  concepts: ['proteccion_datos'], title: 'Petición de datos por teléfono', estimate: 8, department: 'Administración',
  generate(rng, ctx) {
    return {
      title: 'Llamada pidiendo datos de un empleado', brief: 'Alguien que dice ser de un banco pide la nómina de un compañero.', context: 'Llama una persona que se identifica como empleada de un banco y pide que le envíes por correo la última nómina de {peer2} «para un préstamo que está tramitando».',
      problem: '¿Qué haces?', objectives: ['Proteger los datos personales', 'Ser útil sin saltarse el procedimiento'], constraints: [], documents: [],
      exercise: { format: 'decision', concept: 'proteccion_datos', options: [
        { id: 'a', text: 'Se la envío: es para ayudar a un compañero.', score: 0, severity: 3, concept: 'proteccion_datos', feedback: 'Comunicar datos personales a un tercero sin base legal ni verificación es una infracción grave de protección de datos.' },
        { id: 'b', text: 'Le explico que no facilitamos datos de empleados a terceros y que debe ser el propio trabajador quien aporte su nómina. Aviso a {peer2.first}.', score: 1, feedback: 'Correcto: el titular de los datos es quien debe aportarlos.' },
        { id: 'c', text: 'Le pido que me lo solicite por correo y entonces se la envío.', score: 0.2, severity: 2, concept: 'proteccion_datos', feedback: 'Un correo no legitima la cesión: falta base jurídica y podría ser suplantación.' },
        { id: 'd', text: 'Le digo que lo consulte con RRHH y le doy el correo de {hr.first}.', score: 0.7, feedback: 'Derivar a RRHH es prudente, aunque lo correcto es indicar que el propio trabajador aporte su documentación.' },
      ] },
      explanation: { summary: 'Los datos de un trabajador solo se ceden con base legal; para trámites privados los aporta el propio interesado.', procedure: ['No facilites datos personales por teléfono.', 'Remite al titular de los datos.', 'Si hay dudas, consulta con RRHH o el delegado de protección de datos.'], norma: 'Reglamento (UE) 2016/679 (RGPD), art. 6 · LO 3/2018.' },
      priority: 'alta', origin: { kind: 'call', from: { name: 'Llamada externa', title: 'Número oculto', id: 'ext:unknown', hue: 0, initials: '?' } },
      effects: { b: { relation: { peer2: 5, hr: 4 } }, a: { relation: { hr: -15 }, pending: 'rrhh_brecha_datos' }, d: { relation: { hr: 2 } } },
    };
  },
};

export const templates = [emitirFactura, tripleCotejo, arqueoCaja, archivoDocumental, compararPresupuestos, remesaCobros, recordatorioCobro, datosTelefono];
