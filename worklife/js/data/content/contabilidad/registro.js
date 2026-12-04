// CONTABILIDAD · Registro de operaciones corrientes (PGC 2007).
import { invoice, line, r2, ds, plusDays, companyParty, partyDoc, makeDni, money, textDoc, table } from '../helpers.js';

const FOOD = {
  'Frutas Hermanos Pascual, S.L.': [['Naranja navel (kg)', 4, 0.62, 1.05], ['Tomate pera (kg)', 4, 0.9, 1.6], ['Lechuga iceberg (ud)', 4, 0.45, 0.8], ['Patata agria (kg)', 4, 0.38, 0.7]],
  'Lácteos del Maestrazgo, S.L.': [['Leche entera 1 L (ud)', 4, 0.68, 0.95], ['Queso curado (kg)', 4, 8.5, 12], ['Yogur natural pack 4 (ud)', 10, 1.1, 1.7]],
  'Distribuciones Cárnicas Segarra, S.A.': [['Lomo de cerdo (kg)', 10, 5.2, 7.4], ['Pechuga de pollo (kg)', 10, 5.9, 7.9], ['Embutido surtido (kg)', 10, 9.5, 14]],
  'Suministros Turia, S.L.': [['Bandeja termosellable (caja 500 ud)', 21, 38, 62], ['Film alimentario (rollo)', 21, 14, 22], ['Caja cartón reforzada (ud)', 21, 0.7, 1.3]],
};

