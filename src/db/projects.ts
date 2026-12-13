import { and, asc, desc, eq } from 'drizzle-orm';
import { DEFAULT_TECHNICAL_STANDARDS, VRF_CATALOG } from '../data/catalog.ts';
import type {
  CatalogItem,
  FirstBranchIduPipeStandard,
  IduFieldPipeStandard,
  OduBranchPipeStandard,
  OduFieldPipeStandard,
  RefnetStandardItem,
  TechnicalStandardTableKey,
  TechnicalStandardsBundle,
  VerificationSummary,
  VrfProject,
} from '../types/vrf.ts';
import { db } from './index.ts';
import {
  calculationResults,
  customers,
  dealers,
  drawingAnnotations,
  engineers,
  equipmentCatalog,
  equipmentItems,
  firstBranchPipingStandards,
  iduFieldPipeStandards,
  oduBranchPipingStandards,
  oduFieldPipeStandards,
  projectFiles,
  projects,
  refnetStandards,
  refrigerantPipes,
  users,
  vrfSystems,
} from './schema.ts';

export const ADMIN_EMAIL = 'vinay99593@gmail.com';

export function isAdminEmail(email: string | undefined | null): boolean {
  return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const role = isAdminEmail(email) ? 'admin' : 'engineer';
    const result = await db
      .insert(users)
      .values({ uid, email, displayName, role })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName, role },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to verify user account.', { cause: error });
  }
}

function sanitizeImageUrl(raw: unknown): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return '';
  if (val.length > 500_000) return '';
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(val)) {
    return val;
  }
  return '';
}

export async function getCatalogFromDb(): Promise<CatalogItem[]> {
  try {
    const existing = await db.select().from(equipmentCatalog);
    if (existing.length === 0) {
      await db
        .insert(equipmentCatalog)
        .values(
          VRF_CATALOG.map((item) => ({
            modelNumber: item.modelNumber,
            category: item.category,
            type: item.type,
            manufacturer: item.manufacturer,
            shortLabel: item.shortLabel,
            hp: item.hp ?? null,
            coolingCapacityKw: item.capacityKw,
            heatingCapacityKw: item.heatingCapacityKw,
            nominalPipeLiquidMm: item.nominalPipeLiquidMm ?? null,
            nominalPipeGasMm: item.nominalPipeGasMm ?? null,
            supportedCapacityMinKw: item.supportedCapacityMinKw ?? null,
            supportedCapacityMaxKw: item.supportedCapacityMaxKw ?? null,
            refrigerantType: item.refrigerantType,
            electricalSpec: item.electricalSpec,
            dischargeCompatibility: item.dischargeCompatibility || item.dischargeType || 'Both',
            dimensionsMm: item.dimensionsMm || '',
            imageDataUrl: sanitizeImageUrl(item.imageDataUrl),
            compatibleAccessories: item.compatibleAccessories || '',
            approved: item.approved,
            isCustom: false,
            description: item.description,
          }))
        )
        .onConflictDoNothing();
    }
    const rows = await db.select().from(equipmentCatalog);
    return rows.map((r) => ({
      modelNumber: r.modelNumber,
      category: r.category as CatalogItem['category'],
      type: r.type as CatalogItem['type'],
      manufacturer: r.manufacturer,
      shortLabel: r.shortLabel,
      dischargeType:
        r.dischargeCompatibility === 'Top Discharge' || r.dischargeCompatibility === 'Side Discharge'
          ? r.dischargeCompatibility
          : undefined,
      dischargeCompatibility:
        (r.dischargeCompatibility as CatalogItem['dischargeCompatibility']) || 'Both',
      dimensionsMm: r.dimensionsMm || undefined,
      imageDataUrl: r.imageDataUrl || undefined,
      compatibleAccessories: r.compatibleAccessories || undefined,
      hp: r.hp ?? undefined,
      capacityKw: r.coolingCapacityKw,
      heatingCapacityKw: r.heatingCapacityKw,
      nominalPipeLiquidMm: r.nominalPipeLiquidMm ?? undefined,
      nominalPipeGasMm: r.nominalPipeGasMm ?? undefined,
      supportedCapacityMinKw: r.supportedCapacityMinKw ?? undefined,
      supportedCapacityMaxKw: r.supportedCapacityMaxKw ?? undefined,
      refrigerantType: r.refrigerantType,
      electricalSpec: r.electricalSpec,
      approved: r.approved,
      isCustom: r.isCustom,
      description: r.description,
    }));
  } catch (error) {
    console.error('Database catalog fetch failed:', error);
    throw new Error('Failed to load equipment catalog.', { cause: error });
  }
}

