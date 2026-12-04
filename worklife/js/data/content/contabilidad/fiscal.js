// CONTABILIDAD · Fiscalidad y nóminas.
import { line, r2, ds, money, table, textDoc } from '../helpers.js';

function lastQuarter(date) {
  const m = date.getUTCMonth(), y = date.getUTCFullYear();
  const q = Math.floor(m / 3); // trimestre en curso (0..3)
  const pq = q === 0 ? 4 : q, py = q === 0 ? y - 1 : y;
  const deadline = pq === 4 ? `del 1 al 30 de enero de ${py + 1}` : `del 1 al 20 de ${['abril', 'julio', 'octubre'][pq - 1]} de ${py}`;
  const deadline111 = pq === 4 ? `del 1 al 20 de enero de ${py + 1}` : deadline;
  return { q: pq, y: py, label: `${pq}T ${py}`, deadline, deadline111 };
}

export const modelo303 = {
  id: 'cont_modelo_303', profession: 'contabilidad', skill: 'iva', format: 'form', difficulty: [2, 4], weight: 2,
  concepts: ['liquidacion_iva', 'iva_no_deducible', 'plazos_fiscales', 'cuenta_4750'],
  title: 'Preparar la liquidación trimestral de IVA (303)', estimate: 30, department: 'Contabilidad',
  generate(rng, ctx) {
    const lq = lastQuarter(ctx.date);
    const b4 = rng.money(40000, 120000, 10), b10 = rng.money(80000, 220000, 10), b21 = rng.money(9000, 30000, 10);
    const dev = r2(b4 * 0.04 + b10 * 0.10 + b21 * 0.21);
    const sop = rng.money(dev * 0.55, dev * (rng.chance(0.3) ? 1.15 : 0.92), 0.01);
    const nonDed = r2(rng.money(30, 140, 0.01));
    const ded = r2(sop - nonDed);
    const result = r2(dev - ded);
    const positive = result > 0;
    const doc = table(`Resumen libros registro de IVA · ${lq.label}`, ['Concepto', 'Base imponible', 'Cuota'], [
      ['Ventas al 4 %', money(b4), money(r2(b4 * 0.04))], ['Ventas al 10 %', money(b10), money(r2(b10 * 0.10))], ['Ventas al 21 %', money(b21), money(r2(b21 * 0.21))],
      ['IVA soportado según libro de facturas recibidas', '—', money(sop)],
      ['  de ello: tickets de restaurante sin factura completa (no identifican a la empresa)', '—', money(nonDed)],
    ], { note: 'Sin cuotas a compensar de periodos anteriores. No estamos en el SII ni en el REDEME.' });
    const fields = [
      { id: 'dev', label: 'Total cuota devengada', kind: 'number', answer: dev, concept: 'liquidacion_iva' },
      { id: 'ded', label: 'Total a deducir', kind: 'number', answer: ded, concept: 'iva_no_deducible' },
      { id: 'res', label: 'Resultado de la liquidación', kind: 'number', answer: result, concept: 'liquidacion_iva' },
      { id: 'tipo', label: 'Tipo de declaración', kind: 'select', options: [{ id: 'ingreso', label: 'A ingresar' }, { id: 'compensar', label: 'A compensar' }, { id: 'devolver', label: 'A devolver' }], answers: positive ? ['ingreso'] : lq.q === 4 ? ['devolver', 'compensar'] : ['compensar'], concept: 'liquidacion_iva' },
      { id: 'cuenta', label: 'Cuenta que recoge el resultado', kind: 'select', options: [{ id: '4750', label: '4750 H.P. acreedora por IVA' }, { id: '4700', label: '4700 H.P. deudora por IVA' }, { id: '472', label: '472 H.P. IVA soportado' }, { id: '4751', label: '4751 H.P. acreedora por retenciones' }], answers: positive ? ['4750'] : ['4700'], concept: 'cuenta_4750' },
      { id: 'plazo', label: 'Plazo de presentación', kind: 'select', options: [{ id: 'a', label: lq.deadline }, { id: 'b', label: 'Hasta el último día del mes siguiente al trimestre' }, { id: 'c', label: 'En los 25 días naturales siguientes a los 6 meses del cierre' }], answer: 'a', concept: 'plazos_fiscales', weight: 0.5 },
    ];
    return {
      title: `Modelo 303 del ${lq.label}`, brief: 'Calcular la liquidación de IVA a partir de los libros registro.',
      context: `Tomás Albiol, de la asesoría externa, presentará el 303 del ${lq.label}, pero quiere que se lo enviemos calculado y cuadrado con contabilidad.`,
      problem: 'Calcula la liquidación del trimestre y prepara los datos para el asiento de regularización del IVA.',
      objectives: ['Cuota devengada correcta', 'Excluir lo que no es deducible', 'Determinar el resultado y su tratamiento'], constraints: ['Solo es deducible el IVA soportado documentado con factura completa a nombre de la empresa.'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `Devengado ${money(dev)} − deducible ${money(ded)} = ${money(result)} (${positive ? 'a ingresar, 4750' : 'negativo, 4700'}).`, procedure: ['Suma las cuotas repercutidas por tipo (4 %, 10 % y 21 %).', `Del IVA soportado, resta lo no deducible (${money(nonDed)}): sin factura completa no hay derecho a deducir.`, 'Resultado = devengado − deducible.', positive ? 'Si sale a ingresar, el asiento de regularización salda 477 y 472 contra la 4750.' : 'Si sale negativo, la diferencia es un derecho frente a Hacienda (4700): a compensar en periodos siguientes, o a devolver si es el último periodo del año.', `Plazo: ${lq.deadline}.`], norma: 'Ley 37/1992 del IVA, arts. 97 y 99 · RIVA art. 71 · Orden de aprobación del modelo 303.' },
      priority: 'alta', deadline: 'today', mandatory: true, origin: { kind: 'email', from: 'advisor', subject: `303 ${lq.label}`, body: 'Buenos días:\n\nPara presentar el 303 necesito la liquidación cuadrada con vuestra contabilidad. ¿Me la podéis enviar hoy?\n\nUn saludo,\nTomás Albiol\nAlbiol Assessors' },
      onFail: { kind: 'boss_meeting' },
    };
  },
};

