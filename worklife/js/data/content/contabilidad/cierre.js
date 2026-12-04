// CONTABILIDAD · Conciliación, periodificaciones, amortizaciones y operaciones de cierre.
import { line, r2, ds, plusDays, money, table, textDoc } from '../helpers.js';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export const conciliacionBancaria = {
  id: 'cont_conciliacion', profession: 'contabilidad', skill: 'conciliacion', format: 'reconcile', difficulty: [2, 4], weight: 3,
  concepts: ['conciliacion_partidas', 'conciliacion_transito', 'conciliacion_error_importe', 'conciliacion_saldo'],
  title: 'Conciliación bancaria', estimate: 30, department: 'Contabilidad',
  generate(rng, ctx) {
    const d = (k) => ds(plusDays(ctx.date, -k));
    const cli = rng.sample(ctx.parties.clients, 3), sup = rng.sample(ctx.parties.suppliers, 3);
    const matched = [
      { c: `Cobro ${cli[0].name.split(',')[0]}`, a: rng.money(1200, 6000, 0.01) },
      { c: `Pago ${sup[0].name.split(',')[0]}`, a: -rng.money(800, 4000, 0.01) },
      { c: 'Recibo TGSS seguros sociales', a: -rng.money(9000, 16000, 0.01) },
    ];
    const bankOnly = [
      { c: 'Comisión mantenimiento cuenta', a: -rng.money(18, 45, 0.01), st: 'registrar' },
      { c: `Transferencia recibida ${cli[1].name.split(',')[0]}`, a: rng.money(600, 3500, 0.01), st: 'registrar' },
    ];
    const ledgerOnly = [
      { c: `Transferencia emitida a ${sup[1].name.split(',')[0]} (ordenada el último día)`, a: -rng.money(700, 2800, 0.01), st: 'transito' },
    ];
    // Error de transposición: el banco cargó X, en contabilidad se anotó con dos cifras invertidas.
    const real = rng.money(1100, 1900, 1) + 0.5;
    const s = real.toFixed(2); let swapped = Number(s[0] + s[2] + s[1] + s.slice(3)); if (swapped === real) swapped = r2(real - 90);
    const err = { c: `Recibo ${sup[2].name.split(',')[0]}`, bank: -real, ledger: -swapped };
    const opening = rng.money(25000, 60000, 0.01);
    const items = [];
    let k = 0;
    const id = () => 'm' + (k++);
    matched.forEach((m) => { const i1 = id(), i2 = id(); items.push({ id: i1, side: 'bank', date: d(rng.int(1, 9)), concept: m.c, amount: m.a }); items.push({ id: i2, side: 'ledger', date: d(rng.int(1, 9)), concept: m.c, amount: m.a }); });
    bankOnly.forEach((m) => items.push({ id: id(), side: 'bank', date: d(rng.int(1, 6)), concept: m.c, amount: m.a, st: m.st }));
    ledgerOnly.forEach((m) => items.push({ id: id(), side: 'ledger', date: d(1), concept: m.c, amount: m.a, st: m.st }));
    const eb = id(), el = id();
    items.push({ id: eb, side: 'bank', date: d(4), concept: err.c, amount: err.bank });
    items.push({ id: el, side: 'ledger', date: d(4), concept: err.c, amount: err.ledger });
    const status = {};
    items.forEach((it) => { status[it.id] = it.st || 'conciliado'; });
    status[eb] = 'error'; status[el] = 'error';
    const bankBal = r2(opening + matched.reduce((s2, m) => s2 + m.a, 0) + bankOnly.reduce((s2, m) => s2 + m.a, 0) + err.bank);
    const ledgerBal = r2(opening + matched.reduce((s2, m) => s2 + m.a, 0) + ledgerOnly.reduce((s2, m) => s2 + m.a, 0) + err.ledger);
    const adjustedLedger = r2(ledgerBal + bankOnly.reduce((s2, m) => s2 + m.a, 0) + (err.bank - err.ledger));
    const ordered = rng.shuffle(items.filter((i) => i.side === 'bank')).concat(rng.shuffle(items.filter((i) => i.side === 'ledger')));
    return {
      title: 'Conciliar la cuenta del banco', brief: 'Cuadrar extracto bancario y mayor de la 572.', context: `El saldo del extracto (${money(bankBal)}) no coincide con el de la cuenta 572 (${money(ledgerBal)}). Partís del mismo saldo inicial (${money(opening)}).`,
      problem: 'Clasifica cada movimiento y calcula el saldo contable corregido (después de registrar lo que falta y corregir errores).',
      objectives: ['Identificar partidas conciliadas', 'Detectar lo que falta registrar en contabilidad', 'Detectar partidas en tránsito', 'Localizar errores de importe'], constraints: ['Las partidas en tránsito no se registran: se esperan en el banco.'],
      documents: [table('Extracto bancario (movimientos del periodo)', ['Fecha', 'Concepto', 'Importe'], items.filter((i) => i.side === 'bank').map((i) => [i.date, i.concept, money(i.amount)]), { note: `Saldo final según banco: ${money(bankBal)}` }), table('Mayor de la cuenta 572 (movimientos del periodo)', ['Fecha', 'Concepto', 'Importe'], items.filter((i) => i.side === 'ledger').map((i) => [i.date, i.concept, money(i.amount)]), { note: `Saldo final según contabilidad: ${money(ledgerBal)}` })],
      exercise: {
        format: 'reconcile', items: ordered,
        statuses: [{ id: 'conciliado', label: 'Conciliado (está en ambos)' }, { id: 'registrar', label: 'Falta registrarlo en contabilidad' }, { id: 'transito', label: 'En tránsito (pendiente en banco)' }, { id: 'error', label: 'Error de importe — corregir' }],
        solution: { status, conceptByStatus: { conciliado: 'conciliacion_partidas', registrar: 'conciliacion_partidas', transito: 'conciliacion_transito', error: 'conciliacion_error_importe' }, balance: { answer: adjustedLedger, concept: 'conciliacion_saldo', label: 'Saldo contable corregido de la 572' } },
      },
      explanation: { summary: `Saldo contable corregido: ${money(adjustedLedger)}. Más la partida en tránsito, cuadra con el banco (${money(bankBal)}).`, procedure: ['Empareja movimientos iguales en ambos lados: están conciliados.', 'Lo que aparece solo en el banco (comisiones, cobros no registrados) se registra en contabilidad.', 'Lo que aparece solo en contabilidad por desfase temporal (transferencia emitida el último día) es una partida en tránsito: no se toca.', `Compara importes parecidos: ${money(Math.abs(err.bank))} frente a ${money(Math.abs(err.ledger))} es un error de transposición; la diferencia es divisible entre 9, una pista clásica.`, 'Saldo corregido = saldo contable + partidas del banco no registradas + corrección del error. Saldo corregido − partidas en tránsito = saldo del banco.'], norma: 'Buenas prácticas de control interno · PGC 2007 (cuenta 572).' },
      priority: 'alta', mandatory: rng.chance(0.5), origin: { kind: 'email', from: 'boss', subject: 'Conciliación del banco', body: '{me.first}, el banco no cuadra con la 572. Necesito la conciliación antes de cerrar el mes. Avísame si encuentras algo raro.\n\n{boss.first}' },
      onFail: { kind: 'boss_meeting' },
    };
  },
};

