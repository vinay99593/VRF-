import {
  MAX_ODUS_PER_SYSTEM,
  UNAVAILABLE_IDU_MESSAGE,
  findCatalogModel,
  findMatchingIduModels,
  isCatalogItemCompatibleWithDischarge,
  recommendRefnetModel,
} from '../data/catalog';
import type {
  CatalogItem,
  EquipmentCategory,
  EquipmentItem,
  PipeType,
  RefrigerantPipe,
  TechnicalStandardsBundle,
  VerificationSummary,
  VrfProject,
} from '../types/vrf';
import {
  autoBalanceSystemOdus,
  recalculateProjectEngineering,
  runProjectVerification,
} from './verificationEngine';

export type AiActionType =
  | 'addEquipment'
  | 'updateEquipment'
  | 'deleteEquipment'
  | 'moveEquipment'
  | 'addPipe'
  | 'connectEquipment'
  | 'addRefnet'
  | 'updatePipeSize'
  | 'calculateSystem'
  | 'validateDrawing'
  | 'getDrawingState';

export interface AiAction {
  type: AiActionType;
  equipmentId?: string;
  category?: EquipmentCategory;
  equipmentType?: string;
  modelNumber?: string;
  requiredTr?: number;
  quantity?: number;
  systemId?: string;
  floor?: string;
  room?: string;
  sldX?: number;
  sldY?: number;
  pipeLengthM?: number;
  elevationM?: number;
  fromEquipmentId?: string;
  toEquipmentId?: string;
  toEquipmentIds?: string[];
  pipeId?: string;
  pipeType?: PipeType;
  liquidDiaMm?: number;
  gasDiaMm?: number;
  manualOverride?: boolean;
  overrideReason?: string;
  elbowCount?: number;
  branchDirection?: 'Right' | 'Left';
  isOutdoorHeader?: boolean;
}

export interface AiExecutionResult {
  project: VrfProject;
  logs: string[];
  warnings: string[];
  errors: string[];
  changed: boolean;
  summary: VerificationSummary;
  createdIds: string[];
}

export interface AiDrawingStateSnapshot {
  projectName: string;
  dischargeType: 'Top Discharge' | 'Side Discharge';
  activeSystemId: string;
  systems: {
    id: string;
    systemNumber: number;
    name: string;
    dischargeType: string;
    oduCount: number;
    iduCount: number;
    totalIduKw: number;
    totalIduTr: number;
    totalOduKw: number;
    totalOduHp: number;
  }[];
  equipment: {
    equipmentId: string;
    category: EquipmentCategory;
    type: string;
    modelNumber: string;
    capacityKw: number;
    capacityTr: number;
    hp?: number;
    systemId: string;
    floor: string;
    room: string;
    sldX: number;
    sldY: number;
    connected: boolean;
  }[];
  pipes: {
    pipeId: string;
    systemId: string;
    fromEquipmentId: string;
    toEquipmentId: string;
    pipeType: PipeType;
    liquidDiaMm: number;
    gasDiaMm: number;
    lengthM: number;
    manualOverride?: boolean;
    overrideReason?: string;
  }[];
  issueCount: number;
  topIssues: string[];
}

/**
 * Implements `getDrawingState` — builds a compact, accurate engineering snapshot for Gemini.
 */