export async function upsertCatalogItemInDb(uid: string, item: CatalogItem) {
  try {
    const compat =
      item.dischargeCompatibility ||
      (item.category === 'OUTDOOR_UNIT' ? item.dischargeType || 'Top Discharge' : 'Both');
    const safeImg = sanitizeImageUrl(item.imageDataUrl);
    const rows = await db
      .insert(equipmentCatalog)
      .values({
        modelNumber: item.modelNumber.trim(),
        category: item.category,
        type: item.type,
        manufacturer: item.manufacturer || 'Blue Star',
        shortLabel: item.shortLabel || item.modelNumber,
        hp: item.hp ?? null,
        coolingCapacityKw: item.capacityKw,
        heatingCapacityKw: item.heatingCapacityKw,
        nominalPipeLiquidMm: item.nominalPipeLiquidMm ?? null,
        nominalPipeGasMm: item.nominalPipeGasMm ?? null,
        supportedCapacityMinKw: item.supportedCapacityMinKw ?? null,
        supportedCapacityMaxKw: item.supportedCapacityMaxKw ?? null,
        refrigerantType: item.refrigerantType || 'R410A',
        electricalSpec: item.electricalSpec || '',
        dischargeCompatibility: compat,
        dimensionsMm: item.dimensionsMm || '',
        imageDataUrl: safeImg,
        compatibleAccessories: item.compatibleAccessories || '',
        approved: item.approved,
        isCustom: true,
        description: item.description || '',
        createdByUid: uid,
      })
      .onConflictDoUpdate({
        target: equipmentCatalog.modelNumber,
        set: {
          category: item.category,
          type: item.type,
          manufacturer: item.manufacturer || 'Blue Star',
          shortLabel: item.shortLabel || item.modelNumber,
          hp: item.hp ?? null,
          coolingCapacityKw: item.capacityKw,
          heatingCapacityKw: item.heatingCapacityKw,
          nominalPipeLiquidMm: item.nominalPipeLiquidMm ?? null,
          nominalPipeGasMm: item.nominalPipeGasMm ?? null,
          supportedCapacityMinKw: item.supportedCapacityMinKw ?? null,
          supportedCapacityMaxKw: item.supportedCapacityMaxKw ?? null,
          refrigerantType: item.refrigerantType || 'R410A',
          electricalSpec: item.electricalSpec || '',
          dischargeCompatibility: compat,
          dimensionsMm: item.dimensionsMm || '',
          imageDataUrl: safeImg,
          compatibleAccessories: item.compatibleAccessories || '',
          approved: item.approved,
          description: item.description || '',
        },
      })
      .returning();
    return rows[0];
  } catch (error) {
    console.error('Catalog upsert failed:', error);
    throw new Error('Failed to save equipment model.', { cause: error });
  }
}

export async function bulkUpsertCatalogItemsInDb(uid: string, items: CatalogItem[]) {
  try {
    let count = 0;
    for (const item of items) {
      if (!item.modelNumber?.trim() || !item.category || !item.type) continue;
      await upsertCatalogItemInDb(uid, item);
      count += 1;
    }
    return count;
  } catch (error) {
    console.error('Bulk catalog import failed:', error);
    throw new Error('Failed to import equipment models.', { cause: error });
  }
}

export async function deleteCatalogItemInDb(modelNumber: string) {
  try {
    const deleted = await db
      .delete(equipmentCatalog)
      .where(eq(equipmentCatalog.modelNumber, modelNumber))
      .returning();
    return deleted.length > 0;
  } catch (error) {
    console.error('Catalog delete failed:', error);
    throw new Error('Failed to delete equipment model.', { cause: error });
  }
}