export const periodificacion = {
  id: 'cont_periodificacion', profession: 'contabilidad', skill: 'periodificacion', format: 'journal', difficulty: [2, 4], weight: 2,
  concepts: ['gastos_anticipados_480', 'ingresos_anticipados_485', 'devengo'],
  title: 'Periodificación de cierre', estimate: 20, department: 'Contabilidad',
  generate(rng, ctx) {
    const y = ctx.date.getUTCFullYear() - (ctx.date.getUTCMonth() < 3 ? 1 : 0);
    const kind = ctx.difficulty >= 3 && rng.chance(0.45) ? 'ingreso' : 'gasto';
    if (kind === 'gasto') {
      const m = rng.int(3, 11); // mes de inicio (1-12)
      const prima = rng.money(1800, 7200, 1);
      const pending = m - 1; // meses del año siguiente
      const amount = r2(prima * pending / 12);
      const doc = textDoc('Póliza de seguro multirriesgo · recibo anual', `Prima anual: ${money(prima)} (exenta de IVA). Periodo de cobertura: del 1 de ${MONTHS[m - 1]} de ${y} al ${m === 1 ? '31 de diciembre' : `${[31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 2]} de ${MONTHS[m - 2]}`} de ${y + 1}. Pagada y contabilizada íntegramente en la cuenta 625 el 1 de ${MONTHS[m - 1]} de ${y}.`);
      const sol = { mainConcept: 'gastos_anticipados_480', lines: [line(['480'], 'D', amount, 'gastos_anticipados_480', 'Gastos anticipados'), line(['625'], 'H', amount, 'devengo', 'Primas de seguros')], extraConcepts: { '485': 'gastos_anticipados_480', '472': 'devengo', '572': 'devengo' } };
      return {
        title: `Periodificar el seguro (cierre ${y})`, brief: 'Ajuste por devengo de una prima anual.', context: `Estamos con el cierre del ejercicio ${y}. La póliza cubre meses de ${y + 1}.`,
        problem: `Registra a 31/12/${y} el ajuste de periodificación necesario.`, objectives: ['Aplicar el principio de devengo', 'Calcular los meses que corresponden al ejercicio siguiente'], constraints: ['Los seguros están exentos de IVA.'],
        documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['480', '625'] },
        explanation: { summary: `${pending} meses × ${money(prima)}/12 = ${money(amount)} → 480 a 625.`, procedure: [`La prima cubre 12 meses; ${13 - m} pertenecen a ${y} y ${pending} a ${y + 1}.`, `El gasto de ${y + 1} (${money(amount)}) no debe figurar en ${y}: se retira de la 625 y se activa en la 480.`, `El 1/1/${y + 1} se revierte el asiento (625 a 480).`], norma: 'Marco conceptual del PGC: principio de devengo · PGC 2007 (cuentas 480 y 625).' },
        priority: 'media', origin: { kind: 'email', from: 'mentor', subject: 'Ajustes de cierre — seguro', body: 'Te paso el seguro multirriesgo para que hagas su periodificación de cierre. Piensa en qué parte del gasto es realmente de este año.\n\n{mentor.first}' },
        onFail: { kind: 'mentor_review' },
      };
    }
    const months = rng.int(3, 6), startM = 13 - rng.int(1, Math.min(2, months - 1)); // empieza en nov o dic
    const rent = rng.money(450, 1200, 10);
    const total = r2(rent * months);
    const inY = 13 - startM;
    const amount = r2(rent * (months - inY));
    const doc = textDoc('Contrato de subarriendo de espacio de almacén', `Subarrendamos una zona del almacén a una empresa vecina por ${money(rent)} al mes. El arrendatario pagó por adelantado ${months} meses (${money(total)} + IVA) desde el 1 de ${MONTHS[startM - 1]} de ${y}; se contabilizó todo como ingreso en la 752.`);
    const sol = { mainConcept: 'ingresos_anticipados_485', lines: [line(['752'], 'D', amount, 'devengo', 'Ingresos por arrendamientos'), line(['485'], 'H', amount, 'ingresos_anticipados_485', 'Ingresos anticipados')], extraConcepts: { '480': 'ingresos_anticipados_485', '477': 'devengo' } };
    return {
      title: `Periodificar ingresos de subarriendo (cierre ${y})`, brief: 'Ingreso cobrado por adelantado que corresponde al año siguiente.', context: `Cierre de ${y}.`, problem: 'Registra el ajuste de periodificación a 31 de diciembre.', objectives: ['Imputar a cada ejercicio sus ingresos'], constraints: ['El IVA ya se devengó al cobrar: no se toca.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['752', '485'] },
      explanation: { summary: `${months - inY} meses × ${money(rent)} = ${money(amount)} → 752 a 485.`, procedure: [`De los ${months} meses cobrados, ${inY} son de ${y} y ${months - inY} de ${y + 1}.`, 'La parte de ingresos del año siguiente se retira de la 752 y se lleva a la 485 Ingresos anticipados (pasivo).'], norma: 'Principio de devengo · PGC 2007 (cuenta 485).' },
      priority: 'media', origin: { kind: 'assign', from: 'mentor' },
    };
  },
};