export const compraMercaderias = {
  id: 'cont_compra_mercaderias', profession: 'contabilidad', skill: 'contabilidad_general', format: 'journal', difficulty: [1, 3], weight: 3,
  concepts: ['cuenta_compras_600', 'iva_soportado_472', 'proveedores_400', 'tipo_iva_aplicable', 'descuento_en_factura', 'envases_602'],
  title: 'Contabilizar factura de compra', estimate: 18, department: 'Contabilidad',
  generate(rng, ctx) {
    const names = Object.keys(FOOD);
    const supName = ctx.difficulty >= 2 ? rng.pick(names) : rng.pick(names.slice(0, 3));
    const sup = ctx.parties.suppliers.find((s) => s.name === supName) || ctx.parties.suppliers[0];
    const prods = rng.sample(FOOD[supName], rng.int(2, Math.min(3, FOOD[supName].length)));
    const lines = prods.map(([desc, rate, min, max]) => ({ desc, qty: rng.int(40, 420), price: r2(rng.float(min, max)), rate }));
    const variant = ctx.difficulty >= 2 && rng.chance(0.5) ? 'prontopago' : (rng.chance(0.5) ? 'comercial' : 'none');
    const discountPct = variant === 'none' ? 0 : variant === 'comercial' ? rng.pick([3, 5, 8]) : 2;
    const inv = invoice({
      number: `F${ctx.date.getUTCFullYear()}/${rng.int(120, 990)}`, date: ds(plusDays(ctx.date, -rng.int(1, 4))), issuer: partyDoc(sup), recipient: companyParty(ctx), lines, discountPct,
      discountLabel: variant === 'prontopago' ? 'Descuento por pronto pago (incluido en factura)' : 'Descuento comercial', dueDate: ds(plusDays(ctx.date, 30)), paymentMethod: 'Transferencia a 30 días',
    });
    const isPackaging = supName.startsWith('Suministros');
    const purchaseAcc = isPackaging ? ['602'] : ['600'];
    const sol = {
      mainConcept: 'cuenta_compras_600',
      lines: [
        line(purchaseAcc, 'D', inv.base, isPackaging ? 'envases_602' : 'cuenta_compras_600', isPackaging ? 'Compras de otros aprovisionamientos' : 'Compras de mercaderías', isPackaging ? { partial: { '600': { factor: 0.6, concept: 'envases_602', note: 'Los envases y embalajes que se compran para empaquetar el producto son «otros aprovisionamientos» (602), no mercaderías (600).' } } } : {}),
        line(['472'], 'D', inv.quota, 'iva_soportado_472', 'IVA soportado', { amountConcept: 'tipo_iva_aplicable' }),
        line(['400'], 'H', inv.total, 'proveedores_400', 'Proveedores', { partial: { '410': { factor: 0.6, concept: 'proveedores_400', note: 'Para compras de existencias la cuenta es 400 Proveedores; 410 se reserva a acreedores por servicios.' } } }),
      ],
      extraConcepts: { '606': 'descuento_en_factura', '609': 'descuento_en_factura', '608': 'descuento_en_factura', '477': 'iva_soportado_472', '4751': 'retencion_indebida', '473': 'retencion_indebida' },
    };
    return {
      title: `Contabilizar factura ${inv.number} de ${sup.name.split(',')[0]}`,
      brief: `Registrar en el diario la factura de ${sup.activity}.`,
      context: `${sup.name} nos ha enviado su factura ${inv.number}. Antes de que Lucía programe el pago necesita estar contabilizada.`,
      problem: 'Registra el asiento de la factura recibida en el libro diario.',
      objectives: ['Elegir las cuentas del PGC adecuadas', 'Calcular correctamente base, cuota de IVA y total', 'Que el asiento cuadre'],
      constraints: [variant === 'prontopago' ? 'Atención: el descuento por pronto pago viene incluido en la propia factura.' : variant === 'comercial' ? 'La factura incluye un descuento comercial.' : 'Factura sin descuentos.', 'Usa el importe de la factura, no lo redondees.'],
      documents: [inv], exercise: { format: 'journal', solution: sol, suggested: purchaseAcc.concat(['472', '400']) },
      explanation: {
        summary: `${purchaseAcc[0]} ${money(inv.base)} y 472 ${money(inv.quota)} al debe; 400 ${money(inv.total)} al haber.`,
        procedure: [
          `La compra se registra por su base imponible neta de descuentos incluidos en factura: ${money(inv.base)} en la ${purchaseAcc[0]}.`,
          `El IVA soportado deducible (${inv.taxes.map((t) => t.rate + ' %').join(' y ')}) va a la 472: ${money(inv.quota)}.`,
          `La deuda con el proveedor por el total de la factura (${money(inv.total)}) va al haber de la 400.`,
          variant !== 'none' ? 'Los descuentos que figuran en la propia factura minoran el precio de compra; las cuentas 606/609 solo se usan para descuentos y rappels posteriores, no incluidos en factura.' : 'Comprueba siempre que Debe = Haber antes de guardar.',
        ],
        norma: 'PGC 2007, 5ª parte (definiciones de las cuentas 600, 602, 606, 472 y 400) · NRV 10ª Existencias.',
      },
      priority: 'media', origin: { kind: 'email', from: 'peer', subject: `Factura ${sup.name.split(',')[0]} pendiente de contabilizar`, body: `Hola {me.first}:\n\nTe paso la factura ${inv.number} de ${sup.name}. La necesito contabilizada para incluirla en la remesa de pagos.\n\n¿Me avisas cuando esté?\n\nGracias,\n{peer.first}` },
      onFail: { kind: 'peer_detects' },
    };
  },
};

