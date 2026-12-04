// Subconjunto del cuadro de cuentas del PGC (RD 1514/2007) para el selector de cuentas.
export const PGC = [
  ['100', 'Capital social'], ['112', 'Reserva legal'], ['129', 'Resultado del ejercicio'], ['170', 'Deudas a largo plazo con entidades de crédito'],
  ['206', 'Aplicaciones informáticas'], ['211', 'Construcciones'], ['213', 'Maquinaria'], ['216', 'Mobiliario'], ['217', 'Equipos para procesos de información'], ['218', 'Elementos de transporte'],
  ['280', 'Amortización acumulada del inmovilizado intangible'], ['281', 'Amortización acumulada del inmovilizado material'], ['2816', 'Amortización acumulada de mobiliario'], ['2817', 'Amortización acumulada de equipos para procesos de información'], ['2818', 'Amortización acumulada de elementos de transporte'],
  ['300', 'Mercaderías'], ['400', 'Proveedores'], ['401', 'Proveedores, efectos comerciales a pagar'], ['407', 'Anticipos a proveedores'], ['410', 'Acreedores por prestaciones de servicios'],
  ['430', 'Clientes'], ['431', 'Clientes, efectos comerciales a cobrar'], ['436', 'Clientes de dudoso cobro'], ['438', 'Anticipos de clientes'], ['440', 'Deudores'],
  ['460', 'Anticipos de remuneraciones'], ['465', 'Remuneraciones pendientes de pago'],
  ['470', 'Hacienda Pública, deudora por diversos conceptos'], ['4700', 'Hacienda Pública, deudora por IVA'], ['4709', 'Hacienda Pública, deudora por devolución de impuestos'],
  ['472', 'Hacienda Pública, IVA soportado'], ['473', 'Hacienda Pública, retenciones y pagos a cuenta'],
  ['475', 'Hacienda Pública, acreedora por conceptos fiscales'], ['4750', 'Hacienda Pública, acreedora por IVA'], ['4751', 'Hacienda Pública, acreedora por retenciones practicadas'], ['4752', 'Hacienda Pública, acreedora por impuesto sobre sociedades'],
  ['476', 'Organismos de la Seguridad Social, acreedores'], ['477', 'Hacienda Pública, IVA repercutido'],
  ['480', 'Gastos anticipados'], ['485', 'Ingresos anticipados'], ['490', 'Deterioro de valor de créditos por operaciones comerciales'],
  ['520', 'Deudas a corto plazo con entidades de crédito'], ['523', 'Proveedores de inmovilizado a corto plazo'], ['551', 'Cuenta corriente con socios y administradores'], ['555', 'Partidas pendientes de aplicación'],
  ['570', 'Caja, euros'], ['572', 'Bancos e instituciones de crédito c/c vista, euros'],
  ['600', 'Compras de mercaderías'], ['601', 'Compras de materias primas'], ['602', 'Compras de otros aprovisionamientos'], ['606', 'Descuentos sobre compras por pronto pago'], ['608', 'Devoluciones de compras y operaciones similares'], ['609', '"Rappels" por compras'],
  ['621', 'Arrendamientos y cánones'], ['622', 'Reparaciones y conservación'], ['623', 'Servicios de profesionales independientes'], ['624', 'Transportes'], ['625', 'Primas de seguros'], ['626', 'Servicios bancarios y similares'], ['627', 'Publicidad, propaganda y relaciones públicas'], ['628', 'Suministros'], ['629', 'Otros servicios'],
  ['630', 'Impuesto sobre beneficios'], ['6300', 'Impuesto corriente'], ['631', 'Otros tributos'], ['640', 'Sueldos y salarios'], ['641', 'Indemnizaciones'], ['642', 'Seguridad Social a cargo de la empresa'], ['649', 'Otros gastos sociales'],
  ['650', 'Pérdidas de créditos comerciales incobrables'], ['662', 'Intereses de deudas'], ['669', 'Otros gastos financieros'], ['678', 'Gastos excepcionales'], ['681', 'Amortización del inmovilizado material'], ['694', 'Pérdidas por deterioro de créditos por operaciones comerciales'],
  ['700', 'Ventas de mercaderías'], ['705', 'Prestaciones de servicios'], ['706', 'Descuentos sobre ventas por pronto pago'], ['708', 'Devoluciones de ventas y operaciones similares'], ['709', '"Rappels" sobre ventas'],
  ['752', 'Ingresos por arrendamientos'], ['759', 'Ingresos por servicios diversos'], ['769', 'Otros ingresos financieros'], ['794', 'Reversión del deterioro de créditos por operaciones comerciales'],
];
export const accountName = (code) => (PGC.find(([c]) => c === String(code)) || [null, ''])[1];