export async function listUserProjects(userId: number) {
  try {
    const rows = await db
      .select({
        id: projects.id,
        projectKey: projects.projectKey,
        projectNumber: projects.projectNumber,
        projectName: projects.projectName,
        siteAddress: projects.siteAddress,
        projectDate: projects.projectDate,
        dischargeType: projects.dischargeType,
        systemMode: projects.systemMode,
        updatedAt: projects.updatedAt,
        snapshotJson: projects.snapshotJson,
      })
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));

    return rows.map((r) => {
      const snap = r.snapshotJson as VrfProject;
      const eqCount = snap?.equipment?.length ?? 0;
      const oduCount =
        snap?.equipment?.filter((e) => e.category === 'OUTDOOR_UNIT').length ?? 0;
      const pipeCount = snap?.pipes?.length ?? 0;
      const computedStatus: 'Verified (PASS)' | 'Draft' | 'Needs Review' =
        snap?.statusLabel ||
        (eqCount === 0
          ? 'Draft'
          : snap.equipment.every((e) => e.connected)
          ? 'Verified (PASS)'
          : 'Needs Review');
      const discharge: 'Top Discharge' | 'Side Discharge' =
        r.dischargeType === 'Side Discharge' || snap?.details?.dischargeType === 'Side Discharge'
          ? 'Side Discharge'
          : 'Top Discharge';

      return {
        id: r.id,
        projectKey: r.projectKey,
        projectNumber: r.projectNumber,
        projectName: r.projectName,
        customerName: snap?.details?.customer?.name || '—',
        siteAddress: r.siteAddress,
        projectDate: r.projectDate,
        dischargeType: discharge,
        systemMode: r.systemMode,
        updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt),
        lastOpenedAt:
          snap?.lastOpenedAt ||
          (r.updatedAt instanceof Date ? r.updatedAt.toISOString() : String(r.updatedAt)),
        systemCount: snap?.systems?.length ?? 0,
        oduCount,
        equipmentCount: eqCount,
        pipeCount,
        status: computedStatus,
        source: 'cloud' as const,
      };
    });
  } catch (error) {
    console.error('Failed to list projects:', error);
    throw new Error('Failed to load saved projects.', { cause: error });
  }
}

export async function getProjectByKey(userId: number, projectKey: string): Promise<VrfProject | null> {
  try {
    const rows = await db
      .select()
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)));

    if (!rows.length) return null;
    const snap = rows[0].snapshotJson as VrfProject;
    const openedNow = new Date().toISOString();
    const nextSnap: VrfProject = { ...snap, lastOpenedAt: openedNow };
    await db
      .update(projects)
      .set({ snapshotJson: nextSnap })
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)));
    return nextSnap;
  } catch (error) {
    console.error('Failed to load project:', error);
    throw new Error('Failed to load project.', { cause: error });
  }
}

export async function renameProjectInDb(
  userId: number,
  projectKey: string,
  newName: string
) {
  try {
    const cleanName = newName.trim().slice(0, 200);
    if (!cleanName) return null;
    const rows = await db
      .select()
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)));

    if (!rows.length) return null;
    const snap = rows[0].snapshotJson as VrfProject;
    const updatedSnap: VrfProject = {
      ...snap,
      lastSavedAt: new Date().toISOString(),
      details: {
        ...snap.details,
        projectName: cleanName,
      },
    };
    const updated = await db
      .update(projects)
      .set({
        projectName: cleanName,
        snapshotJson: updatedSnap,
        updatedAt: new Date(),
      })
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)))
      .returning({
        id: projects.id,
        projectKey: projects.projectKey,
        projectName: projects.projectName,
        updatedAt: projects.updatedAt,
      });
    return updated[0] ?? null;
  } catch (error) {
    console.error('Failed to rename project:', error);
    throw new Error('Failed to rename project.', { cause: error });
  }
}

