import * as registro from './registro.js';
import * as fiscal from './fiscal.js';
import * as cierre from './cierre.js';
import * as gestion from './gestion.js';
export const templates = [...Object.values(registro), ...Object.values(fiscal), ...Object.values(cierre), ...Object.values(gestion)];
