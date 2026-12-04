// Plantillas de habilidades transversales (aparecen en todas las profesiones y en la Academia).
import { r2, money, table, textDoc } from '../helpers.js';

export const clienteEnfadado = {
  id: 'tr_cliente_enfadado', profession: '*', skill: 'atencion_cliente', format: 'decision', difficulty: [1, 4], weight: 2,
  concepts: ['atencion_cliente_escucha'], title: 'Cliente enfadado al teléfono', estimate: 10, department: 'Atención al cliente',
  generate(rng, ctx) {
    const cli = rng.pick(ctx.parties.clients);
    const amount = rng.money(800, 4200, 0.01);
    return {
      title: `Llamada de ${cli.contact}`, brief: 'Un cliente reclama un cargo que considera duplicado.', context: `${cli.contact}, de ${cli.name}, llama muy alterado/a: dice que le hemos cobrado dos veces una factura de ${money(amount)} y amenaza con dejar de trabajar con nosotros.`,
      problem: '¿Cómo gestionas la llamada?', objectives: ['Desescalar', 'Obtener datos', 'Comprometer una respuesta realista'], constraints: ['No puedes comprobarlo al instante: el sistema tarda en cargar los cobros.'], documents: [],
      exercise: { format: 'decision', concept: 'atencion_cliente_escucha', options: [
        { id: 'a', text: 'Le escucho sin interrumpir, reconozco la molestia, le pido número de factura y fecha de los cargos, y me comprometo a darle respuesta hoy antes de las 14:00 por correo.', score: 1, feedback: 'Escucha activa, recogida de datos y compromiso concreto y realista.' },
        { id: 'b', text: 'Le digo que es imposible que hayamos cobrado dos veces porque nuestro sistema no se equivoca.', score: 0.1, severity: 2, concept: 'atencion_cliente_escucha', feedback: 'Negar sin comprobar escala el conflicto y daña la confianza.' },
        { id: 'c', text: 'Le pido disculpas y le prometo devolverle el importe hoy mismo.', score: 0.35, severity: 2, concept: 'atencion_cliente_escucha', feedback: 'Prometer una devolución sin verificar puede generar un perjuicio y un compromiso que no puedes cumplir.' },
        { id: 'd', text: 'Le pido que lo envíe todo por escrito al correo de administración y cuelgo.', score: 0.4, severity: 1, concept: 'atencion_cliente_escucha', feedback: 'Pedir la información por escrito es razonable, pero sin escuchar ni comprometer un plazo, el cliente se siente ignorado.' },
        { id: 'e', text: 'Le escucho, le explico que lo compruebo con tesorería y le pido que me envíe el extracto donde ve el doble cargo para verificarlo; le llamo yo en cuanto lo tenga.', score: 0.9, feedback: 'Buena gestión: escucha, verificación y seguimiento activo.' },
      ] },
      explanation: { summary: 'Escuchar, reconocer, recoger datos, verificar y comprometer un plazo realista.', procedure: ['Deja que el cliente termine.', 'Reconoce la molestia sin admitir culpa aún.', 'Pide datos concretos (factura, fechas, importes).', 'Comprométete a un plazo que puedas cumplir y cúmplelo.'], norma: 'Buenas prácticas de atención al cliente.' },
      priority: 'alta', origin: { kind: 'call', from: cli },
      effects: { a: { relation: { [cli.id]: 6 } }, e: { relation: { [cli.id]: 5 } }, b: { relation: { [cli.id]: -12 }, pending: 'cliente_queja_formal' }, c: { relation: { [cli.id]: 2 }, flag: 'promesa_devolucion' }, d: { relation: { [cli.id]: -6 } } },
    };
  },
};

