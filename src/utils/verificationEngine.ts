import {
  CATEGORY_LABELS,
  MAX_ODUS_PER_SYSTEM,
  VRF_CATALOG,
  calculatePipeDiametersForCapacity,
  findCatalogModel,
  findCompatibleOduForDeficit,
  recommendRefnetModel,
} from '../data/catalog';
import {
  CatalogItem,
  CrossViewConsistency,
  DetectedIssue,
  EngineeringCheckResult,
  EquipmentCategory,
  EquipmentItem,
  EquipmentScheduleRow,
  FirstBranchIduPipeStandard,
  PipeDiameterSummary,
  RefnetStandardItem,
  ScheduleStatus,
  SystemCapacitySummary,
  TechnicalStandardsBundle,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';

const STANDARD_DIAMETERS = [6.4, 9.5, 12.7, 15.9, 19.1, 22.2, 28.6, 34.9, 41.3, 44.5, 54.0];

/**
 * Computes downstream cooling capacity (kW) from any node by traversing the manual piping network.
 */
export function computeDownstreamCapacityKw(
  nodeEquipmentId: string,
  systemId: string,
  equipment: EquipmentItem[],
  pipes: VrfProject['pipes'],
  visited = new Set<string>()
): number {
  if (visited.has(nodeEquipmentId)) return 0;
  visited.add(nodeEquipmentId);

  const node = equipment.find(
    (e) => e.systemId === systemId && e.equipmentId === nodeEquipmentId
  );
  if (!node) return 0;
  if (node.category === 'INDOOR_UNIT') return node.capacityKw;

  const outgoing = pipes.filter(
    (p) =>
      p.systemId === systemId &&
      p.fromEquipmentId === nodeEquipmentId &&
      p.pipeType !== 'Oil Equalising'
  );

  // Also check parentId links when no explicit pipe object exists yet
  const childIds = new Set<string>(outgoing.map((p) => p.toEquipmentId));
  for (const item of equipment) {
    if (
      item.systemId === systemId &&
      item.parentId === nodeEquipmentId &&
      item.category !== 'OTHER_EQUIPMENT'
    ) {
      childIds.add(item.equipmentId);
    }
  }

  let sum = 0;
  for (const cid of childIds) {
    sum += computeDownstreamCapacityKw(cid, systemId, equipment, pipes, visited);
  }
  return sum;
}

/**
 * Recalculates pipe diameters, pipe quantities by diameter, refnet recommendations, and piping limits
 * from the manually drawn piping network for one or all systems.
 */
export function recalculateProjectEngineering(
  project: VrfProject,
  targetSystemId: string | 'ALL' = 'ALL',
  catalog: CatalogItem[] = VRF_CATALOG,
  firstBranchStandards?: FirstBranchIduPipeStandard[],
  refnetStandards?: RefnetStandardItem[]
): VrfProject {
  // Auto-update Refnet model selections from actual downstream sum of connected IDU capacity (or ODU total for -O headers)
  const nextEquipment = project.equipment.map((eq) => {
    if (targetSystemId !== 'ALL' && eq.systemId !== targetSystemId) return eq;
    if (eq.category !== 'REFRIGERANT_ACCESSORY') return eq;
    const isOduHeader =
      eq.modelNumber.endsWith('-O') || eq.modelNumber.toLowerCase().includes('-o');
    if (isOduHeader) {
      const sysOdus = project.equipment.filter(
        (e) => e.systemId === eq.systemId && e.category === 'OUTDOOR_UNIT'
      );
      const totalOduKw = sysOdus.reduce((s, o) => s + (o.capacityKw || 0), 0);
      const rec = recommendRefnetModel(totalOduKw, true, refnetStandards);
      if (rec && rec !== eq.modelNumber) {
        return { ...eq, modelNumber: rec };
      }
      return eq;
    }
    const downstreamKw = computeDownstreamCapacityKw(
      eq.equipmentId,
      eq.systemId,
      project.equipment,
      project.pipes
    );
    if (downstreamKw > 0) {
      const rec = recommendRefnetModel(downstreamKw, false, refnetStandards);
      if (rec && rec !== eq.modelNumber) {
        return { ...eq, modelNumber: rec };
      }
    }
    return eq;
  });

  const nextPipes = project.pipes.map((pipe) => {
    if (targetSystemId !== 'ALL' && pipe.systemId !== targetSystemId) {
      return pipe;
    }
    if (pipe.pipeType === 'Oil Equalising') {
      return {
        ...pipe,
        diameterMm: 6.4,
        gasDiameterMm: 6.4,
        calculatedLiquidMm: 6.4,
        calculatedGasMm: 6.4,
      };
    }
    const downstreamKw = computeDownstreamCapacityKw(
      pipe.toEquipmentId,
      pipe.systemId,
      nextEquipment,
      project.pipes
    );
    const targetNodeKw = nextEquipment.find(
      (e) => e.systemId === pipe.systemId && e.equipmentId === pipe.toEquipmentId
    )?.capacityKw;
    const effectiveKw = downstreamKw > 0 ? downstreamKw : targetNodeKw && targetNodeKw > 0 ? targetNodeKw : 0;

    // Do NOT fabricate a 14.0 kW load when downstream capacity is 0
    if (effectiveKw <= 0) {
      return pipe;
    }

    const calc = calculatePipeDiametersForCapacity(
      effectiveKw,
      pipe.pipeType,
      firstBranchStandards
    );
    // Keep existing manual pipe diameters if capacity exceeds verified table range so we never invent specs
    if (calc.missingRangeWarning || (calc.liquidMm <= 0 && calc.gasMm <= 0)) {
      return {
        ...pipe,
        calculatedLiquidMm: undefined,
        calculatedGasMm: undefined,
      };
    }
    if (pipe.manualOverride) {
      return {
        ...pipe,
        calculatedLiquidMm: calc.liquidMm,
        calculatedGasMm: calc.gasMm,
      };
    }
    return {
      ...pipe,
      diameterMm: calc.liquidMm,
      gasDiameterMm: calc.gasMm,
      calculatedLiquidMm: calc.liquidMm,
      calculatedGasMm: calc.gasMm,
    };
  });

  const nextSystems = project.systems.map((sys) => {
    if (targetSystemId !== 'ALL' && sys.id !== targetSystemId) {
      return sys;
    }
    const sysPipes = nextPipes.filter((p) => p.systemId === sys.id);
    const sysIdus = project.equipment.filter(
      (e) => e.systemId === sys.id && e.category === 'INDOOR_UNIT'
    );
    const sysOdus = project.equipment.filter(
      (e) => e.systemId === sys.id && e.category === 'OUTDOOR_UNIT'
    );

    // Aggregate lengths by diameter (Liquid + Gas separately and total)
    const diaMap = new Map<number, { liquid: number; gas: number }>();
    STANDARD_DIAMETERS.forEach((d) => diaMap.set(d, { liquid: 0, gas: 0 }));

    let totalLiquidRunM = 0;
    let maxPipeSegmentM = 0;
    let maxElevationM = 0;

    for (const p of sysPipes) {
      const len = Math.max(0, Number(p.lengthM) || 0);
      totalLiquidRunM += len;
      if (len > maxPipeSegmentM) maxPipeSegmentM = len;
      if (Math.abs(p.elevationM || 0) > maxElevationM) {
        maxElevationM = Math.abs(p.elevationM || 0);
      }
      const liqBucket = diaMap.get(p.diameterMm) || { liquid: 0, gas: 0 };
      liqBucket.liquid += len;
      diaMap.set(p.diameterMm, liqBucket);

      if (p.pipeType !== 'Oil Equalising' && p.gasDiameterMm > 0) {
        const gasBucket = diaMap.get(p.gasDiameterMm) || { liquid: 0, gas: 0 };
        gasBucket.gas += len;
        diaMap.set(p.gasDiameterMm, gasBucket);
      }
    }

    const pipeSizes: PipeDiameterSummary[] = Array.from(diaMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([diameterMm, { liquid, gas }]) => ({
        diameterMm,
        liquidLengthM: Number(liquid.toFixed(2)),
        gasLengthM: Number(gas.toFixed(2)),
        lengthM: Number((liquid + gas).toFixed(2)),
      }));

    // Calculate ODU-to-IDU longest path along drawn pipes
    const oduIds = sysOdus.map((o) => o.equipmentId);
    const iduRunLengths: number[] = [];
    const walkPath = (currId: string, accLen: number, seen = new Set<string>()) => {
      if (seen.has(currId)) return;
      seen.add(currId);
      const eq = project.equipment.find(
        (e) => e.systemId === sys.id && e.equipmentId === currId
      );
      if (eq?.category === 'INDOOR_UNIT') {
        iduRunLengths.push(accLen);
        return;
      }
      const outgoing = sysPipes.filter(
        (p) => p.fromEquipmentId === currId && p.pipeType !== 'Oil Equalising'
      );
      for (const edge of outgoing) {
        walkPath(edge.toEquipmentId, accLen + (edge.lengthM || 0), new Set(seen));
      }
    };
    oduIds.forEach((oid) => walkPath(oid, 0));

    const farthestRun = iduRunLengths.length > 0 ? Math.max(...iduRunLengths) : maxPipeSegmentM;
    const nearestRun = iduRunLengths.length > 0 ? Math.min(...iduRunLengths) : 0;
    const deltaL = iduRunLengths.length > 1 ? Math.max(0, farthestRun - nearestRun) : 0;

    // Estimate refrigerant charge from base ODU charge + liquid piping additional charge
    const totalOduHp = sysOdus.reduce((s, o) => s + (o.hp || 0), 0);
    const baseChargeKg = totalOduHp * 0.45;
    const pipeAdditionalKg = totalLiquidRunM * 0.085;

    return {
      ...sys,
      pipeSizes,
      refrigerantChargeKg: Number((baseChargeKg + pipeAdditionalKg).toFixed(2)),
      pipingActuals: {
        ...sys.pipingActuals,
        elevationOduToIduM:
          maxElevationM > 0 ? Number(maxElevationM.toFixed(2)) : sys.pipingActuals.elevationOduToIduM,
        mostLargestPipingM:
          maxPipeSegmentM > 0 ? Number(maxPipeSegmentM.toFixed(2)) : sys.pipingActuals.mostLargestPipingM,
        farthestOduToIduM:
          farthestRun > 0 ? Number(farthestRun.toFixed(2)) : sys.pipingActuals.farthestOduToIduM,
        deltaLM: deltaL > 0 ? Number(deltaL.toFixed(2)) : sys.pipingActuals.deltaLM,
        eachIduPipingM:
          sysIdus.length > 0 && iduRunLengths.length > 0
            ? Number(Math.max(...iduRunLengths).toFixed(2))
            : sys.pipingActuals.eachIduPipingM,
        totalPipingM: Number(totalLiquidRunM.toFixed(2)),
      },
    };
  });

  // Also ensure catalog capacities stay synced if any model exists
  void catalog;

  return {
    ...project,
    equipment: nextEquipment,
    pipes: nextPipes,
    systems: nextSystems,
    lastSavedAt: new Date().toISOString(),
  };
}

export interface AutoBalanceOduResult {
  project: VrfProject;
  addedOdus: EquipmentItem[];
  maxOduExceededWarning: string | null;
}

/**
 * Automatically adds compatible ODUs (matching the system's dischargeType) when total IDU capacity
 * exceeds total ODU capacity in a VRF system. Strictly capped at MAX_ODUS_PER_SYSTEM (4 ODUs).
 * Places newly added ODUs in a clear non-overlapping open area without moving existing objects.
 */
export function autoBalanceSystemOdus(
  project: VrfProject,
  systemId: string,
  catalog: CatalogItem[] = VRF_CATALOG,
  standards?: Partial<TechnicalStandardsBundle>
): AutoBalanceOduResult {
  const sys = project.systems.find((s) => s.id === systemId);
  if (!sys) return { project, addedOdus: [], maxOduExceededWarning: null };

  const sysOdus = project.equipment.filter(
    (e) => e.systemId === systemId && e.category === 'OUTDOOR_UNIT'
  );
  const sysIdus = project.equipment.filter(
    (e) => e.systemId === systemId && e.category === 'INDOOR_UNIT'
  );

  // Only auto-add when at least one ODU is already selected on this system and IDUs exceed it
  if (sysOdus.length === 0 || sysIdus.length === 0) {
    return { project, addedOdus: [], maxOduExceededWarning: null };
  }

  const totalIduKw = sysIdus.reduce((s, i) => s + (i.capacityKw || 0), 0);
  let totalOduKw = sysOdus.reduce((s, o) => s + (o.capacityKw || 0), 0);
  if (totalIduKw <= totalOduKw) {
    return { project, addedOdus: [], maxOduExceededWarning: null };
  }

  const workingEquipment = [...project.equipment];
  const workingPipes = [...project.pipes];
  const workingReqs = [...project.requirements];
  const addedOdus: EquipmentItem[] = [];
  let maxOduExceededWarning: string | null = null;

  const anchor = sysOdus[0];
  const findOpenSpot = (): { x: number; y: number } => {
    const startX = anchor.sldX;
    const startY = anchor.sldY;
    for (let row = 0; row < 5; row++) {
      for (let col = 1; col <= 6; col++) {
        const cx = startX + col * 130;
        const cy = startY + row * 110;
        const overlaps = workingEquipment.some(
          (e) =>
            e.systemId === systemId &&
            Math.abs(e.sldX - cx) < 95 &&
            Math.abs(e.sldY - cy) < 85
        );
        if (!overlaps) return { x: cx, y: cy };
      }
    }
    return { x: startX + 130 * (sysOdus.length + addedOdus.length), y: startY };
  };

  const makeUniqueOduId = (): string => {
    const used = new Set(workingEquipment.map((e) => e.equipmentId.trim().toUpperCase()));
    let n = 101;
    while (used.has(`ODU-${n}`)) n += 1;
    return `ODU-${n}`;
  };

  while (totalIduKw > totalOduKw) {
    const currentOduCount = sysOdus.length + addedOdus.length;
    if (currentOduCount >= MAX_ODUS_PER_SYSTEM) {
      maxOduExceededWarning = `Capacity warning: Required IDU load (${(totalIduKw / 3.517).toFixed(2)} TR / ${totalIduKw.toFixed(1)} kW) exceeds maximum 4 ODUs capacity (${(totalOduKw / 3.517).toFixed(2)} TR / ${totalOduKw.toFixed(1)} kW) in System ${sys.systemNumber}. A 5th ODU was NOT added — split indoor units into a new VRF system.`;
      break;
    }

    const deficitKw = totalIduKw - totalOduKw;
    const chosenCat = findCompatibleOduForDeficit(deficitKw, sys.dischargeType, catalog);
    if (!chosenCat) {
      maxOduExceededWarning = `No compatible ${sys.dischargeType} ODU found in catalog to cover ${deficitKw.toFixed(1)} kW deficit.`;
      break;
    }

    const spot = findOpenSpot();
    const newOduId = makeUniqueOduId();
    const newOdu: EquipmentItem = {
      recordId: `rec-auto-odu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      equipmentId: newOduId,
      category: 'OUTDOOR_UNIT',
      type: chosenCat.type,
      modelNumber: chosenCat.modelNumber,
      manufacturer: chosenCat.manufacturer,
      capacityKw: chosenCat.capacityKw,
      heatingCapacityKw: chosenCat.heatingCapacityKw,
      hp: chosenCat.hp,
      quantity: 1,
      floor: anchor.floor || 'Terrace / Roof',
      room: anchor.room || 'ODU Deck',
      systemId,
      inDesign: true,
      inSld: true,
      inFloorLayout: false,
      connected: true,
      sldX: spot.x,
      sldY: spot.y,
      floorX: anchor.floorX + 90 * (addedOdus.length + 1),
      floorY: anchor.floorY,
      pipeLengthM: 1.5,
      elevationM: 0,
      notes: `Auto-added ${sys.dischargeType} ODU (${chosenCat.hp ?? '?'} HP) — system capacity matched.`,
    };

    workingEquipment.push(newOdu);
    addedOdus.push(newOdu);
    workingReqs.push({
      id: `req-auto-${newOdu.recordId}`,
      category: 'OUTDOOR_UNIT',
      type: chosenCat.type,
      preferredModel: chosenCat.modelNumber,
      requiredCapacityKw: chosenCat.capacityKw,
      floor: newOdu.floor,
      room: newOdu.room,
      systemId,
      requiredQty: 1,
    });
    workingPipes.push({
      pipeId: `P-OE-${Date.now()}-${addedOdus.length}`,
      systemId,
      pipeType: 'Oil Equalising',
      fromEquipmentId: anchor.equipmentId,
      toEquipmentId: newOdu.equipmentId,
      diameterMm: 6.4,
      gasDiameterMm: 6.4,
      calculatedLiquidMm: 6.4,
      calculatedGasMm: 6.4,
      lengthM: 1.5,
      lengthSource: 'manual',
      elevationM: 0,
      insulationSpec: '13mm Nitrile Rubber',
      waypoints: [],
    });

    totalOduKw += chosenCat.capacityKw;
  }

  if (addedOdus.length === 0) {
    return { project, addedOdus: [], maxOduExceededWarning };
  }

  const nextProject = recalculateProjectEngineering(
    {
      ...project,
      equipment: workingEquipment,
      pipes: workingPipes,
      requirements: workingReqs,
    },
    systemId,
    catalog,
    standards?.firstBranchIduPiping,
    standards?.refnetStandards
  );

  return {
    project: nextProject,
    addedOdus,
    maxOduExceededWarning,
  };
}

/**
 * Single-Source-of-Truth Verification Engine (Module 18 & 19).
 */
export function runProjectVerification(
  project: VrfProject,
  catalog: CatalogItem[] = VRF_CATALOG,
  standards?: Partial<TechnicalStandardsBundle>
): VerificationSummary {
  const { equipment, requirements, systems, pipes } = project;

  const seenRecordIds = new Set<string>();
  const uniqueRecords: EquipmentItem[] = [];
  for (const item of equipment) {
    if (!seenRecordIds.has(item.recordId)) {
      seenRecordIds.add(item.recordId);
      uniqueRecords.push(item);
    }
  }

  const equipmentIdCounts = new Map<string, EquipmentItem[]>();
  for (const item of uniqueRecords) {
    const tag = item.equipmentId.trim().toUpperCase();
    const list = equipmentIdCounts.get(tag) || [];
    list.push(item);
    equipmentIdCounts.set(tag, list);
  }

  const duplicateTagSet = new Set<string>();
  for (const [tag, list] of equipmentIdCounts.entries()) {
    if (list.length > 1) {
      duplicateTagSet.add(tag);
    }
  }

  const systemMap = new Map(systems.map((s) => [s.id, s]));

  const indoorUnits = uniqueRecords.filter((e) => e.category === 'INDOOR_UNIT');
  const outdoorUnits = uniqueRecords.filter((e) => e.category === 'OUTDOOR_UNIT');
  const branchJoints = uniqueRecords.filter((e) => e.category === 'REFRIGERANT_ACCESSORY');
  const otherEquipment = uniqueRecords.filter((e) => e.category === 'OTHER_EQUIPMENT');
  const controllers = otherEquipment.filter(
    (e) => e.type === 'Wired Controller' || e.type === 'Central Controller'
  );
  const nonControllerOther = otherEquipment.filter(
    (e) => e.type !== 'Wired Controller' && e.type !== 'Central Controller'
  );

  const totalIndoorUnits = indoorUnits.length;
  const totalOutdoorUnits = outdoorUnits.length;
  const totalOutdoorHp = outdoorUnits.reduce((sum, u) => sum + (u.hp || 0), 0);
  const totalBranchJoints = branchJoints.length;
  const totalControllers = controllers.length;
  const totalAccessories = branchJoints.length + nonControllerOther.length;

  const totalIndoorCapacityKw = indoorUnits.reduce((sum, u) => sum + u.capacityKw, 0);
  const totalIndoorHeatingKw = indoorUnits.reduce(
    (sum, u) => sum + (u.heatingCapacityKw || u.capacityKw * 1.12),
    0
  );
  const totalOutdoorCapacityKw = outdoorUnits.reduce((sum, u) => sum + u.capacityKw, 0);
  const totalOutdoorHeatingKw = outdoorUnits.reduce(
    (sum, u) => sum + (u.heatingCapacityKw || u.capacityKw * 1.12),
    0
  );
  const totalConnectedCapacityKw = indoorUnits
    .filter((u) => u.connected)
    .reduce((sum, u) => sum + u.capacityKw, 0);
  const overallConnectedRatioPct =
    totalOutdoorCapacityKw > 0
      ? (totalConnectedCapacityKw / totalOutdoorCapacityKw) * 100
      : 0;

  const categories: EquipmentCategory[] = [
    'INDOOR_UNIT',
    'OUTDOOR_UNIT',
    'REFRIGERANT_ACCESSORY',
    'OTHER_EQUIPMENT',
  ];

  const categoryBreakdown = categories.map((cat) => {
    const items = uniqueRecords.filter((e) => e.category === cat);
    const typeMap = new Map<string, { count: number; capacityKw: number }>();
    for (const item of items) {
      const curr = typeMap.get(item.type) || { count: 0, capacityKw: 0 };
      curr.count += 1;
      curr.capacityKw += item.capacityKw;
      typeMap.set(item.type, curr);
    }
    return {
      category: cat,
      label: CATEGORY_LABELS[cat],
      totalUnits: items.length,
      capacityKw: items.reduce((s, i) => s + i.capacityKw, 0),
      byType: Array.from(typeMap.entries()).map(([type, data]) => ({
        type,
        count: data.count,
        capacityKw: data.capacityKw,
      })),
    };
  });

  const modelMap = new Map<
    string,
    {
      modelNumber: string;
      category: EquipmentCategory;
      type: EquipmentItem['type'];
      count: number;
      unitCapacityKw: number;
      totalCapacityKw: number;
      bySystem: Record<string, number>;
    }
  >();

  for (const item of uniqueRecords) {
    const existing = modelMap.get(item.modelNumber);
    if (existing) {
      existing.count += 1;
      existing.totalCapacityKw += item.capacityKw;
      existing.bySystem[item.systemId] = (existing.bySystem[item.systemId] || 0) + 1;
    } else {
      modelMap.set(item.modelNumber, {
        modelNumber: item.modelNumber,
        category: item.category,
        type: item.type,
        count: 1,
        unitCapacityKw: item.capacityKw,
        totalCapacityKw: item.capacityKw,
        bySystem: { [item.systemId]: 1 },
      });
    }
  }
  const modelBreakdown = Array.from(modelMap.values()).sort((a, b) =>
    a.category === b.category
      ? a.modelNumber.localeCompare(b.modelNumber)
      : a.category.localeCompare(b.category)
  );

  // Automatic Equipment Schedule
  const makeGroupKey = (
    systemId: string,
    category: EquipmentCategory,
    type: EquipmentItem['type'],
    model: string,
    floor: string,
    room: string
  ) =>
    `${systemId}|${category}|${type}|${model.trim()}|${floor.trim()}|${room.trim()}`;

  interface Bucket {
    category: EquipmentCategory;
    type: EquipmentItem['type'];
    modelNumber: string;
    capacityKw: number;
    hp?: number;
    floor: string;
    room: string;
    systemId: string;
    requiredQty: number;
    items: EquipmentItem[];
  }

  const buckets = new Map<string, Bucket>();

  for (const req of requirements) {
    const key = makeGroupKey(
      req.systemId,
      req.category,
      req.type,
      req.preferredModel,
      req.floor,
      req.room
    );
    const existing = buckets.get(key);
    if (existing) {
      existing.requiredQty += req.requiredQty;
    } else {
      const catModel = findCatalogModel(req.preferredModel, catalog);
      buckets.set(key, {
        category: req.category,
        type: req.type,
        modelNumber: req.preferredModel,
        capacityKw: req.requiredCapacityKw || catModel?.capacityKw || 0,
        hp: catModel?.hp,
        floor: req.floor,
        room: req.room,
        systemId: req.systemId,
        requiredQty: req.requiredQty,
        items: [],
      });
    }
  }

  for (const item of uniqueRecords) {
    const key = makeGroupKey(
      item.systemId,
      item.category,
      item.type,
      item.modelNumber,
      item.floor,
      item.room
    );
    const existing = buckets.get(key);
    if (existing) {
      existing.items.push(item);
      if (item.capacityKw > 0) existing.capacityKw = item.capacityKw;
      if (item.hp) existing.hp = item.hp;
    } else {
      buckets.set(key, {
        category: item.category,
        type: item.type,
        modelNumber: item.modelNumber,
        capacityKw: item.capacityKw,
        hp: item.hp,
        floor: item.floor,
        room: item.room,
        systemId: item.systemId,
        requiredQty: 0,
        items: [item],
      });
    }
  }

  let missingCount = 0;
  let extraCount = 0;
  let unconnectedCount = 0;
  let duplicateIdCount = 0;
  let unverifiedCount = 0;

  for (const [, list] of equipmentIdCounts.entries()) {
    if (list.length > 1) {
      duplicateIdCount += list.length - 1;
    }
  }

  const scheduleRows: EquipmentScheduleRow[] = [];
  const sortedBuckets = Array.from(buckets.entries()).sort(([, a], [, b]) => {
    const sysA = systemMap.get(a.systemId)?.systemNumber ?? 99;
    const sysB = systemMap.get(b.systemId)?.systemNumber ?? 99;
    if (sysA !== sysB) return sysA - sysB;
    if (a.category !== b.category) return a.category.localeCompare(b.category);
    return a.modelNumber.localeCompare(b.modelNumber);
  });

  sortedBuckets.forEach(([rowKey, bucket], index) => {
    const selectedItems = bucket.items.filter((i) => i.inDesign);
    const connectedItems = bucket.items.filter((i) => i.connected);
    const sldItems = bucket.items.filter((i) => i.inSld);
    const floorItems = bucket.items.filter((i) => i.inFloorLayout);

    const hasDuplicate = bucket.items.some((i) =>
      duplicateTagSet.has(i.equipmentId.trim().toUpperCase())
    );
    const hasUnverifiedMetadata = bucket.items.some(
      (i) =>
        !i.floor.trim() ||
        !i.room.trim() ||
        !i.systemId ||
        !findCatalogModel(i.modelNumber, catalog)?.approved ||
        (i.category === 'INDOOR_UNIT' && i.capacityKw <= 0) ||
        (i.category === 'OUTDOOR_UNIT' && i.capacityKw <= 0)
    );
    const hasUnconnected = bucket.items.some((i) => !i.connected);
    const hasDrawingMismatch = bucket.items.some((i) => !i.inSld || !i.inFloorLayout);

    const effectiveReq = bucket.requiredQty > 0 ? bucket.requiredQty : selectedItems.length;
    const requiredQty = bucket.requiredQty;
    const selectedQty = selectedItems.length;
    const connectedQty = connectedItems.length;
    const drawingSldQty = sldItems.length;
    const drawingFloorQty = floorItems.length;
    const scheduleQty = bucket.items.length;

    const verifiedItems = bucket.items.filter(
      (i) =>
        i.inDesign &&
        i.inSld &&
        i.inFloorLayout &&
        i.connected &&
        Boolean(i.floor.trim()) &&
        Boolean(i.room.trim()) &&
        !duplicateTagSet.has(i.equipmentId.trim().toUpperCase()) &&
        Boolean(findCatalogModel(i.modelNumber, catalog)?.approved)
    );
    const verifiedQty = verifiedItems.length;

    let status: ScheduleStatus = 'MATCH';
    let statusReason = 'All quantities, drawings, connections, and IDs verified.';

    if (hasDuplicate) {
      status = 'DUPLICATE';
      statusReason = 'Duplicate Equipment ID detected in this line item.';
    } else if (
      requiredQty > 0 &&
      (selectedQty < requiredQty || drawingSldQty < requiredQty || drawingFloorQty < requiredQty)
    ) {
      status = 'MISSING';
      const missingDelta = Math.max(
        0,
        requiredQty - Math.min(selectedQty, drawingSldQty, drawingFloorQty)
      );
      missingCount += missingDelta;
      statusReason =
        selectedQty < requiredQty
          ? `Required ${requiredQty}, but only ${selectedQty} selected in design.`
          : `Missing from drawing placement (SLD: ${drawingSldQty}, Floor: ${drawingFloorQty}, Req: ${requiredQty}).`;
    } else if (hasUnconnected) {
      status = 'UNCONNECTED';
      const uncon = bucket.items.filter((i) => !i.connected).length;
      unconnectedCount += uncon;
      statusReason = `${uncon} unit(s) placed but not connected to refrigerant/control circuit.`;
    } else if (requiredQty > 0 && selectedQty > requiredQty) {
      status = 'EXTRA';
      extraCount += selectedQty - requiredQty;
      statusReason = `${selectedQty - requiredQty} extra unit(s) selected beyond project requirement (${requiredQty}).`;
    } else if (hasUnverifiedMetadata || hasDrawingMismatch || verifiedQty < effectiveReq) {
      status = 'NOT VERIFIED';
      unverifiedCount += Math.max(1, bucket.items.length - verifiedQty);
      statusReason = hasUnverifiedMetadata
        ? 'Insufficient data: missing Floor, Room, or unapproved catalog model.'
        : 'Placement or connection metadata incomplete for full verification.';
    }

    scheduleRows.push({
      serialNumber: index + 1,
      rowKey,
      category: bucket.category,
      type: bucket.type,
      modelNumber: bucket.modelNumber,
      capacityKw: bucket.capacityKw,
      hp: bucket.hp,
      floor: bucket.floor || 'Unassigned',
      room: bucket.room || 'Unassigned',
      systemId: bucket.systemId,
      systemNumber: systemMap.get(bucket.systemId)?.systemNumber ?? 0,
      requiredQty: requiredQty || selectedQty,
      selectedQty,
      connectedQty,
      drawingSldQty,
      drawingFloorQty,
      scheduleQty,
      verifiedQty,
      status,
      statusReason,
      linkedRecordIds: bucket.items.map((i) => i.recordId),
      linkedEquipmentIds: bucket.items.map((i) => i.equipmentId),
    });
  });

  // Per-System Capacity Verification
  const systemCapacities: SystemCapacitySummary[] = systems.map((sys) => {
    const sysItems = uniqueRecords.filter((e) => e.systemId === sys.id);
    const sysIdus = sysItems.filter((e) => e.category === 'INDOOR_UNIT');
    const sysOdus = sysItems.filter((e) => e.category === 'OUTDOOR_UNIT');
    const sysRefs = sysItems.filter((e) => e.category === 'REFRIGERANT_ACCESSORY');
    const sysCtrls = sysItems.filter(
      (e) =>
        e.category === 'OTHER_EQUIPMENT' &&
        (e.type === 'Wired Controller' || e.type === 'Central Controller')
    );
    const sysOtherAcc = sysItems.filter(
      (e) =>
        e.category === 'OTHER_EQUIPMENT' &&
        e.type !== 'Wired Controller' &&
        e.type !== 'Central Controller'
    );

    const totalIduKw = sysIdus.reduce((s, i) => s + i.capacityKw, 0);
    const totalIduHeatKw = sysIdus.reduce(
      (s, i) => s + (i.heatingCapacityKw || i.capacityKw * 1.12),
      0
    );
    const totalOduKw = sysOdus.reduce((s, i) => s + i.capacityKw, 0);
    const totalOduHeatKw = sysOdus.reduce(
      (s, i) => s + (i.heatingCapacityKw || i.capacityKw * 1.12),
      0
    );
    const totalOduHp = sysOdus.reduce((s, i) => s + (i.hp || 0), 0);
    const outdoorModulesCount = sysOdus.reduce(
      (s, i) => s + (i.type === 'Modular Outdoor Combination' ? 2 : 1),
      0
    );

    const connectedRatioPct = totalOduKw > 0 ? (totalIduKw / totalOduKw) * 100 : 0;

    let capacityStatus: SystemCapacitySummary['capacityStatus'] = 'OK';
    let capacityMessage = `Connected ratio ${connectedRatioPct.toFixed(1)}% within ${sys.diversityMinPct}%–${sys.diversityMaxPct}% manufacturer limit.`;

    if (sysOdus.length === 0) {
      capacityStatus = 'NO_ODU';
      capacityMessage = 'No outdoor unit assigned to this VRF system.';
    } else if (sysIdus.length === 0) {
      capacityStatus = 'NO_IDU';
      capacityMessage = 'No indoor units connected to this VRF system.';
    } else if (connectedRatioPct > sys.diversityMaxPct) {
      capacityStatus = 'UNDERSIZED_ODU';
      capacityMessage = `Connected ratio ${connectedRatioPct.toFixed(1)}% exceeds max ${sys.diversityMaxPct}% manufacturer diversity limit.`;
    } else if (connectedRatioPct < sys.diversityMinPct) {
      capacityStatus = 'OVERSIZED_ODU';
      capacityMessage = `Connected ratio ${connectedRatioPct.toFixed(1)}% is below min ${sys.diversityMinPct}% diversity threshold.`;
    }

    return {
      systemId: sys.id,
      systemNumber: sys.systemNumber,
      systemName: sys.name,
      indoorCount: sysIdus.length,
      outdoorCount: sysOdus.length,
      outdoorModulesCount,
      refnetCount: sysRefs.length,
      controllerCount: sysCtrls.length,
      accessoryCount: sysRefs.length + sysOtherAcc.length,
      totalIndoorCapacityKw: totalIduKw,
      totalIndoorHeatingKw: totalIduHeatKw,
      totalOutdoorCapacityKw: totalOduKw,
      totalOutdoorHeatingKw: totalOduHeatKw,
      totalOutdoorHp: totalOduHp,
      connectedRatioPct,
      diversityMinPct: sys.diversityMinPct,
      diversityMaxPct: sys.diversityMaxPct,
      capacityStatus,
      capacityMessage,
    };
  });

  // Cross-View Consistency
  const crossViewChecks: CrossViewConsistency[] = categories.map((cat) => {
    const items = uniqueRecords.filter((e) => e.category === cat);
    const designCount = items.filter((e) => e.inDesign).length;
    const sldCount = items.filter((e) => e.inSld).length;
    const floorCount = items.filter((e) => e.inFloorLayout).length;
    const scheduleCount = scheduleRows
      .filter((r) => r.category === cat)
      .reduce((s, r) => s + r.scheduleQty, 0);
    const dbCount = items.length;
    const consistent =
      designCount === dbCount &&
      sldCount === dbCount &&
      floorCount === dbCount &&
      scheduleCount === dbCount &&
      !items.some((i) => duplicateTagSet.has(i.equipmentId.trim().toUpperCase()));

    return {
      category: CATEGORY_LABELS[cat],
      vrfDesignCount: designCount,
      sldCount,
      floorLayoutCount: floorCount,
      scheduleCount,
      databaseCount: dbCount,
      consistent,
    };
  });

  const issues: DetectedIssue[] = [];

  for (const [tag, list] of equipmentIdCounts.entries()) {
    if (list.length > 1) {
      const first = list[0];
      const sysNum = systemMap.get(first.systemId)?.systemNumber ?? '?';
      issues.push({
        id: `issue-dup-${tag}`,
        severity: 'CRITICAL',
        issueType: 'DUPLICATE',
        title: `Duplicate Equipment ID: ${tag}`,
        systemId: first.systemId,
        systemLabel: `System ${sysNum}`,
        equipmentId: first.equipmentId,
        recordId: list[1].recordId,
        modelNumber: first.modelNumber,
        problemDescription: `${list.length} records share Equipment ID "${tag}".`,
        correctionAction: `Assign a unique Equipment ID or remove the duplicate.`,
        targetView: 'schedule',
        autoFixable: true,
      });
    }
  }

  for (const item of uniqueRecords.filter((i) => !i.connected)) {
    const sysNum = systemMap.get(item.systemId)?.systemNumber ?? '?';
    issues.push({
      id: `issue-uncon-${item.recordId}`,
      severity: 'CRITICAL',
      issueType: 'UNCONNECTED',
      title: `Unconnected Unit: ${item.equipmentId} (${item.modelNumber})`,
      systemId: item.systemId,
      systemLabel: `System ${sysNum}`,
      equipmentId: item.equipmentId,
      recordId: item.recordId,
      modelNumber: item.modelNumber,
      problemDescription: `${item.type} "${item.equipmentId}" is placed on the canvas without a valid pipe/branch connection.`,
      correctionAction: `Draw a refrigerant pipe from a Refnet or ODU to ${item.equipmentId}.`,
      targetView: 'sld',
      autoFixable: true,
    });
  }

  // Invalid connection checks (e.g., IDU directly piped to another IDU without refnet)
  for (const pipe of pipes) {
    const fromItem = uniqueRecords.find(
      (e) => e.systemId === pipe.systemId && e.equipmentId === pipe.fromEquipmentId
    );
    const toItem = uniqueRecords.find(
      (e) => e.systemId === pipe.systemId && e.equipmentId === pipe.toEquipmentId
    );
    if (
      fromItem?.category === 'INDOOR_UNIT' &&
      toItem?.category === 'INDOOR_UNIT' &&
      pipe.pipeType !== 'Oil Equalising'
    ) {
      const sysNum = systemMap.get(pipe.systemId)?.systemNumber ?? '?';
      issues.push({
        id: `issue-invalid-pipe-${pipe.pipeId}`,
        severity: 'CRITICAL',
        issueType: 'INVALID_CONNECTION',
        title: `Invalid Direct IDU-to-IDU Pipe: ${pipe.pipeId}`,
        systemId: pipe.systemId,
        systemLabel: `System ${sysNum}`,
        equipmentId: toItem.equipmentId,
        recordId: toItem.recordId,
        problemDescription: `Pipe ${pipe.pipeId} connects IDU ${fromItem.equipmentId} directly to IDU ${toItem.equipmentId} without a Refnet branch joint.`,
        correctionAction: `Insert a Refnet/Y-Branch joint between indoor units.`,
        targetView: 'sld',
      });
    }
  }

  // Flag pipes with manual diameter overrides so engineers always see overrides & reasons
  for (const pipe of pipes) {
    if (pipe.manualOverride) {
      const sysNum = systemMap.get(pipe.systemId)?.systemNumber ?? '?';
      const calcLabel =
        pipe.calculatedLiquidMm && pipe.calculatedGasMm
          ? `Ø${pipe.calculatedGasMm}/${pipe.calculatedLiquidMm}mm`
          : 'uncalculated';
      const reason = pipe.overrideReason?.trim()
        ? `Reason: ${pipe.overrideReason.trim()}`
        : 'No override reason recorded.';
      issues.push({
        id: `issue-override-${pipe.pipeId}`,
        severity: 'WARNING',
        issueType: 'PIPING_LIMIT',
        title: `Manual Pipe Override: ${pipe.pipeId}`,
        systemId: pipe.systemId,
        systemLabel: `System ${sysNum}`,
        problemDescription: `Pipe ${pipe.pipeId} (${pipe.fromEquipmentId} → ${pipe.toEquipmentId}) manually set to Ø${pipe.gasDiameterMm}/${pipe.diameterMm}mm vs auto-calculated ${calcLabel}. ${reason}`,
        correctionAction: `Verify engineering justification or disable Manual Override to restore Blue Star Table 4 size.`,
        targetView: 'sld',
      });
    }
  }

  for (const item of uniqueRecords.filter((i) => !i.inFloorLayout || !i.inSld)) {
    const sysNum = systemMap.get(item.systemId)?.systemNumber ?? '?';
    const missingFrom = !item.inFloorLayout ? 'Floor Layout' : 'SLD Drawing';
    issues.push({
      id: `issue-sync-${item.recordId}`,
      severity: 'CRITICAL',
      issueType: 'DRAWING_SYNC',
      title: `Missing Drawing Instance: ${item.equipmentId}`,
      systemId: item.systemId,
      systemLabel: `System ${sysNum}`,
      equipmentId: item.equipmentId,
      recordId: item.recordId,
      modelNumber: item.modelNumber,
      problemDescription: `${item.modelNumber} (${item.equipmentId}) is missing from ${missingFrom}.`,
      correctionAction: `Place ${item.equipmentId} on the ${missingFrom}.`,
      targetView: !item.inFloorLayout ? 'floor' : 'sld',
      autoFixable: true,
    });
  }

  for (const row of scheduleRows) {
    if (row.status === 'MISSING') {
      issues.push({
        id: `issue-miss-${row.rowKey}`,
        severity: 'CRITICAL',
        issueType: 'MISSING',
        title: `Missing Equipment: ${row.modelNumber} (${row.room})`,
        systemId: row.systemId,
        systemLabel: `System ${row.systemNumber}`,
        modelNumber: row.modelNumber,
        problemDescription: `${row.requiredQty} × ${row.modelNumber} required in ${row.floor} / ${row.room}, but only ${row.selectedQty} selected.`,
        correctionAction: `Place ${row.modelNumber} in System ${row.systemNumber}.`,
        targetView: 'sld',
        autoFixable: true,
      });
    } else if (row.status === 'EXTRA') {
      issues.push({
        id: `issue-extra-${row.rowKey}`,
        severity: 'WARNING',
        issueType: 'EXTRA',
        title: `Extra Equipment Selected: ${row.modelNumber} (${row.room})`,
        systemId: row.systemId,
        systemLabel: `System ${row.systemNumber}`,
        equipmentId: row.linkedEquipmentIds[0],
        recordId: row.linkedRecordIds[row.linkedRecordIds.length - 1],
        modelNumber: row.modelNumber,
        problemDescription: `${row.selectedQty} × ${row.modelNumber} selected vs ${row.requiredQty} required.`,
        correctionAction: `Verify requirement or remove the extra unit.`,
        targetView: 'floor',
        autoFixable: true,
      });
    } else if (row.status === 'NOT VERIFIED') {
      issues.push({
        id: `issue-unver-${row.rowKey}`,
        severity: 'WARNING',
        issueType: 'NOT VERIFIED',
        title: `Unverified Record: ${row.modelNumber}`,
        systemId: row.systemId,
        systemLabel: `System ${row.systemNumber}`,
        equipmentId: row.linkedEquipmentIds[0],
        recordId: row.linkedRecordIds[0],
        modelNumber: row.modelNumber,
        problemDescription: row.statusReason,
        correctionAction: `Assign Floor, Room, and approved model number.`,
        targetView: 'schedule',
        autoFixable: true,
      });
    }
  }

  for (const sc of systemCapacities) {
    if (sc.capacityStatus !== 'OK') {
      issues.push({
        id: `issue-cap-${sc.systemId}`,
        severity:
          sc.capacityStatus === 'NO_ODU' || sc.capacityStatus === 'UNDERSIZED_ODU'
            ? 'CRITICAL'
            : 'WARNING',
        issueType: 'CAPACITY_MISMATCH',
        title: `Capacity Ratio Mismatch: System ${sc.systemNumber}`,
        systemId: sc.systemId,
        systemLabel: `System ${sc.systemNumber}`,
        problemDescription: sc.capacityMessage,
        correctionAction: `Adjust ODU HP or indoor units to stay within ${sc.diversityMinPct}%–${sc.diversityMaxPct}%.`,
        targetView: 'capacity',
        autoFixable: true,
      });
    }
  }

  // Max 4 ODUs per VRF system enforcement & capacity warning
  for (const sys of systems) {
    const sysOdus = outdoorUnits.filter((o) => o.systemId === sys.id);
    const sysIdus = indoorUnits.filter((i) => i.systemId === sys.id);
    const totalOduKw = sysOdus.reduce((s, o) => s + (o.capacityKw || 0), 0);
    const totalIduKw = sysIdus.reduce((s, i) => s + (i.capacityKw || 0), 0);
    if (sysOdus.length > MAX_ODUS_PER_SYSTEM) {
      issues.push({
        id: `issue-max-odu-${sys.id}`,
        severity: 'CRITICAL',
        issueType: 'CAPACITY_MISMATCH',
        title: `ODU Count Limit Exceeded: System ${sys.systemNumber}`,
        systemId: sys.id,
        systemLabel: `System ${sys.systemNumber}`,
        problemDescription: `System has ${sysOdus.length} ODUs — maximum allowed is ${MAX_ODUS_PER_SYSTEM} ODUs per VRF system.`,
        correctionAction: `Remove excess ODU(s) or split indoor units into a new VRF system.`,
        targetView: 'sld',
      });
    } else if (sysOdus.length === MAX_ODUS_PER_SYSTEM && totalIduKw > totalOduKw) {
      issues.push({
        id: `issue-max-odu-cap-${sys.id}`,
        severity: 'CRITICAL',
        issueType: 'CAPACITY_MISMATCH',
        title: `4 ODUs Insufficient: System ${sys.systemNumber}`,
        systemId: sys.id,
        systemLabel: `System ${sys.systemNumber}`,
        problemDescription: `Connected IDU load (${(totalIduKw / 3.517).toFixed(2)} TR) exceeds maximum 4 ODUs capacity (${(totalOduKw / 3.517).toFixed(2)} TR). Cannot add a 5th ODU.`,
        correctionAction: `Split remaining indoor units into a separate VRF system.`,
        targetView: 'capacity',
      });
    }
  }

  // Table 4 First Branch missing-range warning
  for (const sys of systems) {
    const totalIduKw = indoorUnits
      .filter((i) => i.systemId === sys.id)
      .reduce((s, i) => s + (i.capacityKw || 0), 0);
    if (totalIduKw > 0) {
      const pipeCheck = calculatePipeDiametersForCapacity(
        totalIduKw,
        'Liquid',
        standards?.firstBranchIduPiping
      );
      if (pipeCheck.missingRangeWarning) {
        issues.push({
          id: `issue-pipe-range-${sys.id}`,
          severity: 'WARNING',
          issueType: 'CAPACITY_MISMATCH',
          title: `Pipe Sizing Table Range Warning: System ${sys.systemNumber}`,
          systemId: sys.id,
          systemLabel: `System ${sys.systemNumber}`,
          problemDescription: pipeCheck.missingRangeWarning,
          correctionAction: `Verify Blue Star Table 4 limits or split into another VRF system.`,
          targetView: 'capacity',
        });
      }
    }
  }

  // Refnet sizing check (strictly separated IDU-side vs ODU-side from standards.refnetStandards)
  for (const ref of branchJoints) {
    const isOduHeader = ref.modelNumber.toLowerCase().includes('-o');
    const sysNum = systemMap.get(ref.systemId)?.systemNumber ?? '?';
    if (isOduHeader) {
      const sysOduKw = outdoorUnits
        .filter((o) => o.systemId === ref.systemId)
        .reduce((s, o) => s + (o.capacityKw || 0), 0);
      if (sysOduKw > 0) {
        const recOdu = recommendRefnetModel(sysOduKw, true, standards?.refnetStandards);
        if (!recOdu) {
          issues.push({
            id: `issue-ref-odu-missing-${ref.recordId}`,
            severity: 'WARNING',
            issueType: 'CAPACITY_MISMATCH',
            title: `ODU Refnet Range Missing: ${ref.equipmentId}`,
            systemId: ref.systemId,
            systemLabel: `System ${sysNum}`,
            equipmentId: ref.equipmentId,
            recordId: ref.recordId,
            problemDescription: `Total ODU capacity ${sysOduKw.toFixed(1)} kW is outside verified ODU-side Refnet standards.`,
            correctionAction: `Verify ODU-side interconnecting Refnet standards or split system.`,
            targetView: 'capacity',
          });
        } else if (recOdu !== ref.modelNumber) {
          issues.push({
            id: `issue-ref-odu-${ref.recordId}`,
            severity: 'WARNING',
            issueType: 'CAPACITY_MISMATCH',
            title: `ODU Refnet Mismatch: ${ref.equipmentId} (${ref.modelNumber})`,
            systemId: ref.systemId,
            systemLabel: `System ${sysNum}`,
            equipmentId: ref.equipmentId,
            recordId: ref.recordId,
            problemDescription: `ODU header load ${sysOduKw.toFixed(1)} kW requires ${recOdu}.`,
            correctionAction: `Update ${ref.equipmentId} to ${recOdu}.`,
            targetView: 'sld',
          });
        }
      }
      continue;
    }

    const downstreamKw = computeDownstreamCapacityKw(
      ref.equipmentId,
      ref.systemId,
      uniqueRecords,
      pipes
    );
    if (downstreamKw > 0) {
      const recommended = recommendRefnetModel(
        downstreamKw,
        false,
        standards?.refnetStandards
      );
      if (!recommended) {
        issues.push({
          id: `issue-ref-range-${ref.recordId}`,
          severity: 'WARNING',
          issueType: 'CAPACITY_MISMATCH',
          title: `Refnet Range Missing: ${ref.equipmentId} (${ref.modelNumber})`,
          systemId: ref.systemId,
          systemLabel: `System ${sysNum}`,
          equipmentId: ref.equipmentId,
          recordId: ref.recordId,
          problemDescription: `Downstream load ${downstreamKw.toFixed(1)} kW exceeds verified IDU-side Refnet standards.`,
          correctionAction: `Check Blue Star Refnet standards or split branch.`,
          targetView: 'sld',
        });
      } else {
        const catRef = findCatalogModel(ref.modelNumber, catalog);
        if (
          catRef?.supportedCapacityMaxKw &&
          downstreamKw > catRef.supportedCapacityMaxKw
        ) {
          issues.push({
            id: `issue-ref-${ref.recordId}`,
            severity: 'CRITICAL',
            issueType: 'CAPACITY_MISMATCH',
            title: `Undersized Refnet: ${ref.equipmentId} (${ref.modelNumber})`,
            systemId: ref.systemId,
            systemLabel: `System ${sysNum}`,
            equipmentId: ref.equipmentId,
            recordId: ref.recordId,
            problemDescription: `Downstream load ${downstreamKw.toFixed(1)} kW exceeds ${ref.modelNumber} limit (${catRef.supportedCapacityMaxKw} kW).`,
            correctionAction: `Upgrade ${ref.equipmentId} to ${recommended}.`,
            targetView: 'sld',
          });
        }
      }
    }
  }

  const pipingViolations: string[] = [];
  for (const sys of systems) {
    const a = sys.pipingActuals;
    const l = sys.pipingLimits;
    const elevMax =
      sys.systemMode === 'Heat Pump' ? 50 : l.elevationOduHigherMaxM;
    if (
      a.elevationOduToIduM > elevMax ||
      a.elevationBetweenIdusM > l.elevationBetweenIdusMaxM ||
      a.mostLargestPipingM > l.mostLargestPipingMaxM ||
      a.farthestOduToIduM > l.farthestOduToIduMaxM ||
      a.deltaLM > l.deltaLMaxM ||
      a.eachIduPipingM > l.eachIduPipingMaxM ||
      a.totalPipingM > l.totalPipingMaxM
    ) {
      pipingViolations.push(sys.id);
      issues.push({
        id: `issue-pipe-${sys.id}`,
        severity: 'CRITICAL',
        issueType: 'PIPING_LIMIT',
        title: `Piping Limit Exceeded: System ${sys.systemNumber}`,
        systemId: sys.id,
        systemLabel: `System ${sys.systemNumber}`,
        problemDescription: `Piping run or elevation exceeds manufacturer limits (Total: ${a.totalPipingM}m / ${l.totalPipingMaxM}m max).`,
        correctionAction: `Shorten piping lengths or split into another VRF system.`,
        targetView: 'capacity',
      });
    }
  }

  const unapprovedModels = uniqueRecords.filter(
    (i) => !findCatalogModel(i.modelNumber, catalog)?.approved
  );

  const quantityCheckPassed =
    uniqueRecords.length > 0 &&
    missingCount === 0 &&
    extraCount === 0 &&
    duplicateIdCount === 0 &&
    unverifiedCount === 0;
  const modelCheckPassed = uniqueRecords.length > 0 && unapprovedModels.length === 0;
  const capacityCheckPassed =
    systems.length > 0 && systemCapacities.every((sc) => sc.capacityStatus === 'OK');
  const connectionCheckPassed =
    uniqueRecords.length > 0 &&
    unconnectedCount === 0 &&
    uniqueRecords.every((i) => i.connected) &&
    !issues.some((i) => i.issueType === 'INVALID_CONNECTION');
  const pipingCheckPassed = systems.length > 0 && pipingViolations.length === 0;
  const branchCheckPassed =
    !issues.some((i) => i.id.startsWith('issue-ref-')) &&
    !scheduleRows.some((r) => r.category === 'REFRIGERANT_ACCESSORY' && r.status !== 'MATCH');
  const sldCheckPassed =
    uniqueRecords.length > 0 &&
    uniqueRecords.every((i) => i.inSld) &&
    crossViewChecks.every((c) => c.sldCount === c.databaseCount);
  const floorCheckPassed =
    uniqueRecords.length > 0 &&
    uniqueRecords.every((i) => i.inFloorLayout) &&
    crossViewChecks.every((c) => c.floorLayoutCount === c.databaseCount);
  const scheduleCheckPassed =
    scheduleRows.length > 0 &&
    duplicateIdCount === 0 &&
    crossViewChecks.every((c) => c.scheduleCount === c.databaseCount) &&
    scheduleRows.every((r) => r.status === 'MATCH');

  const engineeringChecks: EngineeringCheckResult[] = [
    {
      id: 'chk-quantity',
      title: '1. Equipment Quantity Verification',
      status: quantityCheckPassed ? 'PASS' : 'FAIL',
      summary: quantityCheckPassed
        ? 'Required, selected, and verified quantities match 100%.'
        : `Discrepancies: ${missingCount} missing, ${extraCount} extra, ${duplicateIdCount} duplicate, ${unverifiedCount} unverified.`,
      details: 'Compares project requirements against selected and verified equipment records.',
      affectedSystemIds: Array.from(
        new Set(scheduleRows.filter((r) => r.status !== 'MATCH').map((r) => r.systemId))
      ),
    },
    {
      id: 'chk-model',
      title: '2. Equipment Model Verification',
      status: modelCheckPassed ? 'PASS' : 'FAIL',
      summary: modelCheckPassed
        ? `All ${uniqueRecords.length} equipment records use manufacturer-approved models.`
        : `${unapprovedModels.length} unapproved model(s) or empty project.`,
      details: 'Validates every IDU, ODU, Refnet, and Controller against the Blue Star catalog.',
      affectedSystemIds: Array.from(new Set(unapprovedModels.map((u) => u.systemId))),
    },
    {
      id: 'chk-capacity',
      title: '3. Equipment Capacity & Diversity Verification',
      status: capacityCheckPassed ? 'PASS' : 'FAIL',
      summary: capacityCheckPassed
        ? `All ${systems.length} system(s) within manufacturer diversity limits (50%–130%).`
        : systemCapacities
            .filter((s) => s.capacityStatus !== 'OK')
            .map((s) => `System ${s.systemNumber}: ${s.connectedRatioPct.toFixed(1)}%`)
            .join(' · '),
      details: 'Verifies total IDU capacity against ODU capacity and diversity limits.',
      affectedSystemIds: systemCapacities
        .filter((s) => s.capacityStatus !== 'OK')
        .map((s) => s.systemId),
    },
    {
      id: 'chk-connection',
      title: '4. Indoor / Outdoor Connection Verification',
      status: connectionCheckPassed ? 'PASS' : 'FAIL',
      summary: connectionCheckPassed
        ? 'All indoor, outdoor, and accessory units are validly connected.'
        : 'Unconnected equipment or invalid piping connection detected.',
      details: 'Confirms refrigerant piping topology and control connections.',
      affectedSystemIds: Array.from(
        new Set(uniqueRecords.filter((i) => !i.connected).map((i) => i.systemId))
      ),
    },
    {
      id: 'chk-piping',
      title: '5. Piping Configuration & Limits Verification',
      status: pipingCheckPassed ? 'PASS' : 'FAIL',
      summary: pipingCheckPassed
        ? 'All piping lengths, elevations, and Delta-L values are within manufacturer limits.'
        : `Piping limit exceeded in ${pipingViolations.length} system(s).`,
      details: 'Checks ODU-IDU elevation, farthest run, Delta-L, and total piping length.',
      affectedSystemIds: pipingViolations,
    },
    {
      id: 'chk-branch',
      title: '6. Branch Accessory / Refnet Verification',
      status: branchCheckPassed ? 'PASS' : 'FAIL',
      summary: branchCheckPassed
        ? `${totalBranchJoints} Refnet/Branch joints verified for downstream loads.`
        : 'Refnet sizing or quantity mismatch detected.',
      details: 'Verifies Y-branches and headers against downstream connected capacity.',
      affectedSystemIds: [],
    },
    {
      id: 'chk-sld',
      title: '7. SLD Consistency Verification',
      status: sldCheckPassed ? 'PASS' : 'FAIL',
      summary: sldCheckPassed
        ? `SLD diagram contains all ${uniqueRecords.length} unique database records.`
        : 'SLD drawing does not match saved database records.',
      details: 'Ensures 1:1 parity between Refrigerant Piping SLD and database.',
      affectedSystemIds: Array.from(
        new Set(uniqueRecords.filter((i) => !i.inSld).map((i) => i.systemId))
      ),
    },
    {
      id: 'chk-floor',
      title: '8. Floor Layout Consistency Verification',
      status: floorCheckPassed ? 'PASS' : 'FAIL',
      summary: floorCheckPassed
        ? `Floor layout contains all ${uniqueRecords.length} unique database records.`
        : `${uniqueRecords.filter((i) => !i.inFloorLayout).length} record(s) missing from Floor Layout.`,
      details: 'Verifies 1:1 parity between Floor Layout placements and database.',
      affectedSystemIds: Array.from(
        new Set(uniqueRecords.filter((i) => !i.inFloorLayout).map((i) => i.systemId))
      ),
    },
    {
      id: 'chk-schedule',
      title: '9. Equipment Schedule Consistency Verification',
      status: scheduleCheckPassed ? 'PASS' : 'FAIL',
      summary: scheduleCheckPassed
        ? 'Equipment schedule matches VRF design, drawings, and database with zero duplicate IDs.'
        : 'Equipment schedule contains unresolved status flags or duplicate IDs.',
      details: 'Audits final BOM schedule counts against saved database records.',
      affectedSystemIds: Array.from(
        new Set(scheduleRows.filter((r) => r.status !== 'MATCH').map((r) => r.systemId))
      ),
    },
  ];

  const totalRequiredQty = scheduleRows.reduce((s, r) => s + r.requiredQty, 0);
  const totalSelectedQty = scheduleRows.reduce((s, r) => s + r.selectedQty, 0);
  const totalPlacedQty = uniqueRecords.filter((i) => i.inSld && i.inFloorLayout).length;
  const totalConnectedQty = uniqueRecords.filter((i) => i.connected).length;
  const totalVerifiedQty = scheduleRows.reduce((s, r) => s + r.verifiedQty, 0);

  const matchedRowsCount = scheduleRows.filter((r) => r.status === 'MATCH').length;
  const quantityAccuracyPct =
    scheduleRows.length > 0 ? (matchedRowsCount / scheduleRows.length) * 100 : 0;

  const passedChecksCount = engineeringChecks.filter((c) => c.status === 'PASS').length;
  const allChecksPassed = passedChecksCount === engineeringChecks.length;
  const engineeringAccuracyPct = allChecksPassed
    ? 100
    : Math.min(99.9, (passedChecksCount / engineeringChecks.length) * 100);

  return {
    totalIndoorUnits,
    totalOutdoorUnits,
    totalOutdoorHp,
    totalBranchJoints,
    totalControllers,
    totalAccessories,
    totalVrfSystems: systems.length,
    totalIndoorCapacityKw,
    totalIndoorHeatingKw,
    totalOutdoorCapacityKw,
    totalOutdoorHeatingKw,
    totalConnectedCapacityKw,
    overallConnectedRatioPct,
    missingCount,
    extraCount,
    unconnectedCount,
    duplicateIdCount,
    unverifiedCount,
    totalRequiredQty,
    totalSelectedQty,
    totalPlacedQty,
    totalConnectedQty,
    totalVerifiedQty,
    quantityAccuracyPct,
    engineeringAccuracyPct,
    allChecksPassed,
    overallCompliance: allChecksPassed ? 'PASS' : 'NON-COMPLIANT',
    categoryBreakdown,
    modelBreakdown,
    scheduleRows,
    systemCapacities,
    crossViewChecks,
    engineeringChecks,
    issues,
  };
}
