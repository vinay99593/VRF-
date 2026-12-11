import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  role: text('role').notNull().default('engineer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull().default(''),
  address: text('address').notNull().default(''),
  city: text('city').notNull().default(''),
  contactPerson: text('contact_person').notNull().default(''),
  telNo: text('tel_no').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const dealers = pgTable('dealers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull().default(''),
  address: text('address').notNull().default(''),
  city: text('city').notNull().default(''),
  contactPerson: text('contact_person').notNull().default(''),
  telNo: text('tel_no').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const engineers = pgTable('engineers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull().default(''),
  city: text('city').notNull().default(''),
  region: text('region').notNull().default(''),
  telNo: text('tel_no').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const equipmentCatalog = pgTable('equipment_catalog', {
  id: serial('id').primaryKey(),
  modelNumber: text('model_number').notNull().unique(),
  category: text('category').notNull(),
  type: text('type').notNull(),
  manufacturer: text('manufacturer').notNull().default('Blue Star'),
  shortLabel: text('short_label').notNull(),
  hp: doublePrecision('hp'),
  coolingCapacityKw: doublePrecision('cooling_capacity_kw').notNull().default(0),
  heatingCapacityKw: doublePrecision('heating_capacity_kw').notNull().default(0),
  nominalPipeLiquidMm: doublePrecision('nominal_pipe_liquid_mm'),
  nominalPipeGasMm: doublePrecision('nominal_pipe_gas_mm'),
  supportedCapacityMinKw: doublePrecision('supported_capacity_min_kw'),
  supportedCapacityMaxKw: doublePrecision('supported_capacity_max_kw'),
  refrigerantType: text('refrigerant_type').notNull().default('R410A'),
  electricalSpec: text('electrical_spec').notNull().default(''),
  dischargeCompatibility: text('discharge_compatibility').notNull().default('Both'),
  dimensionsMm: text('dimensions_mm').notNull().default(''),
  imageDataUrl: text('image_data_url').notNull().default(''),
  compatibleAccessories: text('compatible_accessories').notNull().default(''),
  approved: boolean('approved').notNull().default(true),
  isCustom: boolean('is_custom').notNull().default(false),
  description: text('description').notNull().default(''),
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  projectKey: text('project_key').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id').references(() => customers.id, {
    onDelete: 'set null',
  }),
  dealerId: integer('dealer_id').references(() => dealers.id, {
    onDelete: 'set null',
  }),
  engineerId: integer('engineer_id').references(() => engineers.id, {
    onDelete: 'set null',
  }),
  projectNumber: text('project_number').notNull().default(''),
  projectName: text('project_name').notNull(),
  siteAddress: text('site_address').notNull().default(''),
  projectLocation: text('project_location').notNull().default(''),
  projectDescription: text('project_description').notNull().default(''),
  projectDate: text('project_date').notNull().default(''),
  dischargeType: text('discharge_type').notNull().default('Top Discharge'),
  systemMode: text('system_mode').notNull().default('Cooling Only'),
  ambientTempC: doublePrecision('ambient_temp_c').notNull().default(43),
  indoorTempC: doublePrecision('indoor_temp_c').notNull().default(24),
  designCoolingLoadKw: doublePrecision('design_cooling_load_kw').notNull().default(0),
  designHeatingLoadKw: doublePrecision('design_heating_load_kw').notNull().default(0),
  altitudeM: doublePrecision('altitude_m').notNull().default(0),
  refrigerantType: text('refrigerant_type').notNull().default('R410A'),
  uomSettings: jsonb('uom_settings').notNull(),
  drawingSettings: jsonb('drawing_settings').notNull(),
  snapshotJson: jsonb('snapshot_json').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vrfSystems = pgTable('vrf_systems', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  systemKey: text('system_key').notNull(),
  systemNumber: integer('system_number').notNull(),
  name: text('name').notNull(),
  systemMode: text('system_mode').notNull().default('Cooling Only'),
  dischargeType: text('discharge_type').notNull().default('Top Discharge'),
  diversityMinPct: doublePrecision('diversity_min_pct').notNull().default(50),
  diversityMaxPct: doublePrecision('diversity_max_pct').notNull().default(130),
  pipingLimitsJson: jsonb('piping_limits_json').notNull(),
  pipingActualsJson: jsonb('piping_actuals_json').notNull(),
  refrigerantChargeKg: doublePrecision('refrigerant_charge_kg').notNull().default(0),
});

export const equipmentItems = pgTable('equipment_items', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  systemKey: text('system_key').notNull(),
  recordId: text('record_id').notNull(),
  equipmentId: text('equipment_id').notNull(),
  category: text('category').notNull(),
  type: text('type').notNull(),
  modelNumber: text('model_number').notNull(),
  manufacturer: text('manufacturer').notNull().default('Blue Star'),
  capacityKw: doublePrecision('capacity_kw').notNull().default(0),
  heatingCapacityKw: doublePrecision('heating_capacity_kw').notNull().default(0),
  hp: doublePrecision('hp'),
  quantity: integer('quantity').notNull().default(1),
  floor: text('floor').notNull().default(''),
  room: text('room').notNull().default(''),
  roomNumber: text('room_number').notNull().default(''),
  controllerType: text('controller_type').notNull().default('Wired Controller'),
  installLocation: text('install_location').notNull().default(''),
  rotationDeg: integer('rotation_deg').notNull().default(0),
  inDesign: boolean('in_design').notNull().default(true),
  inSld: boolean('in_sld').notNull().default(true),
  inFloorLayout: boolean('in_floor_layout').notNull().default(true),
  connected: boolean('connected').notNull().default(true),
  parentId: text('parent_id'),
  sldX: doublePrecision('sld_x').notNull().default(0),
  sldY: doublePrecision('sld_y').notNull().default(0),
  floorX: doublePrecision('floor_x').notNull().default(0),
  floorY: doublePrecision('floor_y').notNull().default(0),
  notes: text('notes').notNull().default(''),
});

export const refrigerantPipes = pgTable('refrigerant_pipes', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  systemKey: text('system_key').notNull(),
  pipeId: text('pipe_id').notNull(),
  pipeType: text('pipe_type').notNull().default('Liquid'),
  fromEquipmentId: text('from_equipment_id').notNull(),
  toEquipmentId: text('to_equipment_id').notNull(),
  diameterMm: doublePrecision('diameter_mm').notNull().default(9.5),
  gasDiameterMm: doublePrecision('gas_diameter_mm').notNull().default(15.9),
  lengthM: doublePrecision('length_m').notNull().default(0),
  elevationM: doublePrecision('elevation_m').notNull().default(0),
  elbowCount: integer('elbow_count').notNull().default(0),
  branchDirection: text('branch_direction').notNull().default('Right'),
  insulationSpec: text('insulation_spec').notNull().default('19mm Nitrile Rubber'),
  waypointsJson: jsonb('waypoints_json').notNull(),
});