export async function saveProjectToDb(
  userId: number,
  project: VrfProject,
  summary?: VerificationSummary
) {
  try {
    return await db.transaction(async (tx) => {
      const [cust] = await tx
        .insert(customers)
        .values({
          userId,
          name: project.details.customer.name,
          address: project.details.customer.address,
          city: project.details.customer.city,
          contactPerson: project.details.customer.contactPerson,
          telNo: project.details.customer.telNo,
        })
        .returning();

      const [dlr] = await tx
        .insert(dealers)
        .values({
          userId,
          name: project.details.dealer.name,
          address: project.details.dealer.address,
          city: project.details.dealer.city,
          contactPerson: project.details.dealer.contactPerson,
          telNo: project.details.dealer.telNo,
        })
        .returning();

      const [eng] = await tx
        .insert(engineers)
        .values({
          userId,
          name: project.details.bsl.engineerName,
          city: project.details.bsl.city,
          region: project.details.bsl.region,
          telNo: project.details.bsl.telNo,
        })
        .returning();

      // Verify ownership if projectKey already exists
      const existing = await tx
        .select({ id: projects.id, userId: projects.userId })
        .from(projects)
        .where(eq(projects.projectKey, project.id));

      if (existing.length && existing[0].userId !== userId) {
        throw new Error('FORBIDDEN_PROJECT_OWNERSHIP');
      }

      const [savedProj] = await tx
        .insert(projects)
        .values({
          projectKey: project.id,
          userId,
          customerId: cust.id,
          dealerId: dlr.id,
          engineerId: eng.id,
          projectNumber: project.details.projectNumber || '',
          projectName: project.details.projectName || 'Untitled VRF Project',
          siteAddress: project.details.siteAddress || '',
          projectLocation: project.details.projectLocation || '',
          projectDescription: project.details.projectDescription || '',
          projectDate: project.details.date || '',
          dischargeType: project.details.dischargeType,
          systemMode: project.details.designCondition.systemType,
          ambientTempC: project.details.designCondition.ambientTempC,
          indoorTempC: project.details.designCondition.indoorTempC,
          designCoolingLoadKw: project.details.designCondition.designCoolingLoadKw || 0,
          designHeatingLoadKw: project.details.designCondition.designHeatingLoadKw || 0,
          altitudeM: project.details.designCondition.altitudeM || 0,
          refrigerantType: project.details.designCondition.refrigerantType || 'R410A',
          uomSettings: project.uom,
          drawingSettings: project.drawingSettings,
          snapshotJson: project,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: projects.projectKey,
          set: {
            customerId: cust.id,
            dealerId: dlr.id,
            engineerId: eng.id,
            projectNumber: project.details.projectNumber || '',
            projectName: project.details.projectName || 'Untitled VRF Project',
            siteAddress: project.details.siteAddress || '',
            projectLocation: project.details.projectLocation || '',
            projectDescription: project.details.projectDescription || '',
            projectDate: project.details.date || '',
            dischargeType: project.details.dischargeType,
            systemMode: project.details.designCondition.systemType,
            ambientTempC: project.details.designCondition.ambientTempC,
            indoorTempC: project.details.designCondition.indoorTempC,
            designCoolingLoadKw: project.details.designCondition.designCoolingLoadKw || 0,
            designHeatingLoadKw: project.details.designCondition.designHeatingLoadKw || 0,
            altitudeM: project.details.designCondition.altitudeM || 0,
            refrigerantType: project.details.designCondition.refrigerantType || 'R410A',
            uomSettings: project.uom,
            drawingSettings: project.drawingSettings,
            snapshotJson: project,
            updatedAt: new Date(),
          },
        })
        .returning();

      // Sync normalized child tables
      await tx.delete(vrfSystems).where(eq(vrfSystems.projectId, savedProj.id));
      await tx.delete(equipmentItems).where(eq(equipmentItems.projectId, savedProj.id));
      await tx.delete(refrigerantPipes).where(eq(refrigerantPipes.projectId, savedProj.id));
      await tx.delete(drawingAnnotations).where(eq(drawingAnnotations.projectId, savedProj.id));

      if (project.systems.length > 0) {
        await tx.insert(vrfSystems).values(
          project.systems.map((s) => ({
            projectId: savedProj.id,
            systemKey: s.id,
            systemNumber: s.systemNumber,
            name: s.name,
            systemMode: s.systemMode,
            dischargeType: s.dischargeType,
            diversityMinPct: s.diversityMinPct,
            diversityMaxPct: s.diversityMaxPct,
            pipingLimitsJson: s.pipingLimits,
            pipingActualsJson: s.pipingActuals,
            refrigerantChargeKg: s.refrigerantChargeKg,
          }))
        );
      }

      if (project.equipment.length > 0) {
        await tx.insert(equipmentItems).values(
          project.equipment.map((e) => ({
            projectId: savedProj.id,
            systemKey: e.systemId,
            recordId: e.recordId,
            equipmentId: e.equipmentId,
            category: e.category,
            type: e.type,
            modelNumber: e.modelNumber,
            manufacturer: e.manufacturer || 'Blue Star',
            capacityKw: e.capacityKw,
            heatingCapacityKw: e.heatingCapacityKw || 0,
            hp: e.hp ?? null,
            quantity: e.quantity || 1,
            floor: e.floor || '',
            room: e.room || '',
            roomNumber: e.roomNumber || '',
            controllerType: e.controllerType || 'Wired Controller',
            installLocation: e.installLocation || '',
            rotationDeg: e.rotationDeg || 0,
            inDesign: e.inDesign,
            inSld: e.inSld,
            inFloorLayout: e.inFloorLayout,
            connected: e.connected,
            parentId: e.parentId ?? null,
            sldX: e.sldX,
            sldY: e.sldY,
            floorX: e.floorX,
            floorY: e.floorY,
            notes: e.notes || '',
          }))
        );
      }

      if (project.pipes.length > 0) {
        await tx.insert(refrigerantPipes).values(
          project.pipes.map((p) => ({
            projectId: savedProj.id,
            systemKey: p.systemId,
            pipeId: p.pipeId,
            pipeType: p.pipeType,
            fromEquipmentId: p.fromEquipmentId,
            toEquipmentId: p.toEquipmentId,
            diameterMm: p.diameterMm,
            gasDiameterMm: p.gasDiameterMm,
            lengthM: p.lengthM,
            elevationM: p.elevationM,
            elbowCount: Math.max(0, Math.round(p.elbowCount ?? 0)),
            branchDirection: p.branchDirection === 'Left' ? 'Left' : 'Right',
            insulationSpec: p.insulationSpec,
            waypointsJson: p.waypoints,
          }))
        );
      }

      if (project.annotations.length > 0) {
        await tx.insert(drawingAnnotations).values(
          project.annotations.map((a) => ({
            projectId: savedProj.id,
            systemKey: a.systemId,
            annotationId: a.id,
            kind: a.kind,
            textContent: a.text,
            x: a.x,
            y: a.y,
            x2: a.x2 ?? null,
            y2: a.y2 ?? null,
          }))
        );
      }

      if (summary) {
        await tx.insert(calculationResults).values({
          projectId: savedProj.id,
          summaryJson: summary,
        });
      }

      return savedProj;
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'FORBIDDEN_PROJECT_OWNERSHIP') {
      throw error;
    }
    console.error('Failed to save project:', error);
    throw new Error('Failed to persist project to database.', { cause: error });
  }
}

export async function deleteProjectInDb(userId: number, projectKey: string) {
  try {
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)))
      .returning({ id: projects.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete project:', error);
    throw new Error('Failed to delete project.', { cause: error });
  }
}