export const serviciosProfesionales = {
  id: 'cont_servicios_profesionales', profession: 'contabilidad', skill: 'retenciones', format: 'journal', difficulty: [1, 3], weight: 3,
  concepts: ['retencion_profesionales', 'retencion_4751', 'cuenta_servicios_623', 'acreedores_410', 'iva_soportado_472'],
  title: 'Factura de profesional con retención', estimate: 15, department: 'Contabilidad',
  generate(rng, ctx) {
    const pros = [['Laura Gil Serrano', 'Abogada', 'Asesoramiento jurídico en contrato de distribución'], ['Javier Molina Ortega', 'Economista', 'Informe de viabilidad de nueva línea de negocio'], ['Nuria Delgado Ramos', 'Graduada social', 'Asesoramiento laboral mensual'], ['Óscar Rubio Medina', 'Ingeniero técnico', 'Certificado de instalación frigorífica']];
    const [name, prof, service] = rng.pick(pros);
    const isNew = ctx.difficulty >= 2 && rng.chance(0.3);
    const rate = isNew ? 7 : 15;
    const base = rng.money(380, 2600, 5);
    const inv = invoice({
      number: `${rng.int(2026, 2026)}-${String(rng.int(8, 140)).padStart(3, '0')}`, date: ds(plusDays(ctx.date, -rng.int(1, 6))),
      issuer: { name: `${name} · ${prof}`, cif: makeDni(rng), address: 'C/ Colón, ' + rng.int(2, 80) + ' · 46004 Valencia' }, recipient: companyParty(ctx),
      lines: [{ desc: service, qty: 1, price: base, rate: 21 }], retentionRate: rate, paymentMethod: 'Transferencia', dueDate: ds(plusDays(ctx.date, 15)),
      notes: isNew ? ['Retención del 7 % por inicio de actividad profesional (año de alta y dos siguientes), comunicado al pagador.'] : [],
    });
    const sol = {
      mainConcept: 'cuenta_servicios_623',
      lines: [
        line(['623'], 'D', inv.base, 'cuenta_servicios_623', 'Servicios de profesionales independientes'),
        line(['472'], 'D', inv.quota, 'iva_soportado_472', 'IVA soportado'),
        line(['4751'], 'H', inv.retention, 'retencion_profesionales', 'H.P. acreedora por retenciones practicadas', { partial: { '475': { factor: 0.8, concept: 'retencion_4751', note: 'Usa la subcuenta 4751 (retenciones practicadas): la 475 a secas no permite distinguirla del IVA o del IS.' } } }),
        line(['410'], 'H', inv.total, 'acreedores_410', 'Acreedores por prestaciones de servicios', { partial: { '400': { factor: 0.85, concept: 'acreedores_410', note: 'Para servicios lo correcto es 410 Acreedores; la 400 Proveedores se reserva a compras de existencias. Muchas empresas lo simplifican, pero no es lo que pide el PGC.' } } }),
      ],
      extraConcepts: { '473': 'retencion_4751', '4750': 'retencion_4751', '629': 'cuenta_servicios_623', '640': 'cuenta_servicios_623' },
    };
    return {
      title: `Registrar honorarios de ${name}`,
      brief: `Factura de ${prof.toLowerCase()} con retención de IRPF.`,
      context: `${name} (${prof.toLowerCase()}, persona física) ha facturado sus servicios: «${service}».`,
      problem: 'Contabiliza la factura teniendo en cuenta la retención de IRPF que debemos practicar e ingresar en Hacienda.',
      objectives: ['Registrar el gasto por su base', 'Reflejar la retención como deuda con Hacienda', 'Reconocer la deuda neta con el profesional'],
      constraints: ['Somos nosotros quienes retenemos: lo ingresaremos en el modelo 111.'],
      documents: [inv], exercise: { format: 'journal', solution: sol, suggested: ['623', '472', '4751', '410'] },
      explanation: {
        summary: `623 ${money(inv.base)} + 472 ${money(inv.quota)} = 4751 ${money(inv.retention)} + 410 ${money(inv.total)}.`,
        procedure: [
          'El servicio profesional se registra en la 623 por la base imponible.',
          'El IVA soportado (21 %) va a la 472.',
          `Como pagadores, retenemos el ${rate} % de la base (${money(inv.retention)}). Es una deuda con Hacienda: 4751 al haber. ¡No confundir con la 473, que recoge retenciones que nos practican a nosotros!`,
          `Al profesional le debemos base + IVA − retención = ${money(inv.total)} (410).`,
        ],
        norma: 'Ley 35/2006 del IRPF y art. 101 · RIRPF art. 95 y 101 (tipo general 15 %, 7 % en inicio de actividad) · Modelo 111.',
      },
      priority: 'media', origin: { kind: 'email', from: 'boss', subject: `Factura de ${name}`, body: `{me.first}, contabiliza la factura adjunta de ${name}. Ojo con la retención, que el trimestre pasado tuvimos un descuadre en el 111.\n\n{boss.first}` },
      onFail: { kind: 'mentor_review' },
    };
  },
};

