// Catálogo de las 12 categorías profesionales. Cada una tiene escalas (tracks) con niveles, salario
// virtual bruto anual y dificultad. "available" indica si su paquete de contenido está implementado.
export const DIFFICULTIES = [
  { id: 1, key: 'principiante', name: 'Principiante' },
  { id: 2, key: 'intermedio', name: 'Intermedio' },
  { id: 3, key: 'avanzado', name: 'Avanzado' },
  { id: 4, key: 'experto', name: 'Experto' },
  { id: 5, key: 'directivo', name: 'Directivo' },
];
export const difficultyName = (d) => (DIFFICULTIES.find((x) => x.id === d) || DIFFICULTIES[0]).name;

const L = (title, salary, difficulty, req = {}) => ({ title, salary, difficulty, req });

export const PROFESSIONS = [
  {
    id: 'contabilidad', name: 'Contabilidad y fiscalidad', icon: 'calculator', available: true, department: 'Administración y Contabilidad',
    summary: 'Registro contable según el PGC, IVA, retenciones, conciliaciones, nóminas, cierres y obligaciones fiscales.',
    skills: ['contabilidad_general', 'iva', 'retenciones', 'conciliacion', 'periodificacion', 'amortizacion', 'nominas', 'cierre', 'tesoreria', 'fiscalidad', 'comunicacion', 'gestion_tiempo', 'etica'],
    tracks: [{
      id: 'contabilidad', name: 'Contabilidad',
      levels: [
        L('Auxiliar contable', 18500, 1),
        L('Técnico contable junior', 21500, 1, { days: 6, avg: 66, mastered: 2 }),
        L('Técnico contable', 25000, 2, { days: 8, avg: 70, mastered: 4 }),
        L('Técnico contable senior', 30000, 3, { days: 10, avg: 73, mastered: 6 }),
        L('Responsable de contabilidad', 38000, 3, { days: 12, avg: 76, mastered: 8 }),
        L('Controller', 47000, 4, { days: 14, avg: 79, mastered: 10 }),
        L('Director financiero', 68000, 5, { days: 16, avg: 82, mastered: 12 }),
      ],
    }],
  },
  {
    id: 'administracion', name: 'Administración y gestión empresarial', icon: 'briefcase', available: true, department: 'Administración',
    summary: 'Facturación, control documental, compras, caja, cobros y coordinación administrativa de la empresa.',
    skills: ['facturacion', 'administracion', 'tesoreria', 'iva', 'comunicacion', 'gestion_tiempo', 'atencion_cliente', 'etica', 'excel'],
    tracks: [{
      id: 'administracion', name: 'Administración',
      levels: [
        L('Auxiliar administrativo', 17500, 1),
        L('Administrativo junior', 20000, 1, { days: 6, avg: 66, mastered: 2 }),
        L('Administrativo', 23000, 2, { days: 8, avg: 70, mastered: 3 }),
        L('Administrativo senior', 27000, 3, { days: 10, avg: 73, mastered: 5 }),
        L('Jefe de administración', 35000, 3, { days: 12, avg: 76, mastered: 7 }),
        L('Responsable de administración y finanzas', 45000, 4, { days: 14, avg: 79, mastered: 8 }),
        L('Director de operaciones', 62000, 5, { days: 16, avg: 82, mastered: 9 }),
      ],
    }],
  },
  { id: 'finanzas', name: 'Finanzas y dirección financiera', icon: 'trending', available: false, department: 'Finanzas', summary: 'Tesorería, análisis de estados financieros, presupuestos, financiación e inversión.', skills: ['finanzas', 'tesoreria', 'excel'], tracks: [{ id: 'finanzas', name: 'Finanzas', levels: [L('Analista financiero junior', 24000, 2), L('Analista financiero', 30000, 3), L('Tesorero', 38000, 3), L('Controller financiero', 48000, 4), L('Director financiero (CFO)', 75000, 5)] }] },
  { id: 'rrhh', name: 'Recursos humanos', icon: 'users', available: false, department: 'Recursos Humanos', summary: 'Selección, nóminas y Seguridad Social, contratos, relaciones laborales y desarrollo de personas.', skills: ['nominas', 'conflictos', 'comunicacion'], tracks: [{ id: 'rrhh', name: 'RRHH', levels: [L('Auxiliar de RRHH', 18000, 1), L('Técnico de nóminas', 22500, 2), L('Técnico de selección', 25000, 2), L('HR Business Partner', 36000, 3), L('Director de personas', 60000, 5)] }] },
  { id: 'educacion', name: 'Educación y docencia', icon: 'book', available: false, department: 'Docencia', summary: 'Programación didáctica, gestión del aula, evaluación, tutoría y relación con familias.', skills: ['conflictos', 'comunicacion', 'liderazgo'], tracks: [{ id: 'educacion', name: 'Docencia', levels: [L('Profesor en prácticas', 20000, 1), L('Profesor', 28000, 2), L('Tutor de curso', 30000, 3), L('Jefe de departamento', 34000, 3), L('Director de centro', 45000, 5)] }] },
  { id: 'comercial', name: 'Comercial y ventas', icon: 'handshake', available: false, department: 'Comercial', summary: 'Prospección, negociación, cartera de clientes, objetivos y previsión de ventas.', skills: ['negociacion', 'atencion_cliente', 'comunicacion'], tracks: [{ id: 'comercial', name: 'Ventas', levels: [L('Comercial junior', 19000, 1), L('Comercial', 24000, 2), L('Key account manager', 34000, 3), L('Jefe de ventas', 45000, 4), L('Director comercial', 65000, 5)] }] },
  { id: 'marketing', name: 'Marketing y comunicación', icon: 'megaphone', available: false, department: 'Marketing', summary: 'Campañas, contenidos, presupuesto de medios, métricas y comunicación corporativa.', skills: ['comunicacion', 'finanzas'], tracks: [{ id: 'marketing', name: 'Marketing', levels: [L('Asistente de marketing', 19000, 1), L('Técnico de marketing', 24000, 2), L('Brand manager', 34000, 3), L('Responsable de marketing', 44000, 4), L('CMO', 65000, 5)] }] },
  { id: 'logistica', name: 'Logística y operaciones', icon: 'truck', available: false, department: 'Operaciones', summary: 'Almacén, inventarios, transporte, aprovisionamiento y mejora de procesos.', skills: ['gestion_tiempo', 'negociacion'], tracks: [{ id: 'logistica', name: 'Logística', levels: [L('Auxiliar de almacén', 18000, 1), L('Técnico de logística', 23000, 2), L('Jefe de almacén', 30000, 3), L('Responsable de operaciones', 42000, 4), L('Director de operaciones', 60000, 5)] }] },
  { id: 'it', name: 'Informática y tecnología', icon: 'cpu', available: false, department: 'Sistemas', summary: 'Soporte, desarrollo, incidencias, seguridad, proyectos y gestión de servicios TI.', skills: ['gestion_tiempo', 'comunicacion'], tracks: [{ id: 'it', name: 'Tecnología', levels: [L('Técnico de soporte', 20000, 1), L('Desarrollador junior', 25000, 2), L('Desarrollador', 33000, 3), L('Tech lead', 48000, 4), L('CTO', 75000, 5)] }] },
  { id: 'derecho', name: 'Derecho y gestión jurídica', icon: 'scale', available: false, department: 'Asesoría jurídica', summary: 'Contratos, plazos procesales, protección de datos, cumplimiento normativo y asesoramiento.', skills: ['etica', 'comunicacion'], tracks: [{ id: 'derecho', name: 'Jurídico', levels: [L('Asistente jurídico', 19000, 1), L('Abogado junior', 25000, 2), L('Abogado asociado', 35000, 3), L('Abogado senior', 48000, 4), L('Socio / director jurídico', 80000, 5)] }] },
  { id: 'hosteleria', name: 'Hostelería y turismo', icon: 'hotel', available: false, department: 'Operaciones hoteleras', summary: 'Recepción, reservas, revenue, atención al huésped, eventos y gestión de equipos.', skills: ['atencion_cliente', 'conflictos', 'gestion_tiempo'], tracks: [{ id: 'hosteleria', name: 'Hotel', levels: [L('Recepcionista', 17500, 1), L('Jefe de turno', 21000, 2), L('Jefe de recepción', 26000, 3), L('Subdirector de hotel', 36000, 4), L('Director de hotel', 55000, 5)] }] },
  { id: 'publica', name: 'Administración pública', icon: 'landmark', available: false, department: 'Gestión administrativa', summary: 'Procedimiento administrativo, expedientes, contratación pública y atención a la ciudadanía.', skills: ['administracion', 'comunicacion', 'etica'], tracks: [{ id: 'publica', name: 'Función pública', levels: [L('Auxiliar administrativo (C2)', 19000, 1), L('Administrativo (C1)', 23000, 2), L('Técnico de gestión (A2)', 30000, 3), L('Técnico superior (A1)', 38000, 4), L('Jefe de servicio', 50000, 5)] }] },
];