export const conflictoCompaneros = {
  id: 'tr_conflicto_companeros', profession: '*', skill: 'conflictos', format: 'decision', difficulty: [2, 5], weight: 1,
  concepts: ['conflictos_mediacion'], title: 'Tensión entre compañeros', estimate: 10, department: 'Equipo',
  generate(rng, ctx) {
    return {
      title: 'Discusión en la oficina', brief: '{peer.first} y {peer2.first} discuten por un error en facturación.', context: '{peer} acusa en voz alta a {peer2} de haber emitido mal varias facturas que ahora ella tiene que corregir. {peer2.first} responde que nadie le explicó el procedimiento. El resto del equipo os mira.',
      problem: 'Estás al lado. ¿Qué haces?', objectives: ['Rebajar la tensión', 'Centrarse en el problema, no en las personas', 'Evitar que se repita'], constraints: ['No eres su responsable.'], documents: [],
      exercise: { format: 'decision', concept: 'conflictos_mediacion', options: [
        { id: 'a', text: 'Propongo calmadamente seguir la conversación en la sala pequeña, y allí ayudo a concretar qué facturas fallan y qué paso del procedimiento no estaba claro. Sugiero contárselo después a {boss.first} para documentarlo.', score: 1, feedback: 'Sacas el conflicto del espacio público, te centras en hechos y propones una mejora del proceso.' },
        { id: 'b', text: 'Me pongo de parte de {peer.first}: los errores de {peer2.first} son constantes.', score: 0.1, severity: 2, concept: 'conflictos_mediacion', feedback: 'Tomar partido públicamente polariza y deteriora el clima del equipo.' },
        { id: 'c', text: 'Me pongo los auriculares: no es asunto mío.', score: 0.3, severity: 1, concept: 'conflictos_mediacion', feedback: 'No intervenir es comprensible, pero ignorar un conflicto visible suele hacerlo crecer.' },
        { id: 'd', text: 'Voy directamente a contárselo a {boss.first} para que intervenga.', score: 0.6, concept: 'conflictos_mediacion', feedback: 'Escalar puede ser necesario, pero sin intentar antes rebajar la tensión puede vivirse como una delación.' },
      ] },
      explanation: { summary: 'Separar personas y problema, sacar la discusión del espacio público y orientar a una solución de proceso.', procedure: ['Interrumpe la escalada con calma.', 'Traslada la conversación a un lugar privado.', 'Céntrate en hechos verificables.', 'Propón una mejora del proceso y su comunicación al responsable.'], norma: 'Técnicas de mediación y resolución de conflictos.' },
      priority: 'media', origin: { kind: 'event' },
      effects: { a: { relation: { peer: 4, peer2: 6, boss: 3 }, stat: 'helpedColleagues' }, b: { relation: { peer: 3, peer2: -12 } }, c: { relation: { peer: -2, peer2: -2 } }, d: { relation: { peer: -2, peer2: -4, boss: 2 } } },
    };
  },
};

export const negociacionAplazamiento = {
  id: 'tr_negociacion_aplazamiento', profession: '*', skill: 'negociacion', format: 'decision', difficulty: [2, 5], weight: 1,
  concepts: ['negociacion_propuesta'], title: 'Negociar un aplazamiento de pago', estimate: 15, department: 'Tesorería',
  generate(rng, ctx) {
    const sup = rng.pick(ctx.parties.suppliers.slice(0, 6));
    const debt = rng.money(12000, 26000, 100);
    return {
      title: `Negociar con ${sup.name.split(',')[0]}`, brief: 'Hay que pedir más plazo a un proveedor clave sin perder el suministro.', context: `Debemos a ${sup.name} ${money(debt)} con vencimiento esta semana. {cfo.first} te pide que negocies un aplazamiento: un cliente grande ha retrasado su pago 30 días.`,
      problem: `¿Qué propuesta haces a ${sup.contact}?`, objectives: ['Conseguir liquidez', 'Mantener la confianza del proveedor', 'Comprometer solo lo que se puede cumplir'], constraints: ['Dentro de 30 días se espera el cobro del cliente.'], documents: [],
      exercise: { format: 'decision', concept: 'negociacion_propuesta', options: [
        { id: 'a', text: `Explico la situación con transparencia y propongo pagar hoy el 30 % y el resto en 30 días, con un compromiso por escrito.`, score: 1, feedback: 'Propuesta concreta, con pago parcial que demuestra buena fe y un calendario realista.' },
        { id: 'b', text: 'Le digo que no podemos pagar y que ya le avisaremos.', score: 0.1, severity: 2, concept: 'negociacion_propuesta', feedback: 'Sin propuesta ni fecha, el proveedor percibe riesgo de impago y puede cortar el suministro.' },
        { id: 'c', text: 'Propongo pagar todo en 30 días y ofrezco a cambio aumentar los pedidos del próximo trimestre.', score: 0.75, feedback: 'Válida si de verdad podemos aumentar pedidos; cuidado con prometer lo que depende de otros departamentos.' },
        { id: 'd', text: 'Pido 90 días para ir sobrados de margen.', score: 0.3, severity: 1, concept: 'negociacion_propuesta', feedback: 'Pedir más de lo necesario sin justificarlo daña la credibilidad.' },
        { id: 'e', text: 'Propongo pagar en dos plazos (15 y 30 días) y ofrezco firmar pagarés con esos vencimientos.', score: 0.95, feedback: 'Buena alternativa: instrumentos de pago que dan seguridad al proveedor.' },
      ] },
      explanation: { summary: 'Transparencia + propuesta concreta + garantía o pago parcial + calendario realista.', procedure: ['Prepara tus datos (cuándo cobras, cuánto puedes pagar).', 'Explica el motivo sin dramatizar.', 'Ofrece una propuesta concreta con fechas y, si es posible, un pago parcial o garantía.', 'Formaliza el acuerdo por escrito.'], norma: 'Ley 3/2004 de morosidad (plazos máximos de pago entre empresas).' },
      priority: 'alta', origin: { kind: 'email', from: 'cfo', subject: 'Necesito que negocies un aplazamiento', body: `{me.first}, llama a ${sup.contact} y negocia un aplazamiento razonable. No quiero perder a este proveedor.\n\n{cfo.first}` },
      effects: { a: { relation: { [sup.id]: 5, cfo: 4 } }, e: { relation: { [sup.id]: 4, cfo: 4 } }, b: { relation: { [sup.id]: -12, cfo: -5 }, pending: 'proveedor_corta_suministro' }, c: { relation: { [sup.id]: 6, sales: -3 } }, d: { relation: { [sup.id]: -6 } } },
    };
  },
};