export const amortizacion = {
  id: 'cont_amortizacion', profession: 'contabilidad', skill: 'amortizacion', format: 'journal', difficulty: [2, 4], weight: 2,
  concepts: ['amortizacion_calculo', 'amortizacion_cuentas', 'amortizacion_prorrata'],
  title: 'Dotación a la amortización', estimate: 20, department: 'Contabilidad',
  generate(rng, ctx) {
    const y = ctx.date.getUTCFullYear() - (ctx.date.getUTCMonth() < 3 ? 1 : 0);
    const el = rng.pick([{ n: 'Servidor y 6 equipos informáticos', acc: '2817', life: 4, rv: 0 }, { n: 'Mobiliario de las nuevas oficinas', acc: '2816', life: 10, rv: 0.05 }, { n: 'Furgoneta frigorífica de reparto', acc: '2818', life: 6, rv: 0.12 }]);
    const cost = rng.money(8000, 48000, 10);
    const rv = r2(cost * el.rv);
    const m = rng.int(2, 11);
    const annual = r2((cost - rv) / el.life);
    const amount = r2(annual * (13 - m) / 12);
    const doc = textDoc('Ficha de inmovilizado', `Elemento: ${el.n}. Precio de adquisición: ${money(cost)}. Valor residual estimado: ${money(rv)}. Vida útil: ${el.life} años. Método: lineal. Puesta en funcionamiento: 1 de ${MONTHS[m - 1]} de ${y}. Sin amortizaciones previas.`);
    const sol = { mainConcept: 'amortizacion_cuentas', lines: [line(['681'], 'D', amount, 'amortizacion_calculo', 'Amortización del inmovilizado material', { amountConcept: amount !== annual ? 'amortizacion_prorrata' : 'amortizacion_calculo' }), line([el.acc, '281'], 'H', amount, 'amortizacion_cuentas', 'Amortización acumulada del inmovilizado material', { amountConcept: 'amortizacion_prorrata' })], extraConcepts: { '217': 'amortizacion_cuentas', '216': 'amortizacion_cuentas', '218': 'amortizacion_cuentas', '680': 'amortizacion_cuentas' } };
    return {
      title: `Amortización ${el.n.toLowerCase()} (${y})`, brief: 'Calcular y registrar la dotación anual con prorrateo.', context: `Cierre ${y}: el elemento entró en funcionamiento durante el año.`, problem: `Registra la dotación a la amortización del ejercicio ${y}.`,
      objectives: ['Base amortizable', 'Cuota anual lineal', 'Prorrateo por meses de uso'], constraints: ['Se amortiza desde la puesta en funcionamiento.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['681', el.acc] },
      explanation: { summary: `(${money(cost)} − ${money(rv)}) / ${el.life} = ${money(annual)} anuales × ${13 - m}/12 = ${money(amount)}.`, procedure: ['Base amortizable = precio de adquisición − valor residual.', 'Cuota anual = base / vida útil.', `Solo ha funcionado ${13 - m} meses en ${y}: prorratea.`, `681 al debe y ${el.acc} (amortización acumulada) al haber. Nunca se abona directamente la cuenta del activo.`], norma: 'PGC 2007, NRV 2ª y 3ª (inmovilizado material) · tablas de coeficientes de la Ley 27/2014, art. 12 (límites fiscales).' },
      priority: 'media', origin: { kind: 'email', from: 'mentor', subject: 'Amortizaciones de cierre', body: 'Necesito la dotación del elemento que te adjunto. Cuidado con la fecha de puesta en funcionamiento.\n\n{mentor.first}' },
      onFail: { kind: 'mentor_review' },
    };
  },
};

export const dudosoCobro = {
  id: 'cont_dudoso_cobro', profession: 'contabilidad', skill: 'cierre', format: 'journal', difficulty: [3, 5], weight: 1, minLevel: 2,
  concepts: ['clientes_dudoso_cobro', 'deterioro_creditos'],
  title: 'Cliente de dudoso cobro', estimate: 22, department: 'Contabilidad',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const debt = rng.money(2400, 14000, 0.01);
    const doc = textDoc('Situación del cliente', `${cli.name} nos debe ${money(debt)} (IVA incluido) de facturas vencidas hace más de seis meses. Ha sido declarado en concurso de acreedores y el administrador concursal ha reconocido el crédito. La dirección estima que no se cobrará nada. Se aplica el sistema de estimación individualizada.`);
    const sol = { mainConcept: 'clientes_dudoso_cobro', lines: [line(['436'], 'D', debt, 'clientes_dudoso_cobro', 'Clientes de dudoso cobro'), line(['430'], 'H', debt, 'clientes_dudoso_cobro', 'Clientes'), line(['694'], 'D', debt, 'deterioro_creditos', 'Pérdidas por deterioro de créditos'), line(['490'], 'H', debt, 'deterioro_creditos', 'Deterioro de valor de créditos', { partial: { '436': { factor: 0.3, concept: 'deterioro_creditos', note: 'El deterioro se refleja en una cuenta correctora (490), no minorando directamente la 436.' } } })], extraConcepts: { '650': 'deterioro_creditos', '477': 'clientes_dudoso_cobro' } };
    return {
      title: `Deterioro del crédito de ${cli.name.split(',')[0]}`, brief: 'Reclasificar y deteriorar un saldo de cliente en concurso.', context: 'Revisión de saldos de clientes previa al cierre.', problem: 'Registra la reclasificación del cliente y el deterioro de valor del crédito.',
      objectives: ['Reclasificar a dudoso cobro', 'Reconocer la pérdida por deterioro'], constraints: ['El crédito aún no es definitivamente incobrable (el concurso sigue abierto).'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['436', '430', '694', '490'] },
      explanation: { summary: `436 a 430 y 694 a 490 por ${money(debt)}.`, procedure: ['Primero se reclasifica el saldo a la 436 (dudoso cobro).', 'Después se dota el deterioro: 694 (gasto) contra 490 (correctora).', 'La 650 solo se usa cuando la pérdida es definitiva (incobrable).', 'Fiscalmente, el concurso permite además modificar la base imponible del IVA (art. 80 LIVA), con requisitos y plazos propios.'], norma: 'PGC 2007, NRV 9ª · Ley 27/2014, art. 13.1 · Ley 37/1992, art. 80.Tres.' },
      priority: 'media', origin: { kind: 'email', from: 'cfo', subject: 'Saldo de cliente en concurso', body: '{me.first}, revisa el saldo del cliente en concurso y deja registrado el deterioro antes del cierre.\n\n{cfo.first}' },
      onFail: { kind: 'boss_meeting' },
    };
  },
};

