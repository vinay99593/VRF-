export type TempUnit = 'C' | 'F';
export type CapacityUnit = 'KW' | 'TR';
export type RefrigerantUnit = 'Kg' | 'g';
export type PipeLengthUnit = 'm' | 'mm';

export interface UomSettings {
  temp: TempUnit;
  capacity: CapacityUnit;
  refrigerant: RefrigerantUnit;
  pipeLength: PipeLengthUnit;
  showModelTags: boolean;
  showPipeDiameters: boolean;
}

export interface DrawingSettings {
  gridEnabled: boolean;
  snapToGrid: boolean;
  gridSizePx: number;
  /** Calibrated pixels per metre (null = uncalibrated; manual lengths used) */
  scalePxPerMeter: number | null;
  sheetSize: 'A4' | 'A3' | 'A2';
  orientation: 'landscape' | 'portrait';
  pipeWastagePct: number;
  savedZoom?: number;
}

export type EquipmentCategory =
  | 'INDOOR_UNIT'
  | 'OUTDOOR_UNIT'
  | 'REFRIGERANT_ACCESSORY'
  | 'OTHER_EQUIPMENT';

export type IndoorUnitType =
  | 'High Wall'
  | 'Floor/Ceiling'
  | 'Vertical'
  | '1-Way Cassette'
  | '2-Way Cassette'
  | 'Compact'
  | '4-Way Cassette'
  | 'Concealed Ductable'
  | 'Ductable'
  | 'DFM'
  | 'Fresh Air Unit'
  | 'HRV'
  | 'VSD'
  | 'VFM'
  | 'AHU'
  | 'Wall Mounted'
  | 'Ceiling Suspended'
  | 'Floor Standing';

export type OutdoorUnitType =
  | 'Individual Outdoor Unit'
  | 'Modular Outdoor Combination';

export type RefrigerantAccessoryType =
  | 'Y Branch'
  | 'Branch Joint'
  | 'Header'
  | 'Refnet Joint'
  | 'Manufacturer Accessory';

export type OtherEquipmentType =
  | 'Wired Controller'
  | 'Central Controller'
  | 'DLT'
  | 'Communication Accessory'
  | 'Drain Accessory'
  | 'Electrical Accessory';

export type EquipmentType =
  | IndoorUnitType
  | OutdoorUnitType
  | RefrigerantAccessoryType
  | OtherEquipmentType;

export interface CatalogItem {
  modelNumber: string;
  category: EquipmentCategory;
  type: EquipmentType;
  manufacturer: string;
  shortLabel: string;
  dischargeType?: 'Top Discharge' | 'Side Discharge';
  dischargeCompatibility?: 'Top Discharge' | 'Side Discharge' | 'Both';
  dimensionsMm?: string;
  imageDataUrl?: string;
  capacityKw: number;
  heatingCapacityKw: number;
  hp?: number;
  nominalPipeLiquidMm?: number;
  nominalPipeGasMm?: number;
  supportedCapacityMinKw?: number;
  supportedCapacityMaxKw?: number;
  refrigerantType: string;
  electricalSpec: string;
  compatibleAccessories?: string;
  approved: boolean;
  isCustom?: boolean;
  description: string;
}

export interface EquipmentItem {
  /** Internal immutable record key */
  recordId: string;
  /** Engineering Equipment Tag / Unique Equipment ID displayed across all views */
  equipmentId: string;
  category: EquipmentCategory;
  type: EquipmentType;
  modelNumber: string;
  manufacturer?: string;
  capacityKw: number;
  heatingCapacityKw?: number;
  hp?: number;
  quantity?: number;
  floor: string;
  room: string;
  roomNumber?: string;
  systemId: string;
  controllerType?: string;
  installLocation?: string;
  rotationDeg?: number;
  /** Whether present in VRF System Design selection */
  inDesign: boolean;
  /** Whether placed in SLD Refrigerant Piping Diagram */
  inSld: boolean;
  /** Whether placed in Floor Layout Drawing */
  inFloorLayout: boolean;
  /** Whether hydraulically/electrically connected in system */
  connected: boolean;
  /** Parent node equipmentId on SLD (e.g., refnet or ODU) */
  parentId?: string;
  /** Position on SLD canvas */
  sldX: number;
  sldY: number;
  /** Position on Floor Layout canvas */
  floorX: number;
  floorY: number;
  /** Optional pipe length from parent in meters */
  pipeLengthM?: number;
  /** Elevation relative to ODU in meters */
  elevationM?: number;
  /** Explicit note or override */
  notes?: string;
}

