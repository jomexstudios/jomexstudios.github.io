// Contenido narrativo: correos de ambiente, peticiones que requieren respuesta, reuniones,
// conversaciones, incidencias y manejadores de acontecimientos pendientes (continuidad entre jornadas).

// Respuesta rápida estándar: varias opciones con distinta profesionalidad.
const Q = (id, text, score, extra = {}) => ({ id, text, score, ...extra });

export const AMBIENT_EMAILS = [
  { id: 'it_mantenimiento', from: { name: 'Soporte IT', title: 'Sistemas', id: 'int:it', hue: 210, initials: 'IT' }, subject: 'Parada programada del ERP el sábado', body: 'Hola a todos:\n\nEl sábado de 8:00 a 14:00 actualizaremos el ERP. Guardad vuestro trabajo el viernes antes de salir.\n\nGracias,\nSoporte IT', priority: 'baja' },
  { id: 'rrhh_prl', from: 'hr', subject: 'Recordatorio: formación en prevención de riesgos', body: 'Os recuerdo que la formación online de PRL debe completarse antes de fin de mes. Es obligatoria.\n\n{hr.first}', priority: 'baja' },
  { id: 'boletin', from: { name: 'Boletín Fiscal Semanal', title: 'Newsletter', id: 'ext:news', hue: 40, initials: 'BF' }, subject: 'Novedades fiscales de la semana', body: 'Resumen de novedades normativas, consultas vinculantes de la DGT y calendario del contribuyente. (Boletín informativo: no requiere acción.)', priority: 'baja' },
  { id: 'comida', from: 'peer2', subject: 'Comida del viernes 🍕', body: '¡Buenas! El viernes comemos todos juntos por el cumple de {peer.first}. ¿Te apuntas?\n\n{peer2.first}', priority: 'baja', reply: { options: [Q('si', '¡Claro, contad conmigo!', 1, { effects: { relation: { peer2: 3, peer: 3 } } }), Q('no', 'Este viernes no puedo, ¡pasadlo bien!', 0.9, { effects: { relation: { peer2: 1 } } })] } },
];

export const PHISHING = {
  id: 'phishing', from: { name: 'Banco Mediterráneo Empresas', title: 'notificaciones@bancomediterraneo-seguridad.co', id: 'ext:phish', hue: 0, initials: 'BM' }, subject: 'Acción requerida: verifique sus credenciales en 24 h',
  body: 'Estimado cliente:\n\nHemos detectado un acceso inusual. Para evitar el bloqueo de su banca de empresas, verifique sus credenciales en el siguiente enlace antes de 24 horas.\n\n[Verificar ahora]\n\nDepartamento de Seguridad', priority: 'alta', phishing: true,
  reply: { prompt: 'Este correo parece urgente. ¿Qué haces?', options: [
    Q('report', 'Reportarlo a IT como phishing y no abrir el enlace', 1, { feedback: 'Correcto: dominio sospechoso, urgencia artificial y petición de credenciales.' }),
    Q('click', 'Abrir el enlace y verificar las credenciales', 0, { feedback: 'Es un intento de phishing: el dominio no es el del banco. Nunca introduzcas credenciales desde un enlace de correo.', concept: 'proteccion_datos', severity: 3, effects: { relation: { boss: -6 }, pending: 'phishing_incidente' } }),
    Q('ignore', 'Borrarlo sin más', 0.6, { feedback: 'No caer está bien, pero reportarlo ayuda a proteger al resto de la empresa.' }),
  ] },
};