export const priorizarAgenda = {
  id: 'tr_priorizar_agenda', profession: '*', skill: 'gestion_tiempo', format: 'order', difficulty: [1, 4], weight: 1,
  concepts: ['priorizacion_urgente_importante'], title: 'Organizar la mañana', estimate: 8, department: 'Organización',
  generate(rng, ctx) {
    const items = [
      { id: 'tgss', text: 'Confirmar el cargo de los seguros sociales que vence hoy' },
      { id: 'jefa', text: 'Preparar los datos que {boss.first} necesita para su reunión de las 12:00' },
      { id: 'archivo', text: 'Archivar las facturas escaneadas de la semana pasada' },
      { id: 'curso', text: 'Ver el webinar opcional sobre novedades del ERP' },
      { id: 'cliente', text: 'Responder a un cliente que pregunta por un abono (sin plazo)' },
      { id: 'mails', text: 'Ordenar la bandeja de entrada y borrar boletines' },
    ];
    const C = (before, after, why) => ({ before, after, why, concept: 'priorizacion_urgente_importante' });
    return {
      title: 'Ordena tus prioridades', brief: 'Decidir en qué orden atender las tareas de la mañana.', context: 'Son las 9:00 y tienes seis cosas pendientes.', problem: 'Ordena las tareas de primera a última.',
      objectives: ['Urgente e importante primero', 'Lo importante no urgente antes que lo trivial'], constraints: [], documents: [],
      exercise: { format: 'order', items: rng.shuffle(items), solution: { constraints: [
        C('tgss', 'archivo', 'Un vencimiento con la Seguridad Social hoy va antes que archivar.'), C('tgss', 'curso', 'Un vencimiento legal hoy va antes que formación opcional.'), C('jefa', 'archivo', 'Lo que necesita tu responsable para una reunión de hoy va antes que archivar.'),
        C('jefa', 'mails', 'Ordenar el correo puede esperar; los datos para la reunión no.'), C('cliente', 'mails', 'Responder a un cliente es más importante que ordenar la bandeja.'), C('cliente', 'curso', 'Atender a un cliente es más importante que un webinar opcional.'),
        C('tgss', 'cliente', 'Primero lo que vence hoy con consecuencias legales.'), C('archivo', 'curso', 'Mejor dejar lo opcional para el final.'),
      ] } },
      explanation: { summary: 'Seguros sociales → datos para la reunión → cliente → archivo → bandeja/webinar.', procedure: ['Urgente e importante (vencimientos legales, peticiones con hora) primero.', 'Importante no urgente (clientes) después.', 'Rutinario (archivo, correo) y opcional al final o en huecos.'], norma: 'Matriz de Eisenhower · gestión del tiempo.' },
      priority: 'media', origin: { kind: 'assign', from: 'self' },
    };
  },
};