export function buildAiDrawingState(
  project: VrfProject,
  summary: VerificationSummary,
  activeSystemId: string
): AiDrawingStateSnapshot {
  return {
    projectName: project.details.projectName,
    dischargeType: project.details.dischargeType,
    activeSystemId: activeSystemId === 'ALL' ? project.systems[0]?.id || 'SYS-1' : activeSystemId,
    systems: project.systems.map((sys) => {
      const cap = summary.systemCapacities.find((c) => c.systemId === sys.id);
      return {
        id: sys.id,
        systemNumber: sys.systemNumber,
        name: sys.name,
        dischargeType: sys.dischargeType,
        oduCount: cap?.outdoorCount ?? 0,
        iduCount: cap?.indoorCount ?? 0,
        totalIduKw: Number((cap?.totalIndoorCapacityKw ?? 0).toFixed(2)),
        totalIduTr: Number(((cap?.totalIndoorCapacityKw ?? 0) / 3.517).toFixed(2)),
        totalOduKw: Number((cap?.totalOutdoorCapacityKw ?? 0).toFixed(2)),
        totalOduHp: cap?.totalOutdoorHp ?? 0,
      };
    }),
    equipment: project.equipment.map((e) => ({
      equipmentId: e.equipmentId,
      category: e.category,
      type: e.type,
      modelNumber: e.modelNumber,
      capacityKw: e.capacityKw,
      capacityTr: Number((e.capacityKw / 3.517).toFixed(2)),
      hp: e.hp,
      systemId: e.systemId,
      floor: e.floor,
      room: e.room,
      sldX: Math.round(e.sldX),
      sldY: Math.round(e.sldY),
      connected: e.connected,
    })),
    pipes: project.pipes.map((p) => ({
      pipeId: p.pipeId,
      systemId: p.systemId,
      fromEquipmentId: p.fromEquipmentId,
      toEquipmentId: p.toEquipmentId,
      pipeType: p.pipeType,
      liquidDiaMm: p.diameterMm,
      gasDiaMm: p.gasDiameterMm,
      lengthM: p.lengthM,
      manualOverride: p.manualOverride,
      overrideReason: p.overrideReason,
    })),
    issueCount: summary.issues.length,
    topIssues: summary.issues.slice(0, 8).map((i) => `${i.severity}: ${i.title}`),
  };
}

function makeUniqueTag(prefix: string, existing: EquipmentItem[]): string {
  const used = new Set(existing.map((e) => e.equipmentId.trim().toUpperCase()));
  let n = 1;
  if (prefix === 'ODU') n = 101;
  if (prefix === 'IDU') n = 1;
  if (prefix === 'RF') n = 1;
  while (used.has(`${prefix}-${n}`)) n += 1;
  return `${prefix}-${n}`;
}

function prefixForCategory(cat: EquipmentCategory): string {
  if (cat === 'OUTDOOR_UNIT') return 'ODU';
  if (cat === 'INDOOR_UNIT') return 'IDU';
  if (cat === 'REFRIGERANT_ACCESSORY') return 'RF';
  return 'ACC';
}

function findNextOpenSlot(
  category: EquipmentCategory,
  systemId: string,
  existing: EquipmentItem[]
): { x: number; y: number } {
  const sysItems = existing.filter((e) => e.systemId === systemId);
  if (category === 'OUTDOOR_UNIT') {
    const odus = sysItems.filter((e) => e.category === 'OUTDOOR_UNIT');
    return { x: 160 + odus.length * 140, y: 110 };
  }
  if (category === 'REFRIGERANT_ACCESSORY') {
    const rfs = sysItems.filter((e) => e.category === 'REFRIGERANT_ACCESSORY');
    return { x: 240 + rfs.length * 150, y: 220 };
  }
  const idus = sysItems.filter((e) => e.category === 'INDOOR_UNIT');
  const col = idus.length % 5;
  const row = Math.floor(idus.length / 5);
  return { x: 160 + col * 165, y: 310 + row * 165 };
}

/**
 * Validates and executes a list of structured AI drawing actions against Blue Star standards.
 * NEVER bypasses catalog validation, discharge compatibility, or the 4-ODU system limit.
 */