export const nominaContable = {
  id: 'cont_nomina', profession: 'contabilidad', skill: 'nominas', format: 'journal', difficulty: [2, 4], weight: 2,
  concepts: ['nomina_640_642', 'seguridad_social_476', 'retencion_trabajo', 'remuneraciones_465'],
  title: 'Contabilizar las nóminas del mes', estimate: 25, department: 'Contabilidad',
  generate(rng, ctx) {
    const n = rng.int(6, 14);
    const bruto = rng.money(n * 1750, n * 2350, 0.01);
    const tTrab = 6.5, tEmp = rng.pick([31.9, 32.15, 32.4]), tIrpf = rng.pick([11.5, 12.8, 13.6, 14.2]);
    const ssT = r2(bruto * tTrab / 100), irpf = r2(bruto * tIrpf / 100), ssE = r2(bruto * tEmp / 100);
    const neto = r2(bruto - ssT - irpf);
    const doc = table(`Resumen de nóminas · departamento logístico (${n} trabajadores)`, ['Concepto', 'Dato facilitado por RRHH'], [
      ['Total devengado (salario bruto)', money(bruto)], ['Cotización a cargo del trabajador (CC, desempleo, FP y MEI)', `${tTrab.toLocaleString('es-ES')} % del bruto`],
      ['Retención IRPF media aplicada', `${tIrpf.toLocaleString('es-ES')} % del bruto`], ['Cotización a cargo de la empresa (incl. AT/EP, FOGASA, FP y MEI)', `${tEmp.toLocaleString('es-ES')} % del bruto`],
    ], { note: 'Para simplificar, la base de cotización coincide con el bruto (sin horas extra ni pagas prorrateadas). Las nóminas se pagarán el día 30.' });
    const sol = {
      mainConcept: 'nomina_640_642',
      lines: [line(['640'], 'D', bruto, 'nomina_640_642', 'Sueldos y salarios'), line(['642'], 'D', ssE, 'nomina_640_642', 'Seguridad Social a cargo de la empresa'), line(['476'], 'H', ssT + ssE, 'seguridad_social_476', 'Organismos de la Seguridad Social (trabajador + empresa)'), line(['4751'], 'H', irpf, 'retencion_trabajo', 'H.P. acreedora por retenciones'), line(['465'], 'H', neto, 'remuneraciones_465', 'Remuneraciones pendientes de pago', { partial: { '572': { factor: 0.6, concept: 'remuneraciones_465', note: 'Si la nómina se paga más tarde (día 30), el neto queda pendiente en la 465; la salida de banco se registra al pagar.' } } })],
      extraConcepts: { '473': 'retencion_trabajo', '4750': 'retencion_trabajo', '6420': 'nomina_640_642', '410': 'remuneraciones_465' },
    };
    return {
      title: 'Asiento de nóminas del mes', brief: 'Registrar el devengo de las nóminas a partir del resumen de RRHH.', context: `${'{hr}'} te envía el resumen de nóminas del mes para que contabilidad registre el gasto de personal.`,
      problem: 'Calcula las cuotas y registra el devengo de las nóminas (aún no se han pagado).', objectives: ['Gasto de personal y de Seguridad Social', 'Deudas con Seguridad Social y Hacienda', 'Neto pendiente de pago'], constraints: ['Redondea cada importe a céntimos.'],
      documents: [doc], exercise: { format: 'journal', solution: sol, suggested: ['640', '642', '476', '4751', '465'] },
      explanation: { summary: `640 ${money(bruto)} + 642 ${money(ssE)} = 476 ${money(ssT + ssE)} + 4751 ${money(irpf)} + 465 ${money(neto)}.`, procedure: [`Bruto → 640 (${money(bruto)}).`, `SS empresa ${tEmp} % → 642 (${money(ssE)}).`, `SS trabajador ${tTrab} % (${money(ssT)}) + SS empresa → deuda total con la Seguridad Social en la 476.`, `IRPF ${tIrpf} % → 4751 (${money(irpf)}), se ingresa con el 111.`, `Neto = bruto − SS trabajador − IRPF = ${money(neto)} → 465 hasta el pago.`], norma: 'PGC 2007 (cuentas 640, 642, 465, 476, 4751) · LGSS y Orden de cotización del ejercicio (tipos facilitados por RRHH).' },
      priority: 'alta', mandatory: true, origin: { kind: 'email', from: 'hr', subject: 'Resumen nóminas del mes — logística', body: 'Hola {me.first}:\n\nAdjunto el resumen de nóminas para que lo registréis. Los tipos son los que aplicamos este año; si veis algo raro, decídmelo antes del cierre.\n\nGracias,\n{hr.first}' },
      onFail: { kind: 'hr_detects' },
    };
  },
};