export type PipeType = 'Liquid' | 'Gas' | 'Suction' | 'Oil Equalising';

export interface RefrigerantPipe {
  pipeId: string;
  systemId: string;
  pipeType: PipeType;
  fromEquipmentId: string;
  toEquipmentId: string;
  /** Liquid diameter (mm) */
  diameterMm: number;
  /** Gas diameter (mm) */
  gasDiameterMm: number;
  /** Calculated diameter from downstream load */
  calculatedLiquidMm?: number;
  calculatedGasMm?: number;
  /** Actual entered or scale-calibrated length (m) */
  lengthM: number;
  /** Whether length was manually entered vs auto-measured by scale */
  lengthSource: 'manual' | 'calibrated';
  elevationM: number;
  elbowCount?: number;
  branchDirection?: 'Right' | 'Left';
  insulationSpec: string;
  /** True when an engineer manually overrides the auto-calculated Table 4 diameter */
  manualOverride?: boolean;
  /** Required engineering justification when manualOverride is enabled */
  overrideReason?: string;
  waypoints: { x: number; y: number }[];
}

export type AnnotationKind =
  | 'dimension'
  | 'text'
  | 'floor_label'
  | 'branch_number'
  | 'system_label';

export interface DrawingAnnotation {
  id: string;
  systemId: string;
  kind: AnnotationKind;
  text: string;
  x: number;
  y: number;
  x2?: number;
  y2?: number;
}

export interface EquipmentRequirement {
  id: string;
  category: EquipmentCategory;
  type: EquipmentType;
  preferredModel: string;
  requiredCapacityKw: number;
  floor: string;
  room: string;
  systemId: string;
  requiredQty: number;
}

export interface PipingLimits {
  elevationOduHigherMaxM: number;
  elevationOduLowerMaxM: number;
  elevationBetweenIdusMaxM: number;
  eachOduPipingMaxM: number;
  oduPathMaxM: number;
  mostLargestPipingMaxM: number;
  farthestOduToIduMaxM: number;
  deltaLMaxM: number;
  eachIduPipingMaxM: number;
  totalPipingMaxM: number;
}

export interface PipingActuals {
  elevationOduToIduM: number;
  elevationBetweenIdusM: number;
  eachOduPipingM: number;
  oduPathM: number;
  mostLargestPipingM: number;
  farthestOduToIduM: number;
  deltaLM: number;
  eachIduPipingM: number;
  totalPipingM: number;
}

export interface PipeDiameterSummary {
  diameterMm: number;
  liquidLengthM: number;
  gasLengthM: number;
  lengthM: number;
}

export interface VrfSystem {
  id: string;
  systemNumber: number;
  name: string;
  systemMode: 'Cooling Only' | 'Heat Pump' | 'Cooling and Heating';
  dischargeType: 'Top Discharge' | 'Side Discharge';
  diversityMinPct: number;
  diversityMaxPct: number;
  pipingLimits: PipingLimits;
  pipingActuals: PipingActuals;
  pipeSizes: PipeDiameterSummary[];
  refrigerantChargeKg: number;
}

export interface ProjectDetails {
  projectName: string;
  projectNumber: string;
  projectDescription: string;
  siteAddress: string;
  projectLocation?: string;
  requiredCapacityTr?: number;
  defaultPipeLengthM?: number;
  defaultElbows?: number;
  date: string;
  dischargeType: 'Top Discharge' | 'Side Discharge';
  customer: {
    name: string;
    address: string;
    city: string;
    contactPerson: string;
    telNo: string;
  };
  dealer: {
    name: string;
    address: string;
    city: string;
    contactPerson: string;
    telNo: string;
  };
  bsl: {
    engineerName: string;
    city: string;
    region: string;
    telNo: string;
  };
  designCondition: {
    systemType: 'Cooling Only' | 'Heat Pump' | 'Cooling and Heating';
    ambientTempC: number;
    indoorTempC: number;
    designCoolingLoadKw: number;
    designHeatingLoadKw: number;
    altitudeM: number;
    refrigerantType: string;
  };
}