export function executeAiActions(
  sourceProject: VrfProject,
  actions: AiAction[],
  catalog: CatalogItem[],
  standards: TechnicalStandardsBundle,
  activeSystemId = 'SYS-1'
): AiExecutionResult {
  let working: VrfProject = {
    ...sourceProject,
    equipment: sourceProject.equipment.map((e) => ({ ...e })),
    pipes: sourceProject.pipes.map((p) => ({ ...p, waypoints: [...(p.waypoints || [])] })),
    requirements: sourceProject.requirements.map((r) => ({ ...r })),
    systems: sourceProject.systems.map((s) => ({ ...s })),
  };

  const logs: string[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];
  const createdIds: string[] = [];
  let changed = false;

  const fallbackSysId =
    activeSystemId !== 'ALL' && working.systems.some((s) => s.id === activeSystemId)
      ? activeSystemId
      : working.systems[0]?.id || 'SYS-1';

  const ensureValidPipeId = () => {
    const used = new Set(working.pipes.map((p) => p.pipeId.toUpperCase()));
    let n = working.pipes.length + 1;
    while (used.has(`PIPE-${String(n).padStart(3, '0')}`)) n += 1;
    return `PIPE-${String(n).padStart(3, '0')}`;
  };

  for (const action of actions) {
    const sysId =
      action.systemId && working.systems.some((s) => s.id === action.systemId)
        ? action.systemId
        : fallbackSysId;
    const sysObj = working.systems.find((s) => s.id === sysId);
    const dischargeType = sysObj?.dischargeType || working.details.dischargeType;

    switch (action.type) {
      case 'getDrawingState': {
        const snap = buildAiDrawingState(
          working,
          runProjectVerification(working, catalog, standards),
          sysId
        );
        logs.push(
          `State inspected: ${snap.equipment.length} equipment item(s), ${snap.pipes.length} pipe(s), ${snap.issueCount} issue(s).`
        );
        break;
      }

      case 'addEquipment': {
        const qty = Math.max(1, Math.min(20, Math.round(action.quantity || 1)));
        let matched: CatalogItem | undefined;

        if (action.modelNumber) {
          matched = findCatalogModel(action.modelNumber, catalog);
        }

        if (!matched && action.category === 'INDOOR_UNIT') {
          const search = findMatchingIduModels(
            action.equipmentType || '',
            action.requiredTr ?? null,
            action.modelNumber || '',
            catalog,
            0.12
          );
          if (search.matches.length === 0) {
            errors.push(
              `${UNAVAILABLE_IDU_MESSAGE} (Requested: ${action.equipmentType || 'IDU'} ${
                action.requiredTr ? `${action.requiredTr} TR` : ''
              } ${action.modelNumber || ''})`
            );
            break;
          }
          matched = search.matches[0];
        }

        if (!matched && action.category === 'OUTDOOR_UNIT') {
          const compat = catalog
            .filter(
              (c) =>
                c.category === 'OUTDOOR_UNIT' &&
                isCatalogItemCompatibleWithDischarge(c, dischargeType)
            )
            .sort((a, b) => a.capacityKw - b.capacityKw);
          if (action.requiredTr && action.requiredTr > 0) {
            const targetKw = action.requiredTr * 3.517;
            matched = compat.find((c) => c.capacityKw >= targetKw) || compat[compat.length - 1];
          } else {
            matched = compat[0];
          }
        }

        if (!matched && action.category === 'REFRIGERANT_ACCESSORY') {
          const modelName = recommendRefnetModel(
            0,
            Boolean(action.isOutdoorHeader),
            standards.refnetStandards
          );
          if (modelName) matched = findCatalogModel(modelName, catalog);
        }

        if (!matched) {
          errors.push(
            `Model "${action.modelNumber || action.equipmentType || 'Unknown'}" not found in verified Blue Star catalogue.`
          );
          break;
        }

        if (
          matched.category === 'OUTDOOR_UNIT' &&
          !isCatalogItemCompatibleWithDischarge(matched, dischargeType)
        ) {
          errors.push(
            `Discharge mismatch: ${matched.modelNumber} is incompatible with ${dischargeType} system (${sysId}).`
          );
          break;
        }

        for (let i = 0; i < qty; i++) {
          if (matched.category === 'OUTDOOR_UNIT') {
            const currentOduCount = working.equipment.filter(
              (e) => e.systemId === sysId && e.category === 'OUTDOOR_UNIT'
            ).length;
            if (currentOduCount >= MAX_ODUS_PER_SYSTEM) {
              warnings.push(
                `Cannot add more than ${MAX_ODUS_PER_SYSTEM} ODUs in ${sysId}. Skipped extra ODU.`
              );
              break;
            }
          }

          const usedTags = new Set(working.equipment.map((e) => e.equipmentId.trim().toUpperCase()));
          const desiredId =
            qty === 1 && action.equipmentId && !usedTags.has(action.equipmentId.trim().toUpperCase())
              ? action.equipmentId.trim().toUpperCase()
              : makeUniqueTag(prefixForCategory(matched.category), working.equipment);

          const slot = findNextOpenSlot(matched.category, sysId, working.equipment);
          const x =
            typeof action.sldX === 'number' && Number.isFinite(action.sldX)
              ? action.sldX + i * 165
              : slot.x;
          const y =
            typeof action.sldY === 'number' && Number.isFinite(action.sldY)
              ? action.sldY
              : slot.y;

          const recordId = `rec-ai-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          const newItem: EquipmentItem = {
            recordId,
            equipmentId: desiredId,
            category: matched.category,
            type: matched.type,
            modelNumber: matched.modelNumber,
            manufacturer: matched.manufacturer,
            capacityKw: matched.capacityKw,
            heatingCapacityKw: matched.heatingCapacityKw,
            hp: matched.hp,
            quantity: 1,
            floor: action.floor?.trim() || (matched.category === 'OUTDOOR_UNIT' ? 'Terrace' : 'Floor 1'),
            room: action.room?.trim() || (matched.category === 'OUTDOOR_UNIT' ? 'ODU Deck' : 'Zone A'),
            systemId: sysId,
            inDesign: true,
            inSld: true,
            inFloorLayout: true,
            connected: matched.category === 'OUTDOOR_UNIT',
            sldX: x,
            sldY: y,
            floorX: x,
            floorY: y,
            pipeLengthM: matched.category === 'OUTDOOR_UNIT' ? 0 : action.pipeLengthM ?? 10,
            elevationM: action.elevationM ?? 0,
            notes: 'Placed via AI Drawing Assistant (Blue Star validated)',
          };

          working.equipment.push(newItem);
          working.requirements.push({
            id: `req-${recordId}`,
            category: matched.category,
            type: matched.type,
            preferredModel: matched.modelNumber,
            requiredCapacityKw: matched.capacityKw,
            floor: newItem.floor,
            room: newItem.room,
            systemId: sysId,
            requiredQty: 1,
          });
          createdIds.push(desiredId);
          changed = true;
          logs.push(
            `Added ${desiredId}: ${matched.modelNumber} (${
              matched.capacityKw > 0
                ? `${(matched.capacityKw / 3.517).toFixed(2)} TR / ${matched.capacityKw.toFixed(1)} kW`
                : matched.type
            }) at ${newItem.floor} / ${newItem.room}.`
          );
        }
        break;
      }

      case 'addRefnet': {
        const isOdu = Boolean(action.isOutdoorHeader);
        const recModel = recommendRefnetModel(0, isOdu, standards.refnetStandards);
        if (!recModel) {
          warnings.push('No Refnet model found in Blue Star Refnet standards.');
          break;
        }
        const catItem = findCatalogModel(recModel, catalog);
        const desiredId =
          action.equipmentId &&
          !working.equipment.some(
            (e) => e.equipmentId.toUpperCase() === action.equipmentId!.toUpperCase()
          )
            ? action.equipmentId.toUpperCase()
            : makeUniqueTag('RF', working.equipment);
        const slot = findNextOpenSlot('REFRIGERANT_ACCESSORY', sysId, working.equipment);
        const recordId = `rec-ai-rf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        working.equipment.push({
          recordId,
          equipmentId: desiredId,
          category: 'REFRIGERANT_ACCESSORY',
          type: catItem?.type || 'Y Branch',
          modelNumber: recModel,
          manufacturer: 'Blue Star',
          capacityKw: 0,
          heatingCapacityKw: 0,
          quantity: 1,
          floor: action.floor || 'Floor 1',
          room: action.room || 'Branch Header',
          systemId: sysId,
          inDesign: true,
          inSld: true,
          inFloorLayout: true,
          connected: false,
          sldX: action.sldX ?? slot.x,
          sldY: action.sldY ?? slot.y,
          floorX: action.sldX ?? slot.x,
          floorY: action.sldY ?? slot.y,
          notes: 'Auto-sized Refnet added via AI Drawing Assistant',
        });
        createdIds.push(desiredId);
        changed = true;
        logs.push(`Added Refnet ${desiredId} (${recModel}) — will auto-size from connected IDU capacity.`);
        break;
      }

      case 'updateEquipment': {
        if (!action.equipmentId) {
          errors.push('updateEquipment requires equipmentId.');
          break;
        }
        const idx = working.equipment.findIndex(
          (e) => e.equipmentId.toUpperCase() === action.equipmentId!.trim().toUpperCase()
        );
        if (idx === -1) {
          errors.push(`Equipment "${action.equipmentId}" not found.`);
          break;
        }
        const current = working.equipment[idx];
        const patch: Partial<EquipmentItem> = {};
        if (action.floor) patch.floor = action.floor.trim();
        if (action.room) patch.room = action.room.trim();
        if (typeof action.pipeLengthM === 'number' && action.pipeLengthM >= 0) {
          patch.pipeLengthM = action.pipeLengthM;
        }
        if (typeof action.elevationM === 'number') patch.elevationM = action.elevationM;

        if (action.modelNumber && action.modelNumber !== current.modelNumber) {
          const catModel = findCatalogModel(action.modelNumber, catalog);
          if (!catModel) {
            errors.push(`Model "${action.modelNumber}" is not in the verified Blue Star catalogue.`);
            break;
          }
          if (
            catModel.category === 'OUTDOOR_UNIT' &&
            !isCatalogItemCompatibleWithDischarge(catModel, dischargeType)
          ) {
            errors.push(`Model ${catModel.modelNumber} is incompatible with ${dischargeType}.`);
            break;
          }
          patch.modelNumber = catModel.modelNumber;
          patch.type = catModel.type;
          patch.capacityKw = catModel.capacityKw;
          patch.heatingCapacityKw = catModel.heatingCapacityKw;
          patch.hp = catModel.hp;
        } else if (
          current.category === 'INDOOR_UNIT' &&
          typeof action.requiredTr === 'number' &&
          action.requiredTr > 0
        ) {
          const found = findMatchingIduModels(current.type, action.requiredTr, '', catalog, 0.12);
          if (found.matches.length === 0) {
            errors.push(UNAVAILABLE_IDU_MESSAGE);
            break;
          }
          const m = found.matches[0];
          patch.modelNumber = m.modelNumber;
          patch.capacityKw = m.capacityKw;
          patch.heatingCapacityKw = m.heatingCapacityKw;
        }

        working.equipment[idx] = { ...current, ...patch };
        changed = true;
        logs.push(`Updated ${current.equipmentId}.`);
        break;
      }

      case 'moveEquipment': {
        if (!action.equipmentId) {
          errors.push('moveEquipment requires equipmentId.');
          break;
        }
        const idx = working.equipment.findIndex(
          (e) => e.equipmentId.toUpperCase() === action.equipmentId!.trim().toUpperCase()
        );
        if (idx === -1) {
          errors.push(`Equipment "${action.equipmentId}" not found.`);
          break;
        }
        const nextX = typeof action.sldX === 'number' ? action.sldX : working.equipment[idx].sldX;
        const nextY = typeof action.sldY === 'number' ? action.sldY : working.equipment[idx].sldY;
        working.equipment[idx] = {
          ...working.equipment[idx],
          sldX: nextX,
          sldY: nextY,
        };
        changed = true;
        logs.push(`Moved ${working.equipment[idx].equipmentId} to (${Math.round(nextX)}, ${Math.round(nextY)}).`);
        break;
      }

      case 'deleteEquipment': {
        if (!action.equipmentId) {
          errors.push('deleteEquipment requires equipmentId.');
          break;
        }
        const targetTag = action.equipmentId.trim().toUpperCase();
        const target = working.equipment.find(
          (e) => e.equipmentId.toUpperCase() === targetTag
        );
        if (!target) {
          errors.push(`Equipment "${action.equipmentId}" not found.`);
          break;
        }
        working.equipment = working.equipment.filter((e) => e.recordId !== target.recordId);
        working.pipes = working.pipes.filter(
          (p) =>
            p.fromEquipmentId.toUpperCase() !== targetTag &&
            p.toEquipmentId.toUpperCase() !== targetTag
        );
        changed = true;
        logs.push(`Deleted ${target.equipmentId} (${target.modelNumber}) and its attached pipe segments.`);
        break;
      }

      case 'addPipe': {
        const fromId = action.fromEquipmentId?.trim().toUpperCase();
        const toId = action.toEquipmentId?.trim().toUpperCase();
        if (!fromId || !toId) {
          errors.push('addPipe requires fromEquipmentId and toEquipmentId.');
          break;
        }
        const fromNode = working.equipment.find(
          (e) => e.equipmentId.toUpperCase() === fromId && e.systemId === sysId
        );
        const toNode = working.equipment.find(
          (e) => e.equipmentId.toUpperCase() === toId && e.systemId === sysId
        );
        if (!fromNode || !toNode) {
          errors.push(`Cannot connect pipe: missing node "${fromId}" or "${toId}" in ${sysId}.`);
          break;
        }
        if (
          fromNode.category === 'INDOOR_UNIT' &&
          toNode.category === 'INDOOR_UNIT' &&
          action.pipeType !== 'Oil Equalising'
        ) {
          errors.push(
            `Blocked invalid direct IDU-to-IDU pipe (${fromId} → ${toId}). Use a Refnet branch joint.`
          );
          break;
        }
        const pipeId = ensureValidPipeId();
        const newPipe: RefrigerantPipe = {
          pipeId,
          systemId: sysId,
          pipeType: action.pipeType || 'Liquid',
          fromEquipmentId: fromNode.equipmentId,
          toEquipmentId: toNode.equipmentId,
          diameterMm: 9.5,
          gasDiameterMm: 15.9,
          lengthM: Math.max(0.5, action.pipeLengthM ?? 10),
          lengthSource: 'manual',
          elevationM: action.elevationM ?? 0,
          elbowCount: action.elbowCount ?? 0,
          branchDirection: action.branchDirection || 'Right',
          insulationSpec: '19mm Nitrile Rubber',
          waypoints: [
            { x: fromNode.sldX + 62, y: (fromNode.sldY + toNode.sldY) / 2 + 27 },
            { x: toNode.sldX + 62, y: (fromNode.sldY + toNode.sldY) / 2 + 27 },
          ],
        };
        working.pipes.push(newPipe);
        working.equipment = working.equipment.map((e) =>
          e.equipmentId === fromNode.equipmentId
            ? { ...e, connected: true }
            : e.equipmentId === toNode.equipmentId
            ? { ...e, connected: true, parentId: fromNode.equipmentId }
            : e
        );
        changed = true;
        logs.push(`Connected ${fromNode.equipmentId} → ${toNode.equipmentId} (${pipeId}, auto-sizing from Table 4).`);
        break;
      }

      case 'connectEquipment': {
        // Auto-builds orthogonal trunk line with Refnet Y-branch joints (matching reference SLD style!)
        const sysOdus = working.equipment.filter(
          (e) => e.systemId === sysId && e.category === 'OUTDOOR_UNIT'
        );
        const targetIdus = (
          action.toEquipmentIds && action.toEquipmentIds.length > 0
            ? working.equipment.filter(
                (e) =>
                  e.systemId === sysId &&
                  e.category === 'INDOOR_UNIT' &&
                  action.toEquipmentIds!.map((t) => t.toUpperCase()).includes(e.equipmentId.toUpperCase())
              )
            : working.equipment.filter(
                (e) => e.systemId === sysId && e.category === 'INDOOR_UNIT' && !e.connected
              )
        ).sort((a, b) => a.sldX - b.sldX);

        const sourceNode = action.fromEquipmentId
          ? working.equipment.find(
              (e) =>
                e.systemId === sysId &&
                e.equipmentId.toUpperCase() === action.fromEquipmentId!.toUpperCase()
            )
          : sysOdus[0];

        if (!sourceNode) {
          errors.push(`No Outdoor Unit / source node found in ${sysId} to connect from.`);
          break;
        }
        if (targetIdus.length === 0) {
          warnings.push(`No unconnected IDUs found to connect in ${sysId}.`);
          break;
        }

        if (targetIdus.length === 1) {
          const idu = targetIdus[0];
          const pipeId = ensureValidPipeId();
          working.pipes.push({
            pipeId,
            systemId: sysId,
            pipeType: 'Liquid',
            fromEquipmentId: sourceNode.equipmentId,
            toEquipmentId: idu.equipmentId,
            diameterMm: 9.5,
            gasDiameterMm: 15.9,
            lengthM: Math.max(0.5, idu.pipeLengthM ?? 10),
            lengthSource: 'manual',
            elevationM: idu.elevationM ?? 0,
            insulationSpec: '19mm Nitrile Rubber',
            waypoints: [
              { x: sourceNode.sldX + 62, y: idu.sldY - 35 },
              { x: idu.sldX + 62, y: idu.sldY - 35 },
            ],
          });
          working.equipment = working.equipment.map((e) =>
            e.equipmentId === sourceNode.equipmentId
              ? { ...e, connected: true }
              : e.equipmentId === idu.equipmentId
              ? { ...e, connected: true, parentId: sourceNode.equipmentId }
              : e
          );
          changed = true;
          logs.push(`Connected ${sourceNode.equipmentId} → ${idu.equipmentId}.`);
        } else {
          // Multi-IDU orthogonal trunk with Refnets placed along trunk row
          let prevNode: EquipmentItem = sourceNode;
          const trunkY = Math.max(sourceNode.sldY + 115, targetIdus[0].sldY - 68);
          for (let i = 0; i < targetIdus.length; i++) {
            const idu = targetIdus[i];
            if (i < targetIdus.length - 1) {
              const rfId = makeUniqueTag('RF', working.equipment);
              const rfModel = recommendRefnetModel(0, false, standards.refnetStandards) || 'A BVRJ-5-6-I';
              const rfItem: EquipmentItem = {
                recordId: `rec-ai-rf-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
                equipmentId: rfId,
                category: 'REFRIGERANT_ACCESSORY',
                type: 'Y Branch',
                modelNumber: rfModel,
                manufacturer: 'Blue Star',
                capacityKw: 0,
                heatingCapacityKw: 0,
                quantity: 1,
                floor: idu.floor,
                room: 'Trunk Branch',
                systemId: sysId,
                inDesign: true,
                inSld: true,
                inFloorLayout: true,
                connected: true,
                parentId: prevNode.equipmentId,
                sldX: idu.sldX,
                sldY: trunkY - 27,
                floorX: idu.floorX,
                floorY: trunkY - 27,
                notes: 'Auto-inserted Refnet along horizontal SLD trunk',
              };
              working.equipment.push(rfItem);
              // Trunk pipe prevNode -> RF
              working.pipes.push({
                pipeId: ensureValidPipeId(),
                systemId: sysId,
                pipeType: 'Liquid',
                fromEquipmentId: prevNode.equipmentId,
                toEquipmentId: rfId,
                diameterMm: 12.7,
                gasDiameterMm: 22.2,
                lengthM: i === 0 ? 12 : 6,
                lengthSource: 'manual',
                elevationM: 0,
                insulationSpec: '19mm Nitrile Rubber',
                waypoints:
                  i === 0
                    ? [{ x: prevNode.sldX + 62, y: trunkY }]
                    : [],
              });
              // Vertical drop RF -> IDU
              working.pipes.push({
                pipeId: ensureValidPipeId(),
                systemId: sysId,
                pipeType: 'Liquid',
                fromEquipmentId: rfId,
                toEquipmentId: idu.equipmentId,
                diameterMm: 6.4,
                gasDiameterMm: 12.7,
                lengthM: Math.max(0.5, idu.pipeLengthM ?? 4),
                lengthSource: 'manual',
                elevationM: idu.elevationM ?? 0,
                insulationSpec: '19mm Nitrile Rubber',
                waypoints: [],
              });
              working.equipment = working.equipment.map((e) =>
                e.equipmentId === idu.equipmentId
                  ? { ...e, connected: true, parentId: rfId }
                  : e.equipmentId === prevNode.equipmentId
                  ? { ...e, connected: true }
                  : e
              );
              prevNode = rfItem;
            } else {
              // Last IDU directly off last Refnet horizontally then down
              working.pipes.push({
                pipeId: ensureValidPipeId(),
                systemId: sysId,
                pipeType: 'Liquid',
                fromEquipmentId: prevNode.equipmentId,
                toEquipmentId: idu.equipmentId,
                diameterMm: 6.4,
                gasDiameterMm: 12.7,
                lengthM: Math.max(0.5, idu.pipeLengthM ?? 6),
                lengthSource: 'manual',
                elevationM: idu.elevationM ?? 0,
                insulationSpec: '19mm Nitrile Rubber',
                waypoints: [{ x: idu.sldX + 62, y: trunkY }],
              });
              working.equipment = working.equipment.map((e) =>
                e.equipmentId === idu.equipmentId
                  ? { ...e, connected: true, parentId: prevNode.equipmentId }
                  : e
              );
            }
          }
          changed = true;
          logs.push(
            `Auto-routed orthogonal trunk with ${targetIdus.length - 1} Refnet(s) connecting ${targetIdus.length} IDU(s) from ${sourceNode.equipmentId}.`
          );
        }
        break;
      }

      case 'updatePipeSize': {
        if (!action.pipeId) {
          errors.push('updatePipeSize requires pipeId.');
          break;
        }
        const pIdx = working.pipes.findIndex(
          (p) => p.pipeId.toUpperCase() === action.pipeId!.trim().toUpperCase()
        );
        if (pIdx === -1) {
          errors.push(`Pipe "${action.pipeId}" not found.`);
          break;
        }
        const prevPipe = working.pipes[pIdx];
        const useManual = action.manualOverride !== false;
        working.pipes[pIdx] = {
          ...prevPipe,
          diameterMm:
            useManual && typeof action.liquidDiaMm === 'number'
              ? action.liquidDiaMm
              : prevPipe.diameterMm,
          gasDiameterMm:
            useManual && typeof action.gasDiaMm === 'number'
              ? action.gasDiaMm
              : prevPipe.gasDiameterMm,
          manualOverride: useManual,
          overrideReason: useManual
            ? action.overrideReason?.trim() || 'Manual override via AI Drawing Assistant'
            : undefined,
        };
        changed = true;
        if (useManual) {
          warnings.push(
            `Manual override applied to ${prevPipe.pipeId} (${working.pipes[pIdx].gasDiameterMm}/${working.pipes[pIdx].diameterMm} mm). Reason recorded.`
          );
        } else {
          logs.push(`Cleared manual override on ${prevPipe.pipeId} — restoring Table 4 auto-sizing.`);
        }
        break;
      }

      case 'calculateSystem': {
        const balanced = autoBalanceSystemOdus(working, sysId, catalog, standards);
        working = balanced.project;
        if (balanced.addedOdus.length > 0) {
          changed = true;
          logs.push(
            `Auto-added ${balanced.addedOdus.map((o) => `${o.equipmentId} (${o.modelNumber})`).join(', ')} to match IDU load.`
          );
        }
        if (balanced.maxOduExceededWarning) {
          warnings.push(balanced.maxOduExceededWarning);
        }
        logs.push(`Recalculated pipe diameters, Refnet models, and refrigerant charge for ${sysId}.`);
        changed = true;
        break;
      }

      case 'validateDrawing': {
        const vSum = runProjectVerification(working, catalog, standards);
        logs.push(
          `Validation complete: ${vSum.overallCompliance} (${vSum.engineeringAccuracyPct.toFixed(1)}%) — ${vSum.issues.length} issue(s) found.`
        );
        if (vSum.issues.length > 0) {
          vSum.issues.slice(0, 5).forEach((iss) => warnings.push(`${iss.title}: ${iss.problemDescription}`));
        }
        break;
      }
    }
  }

  // Always recalculate engineering selections from Blue Star tables after any mutation
  working = recalculateProjectEngineering(
    working,
    'ALL',
    catalog,
    standards.firstBranchIduPiping,
    standards.refnetStandards
  );
  const summary = runProjectVerification(working, catalog, standards);

  return {
    project: working,
    logs,
    warnings,
    errors,
    changed,
    summary,
    createdIds,
  };
}
