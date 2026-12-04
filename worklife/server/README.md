# WORKLIFE · Backend

Servidor Node (≥ 20, sin framework) con tres responsabilidades:

1. **Cuentas online** (`/api/auth/register`, `/api/auth/login`): contraseñas con scrypt y tokens HMAC.
2. **Pasarela de IA** (`/api/ai/explain`, `/api/ai/chat`, `/api/ai/evaluate`): la aplicación nunca llama a un
   proveedor de IA; llama a este servidor, que guarda las claves, limita el gasto y valida las respuestas.
3. **Ranking validado** (`/api/scores`, `/api/rankings`): el cliente envía el *registro* de la jornada
   (instantánea previa al fichaje + acciones con su instante), nunca la nota. El servidor reproduce la
   jornada con el mismo motor (`js/engine/replay.js`) y solo acepta resultados idénticos y plausibles.

## Puesta en marcha

```bash
cd worklife/server
npm install
ant auth login        # o define ANTHROPIC_API_KEY
npm start             # http://localhost:8787
npm test              # pruebas con un proveedor de IA simulado (no consume API)
```

En la aplicación: **Ajustes → Inteligencia artificial → URL del backend**, activar la IA y, si se quiere
competir online, crear la cuenta en **Ranking online**.

## Variables de entorno

| Variable | Por defecto | Uso |
|---|---|---|
| `PORT` | `8787` | Puerto HTTP |
| `DATA_DIR` | `server/data` | Ficheros JSON (usuarios, jugadores, registro de uso de IA) |
| `WORKLIFE_SECRET` | aleatorio, guardado en `data/.secret` | Firma de tokens |
| `CORS_ORIGIN` | `*` | Restringe el origen de la aplicación (p. ej. `https://usuario.github.io`) |
| `AI_PROVIDER` | `anthropic` | `anthropic`, `openai` o `none` |
| `ANTHROPIC_MODEL_FAST` / `ANTHROPIC_MODEL_SMART` | `claude-haiku-5-5` / `claude-opus-5-5` | Modelo económico y avanzado |
| `ANTHROPIC_EFFORT` | `medium` | Esfuerzo del modelo avanzado |
| `OPENAI_MODEL_FAST` / `OPENAI_MODEL_SMART` | `gpt-4o-mini` / `gpt-4o` | Si `AI_PROVIDER=openai` (requiere `OPENAI_API_KEY`) |
| `AI_DAILY_REQUESTS` / `AI_DAILY_TOKENS` | `60` / `60000` | Presupuesto diario por usuario (25 % para anónimos) |
| `SERVE_STATIC` | — | `1` para servir también la aplicación web desde este servidor |

## Control de costes y calidad de la IA

- **Modelo según complejidad**: explicaciones y charlas sencillas con el modelo económico; errores repetidos,
  entrevistas, negociaciones y evaluación de textos con el avanzado.
- **Límites** diarios de solicitudes y tokens; **caché** de explicaciones no personalizadas; **memoria resumida**
  de personajes (últimos recuerdos y 8 mensajes, recortados).
- **Reglas inyectadas** en cada petición: no inventar cifras, cuentas, normas ni procedimientos; usar solo la
  solución verificada por el código que se envía.
- **Salidas validadas**: la evaluación de textos exige JSON con esquema; la nota de la IA solo pondera (30 %)
  junto a la rúbrica determinista y es orientativa: la nota oficial la calcula el simulador.
- En el modelo avanzado de Anthropic se activan los **fallbacks del servidor** (`fallbacks: "default"`): si el
  modelo declina una petición, la API la reintenta con el modelo de respaldo recomendado en la misma llamada.
- Registro de uso sin contenido personal en `data/ai-usage.jsonl` (usuario anonimizado, ruta, modelo, tokens, tiempo).
- Sin proveedor o sin conexión, la aplicación funciona igual con contenido programado.

## Anti-manipulación del ranking

- La jornada se regenera con la misma semilla y se reejecutan los validadores: una nota que no coincida se rechaza.
- Se rechazan ritmos imposibles, acciones fuera de orden, reenvíos de una jornada ya validada y jornadas de otra partida.
- El índice de ranking pondera calidad y dificultad de las últimas jornadas con factor de confianza.
- Límite conocido: la instantánea previa la aporta el cliente. Para un ranking competitivo a gran escala, la
  partida debe vivir en el servidor (fase 9: base de datos gestionada y partidas autoritativas).