export interface VrfProject {
  id: string;
  version: string;
  lastSavedAt: string;
  lastOpenedAt?: string;
  statusLabel?: 'Verified (PASS)' | 'Draft' | 'Needs Review';
  details: ProjectDetails;
  uom: UomSettings;
  drawingSettings: DrawingSettings;
  systems: VrfSystem[];
  requirements: EquipmentRequirement[];
  equipment: EquipmentItem[];
  pipes: RefrigerantPipe[];
  annotations: DrawingAnnotation[];
}

export interface SavedProjectMeta {
  id: number;
  projectKey: string;
  projectNumber: string;
  projectName: string;
  customerName: string;
  siteAddress: string;
  projectDate: string;
  dischargeType: 'Top Discharge' | 'Side Discharge';
  systemMode: string;
  updatedAt: string;
  lastOpenedAt: string;
  systemCount: number;
  oduCount: number;
  equipmentCount: number;
  pipeCount: number;
  status: 'Verified (PASS)' | 'Draft' | 'Needs Review';
  source?: 'cloud' | 'local';
}

export type ScheduleStatus =
  | 'MATCH'
  | 'MISSING'
  | 'EXTRA'
  | 'UNCONNECTED'
  | 'DUPLICATE'
  | 'NOT VERIFIED';

export interface EquipmentScheduleRow {
  serialNumber: number;
  rowKey: string;
  category: EquipmentCategory;
  type: EquipmentType;
  modelNumber: string;
  capacityKw: number;
  hp?: number;
  floor: string;
  room: string;
  systemId: string;
  systemNumber: number;
  requiredQty: number;
  selectedQty: number;
  connectedQty: number;
  drawingSldQty: number;
  drawingFloorQty: number;
  scheduleQty: number;
  verifiedQty: number;
  status: ScheduleStatus;
  statusReason: string;
  linkedRecordIds: string[];
  linkedEquipmentIds: string[];
}

export type VerificationCheckStatus = 'PASS' | 'WARNING' | 'FAIL';

export interface EngineeringCheckResult {
  id: string;
  title: string;
  status: VerificationCheckStatus;
  summary: string;
  details: string;
  affectedSystemIds: string[];
}

export interface DetectedIssue {
  id: string;
  severity: 'CRITICAL' | 'WARNING';
  issueType:
    | 'MISSING'
    | 'EXTRA'
    | 'UNCONNECTED'
    | 'DUPLICATE'
    | 'NOT VERIFIED'
    | 'CAPACITY_MISMATCH'
    | 'DRAWING_SYNC'
    | 'PIPING_LIMIT'
    | 'INVALID_CONNECTION';
  title: string;
  systemId: string;
  systemLabel: string;
  equipmentId?: string;
  recordId?: string;
  modelNumber?: string;
  problemDescription: string;
  correctionAction: string;
  targetView: 'sld' | 'floor' | 'schedule' | 'capacity';
  autoFixable?: boolean;
}

export interface SystemCapacitySummary {
  systemId: string;
  systemNumber: number;
  systemName: string;
  indoorCount: number;
  outdoorCount: number;
  outdoorModulesCount: number;
  refnetCount: number;
  controllerCount: number;
  accessoryCount: number;
  totalIndoorCapacityKw: number;
  totalIndoorHeatingKw: number;
  totalOutdoorCapacityKw: number;
  totalOutdoorHeatingKw: number;
  totalOutdoorHp: number;
  connectedRatioPct: number;
  diversityMinPct: number;
  diversityMaxPct: number;
  capacityStatus: 'OK' | 'UNDERSIZED_ODU' | 'OVERSIZED_ODU' | 'NO_ODU' | 'NO_IDU';
  capacityMessage: string;
}

export interface CrossViewConsistency {
  category: string;
  vrfDesignCount: number;
  sldCount: number;
  floorLayoutCount: number;
  scheduleCount: number;
  databaseCount: number;
  consistent: boolean;
}