export const modelo111 = {
  id: 'cont_modelo_111', profession: 'contabilidad', skill: 'retenciones', format: 'form', difficulty: [2, 3], weight: 1,
  concepts: ['modelo_111', 'retencion_alquiler', 'plazos_fiscales'],
  title: 'Cuadrar el modelo 111', estimate: 20, department: 'Contabilidad',
  generate(rng, ctx) {
    const lq = lastQuarter(ctx.date);
    const wp = rng.int(18, 40), wBase = rng.money(wp * 5200, wp * 6600, 0.01), wRet = r2(wBase * rng.float(0.11, 0.15));
    const pp = rng.int(2, 6), pBase = rng.money(2400, 9600, 0.01), pRet = r2(pBase * 0.15);
    const rent = rng.money(5400, 15000, 0.01), rentRet = r2(rent * 0.19);
    const doc = table(`Saldo de la 4751 por origen · ${lq.label}`, ['Origen', 'Perceptores', 'Base', 'Retención'], [['Rendimientos del trabajo (nóminas)', wp, money(wBase), money(wRet)], ['Actividades profesionales (facturas con retención)', pp, money(pBase), money(pRet)], ['Arrendamiento de la nave', 1, money(rent), money(rentRet)]]);
    const fields = [
      { id: 'perc', label: 'Total perceptores del 111 (trabajo + actividades económicas)', kind: 'number', answer: wp + pp, tolerance: 0, unit: 'u', concept: 'modelo_111' },
      { id: 'ret', label: 'Total retenciones a ingresar en el 111', kind: 'number', answer: r2(wRet + pRet), concept: 'modelo_111' },
      { id: 'otro', label: '¿Dónde se declaran las retenciones del alquiler?', kind: 'select', options: [{ id: '115', label: 'Modelo 115' }, { id: '111', label: 'También en el 111' }, { id: '303', label: 'En el 303' }, { id: '190', label: 'Solo en el resumen anual 190' }], answer: '115', concept: 'retencion_alquiler' },
      { id: 'plazo', label: 'Plazo de presentación', kind: 'select', options: [{ id: 'a', label: lq.deadline111 }, { id: 'b', label: 'Hasta el 30 del mes siguiente' }, { id: 'c', label: 'En julio' }], answer: 'a', concept: 'plazos_fiscales', weight: 0.5 },
    ];
    return {
      title: `Modelo 111 del ${lq.label}`, brief: 'Preparar los totales de retenciones del trimestre.', context: 'La 4751 recoge retenciones de varios orígenes y la asesoría necesita los datos separados.',
      problem: 'Indica los datos del modelo 111 y separa lo que no va en él.', objectives: ['Perceptores y retenciones del 111', 'Distinguir 111 y 115'], constraints: [],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `111: ${wp + pp} perceptores y ${money(r2(wRet + pRet))}. El alquiler (${money(rentRet)}) va al 115.`, procedure: ['El 111 recoge retenciones de rendimientos del trabajo y de actividades económicas (profesionales).', 'Las retenciones sobre arrendamientos de inmuebles urbanos se declaran en el 115.', `Plazo trimestral: ${lq.deadline111}.`], norma: 'RIRPF art. 108 · Órdenes de aprobación de los modelos 111 y 115.' },
      priority: 'media', origin: { kind: 'email', from: 'advisor', subject: `Retenciones ${lq.label}`, body: 'Hola:\n\n¿Me pasáis los totales del 111 del trimestre? Recordad separar lo del alquiler.\n\nTomás' },
    };
  },
};