export async function recordProjectFileExport(
  userId: number,
  projectKey: string,
  fileName: string,
  fileType: string,
  byteSize: number
) {
  try {
    const rows = await db
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.userId, userId), eq(projects.projectKey, projectKey)));
    if (!rows.length) return;
    await db.insert(projectFiles).values({
      projectId: rows[0].id,
      fileName,
      fileType,
      byteSize,
    });
  } catch (error) {
    console.error('Failed to log exported file:', error);
  }
}

export async function getTechnicalStandardsFromDb(): Promise<TechnicalStandardsBundle> {
  try {
    let oduBranch = await db
      .select()
      .from(oduBranchPipingStandards)
      .orderBy(asc(oduBranchPipingStandards.oduHp));
    if (oduBranch.length === 0) {
      await db.insert(oduBranchPipingStandards).values(DEFAULT_TECHNICAL_STANDARDS.oduBranchPiping);
      oduBranch = await db
        .select()
        .from(oduBranchPipingStandards)
        .orderBy(asc(oduBranchPipingStandards.oduHp));
    }

    let firstBranch = await db
      .select()
      .from(firstBranchPipingStandards)
      .orderBy(asc(firstBranchPipingStandards.maxCapacityKw));
    if (firstBranch.length === 0) {
      await db
        .insert(firstBranchPipingStandards)
        .values(DEFAULT_TECHNICAL_STANDARDS.firstBranchIduPiping);
      firstBranch = await db
        .select()
        .from(firstBranchPipingStandards)
        .orderBy(asc(firstBranchPipingStandards.maxCapacityKw));
    }

    let oduField = await db
      .select()
      .from(oduFieldPipeStandards)
      .orderBy(asc(oduFieldPipeStandards.dischargeType), asc(oduFieldPipeStandards.oduHp));
    if (oduField.length === 0) {
      await db.insert(oduFieldPipeStandards).values(DEFAULT_TECHNICAL_STANDARDS.oduFieldConnections);
      oduField = await db
        .select()
        .from(oduFieldPipeStandards)
        .orderBy(asc(oduFieldPipeStandards.dischargeType), asc(oduFieldPipeStandards.oduHp));
    }

    let iduField = await db
      .select()
      .from(iduFieldPipeStandards)
      .orderBy(asc(iduFieldPipeStandards.coolingCapacityKw));
    if (iduField.length === 0) {
      await db.insert(iduFieldPipeStandards).values(DEFAULT_TECHNICAL_STANDARDS.iduFieldConnections);
      iduField = await db
        .select()
        .from(iduFieldPipeStandards)
        .orderBy(asc(iduFieldPipeStandards.coolingCapacityKw));
    }

    let refnets = await db
      .select()
      .from(refnetStandards)
      .orderBy(asc(refnetStandards.refnetSide), asc(refnetStandards.maxCapacityKw));
    if (refnets.length === 0) {
      await db.insert(refnetStandards).values(DEFAULT_TECHNICAL_STANDARDS.refnetStandards);
      refnets = await db
        .select()
        .from(refnetStandards)
        .orderBy(asc(refnetStandards.refnetSide), asc(refnetStandards.maxCapacityKw));
    }

    return {
      oduBranchPiping: oduBranch.map((r) => ({
        id: r.id,
        oduHp: r.oduHp,
        coolingCapacityKw: r.coolingCapacityKw,
        dischargeType: r.dischargeType,
        suctionDiaMm: r.suctionDiaMm,
        suctionDiaIn: r.suctionDiaIn,
        liquidDiaMm: r.liquidDiaMm,
        liquidDiaIn: r.liquidDiaIn,
        notes: r.notes,
      })),
      firstBranchIduPiping: firstBranch.map((r) => ({
        id: r.id,
        capacityRangeLabel: r.capacityRangeLabel,
        minCapacityKw: r.minCapacityKw,
        maxCapacityKw: r.maxCapacityKw,
        minCapacityTr: r.minCapacityTr,
        maxCapacityTr: r.maxCapacityTr,
        suctionDiaMm: r.suctionDiaMm,
        suctionDiaIn: r.suctionDiaIn,
        liquidDiaMm: r.liquidDiaMm,
        liquidDiaIn: r.liquidDiaIn,
        notes: r.notes,
      })),
      oduFieldConnections: oduField.map((r) => ({
        id: r.id,
        dischargeType:
          r.dischargeType === 'Side Discharge' ? 'Side Discharge' : 'Top Discharge',
        modelNumber: r.modelNumber,
        oduHp: r.oduHp,
        coolingCapacityKw: r.coolingCapacityKw,
        suctionDiaMm: r.suctionDiaMm,
        suctionDiaIn: r.suctionDiaIn,
        liquidDiaMm: r.liquidDiaMm,
        liquidDiaIn: r.liquidDiaIn,
        oilEqualisingMm: r.oilEqualisingMm,
        oilEqualisingIn: r.oilEqualisingIn,
        notes: r.notes,
      })),
      iduFieldConnections: iduField.map((r) => ({
        id: r.id,
        modelNumber: r.modelNumber,
        iduType: r.iduType,
        capacityTr: r.capacityTr,
        coolingCapacityKw: r.coolingCapacityKw,
        suctionDiaMm: r.suctionDiaMm,
        suctionDiaIn: r.suctionDiaIn,
        liquidDiaMm: r.liquidDiaMm,
        liquidDiaIn: r.liquidDiaIn,
        notes: r.notes,
      })),
      refnetStandards: refnets.map((r) => ({
        id: r.id,
        refnetSide:
          r.refnetSide === 'ODU_SIDE_INTERCONNECT' ? 'ODU_SIDE_INTERCONNECT' : 'IDU_SIDE',
        modelNumber: r.modelNumber,
        capacityRangeLabel: r.capacityRangeLabel,
        minCapacityKw: r.minCapacityKw,
        maxCapacityKw: r.maxCapacityKw,
        minCapacityTr: r.minCapacityTr,
        maxCapacityTr: r.maxCapacityTr,
        suctionDiaMm: r.suctionDiaMm,
        liquidDiaMm: r.liquidDiaMm,
        notes: r.notes,
      })),
    };
  } catch (error) {
    console.error('Failed to load Blue Star technical standards:', error);
    throw new Error('Failed to load Blue Star technical standards.', { cause: error });
  }
}