export const getProfession = (id) => PROFESSIONS.find((p) => p.id === id);
export const getTrack = (professionId, trackId) => { const p = getProfession(professionId); return p && (p.tracks.find((t) => t.id === trackId) || p.tracks[0]); };
export const getLevel = (career) => { const t = getTrack(career.professionId, career.trackId); return t ? t.levels[Math.min(career.levelIndex, t.levels.length - 1)] : null; };

// Habilidades (para dominio, errores y academia).
export const SKILLS = {
  contabilidad_general: { name: 'Contabilidad general (PGC)', area: 'Contabilidad' },
  iva: { name: 'IVA', area: 'Fiscalidad' },
  retenciones: { name: 'Retenciones e IRPF', area: 'Fiscalidad' },
  conciliacion: { name: 'Conciliación bancaria', area: 'Contabilidad' },
  periodificacion: { name: 'Periodificación', area: 'Contabilidad' },
  amortizacion: { name: 'Amortizaciones', area: 'Contabilidad' },
  nominas: { name: 'Nóminas y Seguridad Social', area: 'Laboral' },
  cierre: { name: 'Cierre contable', area: 'Contabilidad' },
  tesoreria: { name: 'Tesorería y pagos', area: 'Finanzas' },
  fiscalidad: { name: 'Impuesto sobre Sociedades', area: 'Fiscalidad' },
  finanzas: { name: 'Análisis financiero', area: 'Finanzas' },
  excel: { name: 'Excel y hojas de cálculo', area: 'Herramientas' },
  facturacion: { name: 'Facturación', area: 'Administración' },
  administracion: { name: 'Gestión documental y procedimientos', area: 'Administración' },
  comunicacion: { name: 'Comunicación empresarial', area: 'Habilidades' },
  gestion_tiempo: { name: 'Gestión del tiempo', area: 'Habilidades' },
  liderazgo: { name: 'Liderazgo', area: 'Habilidades' },
  atencion_cliente: { name: 'Atención al cliente', area: 'Habilidades' },
  negociacion: { name: 'Negociación', area: 'Habilidades' },
  conflictos: { name: 'Resolución de conflictos', area: 'Habilidades' },
  etica: { name: 'Ética y cumplimiento', area: 'Habilidades' },
};