export const alquilerLocal = {
  id: 'cont_alquiler_local', profession: 'contabilidad', skill: 'retenciones', format: 'journal', difficulty: [2, 4], weight: 2,
  concepts: ['retencion_alquiler', 'retencion_4751', 'cuenta_arrendamientos_621', 'acreedores_410'],
  title: 'Factura de alquiler con retención', estimate: 15, department: 'Contabilidad',
  generate(rng, ctx) {
    const base = rng.money(1800, 5200, 50);
    const landlord = { name: rng.pick(['Inversiones Patraix, S.L.', 'Patrimonial Benlloch, S.L.', 'Inmuebles Turianova, S.A.']), cif: 'B' + rng.int(10000000, 99999999), address: 'C/ Xàtiva, ' + rng.int(2, 40) + ' · 46002 Valencia' };
    const inv = invoice({ number: `ALQ-${ctx.date.getUTCFullYear()}-${String(ctx.date.getUTCMonth() + 1).padStart(2, '0')}`, date: ds(ctx.date), issuer: landlord, recipient: companyParty(ctx), lines: [{ desc: `Renta mensual nave-almacén (${['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][ctx.date.getUTCMonth()]})`, qty: 1, price: base, rate: 21 }], retentionRate: 19, paymentMethod: 'Domiciliación', dueDate: ds(plusDays(ctx.date, 5)) });
    const sol = {
      mainConcept: 'cuenta_arrendamientos_621',
      lines: [
        line(['621'], 'D', inv.base, 'cuenta_arrendamientos_621', 'Arrendamientos y cánones'),
        line(['472'], 'D', inv.quota, 'iva_soportado_472', 'IVA soportado'),
        line(['4751'], 'H', inv.retention, 'retencion_alquiler', 'H.P. acreedora por retenciones practicadas'),
        line(['410'], 'H', inv.total, 'acreedores_410', 'Acreedores', { partial: { '400': { factor: 0.85, concept: 'acreedores_410', note: 'Un alquiler es un servicio: 410 Acreedores.' } } }),
      ],
      extraConcepts: { '473': 'retencion_4751', '622': 'cuenta_arrendamientos_621', '629': 'cuenta_arrendamientos_621', '211': 'cuenta_arrendamientos_621' },
    };
    return {
      title: 'Contabilizar el alquiler de la nave', brief: 'Factura mensual del arrendador con retención del 19 %.',
      context: 'La empresa alquila su nave-almacén a una sociedad patrimonial. El inmueble es urbano y la factura ya incluye la retención.',
      problem: 'Registra la factura del alquiler del mes.', objectives: ['Cuenta de gasto correcta', 'Retención sobre arrendamientos de inmuebles urbanos', 'Total a pagar'], constraints: ['La retención se declara en el modelo 115 (no en el 111).'],
      documents: [inv], exercise: { format: 'journal', solution: sol, suggested: ['621', '472', '4751', '410'] },
      explanation: {
        summary: `621 ${money(inv.base)} + 472 ${money(inv.quota)} = 4751 ${money(inv.retention)} + 410 ${money(inv.total)}.`,
        procedure: ['El alquiler es un gasto de la 621.', 'Tiene IVA del 21 % (472).', `Retenemos el 19 % de la base (${money(inv.retention)}) y lo ingresamos trimestralmente con el modelo 115: 4751 al haber.`, 'Al arrendador le pagamos base + IVA − retención.'],
        norma: 'RIRPF art. 100-101 y RIS art. 60 (retención 19 % sobre arrendamientos de inmuebles urbanos) · Modelo 115.',
      },
      priority: 'media', origin: { kind: 'email', from: 'peer', subject: 'Alquiler nave — para contabilizar', body: 'Hola {me.first}, ha llegado la factura del alquiler de este mes. Se domicilia en 5 días, así que conviene tenerla registrada antes.\n\n{peer.first}' },
    };
  },
};