export interface VerificationSummary {
  totalIndoorUnits: number;
  totalOutdoorUnits: number;
  totalOutdoorHp: number;
  totalBranchJoints: number;
  totalControllers: number;
  totalAccessories: number;
  totalVrfSystems: number;
  totalIndoorCapacityKw: number;
  totalIndoorHeatingKw: number;
  totalOutdoorCapacityKw: number;
  totalOutdoorHeatingKw: number;
  totalConnectedCapacityKw: number;
  overallConnectedRatioPct: number;
  missingCount: number;
  extraCount: number;
  unconnectedCount: number;
  duplicateIdCount: number;
  unverifiedCount: number;
  totalRequiredQty: number;
  totalSelectedQty: number;
  totalPlacedQty: number;
  totalConnectedQty: number;
  totalVerifiedQty: number;
  quantityAccuracyPct: number;
  engineeringAccuracyPct: number;
  allChecksPassed: boolean;
  overallCompliance: 'PASS' | 'NON-COMPLIANT';
  categoryBreakdown: {
    category: EquipmentCategory;
    label: string;
    totalUnits: number;
    capacityKw: number;
    byType: { type: string; count: number; capacityKw: number }[];
  }[];
  modelBreakdown: {
    modelNumber: string;
    category: EquipmentCategory;
    type: EquipmentType;
    count: number;
    unitCapacityKw: number;
    totalCapacityKw: number;
    bySystem: Record<string, number>;
  }[];
  scheduleRows: EquipmentScheduleRow[];
  systemCapacities: SystemCapacitySummary[];
  crossViewChecks: CrossViewConsistency[];
  engineeringChecks: EngineeringCheckResult[];
  issues: DetectedIssue[];
}

export type TechnicalStandardTableKey =
  | 'odu_branch_piping'
  | 'first_branch_piping'
  | 'odu_field_connections'
  | 'idu_field_connections'
  | 'refnet_standards';

export interface OduBranchPipeStandard {
  id?: number;
  oduHp: number;
  coolingCapacityKw: number;
  dischargeType: string;
  suctionDiaMm: number;
  suctionDiaIn: string;
  liquidDiaMm: number;
  liquidDiaIn: string;
  notes: string;
}

export interface FirstBranchIduPipeStandard {
  id?: number;
  capacityRangeLabel: string;
  minCapacityKw: number;
  maxCapacityKw: number;
  minCapacityTr: number;
  maxCapacityTr: number;
  suctionDiaMm: number;
  suctionDiaIn: string;
  liquidDiaMm: number;
  liquidDiaIn: string;
  notes: string;
}

export interface OduFieldPipeStandard {
  id?: number;
  dischargeType: 'Top Discharge' | 'Side Discharge';
  modelNumber: string;
  oduHp: number;
  coolingCapacityKw: number;
  suctionDiaMm: number;
  suctionDiaIn: string;
  liquidDiaMm: number;
  liquidDiaIn: string;
  oilEqualisingMm: number | null;
  oilEqualisingIn: string;
  notes: string;
}

export interface IduFieldPipeStandard {
  id?: number;
  modelNumber: string;
  iduType: string;
  capacityTr: number;
  coolingCapacityKw: number;
  suctionDiaMm: number;
  suctionDiaIn: string;
  liquidDiaMm: number;
  liquidDiaIn: string;
  notes: string;
}

export interface RefnetStandardItem {
  id?: number;
  refnetSide: 'IDU_SIDE' | 'ODU_SIDE_INTERCONNECT';
  modelNumber: string;
  capacityRangeLabel: string;
  minCapacityKw: number;
  maxCapacityKw: number;
  minCapacityTr: number;
  maxCapacityTr: number;
  suctionDiaMm?: number | null;
  liquidDiaMm?: number | null;
  notes: string;
}

export interface TechnicalStandardsBundle {
  oduBranchPiping: OduBranchPipeStandard[];
  firstBranchIduPiping: FirstBranchIduPipeStandard[];
  oduFieldConnections: OduFieldPipeStandard[];
  iduFieldConnections: IduFieldPipeStandard[];
  refnetStandards: RefnetStandardItem[];
}