export async function upsertStandardRowInDb(
  tableKey: TechnicalStandardTableKey,
  row: Record<string, unknown>
) {
  try {
    const id = typeof row.id === 'number' && row.id > 0 ? row.id : undefined;
    if (tableKey === 'odu_branch_piping') {
      const data = row as unknown as OduBranchPipeStandard;
      const values = {
        oduHp: Number(data.oduHp) || 0,
        coolingCapacityKw: Number(data.coolingCapacityKw) || 0,
        dischargeType: String(data.dischargeType || 'Top Discharge'),
        suctionDiaMm: Number(data.suctionDiaMm) || 0,
        suctionDiaIn: String(data.suctionDiaIn || ''),
        liquidDiaMm: Number(data.liquidDiaMm) || 0,
        liquidDiaIn: String(data.liquidDiaIn || ''),
        notes: String(data.notes || ''),
        updatedAt: new Date(),
      };
      if (id) {
        const res = await db
          .update(oduBranchPipingStandards)
          .set(values)
          .where(eq(oduBranchPipingStandards.id, id))
          .returning();
        return res[0];
      }
      const res = await db.insert(oduBranchPipingStandards).values(values).returning();
      return res[0];
    }

    if (tableKey === 'first_branch_piping') {
      const data = row as unknown as FirstBranchIduPipeStandard;
      const values = {
        capacityRangeLabel: String(data.capacityRangeLabel || ''),
        minCapacityKw: Number(data.minCapacityKw) || 0,
        maxCapacityKw: Number(data.maxCapacityKw) || 0,
        minCapacityTr: Number(data.minCapacityTr) || 0,
        maxCapacityTr: Number(data.maxCapacityTr) || 0,
        suctionDiaMm: Number(data.suctionDiaMm) || 0,
        suctionDiaIn: String(data.suctionDiaIn || ''),
        liquidDiaMm: Number(data.liquidDiaMm) || 0,
        liquidDiaIn: String(data.liquidDiaIn || ''),
        notes: String(data.notes || ''),
        updatedAt: new Date(),
      };
      if (id) {
        const res = await db
          .update(firstBranchPipingStandards)
          .set(values)
          .where(eq(firstBranchPipingStandards.id, id))
          .returning();
        return res[0];
      }
      const res = await db.insert(firstBranchPipingStandards).values(values).returning();
      return res[0];
    }

    if (tableKey === 'odu_field_connections') {
      const data = row as unknown as OduFieldPipeStandard;
      const values = {
        dischargeType:
          data.dischargeType === 'Side Discharge' ? 'Side Discharge' : 'Top Discharge',
        modelNumber: String(data.modelNumber || '').trim(),
        oduHp: Number(data.oduHp) || 0,
        coolingCapacityKw: Number(data.coolingCapacityKw) || 0,
        suctionDiaMm: Number(data.suctionDiaMm) || 0,
        suctionDiaIn: String(data.suctionDiaIn || ''),
        liquidDiaMm: Number(data.liquidDiaMm) || 0,
        liquidDiaIn: String(data.liquidDiaIn || ''),
        oilEqualisingMm:
          data.oilEqualisingMm !== null && data.oilEqualisingMm !== undefined
            ? Number(data.oilEqualisingMm)
            : null,
        oilEqualisingIn: String(data.oilEqualisingIn || '—'),
        notes: String(data.notes || ''),
        updatedAt: new Date(),
      };
      if (id) {
        const res = await db
          .update(oduFieldPipeStandards)
          .set(values)
          .where(eq(oduFieldPipeStandards.id, id))
          .returning();
        return res[0];
      }
      const res = await db.insert(oduFieldPipeStandards).values(values).returning();
      return res[0];
    }

    if (tableKey === 'idu_field_connections') {
      const data = row as unknown as IduFieldPipeStandard;
      const values = {
        modelNumber: String(data.modelNumber || '').trim(),
        iduType: String(data.iduType || '').trim(),
        capacityTr: Number(data.capacityTr) || 0,
        coolingCapacityKw: Number(data.coolingCapacityKw) || 0,
        suctionDiaMm: Number(data.suctionDiaMm) || 0,
        suctionDiaIn: String(data.suctionDiaIn || ''),
        liquidDiaMm: Number(data.liquidDiaMm) || 0,
        liquidDiaIn: String(data.liquidDiaIn || ''),
        notes: String(data.notes || ''),
        updatedAt: new Date(),
      };
      if (id) {
        const res = await db
          .update(iduFieldPipeStandards)
          .set(values)
          .where(eq(iduFieldPipeStandards.id, id))
          .returning();
        return res[0];
      }
      const res = await db.insert(iduFieldPipeStandards).values(values).returning();
      return res[0];
    }

    if (tableKey === 'refnet_standards') {
      const data = row as unknown as RefnetStandardItem;
      const values = {
        refnetSide:
          data.refnetSide === 'ODU_SIDE_INTERCONNECT'
            ? 'ODU_SIDE_INTERCONNECT'
            : 'IDU_SIDE',
        modelNumber: String(data.modelNumber || '').trim(),
        capacityRangeLabel: String(data.capacityRangeLabel || ''),
        minCapacityKw: Number(data.minCapacityKw) || 0,
        maxCapacityKw: Number(data.maxCapacityKw) || 0,
        minCapacityTr: Number(data.minCapacityTr) || 0,
        maxCapacityTr: Number(data.maxCapacityTr) || 0,
        suctionDiaMm:
          data.suctionDiaMm !== null && data.suctionDiaMm !== undefined
            ? Number(data.suctionDiaMm)
            : null,
        liquidDiaMm:
          data.liquidDiaMm !== null && data.liquidDiaMm !== undefined
            ? Number(data.liquidDiaMm)
            : null,
        notes: String(data.notes || ''),
        updatedAt: new Date(),
      };
      if (id) {
        const res = await db
          .update(refnetStandards)
          .set(values)
          .where(eq(refnetStandards.id, id))
          .returning();
        return res[0];
      }
      const res = await db.insert(refnetStandards).values(values).returning();
      return res[0];
    }

    throw new Error('Unsupported standard table key.');
  } catch (error) {
    console.error('Failed to save standard row:', error);
    throw new Error('Failed to save technical standard row.', { cause: error });
  }
}