// Peticiones que requieren respuesta (con opciones rápidas o redacción libre).
export const REQUEST_EMAILS = [
  { id: 'peer_ayuda', from: 'peer', subject: '¿Me echas un cable?', body: 'Hola {me.first}, estoy desbordada con los vencimientos de proveedores. ¿Podrías revisarme 20 minutos el listado de pagos? Si no puedes lo entiendo, ¿eh?\n\n{peer.first}', priority: 'media', requiresReply: true,
    reply: { options: [Q('si', 'Claro, en cuanto termine lo urgente te lo miro.', 1, { effects: { relation: { peer: 6 }, timeCost: 20, pending: 'peer_agradece', stat: 'helpedColleagues' } }), Q('luego', 'Hoy voy justo, pero mañana a primera hora te ayudo.', 0.85, { effects: { relation: { peer: 2 } } }), Q('no', 'No es mi trabajo, lo siento.', 0.2, { feedback: 'Negarse sin alternativa ni empatía deteriora la relación con el equipo.', concept: 'comunicacion_tono', effects: { relation: { peer: -8 } } })] } },
  { id: 'boss_quedarse', from: 'boss', subject: 'Hoy necesito un esfuerzo', body: '{me.first}, ¿podrías quedarte hoy hasta terminar lo del banco? Sé que no es lo habitual.\n\n{boss.first}', priority: 'media', requiresReply: true,
    reply: { options: [Q('si', 'Sin problema, me quedo hasta terminarlo.', 1, { effects: { relation: { boss: 5 }, overtime: true } }), Q('parcial', 'Hoy tengo un compromiso a las 18:00, pero llego temprano mañana y lo dejo cerrado antes de las 10.', 0.9, { effects: { relation: { boss: 2 } } }), Q('no', 'No, mi horario es el que es.', 0.4, { feedback: 'Puedes negarte, pero conviene ofrecer una alternativa.', concept: 'comunicacion_tono', effects: { relation: { boss: -5 } } })] } },
  { id: 'cliente_duplicado', from: 'client', subject: 'Copia de factura', body: 'Buenos días:\n\nNecesitamos un duplicado de la factura del mes pasado para nuestra auditoría. ¿Nos la podéis reenviar hoy?\n\nGracias,\n{party.contact}', priority: 'media', requiresReply: true,
    reply: { options: [Q('ok', 'Por supuesto, le adjunto copia de la factura. Quedo a su disposición.', 1, { effects: { relation: { party: 4 } } }), Q('manana', 'Se la enviaré mañana sin falta.', 0.7), Q('seco', 'Está en el portal de clientes.', 0.3, { feedback: 'Respuesta seca: aunque sea cierto, un cliente espera ayuda.', concept: 'atencion_cliente_escucha', effects: { relation: { party: -4 } } })] } },
  { id: 'proveedor_estado_pago', from: 'supplier', subject: '¿Cuándo nos pagáis?', body: 'Buenos días:\n\nTenemos pendiente de cobro una factura vencida hace 10 días. ¿Podéis indicarnos fecha prevista de pago?\n\nSaludos,\n{party.contact}', priority: 'alta', requiresReply: true,
    reply: { options: [Q('fecha', 'Lo reviso con tesorería y le confirmo hoy una fecha concreta de pago.', 1, { effects: { relation: { party: 3 } } }), Q('pronto', 'Se pagará pronto, no se preocupe.', 0.45, { feedback: 'Respuesta vaga: el proveedor necesita una fecha.', concept: 'comunicacion_contenido' }), Q('culpa', 'No es culpa nuestra, la factura llegó tarde.', 0.2, { feedback: 'Culpar sin verificar genera conflicto.', concept: 'comunicacion_tono', effects: { relation: { party: -6 } } })] } },
  { id: 'sales_presion', from: 'sales', subject: '¿Podéis dar de alta a un cliente sin papeles?', body: '{me.first}, tengo un cliente nuevo que quiere pedido hoy. No ha mandado CIF ni datos bancarios todavía. ¿Lo dais de alta igualmente y facturamos? ¡Es un pedidazo!\n\n{sales.first}', priority: 'alta', requiresReply: true,
    reply: { options: [Q('proc', 'Sin CIF no podemos emitir factura completa. Si me pasa hoy los datos, lo doy de alta en el momento. ¿Te ayudo a pedírselos?', 1, { effects: { relation: { sales: 1, boss: 3 } } }), Q('si', 'Vale, lo damos de alta y ya completaremos.', 0.2, { feedback: 'Facturar sin NIF del destinatario incumple el reglamento de facturación.', concept: 'requisitos_factura', severity: 2, effects: { relation: { sales: 5, boss: -5 } } }), Q('no', 'No.', 0.4, { feedback: 'Correcto en el fondo, pero sin explicación ni ayuda.', concept: 'comunicacion_tono', effects: { relation: { sales: -6 } } })] } },
];

