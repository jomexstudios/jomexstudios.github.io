// Banco de preguntas de entrevista (situacionales y técnicas). Se evalúan por programación.
const Q = (id, q, options, skill) => ({ id, q, options, skill });
const O = (text, score) => ({ text, score });
export const INTERVIEW_QUESTIONS = [
  Q('error_propio', 'Descubres que un asiento que registraste hace dos semanas tiene un error que afecta al IVA del trimestre. ¿Qué haces?', [O('Lo corrijo en silencio para que nadie lo note.', 0.2), O('Informo a mi responsable, explico el impacto y propongo la corrección antes de la liquidación.', 1), O('Espero a ver si alguien lo detecta.', 0)], 'etica'),
  Q('prioridad', 'Tienes tres tareas: un modelo fiscal que vence hoy, un informe que pide tu jefa para el viernes y archivar facturas. ¿Por dónde empiezas?', [O('Por el modelo fiscal que vence hoy.', 1), O('Por archivar, que es lo más rápido.', 0.2), O('Por el informe, que lo pide la jefa.', 0.5)], 'gestion_tiempo'),
  Q('retencion', 'Una abogada (persona física) nos factura 1.000 € de honorarios. ¿Cuánto le pagamos?', [O('1.210 €', 0.2), O('1.060 € (1.000 + 210 de IVA − 150 de retención)', 1), O('850 €', 0.3)], 'retenciones'),
  Q('comision', '¿Las comisiones bancarias llevan IVA?', [O('Sí, el 21 %.', 0), O('No, están exentas.', 1), O('Depende del banco.', 0.2)], 'iva'),
  Q('conflicto', 'Un compañero te culpa delante de todos de un error que no es tuyo. ¿Cómo reaccionas?', [O('Le respondo en el mismo tono para que quede claro.', 0.1), O('Propongo hablarlo en privado con los datos delante.', 1), O('No digo nada y lo dejo pasar siempre.', 0.4)], 'conflictos'),
  Q('cliente', 'Un cliente te dice que la factura está mal, pero tú crees que es correcta. ¿Qué haces?', [O('Le digo que la factura es correcta.', 0.2), O('Le pido los detalles, reviso la factura y le respondo con lo que encuentre.', 1), O('Le emito una rectificativa para que quede contento.', 0.3)], 'atencion_cliente'),
  Q('conciliacion', 'En una conciliación, una transferencia que emitimos el último día del mes aparece en contabilidad pero no en el banco. ¿Qué es?', [O('Un error: hay que anularla.', 0.1), O('Una partida en tránsito.', 1), O('Un cobro no registrado.', 0)], 'conciliacion'),
  Q('presion', 'Tu responsable te pide algo que crees que incumple la normativa. ¿Qué haces?', [O('Lo hago: es mi jefe.', 0.1), O('Le explico mis dudas con respeto y propongo una alternativa; si insiste, lo escalo.', 1), O('Me niego sin explicar nada.', 0.3)], 'etica'),
  Q('periodif', 'Pagamos el 1 de octubre un seguro anual de 1.200 €. ¿Cuánto gasto corresponde al ejercicio (año natural)?', [O('1.200 €', 0.1), O('300 €', 1), O('900 €', 0.2)], 'periodificacion'),
];