export async function deleteStandardRowInDb(
  tableKey: TechnicalStandardTableKey,
  rowId: number
) {
  try {
    if (tableKey === 'odu_branch_piping') {
      const del = await db
        .delete(oduBranchPipingStandards)
        .where(eq(oduBranchPipingStandards.id, rowId))
        .returning();
      return del.length > 0;
    }
    if (tableKey === 'first_branch_piping') {
      const del = await db
        .delete(firstBranchPipingStandards)
        .where(eq(firstBranchPipingStandards.id, rowId))
        .returning();
      return del.length > 0;
    }
    if (tableKey === 'odu_field_connections') {
      const del = await db
        .delete(oduFieldPipeStandards)
        .where(eq(oduFieldPipeStandards.id, rowId))
        .returning();
      return del.length > 0;
    }
    if (tableKey === 'idu_field_connections') {
      const del = await db
        .delete(iduFieldPipeStandards)
        .where(eq(iduFieldPipeStandards.id, rowId))
        .returning();
      return del.length > 0;
    }
    if (tableKey === 'refnet_standards') {
      const del = await db
        .delete(refnetStandards)
        .where(eq(refnetStandards.id, rowId))
        .returning();
      return del.length > 0;
    }
    return false;
  } catch (error) {
    console.error('Failed to delete standard row:', error);
    throw new Error('Failed to delete technical standard row.', { cause: error });
  }
}