export const ventaCliente = {
  id: 'cont_venta_cliente', profession: 'contabilidad', skill: 'iva', format: 'journal', difficulty: [1, 2], weight: 2,
  concepts: ['iva_repercutido_477', 'clientes_430', 'cuenta_ventas_700', 'tipo_iva_aplicable'],
  title: 'Contabilizar factura de venta', estimate: 12, department: 'Contabilidad',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const prods = [['Caja fruta de temporada (ud)', 4, 9, 14], ['Leche entera pack 6 L (ud)', 4, 5.2, 6.4], ['Carne picada mixta (kg)', 10, 6.5, 8.2], ['Yogur natural pack 4 (ud)', 10, 1.6, 2.2], ['Bandejas envasado (caja)', 21, 52, 80]];
    const ls = rng.sample(prods, rng.int(2, 3)).map(([desc, rate, a, b]) => ({ desc, qty: rng.int(10, 120), price: r2(rng.float(a, b)), rate }));
    const inv = invoice({ number: `V${ctx.date.getUTCFullYear()}-${String(rng.int(300, 2400)).padStart(5, '0')}`, date: ds(ctx.date), issuer: companyParty(ctx), recipient: partyDoc(cli), lines: ls, discountPct: rng.chance(0.4) ? 3 : 0, paymentMethod: 'Transferencia a 30 días', dueDate: ds(plusDays(ctx.date, 30)) });
    const sol = {
      mainConcept: 'cuenta_ventas_700',
      lines: [
        line(['430'], 'D', inv.total, 'clientes_430', 'Clientes'),
        line(['700'], 'H', inv.base, 'cuenta_ventas_700', 'Ventas de mercaderías'),
        line(['477'], 'H', inv.quota, 'iva_repercutido_477', 'IVA repercutido', { amountConcept: 'tipo_iva_aplicable' }),
      ],
      extraConcepts: { '472': 'iva_repercutido_477', '400': 'clientes_430', '706': 'descuento_en_factura', '600': 'cuenta_ventas_700', '705': 'cuenta_ventas_700' },
    };
    return {
      title: `Registrar venta a ${cli.name.split(',')[0]}`, brief: 'Contabilizar factura emitida por Rubén.',
      context: `Facturación ha emitido la factura ${inv.number} a ${cli.name}.`, problem: 'Registra la factura emitida en el diario.',
      objectives: ['Reconocer el derecho de cobro', 'Registrar la venta por su base', 'IVA repercutido por tipos'], constraints: ['Productos con distintos tipos de IVA: revisa cada base.'],
      documents: [inv], exercise: { format: 'journal', solution: sol, suggested: ['430', '700', '477'] },
      explanation: { summary: `430 ${money(inv.total)} = 700 ${money(inv.base)} + 477 ${money(inv.quota)}.`, procedure: ['Cargamos al cliente el total (430).', 'Abonamos la venta por la base neta de descuentos en factura (700).', 'El IVA que cobramos al cliente es IVA repercutido (477), una deuda con Hacienda.'], norma: 'PGC 2007 (cuentas 430, 700, 477) · Ley 37/1992 del IVA, arts. 90-91 (tipos).' },
      priority: 'baja', origin: { kind: 'email', from: 'peer2', subject: `Facturas emitidas hoy`, body: '¡Buenas, {me.first}! Te dejo la factura de hoy para contabilizar. Creo que está bien… creo 😅\n\n{peer2.first}' },
    };
  },
};