export const MEETINGS = [
  { id: 'semanal', title: 'Reunión semanal del departamento', organizer: 'boss', duration: 30, at: [600, 690], attendees: ['boss', 'mentor', 'peer', 'peer2'], agenda: ['Estado de tareas', 'Vencimientos de la semana', 'Incidencias'],
    decision: { prompt: '{boss.first} te pregunta cómo vas con tus tareas. ¿Cómo respondes?', options: [
      Q('claro', 'Resumo lo terminado, lo pendiente con fechas y aviso de un riesgo que veo en un plazo.', 1, { feedback: 'Comunicación clara y proactiva.', effects: { relation: { boss: 4 } } }),
      Q('todo', '«Todo bien, sin problemas.»', 0.4, { feedback: 'Respuesta poco informativa: si hay riesgos, tu responsable debe conocerlos a tiempo.', concept: 'comunicacion_contenido' }),
      Q('quejas', 'Explico que tengo demasiado trabajo y que así es imposible.', 0.3, { feedback: 'Plantear la carga es legítimo, pero con datos y propuesta, no como queja.', concept: 'comunicacion_tono', effects: { relation: { boss: -3 } } }),
    ] } },
  { id: 'cierre', title: 'Comité de cierre mensual', organizer: 'cfo', duration: 45, at: [660, 780], minLevel: 2, attendees: ['cfo', 'boss', 'mentor'], agenda: ['Desviaciones', 'Ajustes de cierre', 'Calendario fiscal'],
    decision: { prompt: '{cfo.first} detecta una desviación del 12 % en gastos de transporte y te pide una explicación inmediata. No lo has analizado.', options: [
      Q('honesto', 'Reconozco que no lo he analizado aún y me comprometo a enviar el desglose hoy antes de las 16:00.', 1, { feedback: 'Honestidad y compromiso concreto.', effects: { relation: { cfo: 3 } } }),
      Q('inventar', 'Improviso una explicación sobre subidas de combustible.', 0.1, { feedback: 'Inventar datos ante dirección es muy grave: si luego no se sostiene, pierdes credibilidad.', concept: 'etica_gastos_personales', severity: 2, effects: { relation: { cfo: -8 } } }),
      Q('otro', 'Digo que eso lo lleva {peer.first}.', 0.25, { feedback: 'Desviar la responsabilidad deteriora la confianza del equipo.', concept: 'conflictos_mediacion', effects: { relation: { peer: -6, cfo: -3 } } }),
    ] } },
  { id: 'mentoria', title: 'Café de mentoría', organizer: 'mentor', duration: 20, at: [900, 960], attendees: ['mentor'], agenda: ['Dudas técnicas', 'Desarrollo profesional'], optional: true,
    decision: { prompt: '{mentor.first} te pregunta qué te está costando más. ¿Qué haces?', options: [
      Q('dudas', 'Le planteo con sinceridad los errores que he tenido y le pido que me explique el procedimiento.', 1, { feedback: 'Pedir ayuda con humildad acelera el aprendizaje.', effects: { relation: { mentor: 5 }, learn: true } }),
      Q('nada', 'Le digo que todo va perfecto.', 0.5, { feedback: 'Pierdes una oportunidad de aprender.', effects: { relation: { mentor: -1 } } }),
    ] } },
];