export const drawingAnnotations = pgTable('drawing_annotations', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  systemKey: text('system_key').notNull(),
  annotationId: text('annotation_id').notNull(),
  kind: text('kind').notNull(),
  textContent: text('text_content').notNull(),
  x: doublePrecision('x').notNull().default(0),
  y: doublePrecision('y').notNull().default(0),
  x2: doublePrecision('x2'),
  y2: doublePrecision('y2'),
});

export const calculationResults = pgTable('calculation_results', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  calculatedAt: timestamp('calculated_at').defaultNow().notNull(),
  summaryJson: jsonb('summary_json').notNull(),
});

export const projectFiles = pgTable('project_files', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .references(() => projects.id, { onDelete: 'cascade' })
    .notNull(),
  fileName: text('file_name').notNull(),
  fileType: text('file_type').notNull(),
  byteSize: integer('byte_size').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 1. ODU Branch Piping (OL / ML)
export const oduBranchPipingStandards = pgTable('odu_branch_piping_standards', {
  id: serial('id').primaryKey(),
  oduHp: doublePrecision('odu_hp').notNull(),
  coolingCapacityKw: doublePrecision('cooling_capacity_kw').notNull().default(0),
  dischargeType: text('discharge_type').notNull().default('Top Discharge'),
  suctionDiaMm: doublePrecision('suction_dia_mm').notNull(),
  suctionDiaIn: text('suction_dia_in').notNull(),
  liquidDiaMm: doublePrecision('liquid_dia_mm').notNull(),
  liquidDiaIn: text('liquid_dia_in').notNull(),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. First Branch to IDUs (BL - Table 4)
export const firstBranchPipingStandards = pgTable('first_branch_piping_standards', {
  id: serial('id').primaryKey(),
  capacityRangeLabel: text('capacity_range_label').notNull(),
  minCapacityKw: doublePrecision('min_capacity_kw').notNull().default(0),
  maxCapacityKw: doublePrecision('max_capacity_kw').notNull().default(0),
  minCapacityTr: doublePrecision('min_capacity_tr').notNull().default(0),
  maxCapacityTr: doublePrecision('max_capacity_tr').notNull().default(0),
  suctionDiaMm: doublePrecision('suction_dia_mm').notNull(),
  suctionDiaIn: text('suction_dia_in').notNull(),
  liquidDiaMm: doublePrecision('liquid_dia_mm').notNull(),
  liquidDiaIn: text('liquid_dia_in').notNull(),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. ODU Field Pipe Connection
export const oduFieldPipeStandards = pgTable('odu_field_pipe_standards', {
  id: serial('id').primaryKey(),
  dischargeType: text('discharge_type').notNull().default('Top Discharge'),
  modelNumber: text('model_number').notNull(),
  oduHp: doublePrecision('odu_hp').notNull().default(0),
  coolingCapacityKw: doublePrecision('cooling_capacity_kw').notNull().default(0),
  suctionDiaMm: doublePrecision('suction_dia_mm').notNull(),
  suctionDiaIn: text('suction_dia_in').notNull(),
  liquidDiaMm: doublePrecision('liquid_dia_mm').notNull(),
  liquidDiaIn: text('liquid_dia_in').notNull(),
  oilEqualisingMm: doublePrecision('oil_equalising_mm'),
  oilEqualisingIn: text('oil_equalising_in').notNull().default(''),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. IDU Field Pipe Connection
export const iduFieldPipeStandards = pgTable('idu_field_pipe_standards', {
  id: serial('id').primaryKey(),
  modelNumber: text('model_number').notNull(),
  iduType: text('idu_type').notNull(),
  capacityTr: doublePrecision('capacity_tr').notNull().default(0),
  coolingCapacityKw: doublePrecision('cooling_capacity_kw').notNull().default(0),
  suctionDiaMm: doublePrecision('suction_dia_mm').notNull(),
  suctionDiaIn: text('suction_dia_in').notNull(),
  liquidDiaMm: doublePrecision('liquid_dia_mm').notNull(),
  liquidDiaIn: text('liquid_dia_in').notNull(),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 5. Refnet Standards (IDU_SIDE vs ODU_SIDE_INTERCONNECT)
export const refnetStandards = pgTable('refnet_standards', {
  id: serial('id').primaryKey(),
  refnetSide: text('refnet_side').notNull(), // 'IDU_SIDE' | 'ODU_SIDE_INTERCONNECT'
  modelNumber: text('model_number').notNull(),
  capacityRangeLabel: text('capacity_range_label').notNull(),
  minCapacityKw: doublePrecision('min_capacity_kw').notNull().default(0),
  maxCapacityKw: doublePrecision('max_capacity_kw').notNull().default(0),
  minCapacityTr: doublePrecision('min_capacity_tr').notNull().default(0),
  maxCapacityTr: doublePrecision('max_capacity_tr').notNull().default(0),
  suctionDiaMm: doublePrecision('suction_dia_mm'),
  liquidDiaMm: doublePrecision('liquid_dia_mm'),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