export const cobroComision = {
  id: 'cont_cobro_comision', profession: 'contabilidad', skill: 'tesoreria', format: 'journal', difficulty: [1, 2], weight: 2,
  concepts: ['comisiones_exentas', 'clientes_430', 'cuenta_bancos_572'],
  title: 'Cobro de cliente con comisión bancaria', estimate: 10, department: 'Contabilidad',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const total = rng.money(900, 9800, 0.01);
    const fee = r2(Math.max(3, total * rng.pick([0.002, 0.003, 0.004])));
    const doc = table('Aviso de abono · Banco Mediterráneo Empresas', ['Fecha', 'Concepto', 'Importe'], [[ds(ctx.date), `Transferencia recibida de ${cli.name} — Pago fra. V-${rng.int(1000, 2000)}`, money(total)], [ds(ctx.date), 'Comisión por transferencia recibida', '−' + money(fee)], [ds(ctx.date), 'Abonado en cuenta', money(r2(total - fee))]]);
    const sol = { mainConcept: 'clientes_430', lines: [line(['572'], 'D', total - fee, 'cuenta_bancos_572', 'Bancos'), line(['626'], 'D', fee, 'comisiones_exentas', 'Servicios bancarios'), line(['430'], 'H', total, 'clientes_430', 'Clientes')], extraConcepts: { '472': 'comisiones_exentas', '669': 'comisiones_exentas', '700': 'clientes_430' } };
    return {
      title: `Registrar cobro de ${cli.name.split(',')[0]}`, brief: 'Cobro por transferencia con comisión descontada.', context: 'El banco nos ha abonado una transferencia de un cliente descontando su comisión.',
      problem: 'Registra el cobro y la comisión.', objectives: ['Cancelar el saldo del cliente por el total', 'Registrar el gasto bancario', 'Reflejar lo realmente ingresado'], constraints: ['Fíjate en si la comisión lleva IVA.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['572', '626', '430'] },
      explanation: { summary: `572 ${money(total - fee)} + 626 ${money(fee)} = 430 ${money(total)}.`, procedure: ['El cliente ha saldado toda su deuda: 430 al haber por el total.', 'En el banco entra el neto (572).', 'La comisión es gasto (626). Los servicios financieros están exentos de IVA, por eso no hay 472.'], norma: 'Ley 37/1992 del IVA, art. 20.Uno.18º (exención de operaciones financieras).' },
      priority: 'baja', origin: { kind: 'assign', from: 'boss' },
    };
  },
};