export const regularizacion = {
  id: 'cont_regularizacion', profession: 'contabilidad', skill: 'cierre', format: 'form', difficulty: [3, 5], weight: 1, minLevel: 3,
  concepts: ['regularizacion_129', 'cierre_resultado'],
  title: 'Regularización y resultado del ejercicio', estimate: 25, department: 'Contabilidad',
  generate(rng, ctx) {
    const g = { '600': rng.money(900000, 1500000, 10), '621': rng.money(40000, 70000, 10), '628': rng.money(30000, 60000, 10), '640': rng.money(380000, 520000, 10), '642': rng.money(110000, 160000, 10), '662': rng.money(8000, 22000, 10), '681': rng.money(30000, 60000, 10) };
    const vi = rng.money(-30000, 25000, 10); // variación existencias (610 o 710 según signo)
    const i = { '700': 0, '752': rng.money(4000, 12000, 10), '769': rng.money(200, 1500, 10) };
    const gastos = r2(Object.values(g).reduce((a, b) => a + b, 0) + (vi < 0 ? -vi : 0));
    const target = rng.money(-40000, 160000, 10);
    i['700'] = r2(gastos + target - i['752'] - i['769'] - (vi > 0 ? vi : 0));
    const ingresos = r2(i['700'] + i['752'] + i['769'] + (vi > 0 ? vi : 0));
    const res = r2(ingresos - gastos);
    const rows = Object.entries(g).map(([k, v]) => [k, money(v), '']).concat(Object.entries(i).map(([k, v]) => [k, '', money(v)]));
    rows.push(vi < 0 ? ['610 Variación de existencias', money(-vi), ''] : ['610 Variación de existencias', '', money(vi)]);
    const doc = table('Balance de comprobación · saldos de los grupos 6 y 7 antes de la regularización', ['Cuenta', 'Saldo deudor', 'Saldo acreedor'], rows, { note: 'Sin impuesto sobre beneficios todavía (se calcula después).' });
    const fields = [
      { id: 'g', label: 'Total gastos (saldos deudores)', kind: 'number', answer: gastos, concept: 'regularizacion_129' },
      { id: 'i', label: 'Total ingresos (saldos acreedores)', kind: 'number', answer: ingresos, concept: 'regularizacion_129' },
      { id: 'r', label: 'Resultado antes de impuestos', kind: 'number', answer: res, concept: 'cierre_resultado' },
      { id: 'lado', label: 'En el asiento de regularización, la 129 queda…', kind: 'select', options: [{ id: 'H', label: 'Con saldo acreedor (beneficio)' }, { id: 'D', label: 'Con saldo deudor (pérdida)' }], answer: res >= 0 ? 'H' : 'D', concept: 'cierre_resultado' },
    ];
    return {
      title: 'Regularizar gastos e ingresos', brief: 'Determinar el resultado contable del ejercicio.', context: '{cfo} quiere el resultado provisional para la reunión con los socios.', problem: 'Calcula el resultado a partir de los saldos y determina el saldo de la 129.',
      objectives: ['Sumar correctamente grupos 6 y 7', 'Signo del resultado'], constraints: ['La variación de existencias puede ser deudora o acreedora.'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `Ingresos ${money(ingresos)} − gastos ${money(gastos)} = ${money(res)}.`, procedure: ['Se cargan todas las cuentas de ingresos (7) y se abonan todas las de gastos (6) contra la 129.', 'Si los ingresos superan a los gastos, la 129 queda con saldo acreedor (beneficio).', 'La 610 suma a gastos si su saldo es deudor y a ingresos si es acreedor.'], norma: 'PGC 2007 · Cuenta 129 Resultado del ejercicio.' },
      priority: 'alta', origin: { kind: 'email', from: 'cfo', subject: 'Resultado provisional', body: 'Necesito el resultado provisional antes de las 13:00.\n\n{cfo.first}' }, deadline: 780,
    };
  },
};