// Conversaciones breves con compañeros (chat). Cada una es un pequeño árbol.
export const CONVERSATIONS = [
  { id: 'cafe_lucia', with: 'peer', at: [620, 720], nodes: {
    start: { text: '¿Café? Necesito cinco minutos de desconexión… ¿qué tal llevas el día?', options: [{ text: 'Vamos, me viene bien. Voy algo liado/a, ¿y tú?', next: 'cafe', effects: { relation: { peer: 3 }, timeCost: 10 } }, { text: 'Ahora no puedo, ¿luego?', next: 'end_no', effects: { relation: { peer: 0 } } }] },
    cafe: { text: 'Entre tú y yo: {boss.first} está muy pendiente del cierre de este mes. Si te da tiempo, revisa dos veces las conciliaciones.', options: [{ text: 'Gracias por el aviso, lo tendré en cuenta.', next: 'end', effects: { relation: { peer: 2 }, flag: 'tip_conciliacion' } }] },
    end_no: { text: 'Sin problema, ¡ánimo!', options: [] }, end: { text: '😊', options: [] },
  } },
  { id: 'consejo_andres', with: 'mentor', at: [700, 900], nodes: {
    start: { text: 'Te veo concentrado/a. Una pregunta rápida para ti: si te cobran una comisión bancaria, ¿lleva IVA?', options: [{ text: 'No, los servicios financieros están exentos.', next: 'bien', effects: { relation: { mentor: 4 }, skill: { iva: 2 } } }, { text: 'Sí, el 21 %.', next: 'mal', effects: { relation: { mentor: 1 }, error: { concept: 'comisiones_exentas', detail: 'Pensabas que las comisiones bancarias llevan IVA.' } } }, { text: 'Ni idea, ¿por qué?', next: 'mal', effects: {} }] },
    bien: { text: 'Exacto. Mucha gente se equivoca. Sigue así.', options: [] },
    mal: { text: 'Pues no: están exentas por el artículo 20 de la Ley del IVA. Por eso nunca verás una 472 en un cargo de comisiones. Apúntatelo.', options: [] },
  } },
  { id: 'ruben_cubrir', with: 'peer2', at: [840, 960], nodes: {
    start: { text: 'Oye, ¿me cubres mañana? Si llama algún cliente por facturas, ¿les atiendes tú? Tengo médico a primera hora.', options: [{ text: 'Claro, déjame una nota con lo pendiente.', next: 'ok', effects: { relation: { peer2: 5 } } }, { text: 'Avísale a {boss.first} y organizadlo con ella; si me lo pide, sin problema.', next: 'proc', effects: { relation: { peer2: 1, boss: 1 } } }, { text: 'Uf, no puedo con más.', next: 'no', effects: { relation: { peer2: -3 } } }] },
    ok: { text: '¡Eres un sol! Te debo una.', options: [] }, proc: { text: 'Tienes razón, se lo digo.', options: [] }, no: { text: 'Vale, vale…', options: [] },
  } },
  { id: 'elena_pregunta', with: 'cfo', at: [700, 960], minLevel: 2, nodes: {
    start: { text: 'Una pregunta rápida: ¿qué fondo de maniobra tenemos aproximadamente?', options: [{ text: 'No lo tengo ahora; te lo calculo y te lo paso en 30 minutos.', next: 'ok', effects: { relation: { cfo: 2 }, timeCost: 15 } }, { text: 'Unos 200.000 €, creo.', next: 'mal', effects: { relation: { cfo: -3 } } }] },
    ok: { text: 'Perfecto. Prefiero un dato exacto a uno rápido.', options: [] }, mal: { text: '«Creo» no me sirve, {me.first}. Necesito cifras exactas.', options: [] },
  } },
];

// Incidencias inesperadas durante la jornada.
export const INCIDENTS = [
  { id: 'erp_caido', at: [600, 840], title: 'El ERP no responde', text: 'El sistema contable se ha caído. IT calcula 30-45 minutos.', options: [
    Q('offline', 'Aprovecho para tareas que no requieren el ERP (revisar documentación, redactar correos).', 1, { feedback: 'Buena gestión del tiempo ante imprevistos.', effects: { timeCost: 10 } }),
    Q('esperar', 'Espero a que vuelva.', 0.3, { feedback: 'Perder 40 minutos esperando es evitable.', concept: 'priorizacion_jornada', effects: { timeCost: 40 } }),
  ] },
  { id: 'llamada_proveedor', at: [660, 900], from: 'supplier', title: 'Llamada de un proveedor', text: '{party.contact} llama: dice que le hemos pagado una factura dos veces y quiere saber si devolver el dinero o compensarlo.', options: [
    Q('verificar', 'Le agradezco el aviso, compruebo los pagos y le confirmo por escrito cómo regularizarlo (compensar con la próxima factura).', 1, { feedback: 'Verificar y documentar la regularización.', effects: { relation: { party: 4 }, timeCost: 15 } }),
    Q('quedar', 'Le digo que se lo quede a cuenta de futuras facturas sin comprobar nada.', 0.3, { feedback: 'Sin verificar ni documentar, el saldo del proveedor quedará descuadrado.', concept: 'conciliacion_partidas', effects: { timeCost: 5 } }),
    Q('devolver', 'Le pido que lo devuelva hoy mismo por transferencia.', 0.7, { feedback: 'Válido, aunque conviene verificar antes el doble pago.', effects: { timeCost: 8 } }),
  ] },
  { id: 'jefa_urgente', at: [690, 870], from: 'boss', title: 'Petición urgente de tu responsable', text: '{boss.first} se acerca: «Necesito para dentro de una hora el saldo pendiente de cobro de nuestros tres mayores clientes. Es para dirección». Ya tienes tareas en marcha.', options: [
    Q('aceptar_rep', 'Acepto y reorganizo: aviso de que retraso una tarea de prioridad baja.', 1, { feedback: 'Repriorizar y comunicar el impacto es lo profesional.', effects: { relation: { boss: 3 }, timeCost: 35 } }),
    Q('aceptar_todo', 'Acepto sin decir nada y sigo con todo a la vez.', 0.55, { feedback: 'Aceptar sin valorar el impacto puede hacer que incumplas otros plazos.', effects: { relation: { boss: 2 }, timeCost: 35 } }),
    Q('rechazar', 'Le digo que no puedo, que voy a tope.', 0.25, { feedback: 'Rechazar una urgencia de dirección sin alternativa no es adecuado.', concept: 'priorizacion_jornada', effects: { relation: { boss: -6 } } }),
  ] },
  { id: 'cliente_presencial', at: [720, 960], from: 'client', title: 'Visita inesperada', text: '{party.contact} aparece en recepción y pide hablar con administración por una factura que no entiende.', options: [
    Q('atender', 'Le atiendo 15 minutos, le explico la factura con calma y anoto lo que necesite.', 1, { feedback: 'Atención cercana y resolutiva.', effects: { relation: { party: 5 }, timeCost: 15 } }),
    Q('cita', 'Le explico que ahora no puedo y le propongo llamarle a las 16:00 con la factura delante.', 0.8, { feedback: 'Correcto si cumples la llamada.', effects: { relation: { party: 1 }, timeCost: 3 } }),
    Q('nadie', 'Pido a recepción que le diga que no hay nadie.', 0.1, { feedback: 'Mentir a un cliente daña la reputación de la empresa.', concept: 'atencion_cliente_escucha', effects: { relation: { party: -10 } } }),
  ] },
];