export const intracomunitaria = {
  id: 'cont_adquisicion_intracomunitaria', profession: 'contabilidad', skill: 'iva', format: 'journal', difficulty: [3, 5], weight: 2, minLevel: 2,
  concepts: ['autorrepercusion_intracomunitaria', 'iva_soportado_472', 'iva_repercutido_477'],
  title: 'Adquisición intracomunitaria de bienes', estimate: 22, department: 'Contabilidad',
  generate(rng, ctx) {
    const sup = rng.pick([{ name: 'Fromagerie du Jura SAS', cif: 'FR' + rng.int(10, 99) + rng.int(100000000, 999999999), address: 'Rue de la Gare 12 · 39000 Lons-le-Saunier (Francia)', items: [['Comté AOP 18 meses (kg)', 14, 19]] }, { name: 'Molkerei Allgäu GmbH', cif: 'DE' + rng.int(100000000, 999999999), address: 'Hauptstraße 4 · 87435 Kempten (Alemania)', items: [['Mantequilla 82 % (kg)', 6, 9]] }]);
    const [desc, a, b] = sup.items[0];
    const inv = invoice({ number: 'INV-' + rng.int(10000, 99999), date: ds(plusDays(ctx.date, -3)), issuer: sup, recipient: { ...companyParty(ctx), cif: 'ES' + ctx.company.cif }, lines: [{ desc, qty: rng.int(150, 600), price: r2(rng.float(a, b)), rate: 0 }], notes: ['Intra-community supply exempt from VAT – Art. 138 Directive 2006/112/EC. Reverse charge.'], paymentMethod: 'SEPA transfer 30 days' });
    const rate = desc.startsWith('Comté') ? 4 : 10;
    const iva = r2(inv.base * rate / 100);
    const sol = { mainConcept: 'autorrepercusion_intracomunitaria', lines: [line(['600'], 'D', inv.base, 'cuenta_compras_600', 'Compras de mercaderías'), line(['472'], 'D', iva, 'autorrepercusion_intracomunitaria', 'IVA soportado (autorrepercutido)'), line(['400'], 'H', inv.base, 'proveedores_400', 'Proveedores (intracomunitarios)'), line(['477'], 'H', iva, 'autorrepercusion_intracomunitaria', 'IVA repercutido (autorrepercutido)')], extraConcepts: { '4700': 'autorrepercusion_intracomunitaria' } };
    return {
      title: `Compra intracomunitaria a ${sup.name}`, brief: 'Factura sin IVA de proveedor de la UE: inversión del sujeto pasivo.',
      context: `Compramos ${desc.toLowerCase()} a un proveedor de otro Estado miembro. Ambos tenemos NIF-IVA válido en VIES. La factura llega sin IVA.`,
      problem: 'Registra la adquisición intracomunitaria aplicando el IVA español que corresponde al producto.',
      objectives: ['Registrar la compra', 'Autorrepercutir el IVA', 'Deducirlo en el mismo periodo'], constraints: [`El producto tributa en España al ${rate} %.`, 'Al proveedor solo le debemos la base.'],
      documents: [inv], exercise: { format: 'journal', solution: sol, suggested: ['600', '472', '400', '477'] },
      explanation: { summary: `600 y 400 por ${money(inv.base)}; 472 y 477 por ${money(iva)} (efecto neutro).`, procedure: ['La entrega está exenta en origen; en destino nosotros somos el sujeto pasivo.', `Repercutimos (477) y soportamos (472) el IVA español del ${rate} %: ${money(iva)}.`, 'Si el IVA es totalmente deducible, el efecto en la liquidación es nulo, pero ambas cuotas deben declararse (modelo 303) y la operación en el modelo 349.'], norma: 'Ley 37/1992 del IVA, arts. 13, 15, 71, 84.Uno.2º y 85 · Modelo 349.' },
      priority: 'media', origin: { kind: 'email', from: 'mentor', subject: 'Te dejo una intracomunitaria', body: '{me.first}, esta es buena para aprender. Factura de un proveedor europeo, sin IVA. ¿Sabrías cómo registrarla? Si te atascas, pásate por mi mesa.\n\n{mentor.first}' },
      onFail: { kind: 'mentor_review' },
    };
  },
};

