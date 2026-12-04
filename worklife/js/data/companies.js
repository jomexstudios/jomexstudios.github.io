// Empresas ficticias. Cada una con sector, tamaño, cultura, dificultad, salarios, beneficios,
// reputación, oportunidades de promoción y su propio reparto de personajes.
import { createRng } from '../core/rng.js';

export const COMPANIES = [
  {
    id: 'levantia', name: 'Levantia Distribución Alimentaria, S.L.', short: 'Levantia', city: 'Valencia', sector: 'Distribución alimentaria', size: 'Mediana (85 empleados)',
    culture: 'Empresa familiar en profesionalización. Exigente con los plazos, cercana en el trato.', difficulty: 2, salaryMult: 1.0, reputation: 68, promotion: 'Media-alta',
    benefits: ['Jornada intensiva en agosto', 'Ticket restaurante', 'Formación bonificada'], cif: 'B46738215', initial: true, professions: ['contabilidad', 'administracion'],
    cast: {
      boss: { name: 'Marta Ibáñez Soler', title: 'Responsable de Administración y Contabilidad', personality: 'Directa, organizada y exigente con los plazos. Reconoce el buen trabajo, pero no tolera que se oculten errores.', demand: 4, hue: 340 },
      mentor: { name: 'Andrés Navarro Gil', title: 'Contable senior', personality: 'Veterano, paciente y socrático: prefiere que llegues tú a la respuesta. Usa ejemplos de su experiencia.', demand: 3, hue: 30, style: 'socratico' },
      peer: { name: 'Lucía Ferrer Martí', title: 'Técnica contable (cuentas a pagar)', personality: 'Amable y resolutiva, pero siempre desbordada de trabajo. Valora mucho que la ayuden.', demand: 2, hue: 160 },
      peer2: { name: 'Rubén Castillo Vidal', title: 'Administrativo de facturación', personality: 'Bromista y rápido, a veces poco cuidadoso con los detalles.', demand: 2, hue: 200 },
      cfo: { name: 'Elena Ruiz Montoro', title: 'Directora financiera', personality: 'Analítica y precisa. Tiene poco tiempo: quiere conclusiones claras y cifras exactas.', demand: 5, hue: 270 },
      ceo: { name: 'Joaquín Soler Benet', title: 'Director general', personality: 'Socio fundador, impaciente y muy comercial. Piensa en clientes antes que en procedimientos.', demand: 4, hue: 15 },
      hr: { name: 'Pilar Gómez Sanchis', title: 'Responsable de RRHH', personality: 'Meticulosa y protectora con los datos del personal.', demand: 3, hue: 100 },
      sales: { name: 'Sergio Peña Llorens', title: 'Jefe de ventas', personality: 'Persuasivo y presionado por los objetivos. Choca a menudo con administración.', demand: 3, hue: 50 },
    },
  },
  {
    id: 'montalban', name: 'Montalbán & Asociados Asesores, S.L.P.', short: 'Montalbán Asesores', city: 'Madrid', sector: 'Asesoría fiscal y contable', size: 'Pequeña (14 empleados)',
    culture: 'Asesoría con mucha carga en periodos de impuestos. Se aprende muchísimo y muy rápido.', difficulty: 3, salaryMult: 0.97, reputation: 74, promotion: 'Alta',
    benefits: ['Teletrabajo 1 día/semana', 'Formación fiscal continua'], cif: 'B87312458', professions: ['contabilidad', 'administracion'],
  },
  {
    id: 'ebro', name: 'Talleres Ebro Industrial, S.A.', short: 'Talleres Ebro', city: 'Zaragoza', sector: 'Fabricación de componentes metálicos', size: 'Grande (240 empleados)',
    culture: 'Industrial y procedimental. Todo pasa por el ERP y por varias firmas.', difficulty: 3, salaryMult: 1.08, reputation: 70, promotion: 'Media',
    benefits: ['Seguro médico', 'Comedor de empresa', 'Plan de retribución flexible'], cif: 'A50214763', professions: ['contabilidad', 'administracion'], minLevel: 1,
  },
  {
    id: 'nexo', name: 'Nexo Retail Group, S.A.', short: 'Nexo Retail', city: 'Barcelona', sector: 'Comercio minorista', size: 'Grande (1.200 empleados)',
    culture: 'Corporativa, muy orientada a métricas y a cumplimiento. Salarios altos, exigencia máxima.', difficulty: 4, salaryMult: 1.18, reputation: 82, promotion: 'Alta (competitiva)',
    benefits: ['Seguro médico', 'Bonus anual por objetivos', 'Descuentos en tiendas'], cif: 'A08671234', professions: ['contabilidad', 'administracion'], minLevel: 2, minReputation: 60,
  },
  {
    id: 'costablanca', name: 'Hotel Costa Blanca Resort, S.L.', short: 'Costa Blanca Resort', city: 'Alicante', sector: 'Hostelería y turismo', size: 'Mediana (140 empleados)',
    culture: 'Estacional: picos de trabajo en verano, mucho contacto con proveedores y agencias.', difficulty: 2, salaryMult: 0.95, reputation: 62, promotion: 'Media',
    benefits: ['Comida en el hotel', 'Descuentos en estancias'], cif: 'B03587142', professions: ['contabilidad', 'administracion'],
  },
  {
    id: 'horizonte', name: 'Fundación Horizonte Social', short: 'Fundación Horizonte', city: 'Sevilla', sector: 'Tercer sector', size: 'Pequeña (30 empleados)',
    culture: 'Muy buen ambiente y propósito social. Subvenciones con justificación exhaustiva.', difficulty: 2, salaryMult: 0.88, reputation: 66, promotion: 'Baja',
    benefits: ['Horario flexible', 'Jornada de 37,5 h'], cif: 'G41875236', professions: ['contabilidad', 'administracion'],
  },
  {
    id: 'bitlab', name: 'Bitlab Software, S.L.', short: 'Bitlab', city: 'Málaga', sector: 'Tecnología (startup)', size: 'Pequeña (45 empleados)',
    culture: 'Startup en crecimiento rápido: poca estructura, mucha autonomía y cambios constantes.', difficulty: 3, salaryMult: 1.05, reputation: 64, promotion: 'Alta',
    benefits: ['Teletrabajo flexible', 'Stock options', 'Presupuesto de formación'], cif: 'B93654187', professions: ['contabilidad', 'administracion'], minLevel: 1,
  },
];

