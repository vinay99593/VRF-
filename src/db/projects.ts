import { and, desc, eq } from 'drizzle-orm';
import { VRF_CATALOG } from '../data/catalog.ts';
import type { CatalogItem, VerificationSummary, VrfProject } from '../types/vrf.ts';
import { db } from './index.ts';
import {
  calculationResults,
  customers,
  dealers,
  drawingAnnotations,
  engineers,
  equipmentCatalog,
  equipmentItems,
  projectFiles,
  projects,
  refrigerantPipes,
  users,
  vrfSystems,
} from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName = '') {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email, displayName })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName },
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
        systemMode: projects.systemMode,
        updatedAt: projects.updatedAt,
        snapshotJson: projects.snapshotJson,
      })
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));

    return rows.map((r) => {
      const snap = r.snapshotJson as VrfProject;
      return {
        id: r.id,
        projectKey: r.projectKey,
        projectNumber: r.projectNumber,
        projectName: r.projectName,
        siteAddress: r.siteAddress,
        projectDate: r.projectDate,
        systemMode: r.systemMode,
        updatedAt: r.updatedAt,
        systemCount: snap?.systems?.length ?? 0,
        equipmentCount: snap?.equipment?.length ?? 0,
        pipeCount: snap?.pipes?.length ?? 0,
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
    return rows[0].snapshotJson as VrfProject;
  } catch (error) {
    console.error('Failed to load project:', error);
    throw new Error('Failed to load project.', { cause: error });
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