export const ratiosFinancieros = {
  id: 'cont_ratios', profession: 'contabilidad', skill: 'finanzas', format: 'form', difficulty: [3, 5], weight: 1, minLevel: 3,
  concepts: ['fondo_maniobra', 'ratio_liquidez', 'ratio_endeudamiento'],
  title: 'Análisis de solvencia para el banco', estimate: 25, department: 'Dirección financiera',
  generate(rng, ctx) {
    const anc = rng.money(800000, 1400000, 1000), ex = rng.money(150000, 300000, 1000), deud = rng.money(250000, 520000, 1000), tes = rng.money(30000, 180000, 1000);
    const pn = rng.money(600000, 1100000, 1000), pnc = rng.money(200000, 500000, 1000);
    const ac = ex + deud + tes; const total = anc + ac; const pc = total - pn - pnc;
    const fm = r2(ac - pc), liq = r2(ac / pc), end = r2((pnc + pc) / total);
    const doc = table('Balance de situación resumido', ['Masa', 'Importe'], [['Activo no corriente', money(anc)], ['Existencias', money(ex)], ['Deudores comerciales', money(deud)], ['Tesorería', money(tes)], ['Patrimonio neto', money(pn)], ['Pasivo no corriente', money(pnc)], ['Pasivo corriente', money(pc)]]);
    const fields = [
      { id: 'fm', label: 'Fondo de maniobra (AC − PC)', kind: 'number', answer: fm, concept: 'fondo_maniobra', tolerance: 1 },
      { id: 'liq', label: 'Ratio de liquidez (AC / PC), 2 decimales', kind: 'number', answer: liq, concept: 'ratio_liquidez', tolerance: 0.011, unit: 'u' },
      { id: 'end', label: 'Ratio de endeudamiento (Pasivo total / Total PN+P), 2 decimales', kind: 'number', answer: end, concept: 'ratio_endeudamiento', tolerance: 0.011, unit: 'u' },
      { id: 'op', label: 'Conclusión para el banco', kind: 'select', options: [{ id: 'ok', label: 'Situación de liquidez holgada' }, { id: 'tens', label: 'Liquidez ajustada: vigilar pagos a corto plazo' }, { id: 'neg', label: 'Fondo de maniobra negativo: riesgo de suspensión de pagos' }], answers: [fm < 0 ? 'neg' : liq < 1.3 ? 'tens' : 'ok'].concat(liq >= 1.25 && liq <= 1.35 ? ['ok', 'tens'] : []), concept: 'ratio_liquidez', weight: 0.5 },
    ];
    return {
      title: 'Ratios de solvencia y liquidez', brief: 'Preparar ratios para la renovación de la póliza de crédito.', context: 'El banco pide indicadores de solvencia para renovar la póliza de crédito.', problem: 'Calcula los indicadores y emite una conclusión.',
      objectives: ['Fondo de maniobra', 'Liquidez general', 'Endeudamiento', 'Interpretación'], constraints: ['Usa 2 decimales en las ratios.'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `FM ${money(fm)} · liquidez ${liq} · endeudamiento ${end}.`, procedure: ['Activo corriente = existencias + deudores + tesorería.', 'Fondo de maniobra = AC − PC: si es positivo, el activo corriente financia el pasivo corriente.', 'Liquidez = AC/PC (orientativamente, 1,5-2 se considera cómodo según sector).', 'Endeudamiento = (PNC + PC) / total patrimonio neto y pasivo.'], norma: 'Análisis de estados financieros (referencias orientativas; dependen del sector).' },
      priority: 'media', origin: { kind: 'email', from: 'cfo', subject: 'Ratios para el banco', body: 'Prepárame los ratios de liquidez y solvencia del balance adjunto. El banco los pide para la renovación de la póliza.\n\n{cfo.first}' },
    };
  },
};