export const excelFormulas = {
  id: 'tr_excel_formulas', profession: '*', skill: 'excel', format: 'form', difficulty: [1, 4], weight: 1,
  concepts: ['excel_funciones', 'excel_redondeo'], title: 'Hoja de cálculo de vencimientos', estimate: 15, department: 'Herramientas',
  generate(rng, ctx) {
    const rows = ctx.parties.clients.slice(0, 5).map((c, i) => [c.name.split(',')[0], rng.pick(['Vencido', 'Al día']), rng.money(400, 5000, 0.01)]);
    const vencido = r2(rows.filter((r) => r[1] === 'Vencido').reduce((s, r) => s + r[2], 0));
    if (!vencido) { rows[0][1] = 'Vencido'; }
    const v2 = r2(rows.filter((r) => r[1] === 'Vencido').reduce((s, r) => s + r[2], 0));
    const base = rows[2][2];
    const doc = table('Hoja «Saldos» (A: cliente · B: estado · C: saldo)', ['Fila', 'A', 'B', 'C'], rows.map((r, i) => [i + 2, r[0], r[1], money(r[2])]));
    const fields = [
      { id: 'f1', label: 'Fórmula para sumar los saldos vencidos de C2:C6', kind: 'select', options: [{ id: 'a', label: '=SUMAR.SI(B2:B6;"Vencido";C2:C6)' }, { id: 'b', label: '=SUMA(C2:C6;"Vencido")' }, { id: 'c', label: '=CONTAR.SI(B2:B6;"Vencido")' }, { id: 'd', label: '=BUSCARV("Vencido";B2:C6;2;FALSO)' }], answer: 'a', concept: 'excel_funciones' },
      { id: 'r1', label: 'Resultado de esa fórmula', kind: 'number', answer: v2, concept: 'excel_funciones' },
      { id: 'f2', label: 'Fórmula para calcular el IVA del 21 % de C4 redondeado a céntimos', kind: 'select', options: [{ id: 'a', label: '=C4*21%' }, { id: 'b', label: '=REDONDEAR(C4*21%;2)' }, { id: 'c', label: '=ENTERO(C4*0,21)' }, { id: 'd', label: '=C4+21%' }], answer: 'b', concept: 'excel_redondeo' },
      { id: 'r2', label: 'Resultado de esa fórmula', kind: 'number', answer: r2(base * 0.21), concept: 'excel_redondeo' },
    ];
    return {
      title: 'Fórmulas en la hoja de saldos', brief: 'Usar la función adecuada y calcular su resultado.', context: '{mentor.first} te pide automatizar el informe de saldos vencidos.', problem: 'Elige las fórmulas y calcula su resultado.', objectives: ['Elegir la función correcta', 'Redondear importes monetarios'], constraints: ['Excel en español (separador «;»).'],
      documents: [doc], exercise: { format: 'form', fields },
      explanation: { summary: `SUMAR.SI → ${money(v2)}; REDONDEAR(C4*21%;2) → ${money(r2(base * 0.21))}.`, procedure: ['SUMAR.SI(rango_criterio; criterio; rango_suma) suma solo las filas que cumplen la condición.', 'En importes monetarios redondea a 2 decimales con REDONDEAR para evitar descuadres de céntimos.'], norma: 'Funciones de Microsoft Excel / LibreOffice Calc.' },
      priority: 'baja', origin: { kind: 'assign', from: 'mentor' },
    };
  },
};