// Manejadores de acontecimientos pendientes. Reciben el payload guardado y el contexto de la jornada
// y devuelven lo que se incorpora a la nueva jornada.
export const PENDING = {
  followup_unanswered: (p) => ({ emails: [{ from: p.from, subject: 'RE: ' + p.subject.replace(/^RE: /, ''), priority: 'alta', requiresReply: true, body: p.fromRole === 'boss' || p.fromRole === 'cfo' ? `{me.first}, te escribí ayer y no he tenido respuesta sobre «${p.subject}». Necesito que me contestes hoy, por favor.\n\n{${p.fromRole}.first}` : `Buenos días:\n\nNo hemos recibido respuesta a nuestro correo de ayer («${p.subject}»). Les agradeceríamos una contestación hoy.\n\nUn saludo.`, reply: p.reply, followupOf: p.emailId, partyId: p.partyId }], memory: { who: p.fromRole || p.partyId, text: `No respondiste a «${p.subject}» a tiempo.`, weight: -2 } }),
  peer_agradece: () => ({ emails: [{ from: 'peer', subject: '¡Gracias por lo de ayer!', priority: 'baja', body: '{me.first}, gracias por echarme una mano ayer. Te debo una. Por cierto: te he dejado preparados los extractos del banco para la conciliación, así vas más rápido. 😊\n\n{peer.first}' }], bonusMinutes: 15, memory: { who: 'peer', text: 'Le ayudaste cuando estaba desbordada.', weight: 3 } }),
  supplier_later: (p) => ({ emails: [{ from: { party: p.party }, subject: 'Incidencia con nuestra factura', priority: 'alta', requiresReply: true, body: 'Buenos días:\n\nNos indican desde vuestro departamento de pagos que la factura sigue sin tramitarse correctamente. ¿Nos podéis decir qué ocurre y qué necesitáis de nosotros?\n\nUn saludo.', reply: { options: [Q('expl', 'Les explicamos con precisión el error detectado y pedimos la factura rectificativa con plazo.', 1, { effects: { relation: { party: 4 } } }), Q('vago', 'Lo estamos mirando.', 0.4, { concept: 'comunicacion_contenido', feedback: 'El proveedor necesita saber qué corregir.' })] }, partyId: p.party }], memory: { who: p.party, text: 'Hubo problemas con la tramitación de una factura suya.', weight: -1 } }),
  client_later: (p) => ({ emails: [{ from: { party: p.party }, subject: 'Factura incorrecta', priority: 'alta', requiresReply: true, body: 'Buenos días:\n\nLa factura que nos enviasteis tiene datos incorrectos y nuestro departamento de contabilidad no puede registrarla. Os ruego que nos enviéis una factura rectificativa.\n\nGracias.', reply: { options: [Q('rect', 'Pedimos disculpas, revisamos el error y le enviamos la factura rectificativa hoy.', 1, { effects: { relation: { party: 3 } } }), Q('negar', 'La factura es correcta.', 0.2, { concept: 'factura_rectificativa', feedback: 'Sin revisar, negar el error empeora la relación.', effects: { relation: { party: -6 } } })] }, partyId: p.party }], memory: { who: p.party, text: 'Recibió una factura con errores.', weight: -2 } }),
  boss_deadline_missed: (p) => ({ chats: [{ from: 'boss', decision: { prompt: `{boss.first}: «Ayer se quedó sin hacer "${p.title}" y tenía plazo. ¿Qué pasó?»`, options: [
    Q('honesto', 'Reconozco que prioricé mal, explico qué hice en su lugar y propongo cómo evitarlo (revisar plazos al fichar).', 1, { feedback: 'Asumir y proponer mejora es lo que se espera de un profesional.', effects: { relation: { boss: 2 } } }),
    Q('excusa', 'Digo que nadie me avisó de que era urgente.', 0.2, { feedback: 'El plazo figuraba en la tarea: culpar a otros resta credibilidad.', concept: 'priorizacion_jornada', effects: { relation: { boss: -5 } } }),
    Q('silencio', 'Pido perdón y no digo nada más.', 0.55, { feedback: 'Disculparse está bien, pero sin análisis ni mejora el problema puede repetirse.', effects: { relation: { boss: -1 } } }),
  ] } }], memory: { who: 'boss', text: `Incumpliste el plazo de «${p.title}».`, weight: -3 } }),
  auditor_detecta_gasto: () => ({ emails: [{ from: { ext: 'auditor' }, subject: 'Gasto sin justificación en la cuenta 629', priority: 'alta', body: 'Buenos días:\n\nEn la revisión preliminar hemos identificado un gasto de restauración sin vinculación con la actividad registrado como gasto de representación. Necesitaremos la documentación soporte y es probable que proponga un ajuste.\n\nBeatriz Lozano\nSerrano Auditores' }], relation: { boss: -6 }, warning: { reason: 'Registro de un gasto personal de dirección como gasto de empresa (detectado por auditoría).', severity: 2 }, memory: { who: 'boss', text: 'Registraste un gasto personal del director como gasto de empresa.', weight: -4 } }),
  cliente_queja_formal: () => ({ emails: [{ from: 'boss', subject: 'Queja de un cliente', priority: 'alta', body: '{me.first}, ha llegado una queja formal de un cliente por el trato recibido al teléfono. Hablemos hoy cinco minutos. Recuerda: escuchar primero, comprobar después.\n\n{boss.first}' }], relation: { boss: -3 } }),
  proveedor_corta_suministro: () => ({ emails: [{ from: 'cfo', subject: 'El proveedor ha bloqueado pedidos', priority: 'urgente', body: '{me.first}, el proveedor ha bloqueado nuestros pedidos tras tu llamada. Necesito que lo reconduzcas hoy.\n\n{cfo.first}' }], relation: { cfo: -4 } }),
  rrhh_brecha_datos: () => ({ emails: [{ from: 'hr', subject: 'Posible brecha de datos', priority: 'urgente', body: 'Hemos sabido que se envió una nómina a un tercero sin autorización. Debemos evaluar si hay que notificarlo a la AEPD en 72 horas. Pásate por mi despacho.\n\n{hr.first}' }], warning: { reason: 'Cesión de datos personales de un empleado sin base legal.', severity: 2 } }),
  phishing_incidente: () => ({ emails: [{ from: { name: 'Soporte IT', title: 'Sistemas', id: 'int:it', hue: 210, initials: 'IT' }, subject: 'Cambio obligatorio de contraseñas', priority: 'alta', body: 'Tras un incidente de phishing hemos bloqueado accesos y forzado el cambio de contraseñas. Recordad: nunca introduzcáis credenciales desde enlaces de correo.' }] }),
  promocion_prueba: (p) => ({ emails: [{ from: 'boss', subject: 'Tu evaluación para el ascenso', priority: 'alta', body: `{me.first}, como te comenté, hoy tienes la prueba para el puesto de ${p.title}. Te he asignado un caso de nivel superior: tómatelo con calma y hazlo bien. Si lo superas, hablamos con dirección.\n\n{boss.first}` }], promotionTest: true }),
  felicitacion: (p) => ({ emails: [{ from: p.from || 'boss', subject: 'Buen trabajo', priority: 'baja', body: p.body }] }),
};