export const prestamoCuota = {
  id: 'cont_prestamo_cuota', profession: 'contabilidad', skill: 'tesoreria', format: 'journal', difficulty: [2, 3], weight: 2,
  concepts: ['intereses_662', 'prestamo_principal'],
  title: 'Pago de cuota de préstamo', estimate: 12, department: 'Contabilidad',
  generate(rng, ctx) {
    const capital = rng.money(60000, 180000, 1000);
    const rate = rng.pick([4.25, 4.75, 5.1, 5.6]);
    const pending = r2(capital * rng.float(0.45, 0.85));
    const interest = r2(pending * rate / 100 / 12);
    const quota = r2(rng.float(1.3, 1.9) * interest + capital / 60);
    const principal = r2(quota - interest);
    const doc = table('Cuadro de amortización — Préstamo ICO-Levante (cuota mensual)', ['Fecha', 'Cuota', 'Intereses', 'Amortización', 'Capital pendiente'], [[ds(ctx.date), money(quota), money(interest), money(principal), money(r2(pending - principal))]], { note: `Préstamo de ${money(capital)} al ${rate.toLocaleString('es-ES')} % nominal anual. Las cuotas de los próximos 12 meses están reclasificadas en la 520.` });
    const sol = { mainConcept: 'prestamo_principal', lines: [line(['520'], 'D', principal, 'prestamo_principal', 'Deudas a corto plazo con entidades de crédito', { partial: { '170': { factor: 0.6, concept: 'prestamo_principal', note: 'La parte de las cuotas de los próximos 12 meses ya está reclasificada a corto plazo (520): la amortización se carga en la 520, no en la 170.' } } }), line(['662'], 'D', interest, 'intereses_662', 'Intereses de deudas'), line(['572'], 'H', quota, 'cuenta_bancos_572', 'Bancos')], extraConcepts: { '626': 'intereses_662', '669': 'intereses_662', '472': 'comisiones_exentas' } };
    return {
      title: 'Registrar cuota del préstamo bancario', brief: 'Separar intereses y amortización de la cuota.', context: 'El banco ha cargado la cuota mensual del préstamo.', problem: 'Registra el pago de la cuota según el cuadro de amortización.',
      objectives: ['Intereses como gasto financiero', 'Amortización como menor deuda', 'Salida de tesorería'], constraints: ['No hay IVA: es una operación financiera exenta.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['520', '662', '572'] },
      explanation: { summary: `520 ${money(principal)} + 662 ${money(interest)} = 572 ${money(quota)}.`, procedure: ['La cuota se compone de intereses (gasto, 662) y devolución de capital (menor deuda).', 'Como la parte a 12 meses está en la 520, la devolución se carga ahí.', 'Al cierre se reclasifica de la 170 a la 520 la parte que vence el año siguiente.'], norma: 'PGC 2007 · NRV 9ª Instrumentos financieros (coste amortizado).' },
      priority: 'baja', origin: { kind: 'assign', from: 'boss' },
    };
  },
};

export const anticipoCliente = {
  id: 'cont_anticipo_cliente', profession: 'contabilidad', skill: 'iva', format: 'journal', difficulty: [2, 4], weight: 2,
  concepts: ['iva_anticipos', 'anticipos_438'],
  title: 'Anticipo recibido de cliente', estimate: 14, department: 'Contabilidad',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const base = rng.money(1500, 7500, 50);
    const iva = r2(base * 0.10);
    const doc = textDoc('Correo del cliente + justificante', `${cli.contact} (${cli.name}) confirma un pedido grande de productos cárnicos (IVA 10 %) para un evento del mes que viene y ha transferido un anticipo de ${money(base + iva)} (IVA incluido). La mercancía se entregará dentro de tres semanas. Facturación ya ha emitido la factura de anticipo.`);
    const sol = { mainConcept: 'anticipos_438', lines: [line(['572'], 'D', base + iva, 'cuenta_bancos_572', 'Bancos'), line(['438'], 'H', base, 'anticipos_438', 'Anticipos de clientes', { partial: { '430': { factor: 0.5, concept: 'anticipos_438', note: 'Un cobro anticipado, sin entrega aún, no es un cobro de cliente: se registra en la 438 Anticipos de clientes.' } } }), line(['477'], 'H', iva, 'iva_anticipos', 'IVA repercutido')], extraConcepts: { '700': 'anticipos_438', '485': 'anticipos_438' } };
    return {
      title: `Anticipo de ${cli.name.split(',')[0]}`, brief: 'Cobro por adelantado de un pedido aún no entregado.', context: 'Un cliente paga por adelantado parte de un pedido que entregaremos más adelante.',
      problem: 'Registra el cobro del anticipo.', objectives: ['Reflejar la obligación con el cliente', 'Aplicar correctamente el devengo del IVA'], constraints: ['Todavía no hay venta: no se ha entregado nada.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['572', '438', '477'] },
      explanation: { summary: `572 ${money(base + iva)} = 438 ${money(base)} + 477 ${money(iva)}.`, procedure: ['No hay venta hasta la entrega: el anticipo es una deuda con el cliente (438).', 'El IVA se devenga en el momento del cobro anticipado por el importe cobrado: 477.', 'Cuando se entregue la mercancía, se registrará la venta (700) y se cancelará la 438.'], norma: 'Ley 37/1992 del IVA, art. 75.Dos (devengo en pagos anticipados).' },
      priority: 'media', origin: { kind: 'email', from: 'sales', subject: 'Anticipo de cliente — ¡ojo que es importante!', body: '{me.first}, el cliente ha pagado ya el anticipo del pedido del evento. Regístralo bien, que luego me volvéis loco con los saldos.\n\n{sales.first}' },
    };
  },
};