export const delegarEquipo = {
  id: 'tr_liderazgo_delegar', profession: '*', skill: 'liderazgo', format: 'decision', difficulty: [3, 5], weight: 1, minLevel: 3,
  concepts: ['liderazgo_delegacion'], title: 'Repartir el cierre en el equipo', estimate: 12, department: 'Dirección',
  generate(rng, ctx) {
    return {
      title: 'Organizar al equipo para el cierre', brief: 'Tienes que delegar tareas de cierre con plazos ajustados.', context: 'Ahora coordinas a {peer.first} (muy fiable pero saturada) y a {peer2.first} (rápido pero poco cuidadoso). Quedan tres días para el cierre: conciliaciones, amortizaciones y revisión de facturas pendientes.',
      problem: '¿Cómo repartes el trabajo?', objectives: ['Cumplir el plazo', 'Asegurar la calidad', 'Desarrollar al equipo'], constraints: [], documents: [],
      exercise: { format: 'decision', concept: 'liderazgo_delegacion', options: [
        { id: 'a', text: 'Reúno al equipo 15 minutos, explico prioridades y plazos, asigno a {peer2.first} la revisión de facturas con una checklist y un punto de control diario, a {peer.first} las conciliaciones, y yo asumo las amortizaciones.', score: 1, feedback: 'Delegación clara, adaptada a cada persona, con control y asumiendo tu parte.' },
        { id: 'b', text: 'Lo hago todo yo: así me aseguro de que está bien.', score: 0.2, severity: 2, concept: 'liderazgo_delegacion', feedback: 'No delegar te convierte en cuello de botella y no desarrolla al equipo.' },
        { id: 'c', text: 'Mando un correo repartiendo tareas a partes iguales y reviso todo el último día.', score: 0.45, concept: 'liderazgo_delegacion', feedback: 'Sin tener en cuenta las capacidades ni puntos de control intermedios, el riesgo de errores al final es alto.' },
        { id: 'd', text: 'Le doy todo lo urgente a {peer.first} porque es la más fiable.', score: 0.25, severity: 2, concept: 'liderazgo_delegacion', feedback: 'Sobrecargar a la persona más fiable provoca agotamiento y errores.' },
      ] },
      explanation: { summary: 'Delegar según capacidades, con instrucciones claras, puntos de control y asumiendo tu parte.', procedure: ['Define prioridades y criterios de calidad.', 'Asigna según capacidades y carga.', 'Establece puntos de control intermedios.', 'Da feedback y reconoce el trabajo.'], norma: 'Liderazgo situacional · delegación eficaz.' },
      priority: 'alta', origin: { kind: 'assign', from: 'boss' },
      effects: { a: { relation: { peer: 5, peer2: 5, boss: 4 } }, b: { relation: { boss: -2 } }, d: { relation: { peer: -8 } } },
    };
  },
};

export const informeDireccion = {
  id: 'tr_informe_direccion', profession: '*', skill: 'comunicacion', format: 'compose', difficulty: [2, 5], weight: 1,
  concepts: ['comunicacion_contenido', 'comunicacion_claridad'], title: 'Resumen ejecutivo para dirección', estimate: 18, department: 'Dirección',
  generate(rng, ctx) {
    const overdue = rng.money(48000, 120000, 100), top = rng.pick(ctx.parties.clients), topAmt = r2(overdue * rng.float(0.35, 0.55)), dso = rng.int(52, 78);
    const doc = table('Datos de cartera de clientes', ['Indicador', 'Valor'], [['Saldo vencido total', money(overdue)], [`De ello, ${top.name}`, money(topAmt)], ['Periodo medio de cobro', `${dso} días`], ['Objetivo de periodo medio de cobro', '45 días']]);
    return {
      title: 'Informe de morosidad para el director general', brief: 'Redactar un resumen breve, claro y con propuesta.', context: '{ceo} quiere un resumen de la situación de cobros para el comité de mañana.', problem: 'Redacta un correo-resumen ejecutivo.',
      objectives: ['Datos clave', 'Riesgo principal', 'Propuesta de acción'], constraints: ['Máximo 180 palabras: dirección no lee correos largos.'], documents: [doc],
      exercise: { format: 'compose', to: '{ceo}', subject: 'Situación de cobros', rubric: { minWords: 50, maxWords: 180, elements: [
        { label: 'Saldo vencido total', patterns: [String(Math.round(overdue)).slice(0, 2), 'vencid'], weight: 1 },
        { label: `Concentración en ${top.name.split(',')[0]}`, patterns: [top.name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')], weight: 1.5 },
        { label: 'Periodo medio de cobro frente al objetivo', patterns: [String(dso), 'periodo medio', 'dias de cobro', 'pmc', 'dso'], weight: 1 },
        { label: 'Propuesta concreta de acción', patterns: ['propong', 'recomend', 'sugier', 'plan', 'reclamar', 'reclamacion', 'limitar', 'riesgo'], weight: 1.5, concept: 'comunicacion_contenido' },
      ] } },
      explanation: { summary: 'Cifra clave, riesgo de concentración, comparación con objetivo y propuesta accionable, en pocas líneas.', procedure: ['Empieza por la conclusión.', 'Da solo las cifras que importan.', 'Señala el principal riesgo.', 'Cierra con una propuesta y lo que necesitas de dirección.'], norma: 'Comunicación ejecutiva (pirámide de Minto).' },
      priority: 'media', origin: { kind: 'email', from: 'ceo', subject: 'Cobros — para el comité', body: '{me.first}, mándame un resumen corto de cómo vamos de cobros. Lo leo en el coche antes del comité.\n\n{ceo.first}' },
    };
  },
};
