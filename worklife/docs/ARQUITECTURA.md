# WORKLIFE · Real Life Job Simulator — Arquitectura y plan de desarrollo

> Simular · Enseñar · Evolucionar. Una vida laboral virtual creíble y educativa, no una colección de cuestionarios.

## 1. Análisis de la arquitectura

WORKLIFE se divide en **capas independientes**. El núcleo de simulación y evaluación es JavaScript puro (sin DOM),
lo que permite ejecutarlo **idéntico en el navegador y en el servidor** (el backend reevalúa las jornadas para
proteger los rankings frente a manipulación).

```
┌────────────────────────────── CLIENTE (web / PWA, móvil y escritorio) ──────────────────────────────┐
│ ui/            Interfaz: shell, router hash, vistas (Oficina, Carrera, Empleos, Ranking, Academia,   │
│                Modo libre), widgets de ejercicios, tema claro/oscuro                                  │
│ auth/          Autenticación (LocalAuth hoy · RemoteAuth preparado para el backend)                  │
│ core/          Store persistente (versionado + migraciones + autoguardado), RNG con semilla, bus     │
├──────────────────────────────────── NÚCLEO PURO (compartido con el servidor) ───────────────────────┤
│ data/          Catálogos: 12 profesiones, empresas, personajes, conceptos, academia, logros          │
│ data/content/  PAQUETES DE CONTENIDO por profesión (plantillas de escenarios, correos, incidencias,  │
│                reuniones, conversaciones, historias multi-jornada)                                    │
│ engine/        Motor de simulación: generador de jornadas, reloj virtual, bandeja, tareas,           │
│                incidencias, narrativa (eventos pendientes + memoria de personajes)                    │
│ evaluation/    Validadores objetivos (asientos, cálculos, conciliación, auditoría de documentos,     │
│                clasificación, priorización, redacción, decisiones) · evaluación de jornada ·          │
│                protocolo de corrección de errores · repetición espaciada                              │
│ progression/   Carrera (niveles, ascensos, advertencias, despido) · economía · habilidades · logros  │
│ market/        Portal de empleo, ofertas según experiencia/reputación, entrevistas                   │
│ rankings/      Índice de rendimiento (calidad, no acumulación) · adaptador local/remoto              │
│ ai/            Cliente IA → SOLO habla con el backend; desactivable; fallback a contenido programado │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
                     │ HTTPS (token de sesión)
┌────────────────────▼──────────────────────────── BACKEND (Node, server/) ───────────────────────────┐
│ /api/auth      Registro/login (scrypt + token HMAC)                                                  │
│ /api/ai/*      Pasarela IA: claves protegidas, proveedores intercambiables (Anthropic / OpenAI),     │
│                selección de modelo por complejidad, límites por jornada, control de tokens, caché,  │
│                memoria resumida de personajes, validación de respuestas                              │
│ /api/scores    Envío de jornadas: el servidor REEJECUTA la evaluación con el mismo núcleo y         │
│                descarta puntuaciones incoherentes · /api/rankings                                    │
└─────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### Principios de diseño
- **Contenido como datos.** Una profesión = un paquete en `data/content/<profesion>/` registrado en
  `data/content/index.js`. Añadir Recursos Humanos o Docencia no requiere tocar el motor.
- **Plantillas parametrizadas, no preguntas fijas.** Cada plantilla genera instancias distintas con semilla
  (importes, proveedores, fechas, errores sembrados), con contexto, información, problema, objetivos,
  restricciones, soluciones válidas (varias cuando procede), consecuencias y criterios de evaluación.
- **Lo objetivo lo decide el código.** Asientos, IVA, retenciones, conciliaciones y cálculos se validan con
  reglas deterministas. La IA puede explicar o evaluar redacción, pero nunca es la única autoridad.
- **La corrección es narrativa.** Un error genera una reacción en la oficina (compañero, mentor, jefe,
  cliente) proporcional a su gravedad, con explicación didáctica, procedimiento correcto, opción de
  corregir, registro en el historial y ejercicios de repaso programados.
- **Memoria.** La empresa recuerda: eventos pendientes entre jornadas, relaciones y memoria de cada
  personaje, advertencias registradas, incidencias abiertas.
- **Persistencia real.** Autoguardado versionado en el dispositivo (con exportación/importación) y
  adaptador remoto preparado. Una jornada a medias se retoma exactamente donde se dejó.

## 2. Plan de desarrollo por fases

| Fase | Contenido | Estado |
|---|---|---|
| **0. Fundamentos** | Estructura modular, store persistente con migraciones, RNG con semilla, router, tema claro/oscuro, PWA | ✅ |
| **1. MVP Contabilidad y Administración** | Registro y perfil · selección de profesión · empresa inicial · fichaje · bandeja de entrada con consecuencias · gestor de tareas · 8 formatos de ejercicio · incidencias · reuniones · chat con compañeros · evaluación en 8 dimensiones · cierre de jornada · XP, salario y progresión · guardado permanente | ✅ |
| **2. Aprendizaje** | Protocolo de corrección narrativa · mentores con estilos distintos · historial de errores (MI EVOLUCIÓN PROFESIONAL) · repetición espaciada · explicaciones de profundidad creciente | ✅ |
| **3. Continuidad** | Eventos pendientes entre jornadas · historias multi-jornada · memoria de personajes · advertencias registradas | ✅ |
| **4. Carrera y mercado** | Escalas profesionales · ascensos con prueba · advertencias y despido proporcionados · portal de empleo con 7 empresas · entrevistas · cambio de empresa | ✅ |
| **5. Academia y modo libre** | 10 cursos con lecciones y ejercicios prácticos que alimentan las jornadas · modo libre sin consecuencias | ✅ |
| **6. Ranking y logros** | Índice de rendimiento basado en calidad · 6 clasificaciones · logros · certificados internos (bronce→élite) | ✅ (local + API) |
| **7. Backend** | Auth, pasarela IA multi-proveedor con control de costes, reevaluación de puntuaciones | ✅ base funcional |
| **8. Nuevas profesiones** | Paquetes de contenido para RRHH, Docencia, Comercial, Marketing, Logística, Informática, Derecho, Hostelería, Finanzas, Administración pública | 🔜 (catálogo, escalas y skills ya definidos) |
| **9. Escala online** | Base de datos gestionada (PostgreSQL/Supabase), sincronización de partidas, temporadas online, panel de moderación | 🔜 |

## 3. Cómo añadir una profesión

1. Crear `js/data/content/<id>/index.js` que exporte `{ professionId, templates, emails, incidents, meetings, conversations, storylines }`.
2. Registrar el paquete en `js/data/content/index.js`.
3. Marcar la profesión como `available: true` en `js/data/professions.js` (la escala, habilidades y
   departamento ya existen para las 12 categorías).
4. Añadir conceptos didácticos en `js/data/concepts.js` (para el historial de errores y la repetición).

Cada plantilla sigue el contrato documentado en `js/engine/scenario.js`.

## 4. Integración de IA

Aplicación → Backend seguro → Proveedor IA → Backend → Aplicación. Nunca se llama a un proveedor desde el cliente.

- `server/providers/` contiene adaptadores con la misma interfaz (`complete({tier, system, messages, json})`).
  Cambiar de proveedor = cambiar `AI_PROVIDER` en el entorno.
- Niveles de modelo: `fast` (tareas sencillas: correos de relleno, reformulaciones) y `smart`
  (conversaciones complejas, entrevistas, negociaciones, evaluación de textos abiertos).
- Control de costes: presupuesto de solicitudes y tokens por usuario y jornada, caché de contenido no
  personalizado, memoria de personajes resumida (no se envía el historial completo).
- Calidad: el backend inyecta reglas de la profesión y normativa de referencia con su vigencia, exige JSON
  validado y la evaluación de textos abiertos se combina con la rúbrica determinista (la IA pondera, no decide sola).
- Con la IA desactivada o sin conexión, todo funciona con contenido programado.

## 5. Anti-manipulación de rankings

- El cliente envía el **registro de la jornada** (semilla, plantillas, respuestas, tiempos), no la nota.
- El servidor regenera la jornada con la misma semilla y **reejecuta los validadores**; si la nota no coincide
  o los tiempos son imposibles, la jornada se rechaza.
- El índice de ranking pondera calidad y dificultad sobre las últimas jornadas (no suma jornadas), con factor
  de confianza mínimo.

## 6. Nota sobre normativa

Los contenidos se basan en el PGC (RD 1514/2007), la Ley 37/1992 del IVA, el Reglamento de facturación
(RD 1619/2012), la normativa de IRPF y del Impuesto sobre Sociedades vigentes en 2026. Tipos y cuotas que
cambian con frecuencia (cotizaciones, MEI) se facilitan dentro del propio ejercicio como “datos del
departamento laboral” para no depender de una fecha concreta. Los certificados de WORKLIFE son logros
internos de la aplicación y **no son titulaciones oficiales**.