export const impuestoSociedades = {
  id: 'cont_impuesto_sociedades', profession: 'contabilidad', skill: 'fiscalidad', format: 'form', difficulty: [4, 5], weight: 1, minLevel: 4,
  concepts: ['ajustes_extracontables', 'cuota_is', 'pagos_cuenta_473'],
  title: 'Estimar el Impuesto sobre Sociedades', estimate: 35, department: 'Dirección financiera',
  generate(rng, ctx) {
    const rcai = rng.money(180000, 650000, 10);
    const multa = rng.money(600, 4800, 10), recargo = rng.money(150, 900, 0.01), donativo = rng.money(0, 1, 1) ? rng.money(1500, 6000, 100) : 0;
    const bi = r2(rcai + multa + recargo + donativo);
    const cuota = r2(bi * 0.25);
    const ded = donativo ? r2(donativo * 0.40) : 0;
    const liquida = r2(cuota - ded);
    const pagos = rng.money(liquida * 0.4, liquida * 0.7, 0.01), ret = rng.money(200, 1800, 0.01);
    const diff = r2(liquida - pagos - ret);
    const doc = table('Datos para el borrador del IS (ejercicio cerrado)', ['Concepto', 'Importe'], [['Resultado contable antes de impuestos', money(rcai)], ['Multa de tráfico de un camión (incluida en 678)', money(multa)], ['Recargo por presentación extemporánea de un modelo (631)', money(recargo)], ...(donativo ? [['Donativo a fundación acogida a la Ley 49/2002 (incluido en gastos)', money(donativo)]] : []), ['Pagos fraccionados realizados (modelo 202)', money(pagos)], ['Retenciones soportadas sobre intereses bancarios', money(ret)]], { note: 'Tipo general del 25 %. No hay bases negativas pendientes ni otras diferencias. La deducción por donativos es del 40 % de la cuantía donada (suponla aplicable íntegramente).' });
    const fields = [
      { id: 'bi', label: 'Base imponible', kind: 'number', answer: bi, concept: 'ajustes_extracontables', tolerance: 1 },
      { id: 'cuota', label: 'Cuota íntegra (25 %)', kind: 'number', answer: cuota, concept: 'cuota_is', tolerance: 1 },
      { id: 'liquida', label: 'Cuota líquida (tras deducciones)', kind: 'number', answer: liquida, concept: 'cuota_is', tolerance: 1 },
      { id: 'dif', label: 'Cuota diferencial (a ingresar / devolver)', kind: 'number', answer: diff, concept: 'pagos_cuenta_473', tolerance: 1 },
    ];
    return {
      title: 'Borrador del Impuesto sobre Sociedades', brief: 'Calcular base imponible y cuota diferencial.', context: '{cfo} quiere una estimación del IS para cerrar las cuentas anuales.', problem: 'Calcula la liquidación del Impuesto sobre Sociedades.',
      objectives: ['Ajustes extracontables', 'Cuota íntegra y líquida', 'Cuota diferencial'], constraints: ['Las multas, sanciones y recargos del período ejecutivo o por presentación extemporánea no son gasto fiscalmente deducible.', 'Los donativos no son deducibles en la base, pero generan deducción en cuota.'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `BI ${money(bi)} → cuota íntegra ${money(cuota)} → líquida ${money(liquida)} → diferencial ${money(diff)}.`, procedure: ['Parte del resultado contable antes de impuestos.', 'Suma como ajustes positivos multas, recargos y donativos (no deducibles en base).', 'Cuota íntegra = BI × 25 %.', 'Resta deducciones (donativos 40 %; 50 % si es recurrente) para obtener la cuota líquida.', 'Resta pagos fraccionados y retenciones (473) para obtener la cuota diferencial.'], norma: 'Ley 27/2014 del IS, arts. 10, 15, 29 y 41 · Ley 49/2002, art. 20.' },
      priority: 'alta', origin: { kind: 'email', from: 'cfo', subject: 'Estimación IS', body: '{me.first}, necesito la estimación del IS para revisar el cierre con el consejo. Cifras exactas, por favor.\n\n{cfo.first}' },
      onFail: { kind: 'boss_meeting' },
    };
  },
};