export const getCompany = (id) => COMPANIES.find((c) => c.id === id);

const FIRST = ['Laura', 'Javier', 'Carmen', 'David', 'Nuria', 'Álvaro', 'Silvia', 'Pablo', 'Irene', 'Raúl', 'Beatriz', 'Óscar', 'Marina', 'Hugo', 'Cristina', 'Alberto', 'Eva', 'Gonzalo', 'Rocío', 'Iván', 'Teresa', 'Jorge', 'Ainhoa', 'Mario'];
const LAST = ['García', 'Martínez', 'López', 'Sánchez', 'Romero', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Serrano', 'Molina', 'Morales', 'Ortega', 'Delgado', 'Castro', 'Rubio', 'Marín', 'Iglesias', 'Medina', 'Garrido', 'Cortés', 'Santos', 'Lozano'];
const ROLE_DEFAULTS = {
  boss: { title: 'Responsable de Administración', demand: 4, personality: 'Profesional y exigente; espera autonomía y comunicación temprana de los problemas.' },
  mentor: { title: 'Contable senior', demand: 3, personality: 'Metódico; explica paso a paso y con normativa.', style: 'metodico' },
  peer: { title: 'Técnico/a contable', demand: 2, personality: 'Colaborador/a y cercano/a.' },
  peer2: { title: 'Administrativo/a', demand: 2, personality: 'Rápido/a y algo despistado/a.' },
  cfo: { title: 'Director/a financiero/a', demand: 5, personality: 'Analítico/a; quiere cifras exactas.' },
  ceo: { title: 'Director/a general', demand: 4, personality: 'Orientado/a a negocio.' },
  hr: { title: 'Responsable de RRHH', demand: 3, personality: 'Cuidadoso/a con los procedimientos.' },
  sales: { title: 'Responsable comercial', demand: 3, personality: 'Presionado/a por objetivos.' },
};

// Reparto de una empresa: los personajes internos tienen id estable "<empresa>:<rol>".
export function companyCast(company) {
  const rng = createRng('cast:' + company.id);
  const used = new Set();
  const out = {};
  for (const role of Object.keys(ROLE_DEFAULTS)) {
    const base = { ...ROLE_DEFAULTS[role], ...(company.cast && company.cast[role]) };
    let name = base.name;
    while (!name || used.has(name)) name = `${rng.pick(FIRST)} ${rng.pick(LAST)} ${rng.pick(LAST)}`;
    used.add(name);
    const first = name.split(' ')[0];
    out[role] = { id: `${company.id}:${role}`, role, name, first, initials: name.split(' ').slice(0, 2).map((w) => w[0]).join(''), hue: base.hue ?? rng.int(0, 359), ...base, name, first, internal: true, company: company.id };
  }
  return out;
}

// Validación y generación de CIF/NIF de sociedades (dígito de control numérico).
export function cifControl(body7) {
  let even = 0, odd = 0;
  for (let i = 0; i < 7; i++) {
    const d = Number(body7[i]);
    if (i % 2 === 1) even += d; else { const x = d * 2; odd += Math.floor(x / 10) + (x % 10); }
  }
  return String((10 - ((even + odd) % 10)) % 10);
}
export function isValidCif(cif) {
  const m = /^([ABG])(\d{7})(\d)$/.exec(String(cif).toUpperCase().replace(/[-\s]/g, ''));
  return !!m && cifControl(m[2]) === m[3];
}
export function makeCif(rng, letter = 'B') { const body = String(rng.int(1000000, 9999999)); return letter + body + cifControl(body); }
export function corruptCif(cif) { const ctrl = Number(cif.slice(-1)); return cif.slice(0, -1) + String((ctrl + 3) % 10); }

// Terceros (proveedores y clientes) persistentes por empresa.
const SUPPLIERS = [
  ['Suministros Turia, S.L.', 'material de envasado', 'Vicente Climent'], ['Frutas Hermanos Pascual, S.L.', 'fruta y verdura', 'Amparo Pascual'],
  ['Transportes Levante Express, S.L.', 'transporte de mercancías', 'Ximo Belda'], ['Papelería Técnica Ruzafa, S.L.', 'material de oficina', 'Rosa Ferri'],
  ['Iberdrola Clientes, S.A.U.', 'suministro eléctrico', 'Atención a empresas'], ['Lácteos del Maestrazgo, S.L.', 'productos lácteos', 'Tomás Querol'],
  ['Mantenimientos Albufera, S.L.', 'reparación y mantenimiento', 'Jordi Sanz'], ['Seguros Mediterráneo Mutua', 'seguros', 'Gestor de cuentas'],
  ['Distribuciones Cárnicas Segarra, S.A.', 'productos cárnicos', 'Paco Segarra'], ['Informática Benimaclet, S.L.', 'equipos informáticos', 'Nacho Ruiz'],
];
const CLIENTS = [
  ['Restaurantes Mar Blau, S.L.', 'Carmen Ortega'], ['Supermercados La Huerta, S.A.', 'Felipe Andreu'], ['Catering Albades, S.L.', 'Inma Albades'],
  ['Hoteles Cap de la Nau, S.L.', 'Miguel Ferrando'], ['Colegio Santa Ana Cooperativa', 'Lola Sempere'], ['Bar Restaurante El Cruce, S.L.', 'Antonio Mora'],
];
export function companyParties(company) {
  const rng = createRng('parties:' + company.id);
  const suppliers = SUPPLIERS.map(([name, activity, contact], i) => ({ id: `${company.id}:sup${i}`, kind: 'supplier', name, activity, contact, cif: makeCif(rng, name.includes('S.A') ? 'A' : 'B'), hue: rng.int(0, 359) }));
  const clients = CLIENTS.map(([name, contact], i) => ({ id: `${company.id}:cli${i}`, kind: 'client', name, contact, cif: makeCif(rng, name.includes('S.A') ? 'A' : 'B'), hue: rng.int(0, 359) }));
  return { suppliers, clients };
}

// Terceros externos fijos (asesoría, auditoría, banco).
export const EXTERNALS = {
  advisor: { id: 'ext:advisor', name: 'Tomás Albiol Roig', title: 'Asesor fiscal externo · Albiol Assessors', hue: 190, initials: 'TA' },
  auditor: { id: 'ext:auditor', name: 'Beatriz Lozano Peris', title: 'Auditora · Serrano Auditores, S.L.P.', hue: 300, initials: 'BL' },
  bank: { id: 'ext:bank', name: 'Gestor de empresas', title: 'Banco Mediterráneo Empresas', hue: 220, initials: 'BM' },
};
